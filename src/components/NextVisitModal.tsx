'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  Stethoscope,
  ShieldAlert,
  HeartPulse,
  Phone,
  Search,
  Check,
  Plus,
  ChevronDown,
  ChevronUp,
  MessageSquareText,
  Sparkles,
  ArrowLeft,
  Send,
  AlertCircle,
} from 'lucide-react';
import { formatPatientFullName, formatThaiDate, formatCurrency } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';

interface NextVisitModalProps {
  isOpen: boolean;
  onClose: () => void;
  visit: any;
  onConfirmAndSendToBilling: (nextVisitPayload: {
    typeId: string;
    typeName: string;
    durationMinutes: number;
    intervalDays: number;
    nextDate: string;
    nextTime: string;
    doctorId: string;
    counterNote: string;
  }) => Promise<void>;
}

const QUICK_COUNTER_NOTES = [
  'นัดวันเสาร์ช่วงเช้า',
  'นัดช่วงเย็นหลัง 17:00 น.',
  'เตรียมฟิล์ม X-Ray',
  'รอผลแลปก่อนนัด',
  'คนไข้สะดวกช่วงบ่าย',
];

const QUICK_INTERVAL_DAYS = [
  { days: 7, label: '7 วัน' },
  { days: 14, label: '14 วัน' },
  { days: 30, label: '1 เดือน' },
  { days: 90, label: '3 เดือน' },
  { days: 180, label: '6 เดือน' },
];

const QUICK_DURATION_MINS = [15, 20, 30, 45, 60, 90];

function addDaysToBangkokDate(days: number): string {
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const d = new Date(`${todayStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getFullThaiDateLabel(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function NextVisitModal({
  isOpen,
  onClose,
  visit,
  onConfirmAndSendToBilling,
}: NextVisitModalProps) {
  const [doctors, setDoctors] = useState<any[]>([]);
  const [appointmentTypes, setAppointmentTypes] = useState<any[]>([]);

  const [typeId, setTypeId] = useState('');
  const [typeSearch, setTypeSearch] = useState('');
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [addingType, setAddingType] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement | null>(null);

  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [intervalDays, setIntervalDays] = useState<number>(7);
  const [nextDate, setNextDate] = useState<string>(() => addDaysToBangkokDate(7));
  const [nextTime, setNextTime] = useState<string>('');
  const [doctorId, setDoctorId] = useState<string>('');
  const [counterNote, setCounterNote] = useState<string>('');
  const [showTodaySummary, setShowTodaySummary] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setDoctorId(visit?.doctorId || '');
    setIntervalDays(7);
    setNextDate(addDaysToBangkokDate(7));
    setDurationMinutes(30);
    setNextTime('');
    setCounterNote('');

    fetch('/api/appointments', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.doctors) setDoctors(data.doctors);
        if (data?.appointmentTypes) setAppointmentTypes(data.appointmentTypes);
        if (!visit?.doctorId && data?.doctors?.[0]?.id) {
          setDoctorId(data.doctors[0].id);
        }
      })
      .catch(() => {});
  }, [isOpen, visit?.doctorId]);

  useEffect(() => {
    if (!isTypeDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isTypeDropdownOpen]);

  if (!isOpen || !visit) return null;

  const patient = visit.patient || {};
  const hasAllergy =
    patient.drugAllergies && patient.drugAllergies !== 'ไม่มีประวัติแพ้ยา';
  const hasChronic =
    patient.chronicDiseases && patient.chronicDiseases !== 'ไม่มีโรคประจำตัว';
  const selectedTypeObj = appointmentTypes.find((t) => t.id === typeId);
  const treatmentItems = visit.treatmentItems || [];
  const totalToday = treatmentItems.reduce(
    (sum: number, item: any) => sum + Number(item.totalPrice || item.unitPrice || 0),
    0
  );

  const handleIntervalChange = (days: number) => {
    const safeDays = Math.max(1, Math.min(365, days));
    setIntervalDays(safeDays);
    setNextDate(addDaysToBangkokDate(safeDays));
  };

  const handleCreateNewType = async () => {
    const trimmed = typeSearch.trim();
    if (!trimmed || addingType) return;
    setAddingType(true);
    setError('');
    try {
      const res = await fetch('/api/appointment-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          defaultDurationMinutes: durationMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถเพิ่มประเภทนัดได้');
      const created = data.appointmentType;
      if (created) {
        setAppointmentTypes((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [...prev, created]
        );
        setTypeId(created.id);
        setTypeSearch('');
        setIsTypeDropdownOpen(false);
      }
    } catch (err: any) {
      setError(err?.message || 'ไม่สามารถเพิ่มประเภทนัดได้');
    } finally {
      setAddingType(false);
    }
  };

  const appendQuickCounterNote = (text: string) => {
    setCounterNote((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return text;
      if (trimmed.includes(text)) return prev;
      return `${trimmed} • ${text}`;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onConfirmAndSendToBilling({
        typeId,
        typeName: selectedTypeObj?.name || typeSearch.trim() || 'ติดตามอาการ / นัดครั้งต่อไป',
        durationMinutes,
        intervalDays,
        nextDate,
        nextTime,
        doctorId,
        counterNote: counterNote.trim(),
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'ไม่สามารถบันทึกและส่งชำระเงินได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overscroll-contain animate-in fade-in duration-150">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh] overscroll-contain">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold">นัดหมายครั้งต่อไป (Next Visit)</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-[10px] font-bold">
                  บันทึกการรักษา &amp; ส่งคิวชำระเงิน
                </span>
              </div>
              <p className="text-[11px] text-sky-200/90">
                กำหนดวันนัดครั้งถัดไป ระยะเวลา และฝากโน้ตให้เคาน์เตอร์ก่อนส่งไปห้องชำระเงิน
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto overscroll-contain">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Patient Summary Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-600 text-white flex items-center justify-center font-black text-base shadow-sm shrink-0">
                  {(patient.firstNameTh || 'ค').slice(0, 1)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 font-mono text-[10px] font-bold">
                      {patient.dn || '-'}
                    </span>
                    <LineStatusBadge connected={patient.lineUserId} />
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 truncate mt-0.5">
                    {formatPatientFullName({ ...patient, title: patient.title || 'คุณ' })}
                  </h4>
                  <p className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3 text-sky-600" />
                      {patient.phone || '-'}
                    </span>
                    <span>•</span>
                    <span>สิทธิ: {patient.rights || 'จ่ายเอง'}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                  hasAllergy
                    ? 'bg-rose-50 border-rose-300 text-rose-900 font-bold'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-800 font-semibold'
                }`}
              >
                <ShieldAlert
                  className={`w-4 h-4 shrink-0 ${
                    hasAllergy ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                />
                <span className="truncate">
                  แพ้ยา: {patient.drugAllergies || 'ไม่มีประวัติแพ้ยา'}
                </span>
              </div>

              <div
                className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                  hasChronic
                    ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 font-semibold'
                }`}
              >
                <HeartPulse
                  className={`w-4 h-4 shrink-0 ${
                    hasChronic ? 'text-amber-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">
                  โรคประจำตัว: {patient.chronicDiseases || 'ไม่มีโรคประจำตัว'}
                </span>
              </div>
            </div>
          </div>

          {/* Next Appointment Plan Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-4">
            {/* นัดหมายเพื่อ */}
            <div className="relative" ref={typeDropdownRef}>
              <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                นัดหมายเพื่อ
              </label>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsTypeDropdownOpen((prev) => !prev)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white hover:border-sky-400 flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className={typeId ? 'font-bold text-slate-900 truncate' : 'text-slate-400 truncate'}>
                  {selectedTypeObj?.name || 'พิมพ์ค้นหารายการนัดหมาย / เลือกหัตถการ...'}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {typeId && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTypeId('');
                      }}
                      className="p-0.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      isTypeDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </div>

              {isTypeDropdownOpen && (
                <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
                  <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        type="text"
                        autoFocus
                        value={typeSearch}
                        onChange={(e) => setTypeSearch(e.target.value)}
                        placeholder="พิมพ์ค้นหาหัตถการ..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {appointmentTypes
                      .filter((t) =>
                        t.name.toLowerCase().includes(typeSearch.trim().toLowerCase())
                      )
                      .map((t) => {
                        const active = typeId === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setTypeId(t.id);
                              if (t.defaultDurationMinutes) {
                                setDurationMinutes(t.defaultDurationMinutes);
                              }
                              setTypeSearch('');
                              setIsTypeDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                              active
                                ? 'bg-sky-50 text-sky-900 font-bold'
                                : 'text-slate-700 hover:bg-slate-50 font-medium'
                            }`}
                          >
                            <span className="truncate">{t.name}</span>
                            {active && <Check className="w-3.5 h-3.5 text-sky-600 shrink-0" />}
                          </button>
                        );
                      })}
                    {typeSearch.trim() &&
                      !appointmentTypes.some(
                        (t) => t.name.trim().toLowerCase() === typeSearch.trim().toLowerCase()
                      ) && (
                        <button
                          type="button"
                          disabled={addingType}
                          onClick={handleCreateNewType}
                          className="w-full px-3 py-2.5 text-left text-xs font-bold text-sky-700 bg-sky-50/80 hover:bg-sky-100 flex items-center gap-2 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            {addingType
                              ? 'กำลังบันทึกประเภทนัดใหม่...'
                              : `เพิ่ม "${typeSearch.trim()}" เป็นประเภทนัดใหม่`}
                          </span>
                        </button>
                      )}
                  </div>
                </div>
              )}
            </div>

            {/* ระยะเวลารักษา */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  <span>ระยะเวลารักษา</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={5}
                    max={360}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) setDurationMinutes(Math.max(5, val));
                    }}
                    className="w-16 px-2 py-1 text-xs font-mono font-bold text-center border border-slate-300 rounded-lg bg-white"
                  />
                  <span className="text-xs font-semibold text-slate-600">นาที</span>
                </div>
              </div>
              <input
                type="range"
                min={10}
                max={180}
                step={5}
                value={Math.min(180, durationMinutes)}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DURATION_MINS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMinutes(m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      durationMinutes === m
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {m} นาที
                  </button>
                ))}
              </div>
            </div>

            {/* ระยะห่างการนัด */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-slate-800">
                  ระยะห่างการนัด
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={intervalDays}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) handleIntervalChange(val);
                    }}
                    className="w-16 px-2 py-1 text-xs font-mono font-bold text-center border border-slate-300 rounded-lg bg-white"
                  />
                  <span className="text-xs font-semibold text-slate-600">วัน</span>
                </div>
              </div>
              <input
                type="range"
                min={1}
                max={180}
                step={1}
                value={Math.min(180, intervalDays)}
                onChange={(e) => handleIntervalChange(Number(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_INTERVAL_DAYS.map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => handleIntervalChange(opt.days)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      intervalDays === opt.days
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* วันที่นัด & เวลา (ถ้าต้องการระบุ) & นัดกับแพทย์ */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div className="sm:col-span-2">
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  วันที่นัด ({getFullThaiDateLabel(nextDate)})
                </label>
                <input
                  type="date"
                  value={nextDate}
                  onChange={(e) => setNextDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  เวลา (ถ้ามี)
                </label>
                <input
                  type="time"
                  value={nextTime}
                  onChange={(e) => setNextTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1 flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                <span>นัดกับแพทย์</span>
              </label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} {d.nickname ? `(${d.nickname})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Counter Note Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <MessageSquareText className="w-4 h-4 text-sky-600" />
                <span>โน้ตส่งให้เคาน์เตอร์</span>
              </label>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-sky-500" />
                โน้ตใช้ประจำ (คลิกเพื่อเติม)
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_COUNTER_NOTES.map((noteText) => (
                <button
                  key={noteText}
                  type="button"
                  onClick={() => appendQuickCounterNote(noteText)}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-800 border border-slate-200 hover:border-sky-300 text-[11px] font-semibold transition-colors"
                >
                  + {noteText}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              value={counterNote}
              onChange={(e) => setCounterNote(e.target.value)}
              placeholder="ข้อมูลที่ต้องการส่งให้เคาน์เตอร์ เช่น นัดวันเสาร์ช่วงเช้า, โทรคอนเฟิร์มล่วงหน้า..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Collapsible Today's Summary */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTodaySummary((prev) => !prev)}
              className="w-full px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between"
            >
              <span>
                สรุปรายการรักษาวันนี้ ({treatmentItems.length} รายการ •{' '}
                {formatCurrency(totalToday)})
              </span>
              {showTodaySummary ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {showTodaySummary && (
              <div className="px-4 pb-3 pt-1 border-t border-slate-100 space-y-1.5 text-xs">
                {treatmentItems.length === 0 ? (
                  <p className="text-slate-400 italic">ยังไม่มีรายการหัตถการวันนี้</p>
                ) : (
                  treatmentItems.map((item: any) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-slate-700"
                    >
                      <span>
                        • {item.procedureName}
                        {item.toothNumber ? ` (ซี่ ${item.toothNumber})` : ''}
                      </span>
                      <span className="font-mono font-bold">
                        {formatCurrency(item.totalPrice || item.unitPrice)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับไปบันทึกการรักษา</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 shadow-md shadow-sky-600/20 disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'กำลังบันทึกและส่งชำระเงิน...' : 'ส่งชำระเงิน'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
