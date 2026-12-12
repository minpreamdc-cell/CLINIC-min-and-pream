export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canVoidBilling } from '@/lib/auth-types';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !canVoidBilling(user.role)) {
      return NextResponse.json(
        { error: 'เฉพาะหัวหน้าเคาน์เตอร์หรือผู้จัดการเท่านั้นที่สามารถยกเลิกใบเสร็จ / รายการค้างชำระได้' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const reason = (body.reason || '').trim() || 'ยกเลิกโดยหัวหน้าเคาน์เตอร์/ผู้จัดการ';

    const existing = await prisma.invoice.findUnique({
      where: { id: params.id },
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
      where: { id: params.id },
      data: {
        status: nextStatus,
        balanceDue: 0,
      },
    });

    if (existing.receipts && existing.receipts.length > 0) {
      await prisma.receipt.updateMany({
        where: { invoiceId: params.id },
        data: { status: 'VOID' },
      });
    }

    await prisma.auditLog.create({
      data: {
        userName: user.fullName || user.username,
        action: isReceiptVoid ? 'VOID_RECEIPT' : 'CANCEL_UNPAID_INVOICE',
        entityType: 'Invoice',
        entityId: params.id,
        details: `${isReceiptVoid ? 'ยกเลิกใบเสร็จ' : 'ยกเลิกรายการค้างชำระ'} บิล ${existing.invoiceNo} (คนไข้: ${existing.patient?.firstNameTh || ''} ${existing.patient?.lastNameTh || ''}) เหตุผล: ${reason}`,
      },
    });

    return NextResponse.json({ invoice: updated });
  } catch (error) {
    console.error('Void invoice error:', error);
    return NextResponse.json({ error: 'ไม่สามารถยกเลิกรายการได้' }, { status: 500 });
  }
}
