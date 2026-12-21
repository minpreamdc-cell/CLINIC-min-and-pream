import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const receiptId = resolvedParams?.id;
    const receipt = await prisma.receipt.findUnique({
      where: { id: receiptId },
      include: {
        patient: true,
        invoice: {
          include: {
            treatmentItems: {
              include: { doctor: true },
            },
            payments: true,
            branch: true,
          },
        },
      },
    });

    if (!receipt) {
      return NextResponse.json({ error: 'ไม่พบใบเสร็จรับเงิน' }, { status: 404 });
    }

    const setting = await prisma.clinicSetting.findUnique({ where: { id: 'default' } });

    // Read void audit details stored on invoice void
    let voidInfo: any = null;
    if (receipt.invoiceId) {
      try {
        const vs = await prisma.clinicSetting.findUnique({
          where: { id: `invoice_void_${receipt.invoiceId}` },
        });
        if (vs?.clinicNameEn) {
          voidInfo = JSON.parse(vs.clinicNameEn);
        }
      } catch {}
    }

    const isVoided = Boolean(
      receipt.isVoided ||
        (receipt as any).status === 'VOID' ||
        receipt.invoice?.status === 'VOID' ||
        receipt.invoice?.status === 'CANCELLED' ||
        voidInfo
    );

    const enrichedReceipt = {
      ...receipt,
      isVoided,
      voidedBy: receipt.voidedBy || voidInfo?.cancelledBy || null,
      approvedBy: voidInfo?.approvedBy || null,
      voidedAt: receipt.voidedAt || voidInfo?.cancelledAt || null,
      voidReason: receipt.voidReason || voidInfo?.reason || null,
    };

    // Update printed count only if not voided
    if (!isVoided) {
      try {
        await prisma.receipt.update({
          where: { id: receiptId },
          data: { printedCount: { increment: 1 } },
        });
      } catch {}
    }

    return NextResponse.json({ receipt: enrichedReceipt, setting });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch receipt' }, { status: 500 });
  }
}
