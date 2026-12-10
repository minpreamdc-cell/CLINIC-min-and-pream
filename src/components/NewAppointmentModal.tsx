'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  AlertCircle,
  Stethoscope,
  Sparkles,
  FileText,
  Search,
  HeartPulse,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialDate?: string;
  initialTime?: string;
  initialDoctorId?: string;
  initialRoomId?: string;
  doctors: any[];
  rooms: any[];
  appointmentTypes: any[];
}

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30', '21:00',
];

const DURATION_OPTIONS = [
  { value: 20, label: '20 นาที' },
  { value: 30, label: '30 นาที' },
  { value: 45, label: '45 นาที' },
  { value: 60, label: '60 นาที (1 ชม.)' },
  { value: 90, label: '90 นาที (1.5 ชม.)' },
];

export default function NewAppointmentModal({
  isOpen,
  onClose,
  onSuccess,
  initialDate,
  initialTime,
  initialDoctorId,
  initialRoomId,
  doctors,
  rooms,
  appointmentTypes,
}: Props) {
  const [patients, setPatients] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  const [date, setDate] = useState(initialDate || new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState(initialTime || '09:30');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [doctorId, setDoctorId] = useState(initialDoctorId || (doctors[0]?.id || ''));
  const [roomId, setRoomId] = useState(initialRoomId || (rooms[0]?.id || ''));
  const [typeId, setTypeId] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialDate) setDate(initialDate);
    if (initialTime) setStartTime(initialTime);
    if (initialDoctorId) setDoctorId(initialDoctorId);
    if (initialRoomId) setRoomId(initialRoomId);
  }, [initialDate, initialTime, initialDoctorId, initialRoomId]);

  useEffect(() => {
    if (!isOpen) return;
    const query = patientSearch.trim()
      ? `/api/patients?search=${encodeURIComponent(patientSearch.trim())}&limit=12`
      : '/api/patients?limit=15';
    fetch(query)
      .then((res) => res.json())
      .then((data) => setPatients(data.patients || []))
      .catch(() => {});
  }, [patientSearch, isOpen]);

  const handleDoctorSelect = (docId: string) => {
    setDoctorId(docId);
    const doc = doctors.find((d) => d.id === docId);
    if (doc?.defaultRoomId) {
      setRoomId(doc.defaultRoomId);
    }
  };

  const handleTypeSelect = (selectedTypeId: string) => {
    setTypeId(selectedTypeId);
    const foundType = appointmentTypes.find((t) => t.id === selectedTypeId);
    if (foundType?.defaultDurationMinutes) {
      setDurationMinutes(foundType.defaultDurationMinutes);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) {
      setErrorMsg('กรุณาค้นหาและเลือกคนไข้ที่ต้องการนัดหมาย');
      return;
    }
    if (!doctorId || !roomId || !date || !startTime) {
      setErrorMsg('กรุณาเลือกทันตแพทย์ ห้องตรวจ วันที่ และเวลาเริ่มให้ครบถ้วน');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          doctorId,
          roomId,
          date,
          startTime,
          durationMinutes,
          typeId: typeId || null,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'เกิดข้อผิดพลาดในการบันทึกนัดหมาย');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-150">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Signature Top Header Bar */}
        <div className="px-6 py-4 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shadow-inner">
              <Calendar className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-extrabold tracking-tight text-white">
                  จัดการตารางนัดหมายผู้ป่วย (Appointment Booking)
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-400/20 border border-sky-300/30 text-sky-200 text-[11px] font-bold">
                  ตรวจสอบคิวชนอัตโนมัติ
                </span>
              </div>
              <p className="text-xs text-sky-200/80">
                เลือกผู้ป่วย กำหนดทันตแพทย์ ห้องตรวจ และประเภทหัตถการในหน้าเดียว
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="px-6 pt-4 shrink-0">
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 shadow-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 text-rose-600 shrink-0" />
              <div>
                <p className="font-bold">ไม่สามารถจองตารางเวลานี้ได้</p>
                <p>{errorMsg}</p>
              </div>
            </div>
          </div>
        )}

        {/* 2-Column Bento Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* LEFT COLUMN (6 Cols): Patient & Doctor/Room Assignment */}
          <div className="md:col-span-6 flex flex-col gap-4">
            {/* Card 1: Select Patient */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <User className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">
                    1. ข้อมูลผู้ป่วยที่นัดหมาย <span className="text-rose-500">*</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">ค้นหาจากชื่อ, นามสกุล, เบอร์โทร หรือรหัส DN</p>
                </div>
              </div>

              {selectedPatient ? (
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-teal-50/50 border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center text-xs font-black">
                        {selectedPatient.firstNameTh?.charAt(0) || 'DN'}
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {selectedPatient.title}
                          {selectedPatient.firstNameTh} {selectedPatient.lastNameTh}
                        </p>
                        <p className="text-[11px] font-mono text-sky-700 font-bold">
                          {selectedPatient.dn} • โทร: {selectedPatient.phone}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPatient(null)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-xs text-sky-700 hover:bg-sky-100 font-bold"
                    >
                      เปลี่ยนคนไข้
                    </button>
                  </div>
                  {selectedPatient.drugAllergies &&
                    selectedPatient.drugAllergies !== 'ไม่มีประวัติแพ้ยา' && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-rose-100/80 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>แพ้ยา: {selectedPatient.drugAllergies}</span>
                      </div>
                    )}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="พิมพ์ชื่อ, เบอร์โทร หรือเลข DN เพื่อกรองรายชื่อ..."
                      value={patientSearch}
                      onChange={(e) => {
                        setPatientSearch(e.target.value);
                        setErrorMsg(null);
                      }}
                      className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>

                  {/* Always-visible Existing Patients List */}
                  <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                    <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold text-slate-600">
                      <span>
                        {patientSearch.trim()
                          ? `ผลการค้นหา (${patients.length} ราย)`
                          : `รายชื่อคนไข้ในระบบ (${patients.length} ราย) — คลิกเพื่อเลือกทันที`}
                      </span>
                      {patientSearch.trim() && (
                        <button
                          type="button"
                          onClick={() => setPatientSearch('')}
                          className="text-sky-600 hover:underline font-semibold"
                        >
                          แสดงทั้งหมด
                        </button>
                      )}
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white">
                      {patients.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-400">
                          ไม่พบคนไข้ที่ค้นหา
                        </div>
                      ) : (
                        patients.map((p) => (
                          <div
                            key={p.id}
                            onClick={() => {
                              setSelectedPatient(p);
                              setErrorMsg(null);
                            }}
                            className="px-3 py-2 text-xs hover:bg-sky-50/80 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-mono text-[10px] font-bold shrink-0">
                                {p.dn}
                              </span>
                              <span className="font-bold text-slate-900 truncate">
                                {p.title}
                                {p.firstNameTh} {p.lastNameTh}
                              </span>
                              {p.drugAllergies && p.drugAllergies !== 'ไม่มีประวัติแพ้ยา' && (
                                <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-bold shrink-0">
                                  แพ้ยา
                                </span>
                              )}
                            </div>
                            <span className="text-slate-500 font-mono text-[11px] shrink-0">
                              {p.phone}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Card 2: Doctor & Room Selection Cards */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3 flex-1">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Stethoscope className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">
                    2. ทันตแพทย์ & ห้องตรวจ <span className="text-rose-500">*</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">เลือกแพทย์จะผูกห้องตรวจประจำให้อัตโนมัติ (เปลี่ยนแยกได้)</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-700">เลือกทันตแพทย์ผู้รักษา</label>
                <div className="grid grid-cols-1 gap-2">
                  {doctors.map((d) => {
                    const active = doctorId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleDoctorSelect(d.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                          active
                            ? 'bg-sky-50/80 border-sky-500 ring-1 ring-sky-500 text-sky-950'
                            : 'bg-slate-50/60 border-slate-200 hover:bg-white text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: d.colorCode || '#0284c7' }}
                          />
                          <div>
                            <p className="text-xs font-extrabold">
                              {d.fullName} ({d.nickname})
                            </p>
                            <p className="text-[10px] text-slate-500">{d.specialty || 'ทันตกรรมทั่วไป'}</p>
                          </div>
                        </div>
                        {active && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-bold">
                            เลือกแล้ว
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1">
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">ห้องตรวจที่ใช้</label>
                <div className="grid grid-cols-2 gap-2">
                  {rooms.map((r) => {
                    const active = roomId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRoomId(r.id)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all text-center ${
                          active
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-400'
                        }`}
                      >
                        {r.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (6 Cols): Date/Time, Procedure Type Pills & Notes */}
          <div className="md:col-span-6 flex flex-col gap-4">
            {/* Card 3: Date, Time & Duration */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">
                    3. วันและเวลานัดหมาย <span className="text-rose-500">*</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">กำหนดวันที่ เวลาเริ่ม และระยะเวลาทำหัตถการ</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">วันที่นัดหมาย</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">เวลาเริ่ม (24 ชม.)</label>
                  <select
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {TIME_SLOTS.map((t) => (
                      <option key={t} value={t}>
                        {t} น.
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">ระยะเวลานัดหมาย</label>
                <div className="flex flex-wrap gap-1.5">
                  {DURATION_OPTIONS.map((opt) => {
                    const active = durationMinutes === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDurationMinutes(opt.value)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Card 4: Appointment Type Chips & Notes */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3 flex-1">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">4. ประเภทการรักษา & หมายเหตุ</h3>
                  <p className="text-[11px] text-slate-400">คลิกเลือกหัตถการเพื่อปรับระยะเวลานัดอัตโนมัติ</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {appointmentTypes.map((t) => {
                  const active = typeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleTypeSelect(t.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                        active
                          ? 'bg-gradient-to-r from-sky-600 to-teal-600 text-white border-transparent shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      {active ? `✓ ${t.name}` : t.name} ({t.defaultDurationMinutes} นาที)
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  อาการเบื้องต้น / หมายเหตุถึงทันตแพทย์
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ระบุซี่ฟัน อาการปวด หรือรายละเอียดงานแลปที่ต้องเตรียม..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Sticky Footer inside form */}
          <div className="md:col-span-12 pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Sparkles className="w-4 h-4 text-sky-600" />
              <span>ระบบจะตรวจสอบตารางเวลาของแพทย์และห้องตรวจไม่ให้ซ้อนทับกันโดยอัตโนมัติ</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 rounded-xl shadow-md shadow-sky-600/20 transition-all disabled:opacity-50"
              >
                {loading ? 'กำลังบันทึกตารางนัด...' : '✓ ยืนยันบันทึกนัดหมาย'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
