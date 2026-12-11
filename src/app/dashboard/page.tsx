'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  Wallet,
  Users,
  AlertTriangle,
  Calendar,
  PlusCircle,
  Trash2,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export default function DashboardPage() {
  const [dash, setDash] = useState<any | null>(null);
  const [ledger, setLedger] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    type: 'EXPENSE',
    category: 'ค่าวัสดุ/ยา',
    title: '',
    amount: '',
    paymentMethod: 'TRANSFER',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, lRes] = await Promise.all([
        fetch('/api/dashboard'),
        fetch('/api/ledger'),
      ]);
      const dData = await dRes.json();
      const lData = await lRes.json();
      setDash(dData);
      setLedger(lData.entries || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      if (res.ok) {
        setForm({ ...form, title: '', amount: '', notes: '' });
        loadAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLedger = async (id: string) => {
    await fetch(`/api/ledger?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadAll();
  };

  const kpis = dash?.kpis || {};
  const maxChartVal = Math.max(
    1000,
    ...(dash?.dailyTrend || []).map((d: any) => Math.max(d.revenue, d.expense))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <LayoutDashboard className="w-5 h-5 text-sky-600" />
            <span>แดชบอร์ดผู้บริหาร & บันทึกรายรับ-รายจ่ายคลินิก</span>
          </h1>
          <p className="text-xs text-slate-500">
            ภาพรวมรายได้, รายจ่าย, กำไรสุทธิ, ยอดค้างชำระ, สิทธิ์ สปสช. และสต๊อกใกล้หมดแบบเรียลไทม์
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/billing"
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
          >
            จัดการค้างชำระ & เคลมสิทธิ์
          </Link>
          <Link
            href="/reports"
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100"
          >
            รายงาน DF แพทย์
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">กำลังโหลดข้อมูลแดชบอร์ด...</div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                <span>รายรับรวมเดือนนี้</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
                {formatCurrency(kpis.monthTotalRevenue || 0)}
              </p>
              <span className="text-[11px] text-slate-500">
                วันนี้: {formatCurrency(kpis.todayRevenue || 0)}
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-rose-700">
                <span>รายจ่ายคลินิกเดือนนี้</span>
                <TrendingDown className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-rose-700 mt-1 font-mono">
                {formatCurrency(kpis.monthExpense || 0)}
              </p>
              <span className="text-[11px] text-slate-500">
                กำไรสุทธิ: <strong className="text-emerald-700">{formatCurrency(kpis.monthNetProfit || 0)}</strong>
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-amber-800">
                <span>ยอดค้างชำระ (AR)</span>
                <CreditCard className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-amber-800 mt-1 font-mono">
                {formatCurrency(kpis.totalOutstandingAr || 0)}
              </p>
              <span className="text-[11px] text-slate-500">
                รอเคลม สปสช./สิทธิ์: {formatCurrency(kpis.pendingClaimsAmount || 0)}
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-sky-200 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-sky-800">
                <span>คนไข้ & นัดหมายวันนี้</span>
                <Users className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {kpis.todayAppointmentsCount || 0} นัด / {kpis.todayVisitsCount || 0} คิว
              </p>
              <span className="text-[11px] text-slate-500">
                ทะเบียนคนไข้ทั้งหมด: {kpis.totalPatients || 0} ราย
              </span>
            </div>
          </div>

          {/* 7-Day Trend + Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-600" />
                <span>แนวโน้มรายรับ vs รายจ่าย 7 วันล่าสุด</span>
              </h3>
              <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-b border-slate-100 pb-2">
                {(dash?.dailyTrend || []).map((d: any) => {
                  const revH = Math.max(4, Math.round((d.revenue / maxChartVal) * 120));
                  const expH = Math.max(4, Math.round((d.expense / maxChartVal) * 120));
                  return (
                    <div key={d.date} className="flex flex-col items-center gap-1">
                      <div className="flex items-end gap-1 h-32">
                        <div
                          title={`รายรับ: ${formatCurrency(d.revenue)}`}
                          className="w-3.5 rounded-t bg-emerald-500"
                          style={{ height: `${revH}px` }}
                        />
                        <div
                          title={`รายจ่าย: ${formatCurrency(d.expense)}`}
                          className="w-3.5 rounded-t bg-rose-400"
                          style={{ height: `${expH}px` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">{d.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-4 text-[11px] text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> รายรับค่ารักษา
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-rose-400 inline-block" /> รายจ่ายคลินิก
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>แจ้งเตือนสต๊อกใกล้หมด ({kpis.lowStockCount || 0} รายการ)</span>
              </h3>
              {(dash?.lowStockItems || []).length === 0 ? (
                <p className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl font-semibold">
                  ✓ สต๊อกยาและวัสดุทุกรายการอยู่ในเกณฑ์ปกติ
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {dash.lowStockItems.map((it: any) => (
                    <div key={it.id} className="py-2 flex justify-between items-center">
                      <span className="font-bold text-slate-800">{it.name}</span>
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-mono font-bold">
                        เหลือ {it.currentStock} {it.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <Link
                href="/inventory"
                className="inline-block text-xs font-bold text-sky-600 hover:underline pt-1"
              >
                ไปหน้าคลังเวชภัณฑ์ →
              </Link>
            </div>
          </div>

          {/* Income & Expense Ledger */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-indigo-600" />
                  <span>สมุดบันทึกรายรับ-รายจ่ายคลินิก (Income & Expense Ledger)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  บันทึกค่าเช่า, ค่าน้ำ-ไฟ, ค่าแลป, ค่าวัสดุ/ยา, เงินเดือน หรือรายรับอื่นๆ
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddLedger}
              className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs"
            >
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-bold"
              >
                <option value="EXPENSE">รายจ่าย (-)</option>
                <option value="INCOME">รายรับอื่น (+)</option>
              </select>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="ค่าวัสดุ/ยา">ค่าวัสดุ/ยา</option>
                <option value="ค่าแลปทันตกรรม">ค่าแลปทันตกรรม</option>
                <option value="ค่าเช่า/ค่าน้ำ-ไฟ">ค่าเช่า/ค่าน้ำ-ไฟ</option>
                <option value="เงินเดือน/ค่าแรง">เงินเดือน/ค่าแรง</option>
                <option value="ค่าการตลาด">ค่าการตลาด</option>
                <option value="รายรับอื่นๆ">รายรับอื่นๆ</option>
              </select>
              <input
                type="text"
                required
                placeholder="รายการ เช่น ซื้อถุงมือ 10 กล่อง"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder="จำนวนเงิน (บาท)"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg flex items-center justify-center gap-1"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>{saving ? 'บันทึก...' : 'บันทึกรายการ'}</span>
              </button>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">วันที่</th>
                    <th className="px-3 py-2.5">ประเภท</th>
                    <th className="px-3 py-2.5">หมวดหมู่</th>
                    <th className="px-3 py-2.5">รายการ</th>
                    <th className="px-3 py-2.5 text-right">จำนวนเงิน</th>
                    <th className="px-3 py-2.5 text-right">ลบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-400 italic">
                        ยังไม่มีรายการรายรับ-รายจ่ายเพิ่มเติม
                      </td>
                    </tr>
                  ) : (
                    ledger.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono">{e.date}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              e.type === 'INCOME'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {e.type === 'INCOME' ? 'รายรับ' : 'รายจ่าย'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{e.category}</td>
                        <td className="px-3 py-2 font-bold text-slate-800">{e.title}</td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-bold ${
                            e.type === 'INCOME' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {e.type === 'INCOME' ? '+' : '-'}
                          {formatCurrency(e.amount)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteLedger(e.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
