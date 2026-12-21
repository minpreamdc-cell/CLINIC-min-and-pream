'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CreditCard,
  Search,
  Plus,
  Coins,
  CheckCircle,
  Clock,
  Printer,
  AlertCircle,
  FileText,
  DollarSign,
  ChevronRight,
  ShieldCheck,
  Calendar,
  Phone,
  HeartPulse,
  ShieldAlert,
  ExternalLink,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { formatThaiDate, formatThaiDateTime, formatCurrency, formatPatientFullName } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';
import NextVisitModal from '@/components/NextVisitModal';
import { canVoidBilling } from '@/lib/auth-types';

function BillingContent() {
  const searchParams = useSearchParams();
  const preSelectedVisitId = searchParams.get('visitId');

  const [invoices, setInvoices] = useState<any[]>([]);
  const [waitingVisits, setWaitingVisits] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentUserRole, setCurrentUserRole] = useState<string>('');
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [voidTarget, setVoidTarget] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidManagerPassword, setVoidManagerPassword] = useState('');
  const [showVoidPassword, setShowVoidPassword] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.role) setCurrentUserRole(data.user.role);
      })
      .catch(() => {});
  }, []);

  const handleVoidInvoice = (inv: any) => {
    setVoidTarget(inv);
    setVoidReason('');
    setVoidManagerPassword('');
    setVoidError(null);
  };

  const handleConfirmVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    if (!voidReason.trim()) {
      setVoidError('กรุณาระบุสาเหตุการยกเลิกใบเสร็จ');
      return;
    }
    if (!voidManagerPassword.trim()) {
      setVoidError('กรุณากรอกรหัสผ่าน / PIN ผู้จัดการคลินิก');
      return;
    }

    setVoidingId(voidTarget.id);
    setVoidError(null);
    try {
      const res = await fetch(`/api/invoices/${voidTarget.id}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: voidReason.trim(),
          managerPassword: voidManagerPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถยกเลิกได้');
      setVoidTarget(null);
      setVoidReason('');
      setVoidManagerPassword('');
      await fetchBillingData();
    } catch (err: any) {
      setVoidError(err.message || 'เกิดข้อผิดพลาดในการยกเลิก');
    } finally {
      setVoidingId(null);
    }
  };

  // Active payment modal state
  const [activeInvoice, setActiveInvoice] = useState<any | null>(null);
  const [itemPayAmounts, setItemPayAmounts] = useState<Record<string, string>>({});
  const [nextAppointment, setNextAppointment] = useState<any | null>(null);
  const [isNextVisitModalOpen, setIsNextVisitModalOpen] = useState(false);

  const loadPatientNextAppointment = async (patientId?: string) => {
    if (!patientId) {
      setNextAppointment(null);
      return;
    }
    try {
      const res = await fetch(`/api/appointments?patientId=${encodeURIComponent(patientId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setNextAppointment(null);
        return;
      }
      const data = await res.json();
      const todayIso = new Date().toISOString().slice(0, 10);
      const list = Array.isArray(data?.appointments) ? data.appointments : [];
      const upcoming = list
        .filter((a: any) => {
          const st = String(a?.status || '');
          if (st === 'CANCELLED' || st === 'COMPLETED' || st === 'NO_SHOW') return false;
          const d = String(a?.appointmentDate || '').slice(0, 10);
          return d >= todayIso;
        })
        .sort((a: any, b: any) =>
          String(a?.appointmentDate || '').localeCompare(String(b?.appointmentDate || ''))
        );
      setNextAppointment(upcoming[0] || null);
    } catch {
      setNextAppointment(null);
    }
  };

  useEffect(() => {
    if (!activeInvoice?.patient?.id) {
      setNextAppointment(null);
      setItemPayAmounts({});
      return;
    }
    loadPatientNextAppointment(activeInvoice.patient.id);
    const initialMap: Record<string, string> = {};
    for (const it of activeInvoice.treatmentItems || []) {
      const key = it.id || it.procedureName;
      initialMap[key] = String(Number(it.netAmount ?? it.totalPrice ?? it.unitPrice ?? 0));
    }
    setItemPayAmounts(initialMap);
  }, [activeInvoice?.id]);
  const [splitPayments, setSplitPayments] = useState<any[]>([
    { method: 'TRANSFER', amount: '', details: 'PromptPay / KBank' },
  ]);
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [pendingBalanceConfirm, setPendingBalanceConfirm] = useState<number | null>(null);
  const [isPayMethodModalOpen, setIsPayMethodModalOpen] = useState(false);
  const [payTargetAmount, setPayTargetAmount] = useState(0);
  const [pmEnabled, setPmEnabled] = useState<{
    CASH: boolean;
    INSURANCE_CLAIM: boolean;
    CREDIT_CARD: boolean;
    TRANSFER: boolean;
  }>({
    CASH: false,
    INSURANCE_CLAIM: false,
    CREDIT_CARD: false,
    TRANSFER: false,
  });
  const [pmAmounts, setPmAmounts] = useState<{
    CASH: string;
    INSURANCE_CLAIM: string;
    CREDIT_CARD: string;
    TRANSFER: string;
  }>({
    CASH: '',
    INSURANCE_CLAIM: '',
    CREDIT_CARD: '',
    TRANSFER: '',
  });

  // Easy Petty Cash / Daily Clinic Expenses state
  const [expenses, setExpenses] = useState<
    { id: number; title: string; category: string; amount: number; time: string }[]
  >([
    { id: 1, title: 'ค่าแมสเซนเจอร์รับ-ส่งงานแลปครอบฟัน', category: 'ขนส่ง/งานแลป', amount: 120, time: '10:15' },
    { id: 2, title: 'ค่าน้ำดื่มรับรองคนไข้ 3 แพ็ก', category: 'วัสดุสิ้นเปลือง', amount: 150, time: '11:30' },
  ]);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('ขนส่ง/งานแลป');
  const [claims, setClaims] = useState<any[]>([]);

  const handleSubmitClaim = async (inv: any) => {
    const rightsType =
      inv.patient?.rights && inv.patient.rights !== 'จ่ายเอง'
        ? inv.patient.rights
        : 'สปสช. (บัตรทอง)';
    const res = await fetch('/api/claims', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoiceId: inv.id,
        rightsType,
        claimAmount: inv.balanceDue,
      }),
    });
    if (res.ok) fetchBillingData();
  };

  const handleReconcileClaim = async (claimId: string, status: string, receivedAmount: number) => {
    const res = await fetch('/api/claims', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: claimId, status, receivedAmount }),
    });
    if (res.ok) fetchBillingData();
  };

  const handleQuickAddExpense = (title: string, category: string, amount: number) => {
    const nowTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    setExpenses([{ id: Date.now(), title, category, amount, time: nowTime }, ...expenses]);
  };

  const handleManualAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle || !expAmount) return;
    handleQuickAddExpense(expTitle, expCategory, Number(expAmount));
    setExpTitle('');
    setExpAmount('');
  };

  const fetchBillingData = async () => {
    setLoading(true);
    try {
      const [invRes, queueRes, claimRes] = await Promise.all([
        fetch('/api/invoices'),
        fetch('/api/queue?status=WAITING_PAYMENT'),
        fetch('/api/claims'),
      ]);

      const invData = await invRes.json();
      const queueData = await queueRes.json();
      const claimData = await claimRes.json();

      setInvoices(invData.invoices || []);
      setWaitingVisits(queueData.visits || []);
      setClaims(claimData.claims || []);

      // If visitId query param passed, check if invoice exists or create it
      if (preSelectedVisitId) {
        const found = invData.invoices?.find((i: any) => i.visitId === preSelectedVisitId);
        if (found) {
          if (found.balanceDue > 0) {
            openPaymentModal(found);
          }
        } else {
          // Trigger create invoice for visit
          const createRes = await fetch('/api/invoices', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ visitId: preSelectedVisitId }),
          });
          const createData = await createRes.json();
          if (createData.invoice) {
            openPaymentModal(createData.invoice);
            // Refresh invoices
            fetchBillingData();
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingData();
  }, []);

  const openPaymentModal = (invoice: any) => {
    setActiveInvoice(invoice);
    setPayError(null);
    setPaymentDate(new Date().toISOString().split('T')[0]);
    // Pre-fill full remaining balance on first row
    setSplitPayments([
      {
        method: 'TRANSFER',
        amount: invoice.balanceDue > 0 ? String(invoice.balanceDue) : '',
        details: 'PromptPay QR',
      },
    ]);
  };

  const handleAddSplitRow = () => {
    setSplitPayments([
      ...splitPayments,
      { method: 'CASH', amount: '', details: '' },
    ]);
  };

  const handleRemoveSplitRow = (index: number) => {
    setSplitPayments(splitPayments.filter((_, i) => i !== index));
  };

  const handleSplitRowChange = (index: number, field: string, val: string) => {
    const updated = [...splitPayments];
    updated[index][field] = val;
    setSplitPayments(updated);
  };

  const totalBeingPaid = splitPayments.reduce(
    (sum, p) => sum + (parseFloat(p.amount) || 0),
    0
  );

  const remainingAfterThisPay = activeInvoice
    ? Math.max(0, activeInvoice.balanceDue - totalBeingPaid)
    : 0;

  const openPayMethodModal = (targetAmount: number) => {
    setPendingBalanceConfirm(null);
    setPayTargetAmount(targetAmount);
    setPmEnabled({
      CASH: false,
      INSURANCE_CLAIM: false,
      CREDIT_CARD: false,
      TRANSFER: false,
    });
    setPmAmounts({
      CASH: '',
      INSURANCE_CLAIM: '',
      CREDIT_CARD: '',
      TRANSFER: '',
    });
    setPayError(null);
    setIsPayMethodModalOpen(true);
  };

  const pmTotalEntered =
    (pmEnabled.CASH ? Math.max(0, Number(pmAmounts.CASH) || 0) : 0) +
    (pmEnabled.INSURANCE_CLAIM ? Math.max(0, Number(pmAmounts.INSURANCE_CLAIM) || 0) : 0) +
    (pmEnabled.CREDIT_CARD ? Math.max(0, Number(pmAmounts.CREDIT_CARD) || 0) : 0) +
    (pmEnabled.TRANSFER ? Math.max(0, Number(pmAmounts.TRANSFER) || 0) : 0);

  const submitPayMethods = async (printAfter: boolean) => {
    if (!activeInvoice) return;
    const rows: any[] = [];
    if (pmEnabled.CASH && Number(pmAmounts.CASH) > 0) {
      rows.push({ method: 'CASH', amount: String(Number(pmAmounts.CASH)), details: 'เงินสด' });
    }
    if (pmEnabled.INSURANCE_CLAIM && Number(pmAmounts.INSURANCE_CLAIM) > 0) {
      rows.push({
        method: 'INSURANCE_CLAIM',
        amount: String(Number(pmAmounts.INSURANCE_CLAIM)),
        details: 'เบิกประกันสังคม',
      });
    }
    if (pmEnabled.CREDIT_CARD && Number(pmAmounts.CREDIT_CARD) > 0) {
      rows.push({
        method: 'CREDIT_CARD',
        amount: String(Number(pmAmounts.CREDIT_CARD)),
        details: 'บัตรเครดิต',
      });
    }
    if (pmEnabled.TRANSFER && Number(pmAmounts.TRANSFER) > 0) {
      rows.push({
        method: 'TRANSFER',
        amount: String(Number(pmAmounts.TRANSFER)),
        details: 'โอนเงิน / PromptPay',
      });
    }

    if (rows.length === 0 || Math.abs(pmTotalEntered - payTargetAmount) > 0.01) {
      setPayError(
        `กรุณาระบุยอดชำระให้ตรงกับยอดชำระวันนี้ (${formatCurrency(payTargetAmount)})`
      );
      return;
    }

    setPayLoading(true);
    setPayError(null);
    try {
      const res = await fetch(`/api/invoices/${activeInvoice.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payments: rows,
          paymentDate: new Date(`${paymentDate}T12:00:00Z`).toISOString(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setIsPayMethodModalOpen(false);
      setActiveInvoice(null);
      await fetchBillingData();

      if (data?.receipt?.id) {
        window.location.href = `/billing/receipts/${data.receipt.id}`;
      }
    } catch (err: any) {
      setPayError(err.message || 'ไม่สามารถบันทึกการชำระเงินได้');
    } finally {
      setPayLoading(false);
    }
  };

  const executeProcessPayment = async () => {
    openPayMethodModal(totalBeingPaid);
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;

    if (totalBeingPaid <= 0) {
      setPayError('กรุณากรอกยอดชำระที่ถูกต้อง (มากกว่า 0 บาท)');
      return;
    }

    if (totalBeingPaid > activeInvoice.balanceDue + 0.01) {
      setPayError(
        `ยอดชำระรวม (${totalBeingPaid.toFixed(2)} บาท) เกินยอดค้างชำระ (${activeInvoice.balanceDue.toFixed(2)} บาท)`
      );
      return;
    }

    // Check deposit balance if DEPOSIT_USE is in split payments
    const depositRow = splitPayments.find((p) => p.method === 'DEPOSIT_USE');
    if (depositRow) {
      const depAmt = parseFloat(depositRow.amount) || 0;
      if (activeInvoice.patient.depositBalance < depAmt) {
        setPayError(
          `เงินมัดจำคนไข้ไม่เพียงพอ (มีคงเหลือ ${activeInvoice.patient.depositBalance.toFixed(2)} บาท, ต้องการหัก ${depAmt.toFixed(2)} บาท)`
        );
        return;
      }
    }

    if (remainingAfterThisPay > 0.01) {
      setPendingBalanceConfirm(remainingAfterThisPay);
      return;
    }

    await executeProcessPayment();
  };

  // Filter invoices
  const toLocalDateStr = (val?: string | Date | null) => {
    if (!val) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-CA');
  };

  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
    if (dateFilter) {
      const invDate = toLocalDateStr(inv.createdAt);
      const hasMatchingReceipt = Array.isArray(inv.receipts)
        ? inv.receipts.some((r: any) => toLocalDateStr(r.receiptDate) === dateFilter)
        : false;
      const hasMatchingPayment = Array.isArray(inv.payments)
        ? inv.payments.some((p: any) => toLocalDateStr(p.paymentDate) === dateFilter)
        : false;
      if (invDate !== dateFilter && !hasMatchingReceipt && !hasMatchingPayment) {
        return false;
      }
    }
    if (search) {
      const q = search.toLowerCase();
      const matchNo = inv.invoiceNo.toLowerCase().includes(q);
      const matchName = `${inv.patient.firstNameTh} ${inv.patient.lastNameTh}`.toLowerCase().includes(q);
      const matchDn = inv.patient.dn.toLowerCase().includes(q);
      return matchNo || matchName || matchDn;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-sky-600" />
            <span>การเงิน ออกบิล และใบเสร็จรับเงิน</span>
          </h1>
          <p className="text-xs text-slate-500">
            เปิดบิลจากคิวรอชำระ, รับชำระแยกหลายช่องทาง (เงินสด, โอน, บัตร, มัดจำ), และออกใบเสร็จ
          </p>
        </div>
      </div>

      {/* Waiting for Billing Queue Panel */}
      {waitingVisits.length > 0 && (
        <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></span>
              <h2 className="text-sm font-bold text-emerald-950">
                คนไข้รอชำระเงินหน้าเคาน์เตอร์ขณะนี้ ({waitingVisits.length} ท่าน)
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {waitingVisits.map((v) => (
              <div
                key={v.id}
                className="p-3 bg-white rounded-xl border border-emerald-200 shadow-sm flex items-center justify-between text-xs"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[10px]">
                      {v.queueNumber}
                    </span>
                    <strong className="text-slate-900 font-bold">
                      {v.patient.firstNameTh} {v.patient.lastNameTh}
                    </strong>
                    <LineStatusBadge connected={v.patient?.lineUserId} />
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {v.patient.dn} | แพทย์: {v.doctor.nickname}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    // Create invoice if not yet created, then open modal
                    const res = await fetch('/api/invoices', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ visitId: v.id }),
                    });
                    const data = await res.json();
                    if (data.invoice) openPaymentModal(data.invoice);
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-sm"
                >
                  เปิดบิลชำระ
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="ค้นหาเลขที่บิล, เลข DN หรือชื่อคนไข้..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex items-center gap-1.5 px-2.5 py-1 border border-slate-300 rounded-xl bg-white">
            <Calendar className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="text-xs text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              aria-label="เลือกวันที่ค้นหา"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="p-0.5 rounded text-slate-400 hover:text-rose-600"
                title="ล้างวันที่"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDateFilter(new Date().toLocaleDateString('en-CA'))}
            className="px-3 py-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
          >
            วันนี้
          </button>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
          >
            <option value="all">ทุกสถานะบิล</option>
            <option value="UNPAID">ยังไม่ชำระ</option>
            <option value="PARTIALLY_PAID">ค้างชำระบางส่วน</option>
            <option value="PAID">ชำระครบถ้วนแล้ว</option>
            <option value="VOID">ยกเลิกใบเสร็จแล้ว</option>
            <option value="CANCELLED">ยกเลิกค้างชำระแล้ว</option>
          </select>
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs divide-y divide-slate-200">
            <thead className="bg-slate-50 font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">เลขที่บิล</th>
                <th className="px-4 py-3">วันที่</th>
                <th className="px-4 py-3">คนไข้</th>
                <th className="px-4 py-3 text-right">ยอดรวม</th>
                <th className="px-4 py-3 text-right">ส่วนลด</th>
                <th className="px-4 py-3 text-right">ยอดสุทธิ</th>
                <th className="px-4 py-3 text-right">ชำระแล้ว</th>
                <th className="px-4 py-3 text-right">ยอดค้างชำระ</th>
                <th className="px-4 py-3 text-center">สถานะ</th>
                <th className="px-4 py-3 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    กำลังโหลดข้อมูลบิล...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 italic">
                    ไม่พบรายการใบแจ้งค่ารักษา
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-sky-700 whitespace-nowrap">
                      {inv.invoiceNo}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {formatThaiDate(inv.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900">
                          {inv.patient.firstNameTh} {inv.patient.lastNameTh}
                        </span>
                        <LineStatusBadge connected={inv.patient?.lineUserId} />
                      </div>
                      <div className="text-[10px] text-slate-400">{inv.patient.dn}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 whitespace-nowrap">
                      {formatCurrency(inv.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-rose-600 whitespace-nowrap">
                      {inv.totalDiscount > 0 ? `-${formatCurrency(inv.totalDiscount)}` : '0.00 ฿'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(inv.netAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-600 whitespace-nowrap">
                      {formatCurrency(inv.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-amber-700 whitespace-nowrap">
                      {formatCurrency(inv.balanceDue)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                          inv.status === 'VOID' || inv.status === 'CANCELLED'
                            ? 'bg-slate-200 text-slate-600 line-through'
                            : inv.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inv.status === 'PARTIALLY_PAID'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {inv.status === 'VOID'
                          ? 'ยกเลิกใบเสร็จแล้ว'
                          : inv.status === 'CANCELLED'
                          ? 'ยกเลิกค้างชำระแล้ว'
                          : inv.status === 'PAID'
                          ? 'ชำระครบแล้ว'
                          : inv.status === 'PARTIALLY_PAID'
                          ? 'ค้างชำระบางส่วน'
                          : 'ยังไม่ชำระ'}
                      </span>
                      {(inv.status === 'VOID' || inv.status === 'CANCELLED') && (
                        inv.voidInfo ? (
                          <div className="mt-1.5 text-left text-[10px] leading-snug bg-rose-50/80 border border-rose-200 rounded-lg px-2 py-1.5 text-rose-900 min-w-[175px] max-w-[240px] mx-auto whitespace-normal">
                            <div>
                              <span className="font-bold">ผู้ยกเลิก:</span> {inv.voidInfo.cancelledBy}
                            </div>
                            {inv.voidInfo.approvedBy && (
                              <div>
                                <span className="font-bold">อนุมัติโดย:</span> {inv.voidInfo.approvedBy}
                              </div>
                            )}
                            <div>
                              <span className="font-bold">เวลา:</span>{' '}
                              {formatThaiDateTime(inv.voidInfo.cancelledAt)}
                            </div>
                            <div>
                              <span className="font-bold">เหตุผล:</span> {inv.voidInfo.reason}
                            </div>
                          </div>
                        ) : (
                          <div className="mt-1 text-[10px] text-slate-400">
                            (ยังไม่มีบันทึกประวัติการยกเลิก)
                          </div>
                        )
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {inv.status !== 'PAID' && inv.status !== 'VOID' && inv.status !== 'CANCELLED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPaymentModal(inv)}
                            className={`px-3 py-1 text-white font-semibold rounded-lg shadow-sm text-[11px] ${
                              inv.balanceDue > 0
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-sky-600 hover:bg-sky-700'
                            }`}
                          >
                            {inv.balanceDue > 0 ? 'รับชำระเงิน' : 'ปิดบิล 0 บาท'}
                          </button>
                          {inv.balanceDue > 0 && (
                            <button
                              type="button"
                              onClick={() => handleSubmitClaim(inv)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold rounded-lg text-[11px]"
                              title="ส่งเบิกสิทธิ์ สปสช. / ประกันสังคม"
                            >
                              ส่งเคลม สปสช.
                            </button>
                          )}
                        </>
                      )}
                      {inv.receipts && inv.receipts.length > 0 && (
                        <Link
                          href={`/billing/receipts/${inv.receipts[0].id}`}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-[11px] inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" />
                          <span>ใบเสร็จ</span>
                        </Link>
                      )}
                      {canVoidBilling(currentUserRole) &&
                        inv.status !== 'VOID' &&
                        inv.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            disabled={voidingId === inv.id}
                            onClick={() => handleVoidInvoice(inv)}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold rounded-lg text-[11px]"
                          >
                            {inv.status === 'PAID' || (inv.receipts && inv.receipts.length > 0)
                              ? 'ยกเลิกใบเสร็จ'
                              : 'ยกเลิกค้างชำระ'}
                          </button>
                        )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Easy 1-Click Petty Cash & Daily Clinic Expense Box */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-600" />
              <span>บันทึกรายจ่ายย่อยประจำวัน (เงินสดย่อยหน้าเคาน์เตอร์ / Petty Cash)</span>
            </h3>
            <p className="text-xs text-slate-500">
              กดปุ่มลัดเพื่อบันทึกรายจ่ายหน้าร้านได้ทันที ช่วยให้ตอนนับเงินสดปิดกะตอนเย็นตรงเป๊ะ
            </p>
          </div>
          <div className="px-3.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-xs">
            <span className="text-rose-700 font-semibold">รวมรายจ่ายย่อยวันนี้: </span>
            <strong className="font-mono font-black text-rose-900 text-sm">
              {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}
            </strong>
          </div>
        </div>

        {/* 1-Click Expense Buttons */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-600">กดปุ่มลัดรายจ่ายที่ใช้บ่อย:</span>
          {[
            { title: '🛵 ค่าแมสเซนเจอร์ส่งแลป', cat: 'ขนส่ง/งานแลป', amt: 100 },
            { title: '💧 ซื้อน้ำดื่มรับรองคนไข้', cat: 'รับรองคนไข้', amt: 150 },
            { title: '🧻 ทิชชู่ / น้ำยาทำความสะอาด', cat: 'ของใช้คลินิก', amt: 120 },
            { title: '📦 ค่าส่งพัสดุไปรษณีย์', cat: 'ขนส่ง/งานแลป', amt: 60 },
          ].map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleQuickAddExpense(q.title, q.cat, q.amt)}
              className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-900 border border-amber-200 font-bold transition-all"
            >
              + {q.title} ({q.amt}฿)
            </button>
          ))}
        </div>

        <form onSubmit={handleManualAddExpense} className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            placeholder="ระบุรายการจ่ายอื่นๆ เช่น ค่าซ่อมหลอดไฟ..."
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 rounded-xl"
          />
          <input
            type="number"
            placeholder="จำนวนเงิน (บาท)"
            value={expAmount}
            onChange={(e) => setExpAmount(e.target.value)}
            className="w-36 px-3 py-1.5 border border-slate-300 rounded-xl font-mono font-bold"
          />
          <button
            type="submit"
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl"
          >
            + บันทึกรายจ่าย
          </button>
        </form>

        <div className="divide-y divide-slate-100 text-xs bg-slate-50 rounded-xl border border-slate-200 px-3">
          {expenses.map((ex) => (
            <div key={ex.id} className="py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-400">{ex.time} น.</span>
                <span className="font-semibold text-slate-800">{ex.title}</span>
                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-500">
                  {ex.category}
                </span>
              </div>
              <span className="font-mono font-bold text-rose-600">-{formatCurrency(ex.amount)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* NHSO / Social Security Claims Panel */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              🏥 ระบบเชื่อมต่อ & ติดตามเบิกสิทธิ์ สปสช. / ประกันสังคม / ประกันคู่สัญญา ({claims.length} รายการ)
            </h3>
            <p className="text-xs text-slate-500">
              ติดตามสถานะส่งเคลม, กระทบยอดเงินโอนชดเชยจาก สปสช./ประกันสังคม และส่วนต่าง
            </p>
          </div>
        </div>
        {claims.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-3">
            ยังไม่มีรายการส่งเคลมสิทธิ์ (กดปุ่ม &quot;ส่งเคลม สปสช.&quot; ที่ตารางบิลด้านบนเพื่อส่งเบิก)
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {claims.map((c) => (
              <div key={c.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-indigo-700">{c.invoice?.invoiceNo}</span>
                  <span className="ml-2 font-bold text-slate-800">
                    {c.invoice?.patient?.firstNameTh} {c.invoice?.patient?.lastNameTh}
                  </span>
                  <span className="ml-2 px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-bold">
                    {c.rightsType}
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    ยอดส่งเคลม: {formatCurrency(c.claimAmount)} • รับชดเชยแล้ว: {formatCurrency(c.receivedAmount)} • ส่วนต่าง: {formatCurrency(c.differenceAmount)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      c.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : c.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {c.status === 'APPROVED'
                      ? 'อนุมัติครบ'
                      : c.status === 'PARTIAL'
                      ? 'รับบางส่วน'
                      : c.status === 'REJECTED'
                      ? 'ถูกปฏิเสธ'
                      : 'รอผลเบิก'}
                  </span>
                  {c.status === 'SUBMITTED' && (
                    <button
                      type="button"
                      onClick={() => handleReconcileClaim(c.id, 'APPROVED', c.claimAmount)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                    >
                      ✓ ยืนยันรับเงินชดเชยครบ
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Multi-Channel Payment Modal */}
      {activeInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-3.5 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-extrabold">
                  ชำระเงิน • บิล {activeInvoice.invoiceNo}
                </h3>
                <p className="text-[11px] text-sky-100/85">
                  คนไข้: {formatPatientFullName(activeInvoice.patient)} ({activeInvoice.patient.dn})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveInvoice(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="ปิด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-0">
              {/* LEFT: Patient Info Sidebar */}
              <div className="md:col-span-3 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-4 flex flex-col items-center text-center gap-3 overflow-y-auto shrink-0">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-teal-600 to-sky-700 text-white flex items-center justify-center text-2xl font-black shadow-md">
                  {(activeInvoice.patient?.firstNameTh || activeInvoice.patient?.firstName || 'P').slice(0, 1)}
                </div>

                <div className="space-y-1 w-full">
                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                      {activeInvoice.patient?.dn}
                    </span>
                    <LineStatusBadge connected={activeInvoice.patient?.lineUserId} />
                  </div>
                  <div className="font-extrabold text-sm text-slate-900 leading-snug pt-0.5">
                    {formatPatientFullName(activeInvoice.patient)}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs text-slate-600">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span className="font-mono">{activeInvoice.patient?.phone || '-'}</span>
                  </div>
                </div>

                <div className="w-full space-y-2 text-left text-[11px]">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 space-y-0.5">
                    <div className="flex items-center gap-1 font-bold text-amber-800">
                      <HeartPulse className="w-3.5 h-3.5" />
                      <span>โรคประจำตัว</span>
                    </div>
                    <div className="text-amber-950 font-medium">
                      {activeInvoice.patient?.chronicDiseases || 'ไม่มีโรคประจำตัว'}
                    </div>
                  </div>

                  <div
                    className={`p-2.5 rounded-xl border space-y-0.5 ${
                      activeInvoice.patient?.drugAllergies
                        ? 'bg-rose-50 border-rose-300'
                        : 'bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1 font-bold ${
                        activeInvoice.patient?.drugAllergies ? 'text-rose-700' : 'text-emerald-800'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>แพ้ยา</span>
                    </div>
                    <div
                      className={`font-semibold ${
                        activeInvoice.patient?.drugAllergies ? 'text-rose-900' : 'text-emerald-900'
                      }`}
                    >
                      {activeInvoice.patient?.drugAllergies || 'ไม่มีประวัติแพ้ยา'}
                    </div>
                  </div>
                </div>

                <Link
                  href={`/patients/${activeInvoice.patient?.id}`}
                  target="_blank"
                  className="mt-auto w-full py-2 px-3 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <span>ประวัติคนไข้</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* RIGHT: Next Visit Banner + Payment Form */}
              <form onSubmit={handleProcessPayment} className="md:col-span-9 p-5 overflow-y-auto space-y-4">
                {/* Doctor's Next Visit Box */}
                {(() => {
                  const followUpText =
                    activeInvoice.visit?.medicalRecord?.followUpPlan?.trim() || '';
                  const docName =
                    nextAppointment?.doctor?.fullName ||
                    activeInvoice.visit?.doctor?.fullName ||
                    '-';
                  const hasNextInfo = Boolean(nextAppointment || followUpText);
                  let daysUntil: number | null = null;
                  if (nextAppointment?.appointmentDate) {
                    const diffMs =
                      new Date(nextAppointment.appointmentDate).setHours(0, 0, 0, 0) -
                      new Date().setHours(0, 0, 0, 0);
                    daysUntil = Math.max(0, Math.round(diffMs / 86400000));
                  }

                  return (
                    <div
                      className={`rounded-xl border p-4 space-y-2.5 text-xs ${
                        hasNextInfo
                          ? 'bg-sky-50/70 border-sky-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                          <Calendar className="w-4 h-4 text-sky-700" />
                          <span>แพทย์ต้องการให้นัดครั้งต่อไป (Next visit):</span>
                        </div>
                        {nextAppointment ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                            ✓ มีนัดหมายแล้ว
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            ยังไม่ได้ลงนัดหมาย
                          </span>
                        )}
                      </div>

                      {hasNextInfo ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 w-20 shrink-0">นัดกับแพทย์:</span>
                            <div className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800 truncate">
                              {docName}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 w-20 shrink-0">เพื่อรักษา:</span>
                            <div className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800 truncate">
                              {nextAppointment?.typeName || followUpText || '-'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 w-20 shrink-0">วันที่/เวลา:</span>
                            <div className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800">
                              {nextAppointment
                                ? `${formatThaiDate(nextAppointment.appointmentDate)} ${nextAppointment.startTime ? `เวลา ${nextAppointment.startTime} น.` : ''}`
                                : 'ยังไม่กำหนดวันนัด'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 w-20 shrink-0">นัดในอีก:</span>
                            <div className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-800">
                              {daysUntil !== null
                                ? `${daysUntil} วัน`
                                : followUpText
                                ? followUpText
                                : '-'}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="px-3 py-2.5 rounded-lg bg-white border border-dashed border-slate-300 text-slate-500 text-xs">
                          ไม่มีคำแนะนำนัดครั้งถัดไปจากแพทย์
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
                        <span className="text-[11px] text-slate-500">
                          *แนะนำให้สร้างนัดหมายครั้งต่อไปก่อนชำระเงิน
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsNextVisitModalOpen(true)}
                          className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs transition-colors"
                        >
                          {nextAppointment ? 'สร้างนัดหมายเพิ่ม' : 'สร้างนัดหมาย'}
                        </button>
                      </div>
                    </div>
                  );
                })()}

              {payError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{payError}</span>
                </div>
              )}

              {/* Itemized Treatment & Medication Breakdown */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-700">
                  <span>รายละเอียดรายการค่ารักษา / ยา</span>
                  <span>
                    {Array.isArray(activeInvoice.treatmentItems)
                      ? `${activeInvoice.treatmentItems.length} รายการ`
                      : '0 รายการ'}
                  </span>
                </div>
                {Array.isArray(activeInvoice.treatmentItems) && activeInvoice.treatmentItems.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 text-[10px] text-slate-500 font-bold">
                          <th className="py-2 px-3 w-8 text-center">#</th>
                          <th className="py-2 px-3">วันที่</th>
                          <th className="py-2 px-3">รายการ</th>
                          <th className="py-2 px-3">แพทย์</th>
                          <th className="py-2 px-3 text-right">ยอดสุทธิ (ยอดค้าง)</th>
                          <th className="py-2 px-3 text-right w-32">ชำระวันนี้</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeInvoice.treatmentItems.map((it: any, idx: number) => {
                          const rowKey = it.id || it.procedureName;
                          const itemNet = Number(it.netAmount ?? it.totalPrice ?? it.unitPrice ?? 0);
                          const currentPayVal =
                            itemPayAmounts[rowKey] !== undefined
                              ? itemPayAmounts[rowKey]
                              : String(itemNet);
                          return (
                            <tr key={rowKey || idx} className="hover:bg-sky-50/30">
                              <td className="py-2 px-3 text-center text-slate-400 font-mono">
                                {idx + 1}.
                              </td>
                              <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                {formatThaiDate(it.createdAt || activeInvoice.createdAt)}
                              </td>
                              <td className="py-2 px-3">
                                <div className="font-bold text-slate-900">
                                  {it.procedureName}
                                  {it.toothNumber ? (
                                    <span className="ml-1 text-[10px] font-semibold text-sky-700">
                                      (#{it.toothNumber})
                                    </span>
                                  ) : null}
                                </div>
                                {(Number(it.qty || 1) > 1 || Number(it.discountAmount || 0) > 0) && (
                                  <div className="text-[10px] text-slate-500">
                                    {Number(it.qty || 1) > 1
                                      ? `${it.qty} × ${formatCurrency(it.unitPrice)}`
                                      : ''}
                                    {Number(it.discountAmount || 0) > 0
                                      ? ` • ส่วนลด -${formatCurrency(it.discountAmount)}`
                                      : ''}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                {it.doctor?.nickname ||
                                  it.doctor?.fullName ||
                                  activeInvoice.visit?.doctor?.nickname ||
                                  activeInvoice.visit?.doctor?.fullName ||
                                  '-'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                                {formatCurrency(itemNet)}
                              </td>
                              <td className="py-2 px-3 text-right">
                                {activeInvoice.status === 'PAID' ? (
                                  <span className="font-mono font-bold text-emerald-700">
                                    {formatCurrency(itemNet)}
                                  </span>
                                ) : (
                                  <input
                                    type="number"
                                    min="0"
                                    max={itemNet}
                                    step="1"
                                    value={currentPayVal}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const nextMap = { ...itemPayAmounts, [rowKey]: val };
                                      setItemPayAmounts(nextMap);
                                      const sum = (activeInvoice.treatmentItems || []).reduce(
                                        (acc: number, row: any) => {
                                          const k = row.id || row.procedureName;
                                          const raw =
                                            nextMap[k] !== undefined
                                              ? nextMap[k]
                                              : String(
                                                  Number(row.netAmount ?? row.totalPrice ?? row.unitPrice ?? 0)
                                                );
                                          return acc + Math.max(0, Number(raw) || 0);
                                        },
                                        0
                                      );
                                      setSplitPayments((prev) => {
                                        if (prev.length === 0) {
                                          return [
                                            {
                                              method: 'TRANSFER',
                                              amount: String(sum),
                                              details: 'PromptPay / KBank',
                                            },
                                          ];
                                        }
                                        const updated = [...prev];
                                        updated[0] = { ...updated[0], amount: String(sum) };
                                        return updated;
                                      });
                                    }}
                                    className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold text-xs text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                                  />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-4 py-4 text-center text-xs text-slate-400 italic">
                    ไม่พบรายการหัตถการหรือยาในบิลนี้
                  </div>
                )}
              </div>

              {/* Clean & Clear Summary Totals */}
              {(() => {
                const payTodayFromItems = (activeInvoice.treatmentItems || []).reduce(
                  (acc: number, row: any) => {
                    const k = row.id || row.procedureName;
                    const fallback = Number(row.netAmount ?? row.totalPrice ?? row.unitPrice ?? 0);
                    const raw = itemPayAmounts[k] !== undefined ? itemPayAmounts[k] : String(fallback);
                    return acc + Math.max(0, Number(raw) || 0);
                  },
                  0
                );
                const hasItems =
                  Array.isArray(activeInvoice.treatmentItems) &&
                  activeInvoice.treatmentItems.length > 0;
                const effectivePayToday =
                  activeInvoice.status === 'PAID'
                    ? Number(activeInvoice.paidAmount || activeInvoice.netAmount || 0)
                    : hasItems
                    ? payTodayFromItems
                    : Number(activeInvoice.balanceDue || 0);
                const remainingBalance = Math.max(
                  0,
                  Number(activeInvoice.balanceDue || 0) - effectivePayToday
                );

                return (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="font-bold text-slate-700">ยอดชำระสุทธิ:</span>
                        {(Number(activeInvoice.totalDiscount || 0) > 0 ||
                          Number(activeInvoice.paidAmount || 0) > 0) && (
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            รวมค่ารักษา {formatCurrency(activeInvoice.totalAmount)}
                            {Number(activeInvoice.totalDiscount || 0) > 0
                              ? ` • ส่วนลด -${formatCurrency(activeInvoice.totalDiscount)}`
                              : ''}
                            {Number(activeInvoice.paidAmount || 0) > 0
                              ? ` • ชำระก่อนหน้า ${formatCurrency(activeInvoice.paidAmount)}`
                              : ''}
                          </div>
                        )}
                      </div>
                      <span className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-800 text-sm min-w-[130px] text-right">
                        {formatCurrency(activeInvoice.netAmount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="font-extrabold text-teal-900">ยอดชำระวันนี้:</span>
                      <span className="px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-300 font-mono font-black text-teal-900 text-sm min-w-[130px] text-right">
                        {formatCurrency(effectivePayToday)}
                      </span>
                    </div>

                    {activeInvoice.status !== 'PAID' && remainingBalance > 0 && (
                      <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200/80">
                        <span className="font-bold text-amber-800">คงเหลือค้างชำระ:</span>
                        <span className="font-mono font-bold text-amber-800">
                          {formatCurrency(remainingBalance)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {activeInvoice.status === 'PAID' ? (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2.5 font-semibold">
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-sm font-bold">บิลนี้ชำระเงินครบถ้วนแล้ว</p>
                      <p className="text-[11px] text-emerald-700 mt-0.5">
                        ไม่มียอดค้างชำระเพิ่มเติม สามารถดูหรือพิมพ์ใบเสร็จรับเงินได้ด้านล่าง
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                    {activeInvoice.receipts && activeInvoice.receipts.length > 0 && (
                      <Link
                        href={`/billing/receipts/${activeInvoice.receipts[0].id}`}
                        className="px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl inline-flex items-center gap-1.5 shadow-sm"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>ดู / พิมพ์ใบเสร็จ</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveInvoice(null)}
                      className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                    >
                      ปิดหน้าต่าง
                    </button>
                  </div>
                </div>
              ) : activeInvoice.balanceDue <= 0 ? (
                <div className="space-y-4">
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold">บิลนี้มียอดค้างชำระ 0.00 บาท (ยังไม่ได้ปิดบิล)</p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        อาจยังไม่มีรายการหัตถการที่มีค่าใช้จ่ายในคิวนี้ กดปุ่มด้านล่างเพื่อปิดบิลและจบคิวเป็นเสร็จสิ้น
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveInvoice(null)}
                      className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={payLoading}
                      onClick={async () => {
                        setPayLoading(true);
                        setPayError(null);
                        try {
                          const res = await fetch(`/api/invoices/${activeInvoice.id}/pay`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ closeZeroBalance: true }),
                          });
                          const data = await res.json();
                          if (!res.ok) throw new Error(data.error);
                          setActiveInvoice(null);
                          fetchBillingData();
                        } catch (err: any) {
                          setPayError(err.message || 'ไม่สามารถปิดบิลได้');
                        } finally {
                          setPayLoading(false);
                        }
                      }}
                      className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm"
                    >
                      {payLoading ? 'กำลังบันทึก...' : 'ยืนยันปิดบิล 0 บาท (เสร็จสิ้นคิว)'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
              {/* Available Deposit Alert */}
              {activeInvoice.patient.depositBalance > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs flex items-center justify-between text-amber-900">
                  <div className="flex items-center gap-2">
                    <Coins className="w-4 h-4 text-amber-600" />
                    <span>คนไข้มีเงินมัดจำคงเหลือในระบบ: <strong>{formatCurrency(activeInvoice.patient.depositBalance)}</strong></span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const maxUse = Math.min(activeInvoice.patient.depositBalance, activeInvoice.balanceDue);
                      setSplitPayments([
                        ...splitPayments,
                        { method: 'DEPOSIT_USE', amount: String(maxUse), details: 'หักเงินมัดจำ' },
                      ]);
                    }}
                    className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold"
                  >
                    + ใช้มัดจำนี้
                  </button>
                </div>
              )}

              {/* Date of Payment (Cash-basis actual date) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  วันที่รับเงินจริง (Cash-Basis Receipt Date)
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                {activeInvoice.visitId ? (
                  <Link
                    href={`/emr/${activeInvoice.visitId}`}
                    className="px-4 py-2 text-xs font-bold text-white bg-slate-600 hover:bg-slate-700 rounded-xl shadow-sm transition-colors"
                  >
                    &laquo; แก้ไขรายการรักษา
                  </Link>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveInvoice(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={payLoading}
                    className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-600/20"
                  >
                    {payLoading ? 'กำลังบันทึก...' : 'ยืนยันรับชำระ & ออกใบเสร็จ'}
                  </button>
                </div>
              </div>
                </>
              )}
              </form>
            </div>
          </div>

          <NextVisitModal
            isOpen={isNextVisitModalOpen}
            onClose={() => setIsNextVisitModalOpen(false)}
            visit={
              activeInvoice.visit
                ? { ...activeInvoice.visit, patient: activeInvoice.patient }
                : { patient: activeInvoice.patient, doctorId: activeInvoice.visit?.doctorId }
            }
            onConfirmAndSendToBilling={async (nv) => {
              setIsNextVisitModalOpen(false);
              try {
                if (nv.nextDate && nv.nextTime) {
                  await fetch('/api/appointments', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      patientId: activeInvoice.patient.id,
                      doctorId: nv.doctorId || activeInvoice.visit?.doctorId,
                      typeId: nv.typeId || undefined,
                      appointmentDate: nv.nextDate,
                      startTime: nv.nextTime,
                      durationMinutes: nv.durationMinutes || 30,
                      notes: [
                        nv.typeName ? `นัดเพื่อ: ${nv.typeName}` : '',
                        nv.counterNote || '',
                      ]
                        .filter(Boolean)
                        .join(' | '),
                    }),
                  });
                  await loadPatientNextAppointment(activeInvoice.patient.id);
                }
              } catch (e) {
                console.error('Create next visit from billing error:', e);
              }
            }}
          />

          {/* Partial Payment / Remaining Balance Confirmation Popup */}
          {pendingBalanceConfirm !== null && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-in fade-in">
              <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-7 text-center space-y-4">
                <div className="w-16 h-16 rounded-full border-4 border-amber-200 bg-amber-50 text-amber-500 flex items-center justify-center mx-auto text-3xl font-extrabold">
                  !
                </div>
                <div className="space-y-1">
                  <h4 className="text-xl font-extrabold text-slate-800">
                    มีรายการค้างชำระ {pendingBalanceConfirm.toLocaleString()} บาท
                  </h4>
                  <p className="text-xs text-slate-500 font-medium">
                    คุณต้องการดำเนินการชำระเงินต่อ
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setPendingBalanceConfirm(null)}
                    className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={payLoading}
                    onClick={executeProcessPayment}
                    className="px-7 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    ตกลง
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: ชำระด้วย (Payment Methods + บันทึก/พิมพ์ใบเสร็จ) */}
          {isPayMethodModalOpen && (
            <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-in fade-in">
              <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h4 className="text-base font-extrabold text-slate-900">ชำระด้วย</h4>
                  <button
                    type="button"
                    onClick={() => setIsPayMethodModalOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    aria-label="ปิด"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 space-y-3 text-xs">
                  {payError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{payError}</span>
                    </div>
                  )}

                  {/* Toggle Rows: เงินสด / ประกันสังคม / เครดิต / โอนเงิน / QR */}
                  {(
                    [
                      { key: 'CASH', label: 'เงินสด:' },
                      { key: 'INSURANCE_CLAIM', label: 'ประกันสังคม:' },
                      { key: 'CREDIT_CARD', label: 'เครดิต:' },
                      { key: 'TRANSFER', label: 'โอนเงิน / QR:' },
                    ] as const
                  ).map((row) => {
                    const isOn = pmEnabled[row.key];
                    const otherSum =
                      (row.key !== 'CASH' && pmEnabled.CASH ? Math.max(0, Number(pmAmounts.CASH) || 0) : 0) +
                      (row.key !== 'INSURANCE_CLAIM' && pmEnabled.INSURANCE_CLAIM
                        ? Math.max(0, Number(pmAmounts.INSURANCE_CLAIM) || 0)
                        : 0) +
                      (row.key !== 'CREDIT_CARD' && pmEnabled.CREDIT_CARD
                        ? Math.max(0, Number(pmAmounts.CREDIT_CARD) || 0)
                        : 0) +
                      (row.key !== 'TRANSFER' && pmEnabled.TRANSFER
                        ? Math.max(0, Number(pmAmounts.TRANSFER) || 0)
                        : 0);
                    const remainingForThis = Math.max(0, payTargetAmount - otherSum);

                    return (
                      <div key={row.key} className="space-y-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const nextOn = !isOn;
                              setPmEnabled((prev) => ({ ...prev, [row.key]: nextOn }));
                              setPmAmounts((prev) => ({
                                ...prev,
                                [row.key]: nextOn
                                  ? remainingForThis > 0
                                    ? String(remainingForThis)
                                    : ''
                                  : '',
                              }));
                            }}
                            className="shrink-0"
                            aria-label={`เปิด/ปิด ${row.label}`}
                          >
                            <span
                              className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                                isOn ? 'bg-teal-600 justify-end' : 'bg-slate-300 justify-start'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                            </span>
                          </button>
                          <span className="w-28 font-bold text-slate-800 shrink-0">{row.label}</span>
                          <div className="flex-1 flex rounded-xl overflow-hidden border border-slate-300">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              disabled={!isOn}
                              value={isOn ? pmAmounts[row.key] : ''}
                              onChange={(e) =>
                                setPmAmounts((prev) => ({ ...prev, [row.key]: e.target.value }))
                              }
                              placeholder={isOn ? '0' : ''}
                              className="w-full px-3 py-2 font-mono font-bold text-right text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none"
                            />
                            <span className="px-3 py-2 bg-slate-100 border-l border-slate-300 text-slate-600 font-semibold flex items-center">
                              บาท
                            </span>
                          </div>
                        </div>

                        {/* Show PromptPay QR Card automatically when TRANSFER is ON and amount > 0 */}
                        {row.key === 'TRANSFER' && isOn && Number(pmAmounts.TRANSFER || 0) > 0 && (
                          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-sky-900 to-teal-900 text-white flex items-center justify-between gap-3 shadow-md">
                            <div className="space-y-1 text-[11px] min-w-0">
                              <div className="inline-block px-2 py-0.5 rounded bg-white/15 text-[9px] font-extrabold tracking-wider">
                                THAI QR PROMPTPAY • พร้อมเพย์คลินิก
                              </div>
                              <div className="font-extrabold text-sm">
                                สแกน QR จำนวน {formatCurrency(Number(pmAmounts.TRANSFER || 0))}
                              </div>
                              <div className="text-[10px] text-sky-100/85">
                                บจก. คลินิกทันตกรรมหมอมิน หมอพรีม
                              </div>
                              <div className="text-[10px] text-emerald-300 font-semibold">
                                ✓ PromptPay ID: 0105567012345
                              </div>
                            </div>
                            <div className="bg-white p-2 rounded-xl text-center shrink-0">
                              <div className="w-16 h-16 grid grid-cols-5 grid-rows-5 gap-0.5">
                                {[
                                  1,1,1,0,1,
                                  1,0,1,1,0,
                                  1,1,0,1,1,
                                  0,1,1,0,1,
                                  1,0,1,1,1,
                                ].map((v, i) => (
                                  <div
                                    key={i}
                                    className={v ? (i === 12 ? 'bg-sky-600 rounded-xs' : 'bg-slate-900') : 'bg-transparent'}
                                  />
                                ))}
                              </div>
                              <div className="text-[9px] font-mono font-bold text-slate-800 mt-1">
                                {Number(pmAmounts.TRANSFER || 0).toLocaleString()} ฿
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Summary Totals */}
                  {(() => {
                    const isMatch = Math.abs(pmTotalEntered - payTargetAmount) <= 0.01;
                    return (
                      <div className="pt-3 space-y-2">
                        <div className="flex items-center justify-end gap-3">
                          <span className="font-bold text-slate-700">รวม:</span>
                          <div
                            className={`flex items-center rounded-xl overflow-hidden border w-44 ${
                              isMatch ? 'border-emerald-400 bg-emerald-50/40' : 'border-rose-400 bg-rose-50/30'
                            }`}
                          >
                            <input
                              type="text"
                              readOnly
                              value={pmTotalEntered.toLocaleString()}
                              className={`w-full px-3 py-2 font-mono font-bold text-right bg-transparent focus:outline-none ${
                                isMatch ? 'text-emerald-800' : 'text-rose-700'
                              }`}
                            />
                            {!isMatch && (
                              <span className="pr-2 text-rose-500 font-extrabold">!</span>
                            )}
                            <span className="px-3 py-2 bg-slate-100 border-l border-slate-200 text-slate-600 font-semibold">
                              บาท
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-3">
                          <span className="font-bold text-slate-700">ยอดชำระวันนี้:</span>
                          <div className="flex items-center rounded-xl overflow-hidden border border-slate-300 bg-slate-100 w-44">
                            <input
                              type="text"
                              readOnly
                              value={payTargetAmount.toLocaleString()}
                              className="w-full px-3 py-2 font-mono font-bold text-right text-slate-900 bg-transparent focus:outline-none"
                            />
                            <span className="px-3 py-2 bg-slate-200 border-l border-slate-300 text-slate-600 font-semibold">
                              บาท
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Footer Action Button: บันทึก & พิมพ์ใบเสร็จ */}
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={payLoading || Math.abs(pmTotalEntered - payTargetAmount) > 0.01}
                      onClick={() => submitPayMethods(true)}
                      className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-xs font-extrabold shadow-md disabled:opacity-40 transition-all flex items-center justify-center gap-2"
                    >
                      <Printer className="w-4 h-4" />
                      <span>{payLoading ? 'กำลังบันทึก...' : 'บันทึก & พิมพ์ใบเสร็จ'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {/* Manager Authorization Popup for Voiding Receipt / Invoice */}
      {voidTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-rose-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-rose-700 to-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-white/15">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">
                    ยืนยันการยกเลิกใบเสร็จ / บิล
                  </h3>
                  <p className="text-[11px] text-rose-100">
                    ต้องยืนยันรหัสผู้จัดการคลินิกเท่านั้น
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmVoidSubmit} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600">เลขที่บิล:</span>
                  <span className="font-mono font-bold text-rose-800">{voidTarget.invoiceNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">คนไข้:</span>
                  <span className="font-bold text-slate-900">
                    {voidTarget.patient?.firstNameTh} {voidTarget.patient?.lastNameTh} ({voidTarget.patient?.dn})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">ยอดเงินสุทธิ:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatCurrency(voidTarget.netAmount)}
                  </span>
                </div>
              </div>

              {voidError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{voidError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  สาเหตุการยกเลิก <span className="text-rose-600">*</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {['คิดเงินผิดยอด', 'ออกใบเสร็จซ้ำ', 'เปลี่ยนช่องทางชำระ', 'คนไข้ขอยกเลิกรายการ'].map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setVoidReason(preset)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                          voidReason === preset
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-rose-50'
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
                <textarea
                  rows={2}
                  required
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="ระบุสาเหตุการยกเลิกใบเสร็จอย่างชัดเจน..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-800">
                  รหัสผ่าน / PIN ผู้จัดการคลินิก <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showVoidPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={voidManagerPassword}
                    onChange={(e) => setVoidManagerPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านหรือ PIN ผู้จัดการคลินิก"
                    className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowVoidPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showVoidPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    title={showVoidPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  >
                    {showVoidPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-slate-500">
                  * ระบบจะตรวจสอบสิทธิ์กับบัญชีผู้จัดการคลินิก (ADMIN) และบันทึกชื่อผู้อนุมัติใน Audit Log
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setVoidTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  ปิด
                </button>
                <button
                  type="submit"
                  disabled={Boolean(voidingId)}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-sm disabled:opacity-50"
                >
                  {voidingId ? 'กำลังตรวจสอบ...' : 'ยืนยันยกเลิกใบเสร็จ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-slate-400">กำลังโหลดข้อมูลการเงิน...</div>}>
      <BillingContent />
    </Suspense>
  );
}
