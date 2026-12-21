import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const visitId = searchParams.get('visitId');
    const patientId = searchParams.get('patientId');
    const status = searchParams.get('status');

    const where: any = {};
    if (visitId) where.visitId = visitId;
    if (patientId) where.patientId = patientId;
    if (status && status !== 'all') where.status = status;

    const invoices = await prisma.invoice.findMany({
      where,
      include: {
        patient: true,
        treatmentItems: {
          include: { doctor: true },
        },
        payments: true,
        receipts: true,
        visit: {
          include: { doctor: true, room: true, medicalRecord: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const voidIdSet = new Set(
      invoices
        .filter((inv: any) => inv.status === 'VOID' || inv.status === 'CANCELLED')
        .map((inv: any) => String(inv.id))
    );

    const voidMap = new Map<string, any>();
    if (voidIdSet.size > 0) {
      // 1. Primary: read from ClinicSetting (invoice_void_<id>)
      try {
        const allSettings = await prisma.clinicSetting.findMany();
        for (const s of allSettings || []) {
          if (typeof s?.id === 'string' && s.id.startsWith('invoice_void_')) {
            const invId = s.id.slice('invoice_void_'.length);
            if (voidIdSet.has(invId) && s.clinicNameEn) {
              try {
                const parsed = JSON.parse(s.clinicNameEn);
                if (parsed) {
                  voidMap.set(invId, {
                    cancelledBy: parsed.cancelledBy || '-',
                    approvedBy: parsed.approvedBy || null,
                    reason: parsed.reason || '-',
                    cancelledAt: parsed.cancelledAt || null,
                  });
                }
              } catch {}
            }
          }
        }
      } catch (csErr) {
        console.error('Fetch invoice void settings error:', csErr);
      }

      // 2. Fallback: read from AuditLog for older voids
      try {
        const allLogs = await prisma.auditLog.findMany();
        const sorted = [...(allLogs || [])].sort((a: any, b: any) =>
          String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''))
        );
        for (const log of sorted) {
          const eid = log?.entityId ? String(log.entityId) : '';
          if (!eid || !voidIdSet.has(eid) || voidMap.has(eid)) continue;
          if (
            log.action !== 'VOID_RECEIPT' &&
            log.action !== 'CANCEL_UNPAID_INVOICE'
          ) {
            continue;
          }
          const details = String(log.details || '');
          const reasonMatch = details.match(/เหตุผล:\s*([^|]+)/);
          const approverMatch = details.match(/ผู้อนุมัติ \(ผู้จัดการ\):\s*(.+)$/);
          voidMap.set(eid, {
            cancelledBy: log.userName || '-',
            approvedBy: approverMatch ? approverMatch[1].trim() : null,
            reason: reasonMatch ? reasonMatch[1].trim() : details,
            cancelledAt: log.createdAt,
          });
        }
      } catch (logErr) {
        console.error('Fetch void audit logs error:', logErr);
      }
    }

    const enriched = invoices.map((inv: any) => ({
      ...inv,
      voidInfo: voidMap.get(String(inv.id)) || null,
    }));

    return NextResponse.json({ invoices: enriched });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch invoices' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const { visitId, notes } = body;

    if (!visitId) {
      return NextResponse.json({ error: 'visitId is required' }, { status: 400 });
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        treatmentItems: true,
        invoices: true,
      },
    });

    if (!visit) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลการมารักษา' }, { status: 404 });
    }

    // If an unpaid/active invoice already exists for this visit, return it
    const activeInvoice = visit.invoices.find((inv) => inv.status !== 'CANCELLED');
    if (activeInvoice) {
      const fullInvoice = await prisma.invoice.findUnique({
        where: { id: activeInvoice.id },
        include: {
          patient: true,
          treatmentItems: true,
          payments: true,
          receipts: true,
        },
      });
      return NextResponse.json({ success: true, invoice: fullInvoice });
    }

    // Calculate totals from treatment items
    const items = visit.treatmentItems.filter((i) => i.status !== 'CANCELLED');
    const totalAmount = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const totalDiscount = items.reduce((sum, item) => sum + item.discountAmount, 0);
    const netAmount = Math.max(0, totalAmount - totalDiscount);

    // Generate Invoice Number: INV-YYYY-XXXX
    const currentYear = new Date().getFullYear();
    const setting = await prisma.clinicSetting.findUnique({ where: { id: 'default' } });
    const nextInvNum = setting?.nextInvoiceNumber || 1001;
    const invoiceNo = `INV-${currentYear}-${String(nextInvNum).padStart(4, '0')}`;

    const defaultBranch = await prisma.branch.findFirst({ where: { isDefault: true } });
    const branchId = defaultBranch?.id || visit.branchId;

    const result = await prisma.$transaction(async (tx) => {
      // Update setting
      await tx.clinicSetting.update({
        where: { id: 'default' },
        data: { nextInvoiceNumber: nextInvNum + 1 },
      });

      // Create invoice
      const newInvoice = await tx.invoice.create({
        data: {
          invoiceNo,
          visitId: visit.id,
          patientId: visit.patientId,
          branchId,
          totalAmount,
          totalDiscount,
          netAmount,
          paidAmount: 0,
          balanceDue: netAmount,
          status: 'UNPAID',
          notes: notes || null,
          createdBy: user?.fullName || 'เจ้าหน้าที่การเงิน',
        },
      });

      // Link treatment items to this invoice
      for (const it of items) {
        await tx.treatmentItem.update({
          where: { id: it.id },
          data: {
            invoiceId: newInvoice.id,
            status: 'BILLED',
          },
        });
      }

      // Update visit status to WAITING_PAYMENT if still in exam
      if (visit.status === 'IN_EXAM' || visit.status === 'WAITING_EXAM') {
        await tx.visit.update({
          where: { id: visit.id },
          data: { status: 'WAITING_PAYMENT' },
        });
      }

      return newInvoice;
    });

    const fullInvoice = await prisma.invoice.findUnique({
      where: { id: result.id },
      include: {
        patient: true,
        treatmentItems: true,
        payments: true,
        receipts: true,
      },
    });

    return NextResponse.json({ success: true, invoice: fullInvoice });
  } catch (error: any) {
    console.error('Create invoice error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create invoice' }, { status: 500 });
  }
}
