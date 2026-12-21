'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X,
  Stethoscope,
  ShieldAlert,
  HeartPulse,
  Phone,
  CreditCard,
  ChevronDown,
  ChevronUp,
  Search,
  Pill,
  Smile,
  User,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { formatPatientFullName, formatCurrency } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';

interface CounterTreatmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  visit: any | null;
  doctors: any[];
  onRefresh: () => Promise<void> | void;
}

const QUICK_PROCEDURES = [
  { code: 'D10', name: 'ขูดหินปูนทั้งปากพร้อมขัดฟัน', price: 1200 },
  { code: 'D20', name: 'อุดฟันคอมโพสิต 1 ด้าน', price: 900 },
  { code: 'D21', name: 'อุดฟันคอมโพสิต 2 ด้าน', price: 1400 },
  { code: 'D30', name: 'ถอนฟันแท้ทั่วไป', price: 1000 },
  { code: 'D31', name: 'ผ่าฟันคุดระดับปานกลาง', price: 3500 },
  { code: 'D70', name: 'ปรับเครื่องมือจัดฟันรายเดือน', price: 1500 },
  { code: 'D40', name: 'รักษารากฟันหน้า', price: 4500 },
  { code: 'D50', name: 'ครอบฟัน Zirconia', price: 12000 },
];

const STANDARD_DRUGS = [
  { name: 'Amoxicillin 500mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ทานติดต่อกันจนหมด)' },
  { name: 'Ibuprofen 400mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหารทันที เช้า-กลางวัน-เย็น เมื่อปวดหรือบวม' },
  { name: 'Paracetamol 500mg', defaultDosage: 'รับประทานครั้งละ 1-2 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการปวด' },
  { name: 'Clindamycin 300mg (สำหรับผู้แพ้ Penicillin)', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น' },
  { name: 'Metronidazole 400mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น' },
  { name: 'Chlorhexidine Mouthwash 0.12%', defaultDosage: 'อมบ้วนปาก 15 มล. นาน 30 วินาที วันละ 2 ครั้ง เช้า-ก่อนนอน' },
];

function getAgeText(birthDate?: string | null): string {
  if (!birthDate) return '-';
  const bd = new Date(birthDate);
  if (Number.isNaN(bd.getTime())) return '-';
  const now = new Date();
  let years = now.getFullYear() - bd.getFullYear();
  const m = now.getMonth() - bd.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < bd.getDate())) years -= 1;
  return `${Math.max(0, years)} ปี`;
}

export default function CounterTreatmentModal({
  isOpen,
  onClose,
  visit,
  doctors,
  onRefresh,
}: CounterTreatmentModalProps) {
  const router = useRouter();
  const [visitData, setVisitData] = useState<any | null>(visit);
  const [openSection, setOpenSection] = useState<'TREATMENT' | 'ORTHO' | 'MEDICATION'>('TREATMENT');

  // Procedure state
  const [toothNumber, setToothNumber] = useState('');
  const [selectedSurfaces, setSelectedSurfaces] = useState<string[]>([]);
  const [treatmentDoneText, setTreatmentDoneText] = useState('');
  const [customProcName, setCustomProcName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customDiscount, setCustomDiscount] = useState('0');
  const [procLoading, setProcLoading] = useState(false);
  const [catalogProcedures, setCatalogProcedures] = useState(QUICK_PROCEDURES);

  // Ortho state
  const [orthoPackages, setOrthoPackages] = useState<any[]>([]);
  const [patientOrthoPackages, setPatientOrthoPackages] = useState<any[]>([]);
  const [selectedOrthoPkgId, setSelectedOrthoPkgId] = useState('');
  const [orthoPrice, setOrthoPrice] = useState('');
  const [orthoDownPayment, setOrthoDownPayment] = useState('5000');
  const [orthoInstallmentAmt, setOrthoInstallmentAmt] = useState('1500');
  const [orthoInstallmentCount, setOrthoInstallmentCount] = useState('24');
  const [orthoPaymentType, setOrthoPaymentType] = useState<'INSTALLMENT' | 'ONE_TIME'>('INSTALLMENT');
  const [showOrthoPkgDetail, setShowOrthoPkgDetail] = useState(false);
  const [orthoNotes, setOrthoNotes] = useState('');
  const [orthoLoading, setOrthoLoading] = useState(false);

  // Drug state
  const [drugName, setDrugName] = useState('Amoxicillin 500mg');
  const [drugQty, setDrugQty] = useState('10');
  const [dosageInstructions, setDosageInstructions] = useState(STANDARD_DRUGS[0].defaultDosage);
  const [drugOptions, setDrugOptions] = useState(STANDARD_DRUGS);
  const [isDrugOpen, setIsDrugOpen] = useState(false);
  const drugRef = useRef<HTMLDivElement | null>(null);
  const [prescLoading, setPrescLoading] = useState(false);

  // General state
  const [noteInput, setNoteInput] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sendingBilling, setSendingBilling] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const reloadVisitDetail = async (id: string) => {
    try {
      const res = await fetch(`/api/visits/${id}/emr`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.visit) setVisitData(data.visit);
        if (data?.medicalRecord?.treatmentDescription && !treatmentDoneText) {
          setTreatmentDoneText(data.medicalRecord.treatmentDescription);
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (!isOpen || !visit) return;
    setVisitData(visit);
    setSelectedDoctorId(visit.doctorId || doctors[0]?.id || '');
    setErrorMsg(null);
    reloadVisitDetail(visit.id);

    fetch('/api/procedures?activeOnly=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.procedures) && d.procedures.length > 0) {
          setCatalogProcedures(
            d.procedures.map((p: any) => ({
              code: p.code,
              name: p.nameTh,
              price: Number(p.defaultPrice) || 0,
            }))
          );
        }
      })
      .catch(() => {});

    fetch('/api/ortho/packages', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.packages?.length) {
          setOrthoPackages(d.packages);
          const first = d.packages[0];
          setSelectedOrthoPkgId(first.id);
          setOrthoPrice(String(first.totalAmount));
          setOrthoDownPayment(String(first.downPayment));
          setOrthoInstallmentAmt(String(first.installmentAmount));
          setOrthoInstallmentCount(String(first.installmentCount || 24));
          setOrthoPaymentType(first.paymentType === 'ONE_TIME' ? 'ONE_TIME' : 'INSTALLMENT');
        }
      })
      .catch(() => {});

    if (visit.patientId) {
      fetch(`/api/ortho/patient-packages?patientId=${visit.patientId}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.patientPackages) setPatientOrthoPackages(d.patientPackages);
        })
        .catch(() => {});
    }

    fetch('/api/inventory/items?category=MEDICINE', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.items?.length) {
          const merged = [...STANDARD_DRUGS];
          for (const item of d.items) {
            if (!merged.some((m) => m.name.toLowerCase() === item.name.toLowerCase())) {
              merged.push({ name: item.name, defaultDosage: item.notes || 'รับประทานตามแพทย์สั่ง' });
            }
          }
          setDrugOptions(merged);
        }
      })
      .catch(() => {});
  }, [isOpen, visit?.id]);

  useEffect(() => {
    if (!isDrugOpen) return;
    const handler = (e: MouseEvent) => {
      if (drugRef.current && !drugRef.current.contains(e.target as Node)) setIsDrugOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isDrugOpen]);

  if (!isOpen || !visitData) return null;

  const patient = visitData.patient || {};
  const treatmentItems = visitData.treatmentItems || [];
  const prescriptionItems = visitData.prescriptionItems || [];
  const activeDoctor =
    doctors.find((d) => d.id === selectedDoctorId) || visitData.doctor || doctors[0];
  const hasAllergy =
    patient.drugAllergies && patient.drugAllergies !== 'ไม่มีประวัติแพ้ยา';
  const hasChronic =
    patient.chronicDiseases && patient.chronicDiseases !== 'ไม่มีโรคประจำตัว';
  const totalAmount = treatmentItems.reduce(
    (s: number, i: any) => s + Number(i.netAmount || i.unitPrice || 0),
    0
  );

  const toggleSurface = (surface: string) => {
    setSelectedSurfaces((prev) =>
      prev.includes(surface) ? prev.filter((s) => s !== surface) : [...prev, surface]
    );
  };

  const handleAddProcedure = async (code: string, name: string, price: number, discount = 0) => {
    if (!name.trim() || price <= 0) return;
    setProcLoading(true);
    setErrorMsg(null);
    try {
      const surfaceStr = selectedSurfaces.join('');
      const toothWithSurface = toothNumber.trim()
        ? surfaceStr
          ? `${toothNumber.trim()} (${surfaceStr})`
          : toothNumber.trim()
        : surfaceStr
        ? `ด้าน ${surfaceStr}`
        : null;

      const res = await fetch(`/api/visits/${visitData.id}/treatment-items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procedureCode: code,
          procedureName: name.trim(),
          toothNumber: toothWithSurface,
          unitPrice: price,
          discountAmount: discount,
          qty: 1,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'ไม่สามารถเพิ่มรายการได้');
      }
      setToothNumber('');
      setSelectedSurfaces([]);
      setCustomProcName('');
      setCustomPrice('');
      setCustomDiscount('0');
      await reloadVisitDetail(visitData.id);
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาดในการเพิ่มรายการ');
    } finally {
      setProcLoading(false);
    }
  };

  const handleDeleteProcedure = async (itemId: string) => {
    setProcLoading(true);
    try {
      const res = await fetch(
        `/api/visits/${visitData.id}/treatment-items?itemId=${encodeURIComponent(itemId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        await reloadVisitDetail(visitData.id);
        await onRefresh();
      }
    } finally {
      setProcLoading(false);
    }
  };

  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drugName.trim()) return;
    setPrescLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/visits/${visitData.id}/prescription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drugName: drugName.trim(),
          quantity: Number(drugQty) || 1,
          dosageInstructions: dosageInstructions.trim() || 'รับประทานตามแพทย์สั่ง',
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'ไม่สามารถสั่งยาได้');
      }
      await reloadVisitDetail(visitData.id);
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาดในการสั่งยา');
    } finally {
      setPrescLoading(false);
    }
  };

  const handleGoToPayment = async () => {
    setSendingBilling(true);
    setErrorMsg(null);
    try {
      if (treatmentDoneText.trim()) {
        const mr = visitData.medicalRecord || {};
        await fetch(`/api/visits/${visitData.id}/emr`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chiefComplaint: mr.chiefComplaint || 'ตรวจและรักษาทางทันตกรรม',
            physicalExam: mr.physicalExam || 'ตรวจช่องปากทั่วไปเรียบร้อย',
            diagnosis: mr.diagnosis || 'ตรวจรักษาตามอาการ',
            treatmentDescription: treatmentDoneText.trim(),
            advice: mr.advice || '',
            followUpPlan: mr.followUpPlan || '',
            signNow: false,
          }),
        });
      }
      if (noteInput.trim()) {
        const prevNote = visitData.notes ? `${visitData.notes}\n` : '';
        await fetch(`/api/queue/${visitData.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doctorId: selectedDoctorId || visitData.doctorId,
            notes: `${prevNote}[โน้ตเคาน์เตอร์: ${noteInput.trim()}]`.trim(),
          }),
        });
      }
      await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitId: visitData.id }),
      });
      await fetch(`/api/queue/${visitData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'WAITING_PAYMENT' }),
      });
      await onRefresh();
      onClose();
      router.push(`/billing?visitId=${visitData.id}`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'ไม่สามารถส่งไปหน้าชำระเงินได้');
    } finally {
      setSendingBilling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2 sm:p-4 overscroll-contain animate-in fade-in duration-150">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl overflow-hidden flex flex-col max-h-[92vh] overscroll-contain">
        {/* Header */}
        <div className="px-6 py-3.5 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold">บันทึกการรักษา (โดยเคาน์เตอร์)</h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                  คิว #{visitData.queueNumber}
                </span>
              </div>
              <p className="text-[11px] text-sky-200/90">
                บันทึกรายการรักษา แพ็กเกจจัดฟัน สั่งยา และส่งไปหน้าชำระเงินได้ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 3-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* LEFT: Patient Info Card (3 Cols) */}
          <div className="md:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3 overflow-y-auto overscroll-contain">
            <div className="flex flex-col items-center text-center gap-2 pb-3 border-b border-slate-100">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-600 text-white flex items-center justify-center font-black text-2xl shadow-sm">
                {(patient.firstNameTh || 'ค').slice(0, 1)}
              </div>
              <div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 font-mono text-[10px] font-bold">
                    {patient.dn || '-'}
                  </span>
                  <LineStatusBadge connected={patient.lineUserId} />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                  {formatPatientFullName({ ...patient, title: patient.title || 'คุณ' })}
                </h3>
                <p className="text-[11px] text-slate-500">อายุ: {getAgeText(patient.birthDate)}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-700">
                <Phone className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>{patient.phone || '-'}</span>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-0.5">
                  ทันตแพทย์ผู้รักษา
                </label>
                <select
                  value={selectedDoctorId}
                  onChange={async (e) => {
                    const docId = e.target.value;
                    setSelectedDoctorId(docId);
                    await fetch(`/api/queue/${visitData.id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ doctorId: docId }),
                    });
                    await onRefresh();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} {d.nickname ? `(${d.nickname})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div
                className={`p-2 rounded-xl border flex items-start gap-1.5 ${
                  hasChronic
                    ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>โรคประจำตัว: {patient.chronicDiseases || 'ไม่มี'}</span>
              </div>
              <div
                className={`p-2 rounded-xl border flex items-start gap-1.5 ${
                  hasAllergy
                    ? 'bg-rose-50 border-rose-300 text-rose-900 font-bold'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                <span>แพ้ยา: {patient.drugAllergies || 'ไม่มีประวัติแพ้ยา'}</span>
              </div>
            </div>

            <Link
              href={`/patients/${patient.id}`}
              className="mt-auto w-full py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              <span>ประวัติคนไข้</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {/* CENTER: Accordion Treatment / Ortho / Medication (6 Cols) */}
          <div className="md:col-span-6 space-y-3 overflow-y-auto overscroll-contain pr-0.5">
            {/* Section 1: การรักษา */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() =>
                  setOpenSection((prev) => (prev === 'TREATMENT' ? 'TREATMENT' : 'TREATMENT'))
                }
                className="w-full px-4 py-3 bg-gradient-to-r from-sky-50 to-teal-50/70 border-b border-slate-100 flex items-center justify-between text-xs font-extrabold text-sky-950"
              >
                <span className="flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-sky-600" />
                  <span>1. การรักษา &amp; หัตถการ</span>
                </span>
                {openSection === 'TREATMENT' ? (
                  <ChevronUp className="w-4 h-4 text-sky-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSection === 'TREATMENT' && (
                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-700 shrink-0">ซี่ฟัน (ถ้ามี):</span>
                      <input
                        type="text"
                        value={toothNumber}
                        onChange={(e) => setToothNumber(e.target.value)}
                        placeholder="เช่น 16, 36, 48"
                        className="w-24 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono text-center"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-slate-700 shrink-0">ด้านฟันที่เกี่ยวข้อง:</span>
                      {['M', 'O', 'D', 'B', 'L'].map((surf) => {
                        const active = selectedSurfaces.includes(surf);
                        return (
                          <button
                            key={surf}
                            type="button"
                            onClick={() => toggleSurface(surf)}
                            className={`w-7 h-7 rounded-lg text-xs font-extrabold border transition-all ${
                              active
                                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                : 'bg-white text-slate-600 border-slate-300 hover:border-sky-400'
                            }`}
                          >
                            {surf}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      หัตถการที่ทำในวันนี้ (Treatment Done)
                    </label>
                    <textarea
                      rows={2}
                      value={treatmentDoneText}
                      onChange={(e) => setTreatmentDoneText(e.target.value)}
                      placeholder="บันทึกรายละเอียดหัตถการที่ทำในวันนี้ (ถ้ามี)..."
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {catalogProcedures.map((proc) => (
                      <button
                        key={proc.code}
                        type="button"
                        disabled={procLoading}
                        onClick={() => handleAddProcedure(proc.code, proc.name, proc.price)}
                        className="p-2.5 rounded-xl border border-sky-200 bg-sky-50/50 hover:bg-sky-600 hover:text-white text-slate-800 text-left transition-all"
                      >
                        <div className="text-[11px] font-bold leading-snug">+ {proc.name}</div>
                        <div className="text-[11px] font-mono font-black mt-0.5 opacity-80">
                          {proc.price.toLocaleString()} บาท
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-12 gap-2 text-xs">
                    <input
                      type="text"
                      value={customProcName}
                      onChange={(e) => setCustomProcName(e.target.value)}
                      placeholder="ระบุหัตถการเอง..."
                      className="col-span-6 px-2.5 py-1.5 rounded-xl border border-slate-300"
                    />
                    <input
                      type="number"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder="ราคา"
                      className="col-span-3 px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono"
                    />
                    <button
                      type="button"
                      disabled={procLoading || !customProcName.trim() || !customPrice}
                      onClick={() =>
                        handleAddProcedure(
                          'CUSTOM',
                          customProcName,
                          Number(customPrice),
                          Number(customDiscount || 0)
                        )
                      }
                      className="col-span-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold disabled:opacity-40"
                    >
                      + เพิ่ม
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: แพ็กเกจจัดฟัน */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() =>
                  setOpenSection((prev) => (prev === 'ORTHO' ? 'TREATMENT' : 'ORTHO'))
                }
                className="w-full px-4 py-3 bg-gradient-to-r from-sky-50 to-teal-50/70 border-b border-slate-100 flex items-center justify-between text-xs font-extrabold text-sky-950"
              >
                <span className="flex items-center gap-2">
                  <Smile className="w-4 h-4 text-teal-600" />
                  <span>2. แพ็กเกจจัดฟัน</span>
                  {patientOrthoPackages.some((p) => p.status === 'ACTIVE') && (
                    <span className="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[9px] font-bold">
                      มีคอร์สอยู่
                    </span>
                  )}
                </span>
                {openSection === 'ORTHO' ? (
                  <ChevronUp className="w-4 h-4 text-teal-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSection === 'ORTHO' && (
                <div className="p-4 space-y-3 text-xs">
                  {patientOrthoPackages
                    .filter((p) => p.status === 'ACTIVE')
                    .map((pkg) => (
                      <div
                        key={pkg.id}
                        className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-extrabold text-teal-950">{pkg.packageName}</div>
                          <div className="text-[11px] text-teal-800">
                            คงเหลือ {formatCurrency(pkg.balanceDue)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={procLoading}
                          onClick={() =>
                            handleAddProcedure(
                              'D70',
                              `ค่างวดจัดฟัน (${pkg.packageName})`,
                              Number(orthoInstallmentAmt || 1500)
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shrink-0"
                        >
                          + คิดค่างวด
                        </button>
                      </div>
                    ))}

                  <div className="space-y-3">
                    {/* Package Selector + Detail Toggle */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-slate-700">เลือกแพ็คเกจจัดฟัน</label>
                        <button
                          type="button"
                          onClick={() => setShowOrthoPkgDetail((prev) => !prev)}
                          className="text-[11px] font-bold text-teal-700 hover:text-teal-900 underline underline-offset-2"
                        >
                          {showOrthoPkgDetail ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียดแพ็คเกจ'}
                        </button>
                      </div>
                      <select
                        value={selectedOrthoPkgId}
                        onChange={(e) => {
                          setSelectedOrthoPkgId(e.target.value);
                          const f = orthoPackages.find((p) => p.id === e.target.value);
                          if (f) {
                            setOrthoPrice(String(f.totalAmount));
                            setOrthoDownPayment(String(f.downPayment));
                            setOrthoInstallmentAmt(String(f.installmentAmount));
                            setOrthoInstallmentCount(String(f.installmentCount || 24));
                            setOrthoPaymentType(
                              f.paymentType === 'ONE_TIME' ? 'ONE_TIME' : 'INSTALLMENT'
                            );
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                      >
                        {orthoPackages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({Number(p.totalAmount).toLocaleString()} บาท
                            {p.paymentType === 'ONE_TIME' ? ' • จ่ายทีเดียว' : ' • ผ่อนได้'})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Expandable Package Details Panel */}
                    {showOrthoPkgDetail && (() => {
                      const selPkg = orthoPackages.find((p) => p.id === selectedOrthoPkgId);
                      if (!selPkg) return null;
                      const selDocDf =
                        selectedDoctorId &&
                        selPkg.doctorDfOverrides &&
                        selPkg.doctorDfOverrides[selectedDoctorId] !== undefined
                          ? selPkg.doctorDfOverrides[selectedDoctorId]
                          : selPkg.defaultDfPercent ?? 50;
                      const isCustomDf =
                        selectedDoctorId &&
                        selPkg.doctorDfOverrides &&
                        selPkg.doctorDfOverrides[selectedDoctorId] !== undefined;
                      return (
                        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 space-y-2 text-[11px]">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-extrabold text-teal-950">{selPkg.name}</div>
                              <div className="text-slate-600">
                                {selPkg.description || 'แพ็กเกจจัดฟันมาตรฐานคลินิก'}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-teal-800 font-bold shrink-0">
                              DF {selDocDf}%{isCustomDf ? ' (เฉพาะท่าน)' : ''}
                            </span>
                          </div>

                          {Array.isArray(selPkg.items) && selPkg.items.length > 0 && (
                            <div className="rounded-lg bg-white border border-teal-100 divide-y divide-slate-100">
                              {selPkg.items.map((it: any, idx: number) => (
                                <div
                                  key={idx}
                                  className="px-2.5 py-1.5 flex items-center justify-between gap-2"
                                >
                                  <span className="text-slate-700 font-medium">
                                    {idx + 1}. {it.nameTh}
                                    {it.nameEn ? (
                                      <span className="text-slate-400"> ({it.nameEn})</span>
                                    ) : null}
                                  </span>
                                  <span className="font-mono font-bold text-slate-900 shrink-0">
                                    {Number(it.price || 0).toLocaleString()} ฿
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-teal-900 font-semibold">
                            <span>
                              ราคารวมมาตรฐาน: {formatCurrency(selPkg.totalAmount)}
                            </span>
                            <span>
                              {selPkg.paymentType === 'ONE_TIME'
                                ? 'รูปแบบตั้งต้น: จ่ายทีเดียว'
                                : `รูปแบบตั้งต้น: ดาวน์ ${formatCurrency(selPkg.downPayment)} • ${selPkg.installmentCount} งวด x ${formatCurrency(selPkg.installmentAmount)}`}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Doctor selector inside Ortho section */}
                    {(() => {
                      const selPkg = orthoPackages.find((p) => p.id === selectedOrthoPkgId);
                      const docDf =
                        selPkg &&
                        selectedDoctorId &&
                        selPkg.doctorDfOverrides &&
                        selPkg.doctorDfOverrides[selectedDoctorId] !== undefined
                          ? selPkg.doctorDfOverrides[selectedDoctorId]
                          : selPkg?.defaultDfPercent ?? 50;
                      const isCustomDf =
                        selPkg &&
                        selectedDoctorId &&
                        selPkg.doctorDfOverrides &&
                        selPkg.doctorDfOverrides[selectedDoctorId] !== undefined;
                      return (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700">
                              ทันตแพทย์ผู้รักษา (จัดฟัน)
                            </label>
                            <span className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
                              DF แพทย์ท่านนี้: {docDf}%{isCustomDf ? ' (เฉพาะท่าน)' : ''}
                            </span>
                          </div>
                          <select
                            value={selectedDoctorId}
                            onChange={(e) => setSelectedDoctorId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-xs"
                          >
                            {doctors.map((d: any) => (
                              <option key={d.id} value={d.id}>
                                {d.fullName} {d.nickname ? `(${d.nickname})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })()}

                    {/* Payment Mode Toggle */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-700 block">
                        รูปแบบการชำระเงิน
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setOrthoPaymentType('ONE_TIME')}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                            orthoPaymentType === 'ONE_TIME'
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          จ่ายทีเดียว (เต็มจำนวน)
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrthoPaymentType('INSTALLMENT')}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                            orthoPaymentType === 'INSTALLMENT'
                              ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          จ่ายผ่อน (แบ่งรายงวด)
                        </button>
                      </div>
                    </div>

                    {orthoPaymentType === 'INSTALLMENT' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-500">ราคาแพ็กเกจ</label>
                          <input
                            type="number"
                            value={orthoPrice}
                            onChange={(e) => setOrthoPrice(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">เงินดาวน์</label>
                          <input
                            type="number"
                            value={orthoDownPayment}
                            onChange={(e) => setOrthoDownPayment(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">จำนวนงวด</label>
                          <input
                            type="number"
                            value={orthoInstallmentCount}
                            onChange={(e) => setOrthoInstallmentCount(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500">ผ่อนงวดละ</label>
                          <input
                            type="number"
                            value={orthoInstallmentAmt}
                            onChange={(e) => setOrthoInstallmentAmt(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono font-bold"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-emerald-800">
                          ยอดชำระเต็มจำนวนวันนี้
                        </span>
                        <input
                          type="number"
                          value={orthoPrice}
                          onChange={(e) => setOrthoPrice(e.target.value)}
                          className="w-32 px-2.5 py-1 rounded-lg border border-emerald-300 bg-white font-mono font-bold text-right text-emerald-900"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={orthoNotes}
                      onChange={(e) => setOrthoNotes(e.target.value)}
                      placeholder="โน้ตแพ็กเกจจัดฟัน (เช่น ติดเครื่องมือบนก่อน, แบ่งจ่ายดาวน์)..."
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                    />
                    <button
                      type="button"
                      disabled={orthoLoading || !selectedOrthoPkgId}
                      onClick={async () => {
                        setOrthoLoading(true);
                        try {
                          const totalNum = Number(orthoPrice || 0);
                          const chargeToday =
                            orthoPaymentType === 'ONE_TIME'
                              ? totalNum
                              : Number(orthoDownPayment || 0);
                          const selectedDoc = doctors.find((d: any) => d.id === selectedDoctorId);
                          const docLabel = selectedDoc?.nickname || selectedDoc?.fullName || '';
                          const selPkg = orthoPackages.find((p) => p.id === selectedOrthoPkgId);
                          const res = await fetch('/api/ortho/patient-packages', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              patientId: patient.id,
                              packageId: selectedOrthoPkgId,
                              customTotalAmount: totalNum,
                              customDownPayment: chargeToday,
                              customInstallmentCount:
                                orthoPaymentType === 'ONE_TIME'
                                  ? 1
                                  : Number(orthoInstallmentCount || 24),
                              customInstallmentAmount:
                                orthoPaymentType === 'ONE_TIME'
                                  ? 0
                                  : Number(orthoInstallmentAmt || 0),
                              notes: [
                                orthoPaymentType === 'ONE_TIME'
                                  ? 'ชำระทีเดียวเต็มจำนวน'
                                  : `ผ่อนชำระ ${orthoInstallmentCount} งวด x ${Number(orthoInstallmentAmt || 0).toLocaleString()} บาท`,
                                docLabel ? `แพทย์: ${docLabel}` : '',
                                orthoNotes.trim(),
                              ]
                                .filter(Boolean)
                                .join(' | '),
                            }),
                          });
                          if (res.ok && chargeToday > 0) {
                            await handleAddProcedure(
                              'D70',
                              orthoPaymentType === 'ONE_TIME'
                                ? `แพ็กเกจจัดฟัน ${selPkg?.name || ''} (จ่ายทีเดียว)${docLabel ? ` - ${docLabel}` : ''}`
                                : `เงินดาวน์จัดฟัน ${selPkg?.name || ''}${docLabel ? ` - ${docLabel}` : ''}`,
                              chargeToday
                            );
                          }
                        } finally {
                          setOrthoLoading(false);
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-white font-bold shadow-sm transition-all"
                    >
                      {orthoLoading
                        ? 'กำลังเริ่มแพ็กเกจ...'
                        : orthoPaymentType === 'ONE_TIME'
                        ? `✓ เริ่มแพ็กเกจ & เพิ่มยอดเต็มจำนวน (${Number(orthoPrice || 0).toLocaleString()} ฿) เข้าบิล`
                        : `✓ เริ่มแพ็กเกจ & เพิ่มเงินดาวน์ (${Number(orthoDownPayment || 0).toLocaleString()} ฿) เข้าบิล`}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: ยา และสินค้า */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() =>
                  setOpenSection((prev) => (prev === 'MEDICATION' ? 'TREATMENT' : 'MEDICATION'))
                }
                className="w-full px-4 py-3 bg-gradient-to-r from-sky-50 to-teal-50/70 border-b border-slate-100 flex items-center justify-between text-xs font-extrabold text-sky-950"
              >
                <span className="flex items-center gap-2">
                  <Pill className="w-4 h-4 text-emerald-600" />
                  <span>3. ยา และสินค้า</span>
                  {prescriptionItems.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                      {prescriptionItems.length}
                    </span>
                  )}
                </span>
                {openSection === 'MEDICATION' ? (
                  <ChevronUp className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSection === 'MEDICATION' && (
                <form onSubmit={handleAddPrescription} className="p-4 space-y-2.5 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2 relative" ref={drugRef}>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={drugName}
                          onFocus={() => setIsDrugOpen(true)}
                          onChange={(e) => {
                            setDrugName(e.target.value);
                            setIsDrugOpen(true);
                          }}
                          placeholder="พิมพ์ค้นหายา..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300"
                        />
                      </div>
                      {isDrugOpen && (
                        <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-40 overflow-y-auto divide-y divide-slate-100">
                          {drugOptions
                            .filter((d) =>
                              d.name.toLowerCase().includes(drugName.trim().toLowerCase())
                            )
                            .map((d) => (
                              <button
                                key={d.name}
                                type="button"
                                onClick={() => {
                                  setDrugName(d.name);
                                  setDosageInstructions(d.defaultDosage);
                                  setIsDrugOpen(false);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-emerald-50"
                              >
                                {d.name}
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                    <input
                      type="number"
                      value={drugQty}
                      onChange={(e) => setDrugQty(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono text-center"
                    />
                  </div>
                  <input
                    type="text"
                    value={dosageInstructions}
                    onChange={(e) => setDosageInstructions(e.target.value)}
                    placeholder="วิธีรับประทาน..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                  />
                  <button
                    type="submit"
                    disabled={prescLoading}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    {prescLoading ? 'กำลังเพิ่มยา...' : '+ เพิ่มรายการยาเข้าบิล'}
                  </button>
                </form>
              )}
            </div>

            {/* Quick Note for Counter */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700">
                โน้ตเพิ่มเติม (บันทึกโดยเคาน์เตอร์)
              </label>
              <textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="บันทึกหมายเหตุเพิ่มเติมสำหรับเคสนี้..."
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* RIGHT: Summary Table & Go to Payment Button (3 Cols) */}
          <div className="md:col-span-3 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-gradient-to-r from-sky-900 to-teal-900 text-white flex items-center justify-between text-xs font-extrabold shrink-0">
              <span>รายการวันนี้</span>
              <span>ราคา • แพทย์</span>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-100 px-3 py-2">
              {treatmentItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 italic">
                  ยังไม่มีรายการค่ารักษาวันนี้
                </div>
              ) : (
                treatmentItems.map((item: any) => (
                  <div key={item.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 leading-snug">
                        {item.procedureName}
                        {item.toothNumber ? ` (#${item.toothNumber})` : ''}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {activeDoctor?.nickname || activeDoctor?.fullName || '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono font-bold text-slate-900">
                        {Number(item.netAmount || item.unitPrice).toLocaleString()} ฿
                      </span>
                      <button
                        type="button"
                        disabled={procLoading}
                        onClick={() => handleDeleteProcedure(item.id)}
                        className="p-0.5 rounded text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-3 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600">ยอดรวมทั้งหมด</span>
                <span className="text-base font-black font-mono text-emerald-700">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
              <button
                type="button"
                disabled={sendingBilling}
                onClick={handleGoToPayment}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-white text-xs font-extrabold shadow-md shadow-sky-600/20 flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
              >
                <CreditCard className="w-4 h-4" />
                <span>{sendingBilling ? 'กำลังส่งชำระเงิน...' : 'ไปหน้าชำระเงิน'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
