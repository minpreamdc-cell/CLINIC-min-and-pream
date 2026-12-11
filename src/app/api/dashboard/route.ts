export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const nowBkk = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const todayStr = nowBkk.toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);

    const [
      receipts,
      ledgerEntries,
      unpaidInvoices,
      claims,
      totalPatients,
      todayAppointments,
      todayVisits,
      inventoryItems,
      rooms,
    ] = await Promise.all([
      prisma.receipt.findMany({ where: { isVoided: false } }),
      prisma.clinicLedger.findMany({ where: { date: { startsWith: monthPrefix } } }),
      prisma.invoice.findMany({
        where: { status: { in: ['UNPAID', 'PARTIALLY_PAID'] }, balanceDue: { gt: 0 } },
        include: { patient: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.insuranceClaim.findMany({
        include: { invoice: true },
        orderBy: { submittedDate: 'desc' },
      }),
      prisma.patient.count(),
      prisma.appointment.findMany({ where: { date: todayStr } }),
      prisma.visit.findMany({ where: { visitDate: todayStr } }),
      prisma.inventoryItem.findMany({ where: { isActive: true } }),
      prisma.room.findMany({ where: { isActive: true } }),
    ]);

    const todayRevenue = receipts
      .filter((r) => new Date(r.receiptDate).toISOString().slice(0, 10) === todayStr)
      .reduce((s, r) => s + r.paidAmount, 0);

    const monthTreatmentRevenue = receipts
      .filter((r) => new Date(r.receiptDate).toISOString().slice(0, 7) === monthPrefix)
      .reduce((s, r) => s + r.paidAmount, 0);

    const monthExtraIncome = ledgerEntries
      .filter((e) => e.type === 'INCOME')
      .reduce((s, e) => s + e.amount, 0);

    const monthExpense = ledgerEntries
      .filter((e) => e.type === 'EXPENSE')
      .reduce((s, e) => s + e.amount, 0);

    const totalOutstandingAr = unpaidInvoices.reduce((s, i) => s + i.balanceDue, 0);
    const pendingClaimsAmount = claims
      .filter((c) => c.status === 'SUBMITTED')
      .reduce((s, c) => s + c.claimAmount, 0);

    const lowStockItems = inventoryItems.filter((i) => i.currentStock <= i.minStockAlert);

    // 7-day trend
    const dailyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowBkk.getTime() - i * 86400000).toISOString().slice(0, 10);
      const rev = receipts
        .filter((r) => new Date(r.receiptDate).toISOString().slice(0, 10) === d)
        .reduce((s, r) => s + r.paidAmount, 0);
      const exp = ledgerEntries
        .filter((e) => e.type === 'EXPENSE' && e.date === d)
        .reduce((s, e) => s + e.amount, 0);
      dailyTrend.push({ date: d, revenue: rev, expense: exp });
    }

    return NextResponse.json({
      kpis: {
        todayRevenue,
        monthTotalRevenue: monthTreatmentRevenue + monthExtraIncome,
        monthTreatmentRevenue,
        monthExtraIncome,
        monthExpense,
        monthNetProfit: monthTreatmentRevenue + monthExtraIncome - monthExpense,
        totalOutstandingAr,
        unpaidCount: unpaidInvoices.length,
        pendingClaimsAmount,
        totalPatients,
        todayAppointmentsCount: todayAppointments.length,
        todayVisitsCount: todayVisits.length,
        activeRoomsCount: rooms.length,
        lowStockCount: lowStockItems.length,
      },
      lowStockItems: lowStockItems.slice(0, 6),
      unpaidInvoices: unpaidInvoices.slice(0, 6),
      dailyTrend,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Dashboard load failed' }, { status: 500 });
  }
}
