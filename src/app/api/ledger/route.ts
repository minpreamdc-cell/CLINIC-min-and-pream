export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const month = searchParams.get('month'); // "YYYY-MM"

    const entries = await prisma.clinicLedger.findMany({
      where: month ? { date: { startsWith: month } } : undefined,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });

    const totalIncome = entries
      .filter((e) => e.type === 'INCOME')
      .reduce((s, e) => s + e.amount, 0);
    const totalExpense = entries
      .filter((e) => e.type === 'EXPENSE')
      .reduce((s, e) => s + e.amount, 0);

    return NextResponse.json({
      entries,
      summary: {
        totalIncome,
        totalExpense,
        netLedger: totalIncome - totalExpense,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch ledger' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const { date, type, category, title, amount, paymentMethod = 'CASH', referenceNo, notes } = body;

    if (!date || !type || !category || !title || amount === undefined) {
      return NextResponse.json({ error: 'กรุณากรอกข้อมูลให้ครบถ้วน' }, { status: 400 });
    }

    const entry = await prisma.clinicLedger.create({
      data: {
        date,
        type,
        category,
        title,
        amount: Number(amount),
        paymentMethod,
        referenceNo: referenceNo || null,
        notes: notes || null,
        recordedBy: user?.fullName || 'ผู้ดูแลระบบ',
      },
    });

    return NextResponse.json({ success: true, entry });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create ledger entry' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    await prisma.clinicLedger.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete entry' }, { status: 500 });
  }
}
