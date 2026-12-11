export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const claims = await prisma.insuranceClaim.findMany({
      include: {
        invoice: {
          include: { patient: true },
        },
      },
      orderBy: { submittedDate: 'desc' },
    });
    return NextResponse.json({ claims });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load claims' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { invoiceId, rightsType = 'สปสช. (บัตรทอง)', claimAmount, notes } = body;

    if (!invoiceId || claimAmount === undefined) {
      return NextResponse.json({ error: 'กรุณาระบุบิลและยอดเบิกสิทธิ์' }, { status: 400 });
    }

    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) {
      return NextResponse.json({ error: 'ไม่พบใบแจ้งค่ารักษา' }, { status: 404 });
    }

    const claim = await prisma.insuranceClaim.upsert({
      where: { invoiceId },
      update: {
        rightsType,
        claimAmount: Number(claimAmount),
        notes: notes || null,
        status: 'SUBMITTED',
      },
      create: {
        invoiceId,
        patientId: invoice.patientId,
        rightsType,
        claimAmount: Number(claimAmount),
        notes: notes || null,
        status: 'SUBMITTED',
      },
    });

    return NextResponse.json({ success: true, claim });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to submit claim' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const { id, status, receivedAmount = 0, notes } = body;

    if (!id || !status) {
      return NextResponse.json({ error: 'Missing id or status' }, { status: 400 });
    }

    const existing = await prisma.insuranceClaim.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบรายการเคลมสิทธิ์' }, { status: 404 });
    }

    const recAmt = Number(receivedAmount) || 0;
    const diffAmt = Math.max(0, existing.claimAmount - recAmt);

    const updated = await prisma.insuranceClaim.update({
      where: { id },
      data: {
        status,
        receivedAmount: recAmt,
        differenceAmount: diffAmt,
        reconciledAt: new Date(),
        reconciledBy: user?.fullName || 'ฝ่ายการเงิน',
        notes: notes !== undefined ? notes : existing.notes,
      },
    });

    return NextResponse.json({ success: true, claim: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update claim' }, { status: 500 });
  }
}
