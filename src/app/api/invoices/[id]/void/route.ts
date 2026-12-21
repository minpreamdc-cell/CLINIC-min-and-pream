export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const invoiceId = resolvedParams?.id;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const reason = String(body.reason || '').trim();
    const managerPassword = String(body.managerPassword || '').trim();
    const managerUsername = String(body.managerUsername || '').trim();

    if (!reason) {
      return NextResponse.json(
        { error: 'กรุณาระบุสาเหตุการยกเลิกใบเสร็จ' },
        { status: 400 }
      );
    }

    if (!managerPassword) {
      return NextResponse.json(
        { error: 'กรุณากรอกรหัสผ่านหรือ PIN ผู้จัดการคลินิกเพื่อยืนยันการยกเลิก' },
        { status: 403 }
      );
    }

    // Verify strictly against active ADMIN (ผู้จัดการคลินิก) accounts
    const adminWhere: any = { role: 'ADMIN', isActive: true };
    if (managerUsername) {
      adminWhere.username = managerUsername;
    }
    const adminUsers = await prisma.user.findMany({ where: adminWhere });

    let approvingManager: any = null;
    for (const admin of adminUsers) {
      const pwOk = admin.passwordHash
        ? await bcrypt.compare(managerPassword, admin.passwordHash).catch(() => false)
        : false;
      const pinOk = Boolean(admin.pinCode && managerPassword === admin.pinCode);
      if (pwOk || pinOk) {
        approvingManager = admin;
        break;
      }
    }

    if (!approvingManager) {
      return NextResponse.json(
        { error: 'รหัสผู้จัดการคลินิกไม่ถูกต้อง เฉพาะผู้จัดการคลินิกเท่านั้นที่สามารถยกเลิกใบเสร็จได้' },
        { status: 403 }
      );
    }

    const existing = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { receipts: true, patient: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบบิลหรือใบเสร็จที่ต้องการยกเลิก' }, { status: 404 });
    }

    if (existing.status === 'VOID' || existing.status === 'CANCELLED') {
      return NextResponse.json({ error: 'รายการนี้ถูกยกเลิกไปแล้ว' }, { status: 400 });
    }

    const isReceiptVoid = existing.status === 'PAID' || (existing.receipts && existing.receipts.length > 0);
    const nextStatus = isReceiptVoid ? 'VOID' : 'CANCELLED';

    const updated = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: nextStatus,
        balanceDue: 0,
      },
    });

    if (existing.receipts && existing.receipts.length > 0) {
      for (const rc of existing.receipts) {
        try {
          await prisma.receipt.update({
            where: { id: rc.id },
            data: { status: 'VOID' },
          });
        } catch (rcErr) {
          console.error('Receipt void update error:', rcErr);
        }
      }
    }

    const voidPayload = {
      cancelledBy: user.fullName || user.username,
      approvedBy: approvingManager.fullName || approvingManager.username,
      reason,
      cancelledAt: new Date().toISOString(),
    };

    try {
      await prisma.clinicSetting.upsert({
        where: { id: `invoice_void_${invoiceId}` },
        create: {
          id: `invoice_void_${invoiceId}`,
          clinicNameTh: `ยกเลิกบิล ${existing.invoiceNo}`,
          clinicNameEn: JSON.stringify(voidPayload),
        },
        update: {
          clinicNameTh: `ยกเลิกบิล ${existing.invoiceNo}`,
          clinicNameEn: JSON.stringify(voidPayload),
        },
      });
    } catch (csErr) {
      console.error('Save invoice void setting error:', csErr);
    }

    try {
      await prisma.auditLog.create({
        data: {
          userName: user.fullName || user.username,
          action: isReceiptVoid ? 'VOID_RECEIPT' : 'CANCEL_UNPAID_INVOICE',
          entityType: 'Invoice',
          entityId: invoiceId,
          details: `${isReceiptVoid ? 'ยกเลิกใบเสร็จ' : 'ยกเลิกรายการค้างชำระ'} บิล ${existing.invoiceNo} (คนไข้: ${existing.patient?.firstNameTh || ''} ${existing.patient?.lastNameTh || ''}) เหตุผล: ${reason} | ผู้อนุมัติ (ผู้จัดการ): ${approvingManager.fullName || approvingManager.username}`,
        },
      });
    } catch (logErr) {
      console.error('AuditLog create error:', logErr);
    }

    return NextResponse.json({
      invoice: updated,
      approvedBy: approvingManager.fullName || approvingManager.username,
    });
  } catch (error: any) {
    console.error('Void invoice error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถยกเลิกรายการได้' },
      { status: 500 }
    );
  }
}
