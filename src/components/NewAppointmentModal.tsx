'use client';

import React, { useState, useEffect, useRef } from 'react';
import LineStatusBadge from '@/components/LineStatusBadge';
import ClinicCalendarModal from '@/components/ClinicCalendarModal';
import { formatRoomDisplayName } from '@/lib/utils';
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
  ChevronDown,
  Check,
  Plus,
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
  roomDoctors?: Record<string, string>;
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
  roomDoctors: initialRoomDoctors,
}: Props) {
  const [patients, setPatients] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  const [date, setDate] = useState(initialDate || new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState(initialTime || '09:30');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [doctorId, setDoctorId] = useState(initialDoctorId || (doctors[0]?.id || ''));
  const [roomId, setRoomId] = useState(initialRoomId || (rooms[0]?.id || ''));
  const [dailyRoomDoctors, setDailyRoomDoctors] = useState<Record<string, string>>(initialRoomDoctors || {});
  const [typeId, setTypeId] = useState('');
  const [typeSearch, setTypeSearch] = useState('');
  const [localTypes, setLocalTypes] = useState<any[]>(appointmentTypes);
  const [addingType, setAddingType] = useState(false);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement | null>(null);
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isTypeDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isTypeDropdownOpen]);

  const resolveDoctorForRoom = (targetRoomId: string, map: Record<string, string>) => {
    if (map[targetRoomId]) return map[targetRoomId];
    const fallback = doctors.find((d) => d.defaultRoomId === targetRoomId) || doctors[0];
    return fallback?.id || '';
  };

  useEffect(() => {
    if (initialDate) setDate(initialDate);
    if (initialTime) setStartTime(initialTime);
    const nextRoomId = initialRoomId || rooms[0]?.id || '';
    if (initialRoomId) setRoomId(initialRoomId);
    if (initialRoomDoctors) setDailyRoomDoctors(initialRoomDoctors);
    if (initialDoctorId) {
      setDoctorId(initialDoctorId);
    } else if (nextRoomId) {
      setDoctorId(resolveDoctorForRoom(nextRoomId, initialRoomDoctors || {}));
    }
  }, [initialDate, initialTime, initialDoctorId, initialRoomId, initialRoomDoctors]);

  useEffect(() => {
    if (!isOpen || !date) return;
    fetch(`/api/rooms/daily-doctor?date=${date}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.roomDoctors) {
          setDailyRoomDoctors(data.roomDoctors);
          const activeRoom = roomId || rooms[0]?.id || '';
          if (activeRoom) {
            setDoctorId(resolveDoctorForRoom(activeRoom, data.roomDoctors));
          }
        }
      })
      .catch(() => { });
  }, [date, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const query = patientSearch.trim()
      ? `/api/patients?search=${encodeURIComponent(patientSearch.trim())}&limit=12`
      : '/api/patients?limit=15';
    fetch(query)
      .then((res) => res.json())
      .then((data) => setPatients(data.patients || []))
      .catch(() => { });
  }, [patientSearch, isOpen]);

  useEffect(() => {
    setLocalTypes(appointmentTypes);
  }, [appointmentTypes]);

  const handleRoomSelect = (selectedRoomId: string) => {
    setRoomId(selectedRoomId);
    setDoctorId(resolveDoctorForRoom(selectedRoomId, dailyRoomDoctors));
  };

  const handleTypeSelect = (selectedTypeId: string) => {
    setTypeId((prev) => (prev === selectedTypeId ? '' : selectedTypeId));
  };

  const handleCreateNewType = async () => {
    const trimmed = typeSearch.trim();
    if (!trimmed || addingType) return;
    setAddingType(true);
    setErrorMsg(null);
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
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถเพิ่มประเภทนัดหมายได้');
      }
      const created = data.appointmentType;
      if (created) {
        setLocalTypes((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [...prev, created]
        );
        setTypeId(created.id);
        setTypeSearch('');
        setIsTypeDropdownOpen(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'ไม่สามารถเพิ่มประเภทนัดหมายได้');
    } finally {
      setAddingType(false);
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
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-extrabold text-slate-900">
                            {selectedPatient.title}
                            {selectedPatient.firstNameTh} {selectedPatient.lastNameTh}
                          </p>
                          <LineStatusBadge connected={selectedPatient.lineUserId} />
                        </div>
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
                              <LineStatusBadge connected={p.lineUserId} />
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

            {/* Card 2: Room Selection Cards (Doctor auto-assigned by daily room roster) */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3 flex-1">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Stethoscope className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">
                    2. ห้องตรวจที่ใช้ <span className="text-rose-500">*</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">เลือกห้องตรวจ ระบบจะผูกทันตแพทย์ประจำห้องของวันนั้นให้อัตโนมัติ</p>
                </div>
              </div>

              <div className="pt-1">
                <label className="block text-[11px] font-bold text-slate-700 mb-2">เลือกห้องตรวจ</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {rooms.map((r) => {
                    const active = roomId === r.id;
                    const assignedDocId = resolveDoctorForRoom(r.id, dailyRoomDoctors);
                    const assignedDoc = doctors.find((d) => d.id === assignedDocId);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleRoomSelect(r.id)}
                        className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${active
                          ? 'bg-teal-600 text-white border-teal-600 shadow-sm ring-1 ring-teal-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-white'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold">
                            {formatRoomDisplayName(r.name, assignedDoc)}
                          </span>
                          {active && (
                            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
                              เลือกแล้ว
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${active ? 'text-teal-50' : 'text-slate-500'
                            }`}
                        >
                          แพทย์วันนี้: {assignedDoc?.nickname || assignedDoc?.fullName || 'ยังไม่ระบุ'}
                        </span>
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
                  <button
                    type="button"
                    onClick={() => setIsCalendarModalOpen(true)}
                    className="mt-1.5 w-full px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5 text-sky-600" />
                    <span>ดูปฏิทินตารางนัดคลินิก</span>
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">เวลาเริ่ม (24 ชม.)</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="ชั่วโมงเริ่ม"
                      value={startTime.split(':')[0] || '09'}
                      onChange={(e) => {
                        const mins = startTime.split(':')[1] || '00';
                        setStartTime(`${e.target.value}:${mins}`);
                      }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {Array.from({ length: 13 }, (_, i) => String(i + 9).padStart(2, '0')).map((h) => (
                        <option key={h} value={h}>
                          {h} น.
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-400 font-bold">:</span>
                    <select
                      aria-label="นาทีเริ่ม"
                      value={startTime.split(':')[1] || '00'}
                      onChange={(e) => {
                        const hrs = startTime.split(':')[0] || '09';
                        setStartTime(`${hrs}:${e.target.value}`);
                      }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 4: Appointment Type Chips, Duration & Notes */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3 flex-1">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <span className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">4. ประเภทการรักษา & หมายเหตุ</h3>
                  <p className="text-[11px] text-slate-400">คลิกเลือกหัตถการที่ต้องการนัดหมาย</p>
                </div>
              </div>

              <div className="relative" ref={typeDropdownRef}>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">นัดเพื่อ</label>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsTypeDropdownOpen((prev) => !prev)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsTypeDropdownOpen((prev) => !prev);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white hover:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span className={typeId ? 'font-bold text-slate-900 truncate' : 'text-slate-400 truncate'}>
                    {localTypes.find((t) => t.id === typeId)?.name || 'เลือกหัตถการ / พิมพ์ค้นหา...'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {typeId && (
                      <button
                        type="button"
                        aria-label="ล้างหัตถการที่เลือก"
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
                      className={`w-4 h-4 text-slate-400 transition-transform ${isTypeDropdownOpen ? 'rotate-180' : ''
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
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                      {localTypes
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
                                handleTypeSelect(t.id);
                                setIsTypeDropdownOpen(false);
                                setTypeSearch('');
                              }}
                              className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${active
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
                        !localTypes.some(
                          (t) => t.name.trim().toLowerCase() === typeSearch.trim().toLowerCase()
                        ) && (
                          <button
                            type="button"
                            disabled={addingType}
                            onClick={handleCreateNewType}
                            className="w-full px-3 py-2.5 text-left text-xs font-bold text-sky-700 bg-sky-50/80 hover:bg-sky-100 flex items-center gap-2 transition-colors disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span>
                              {addingType
                                ? 'กำลังบันทึกประเภทนัดใหม่...'
                                : `เพิ่ม "${typeSearch.trim()}" เป็นประเภทนัดใหม่`}
                            </span>
                          </button>
                        )}
                      {!typeSearch.trim() && localTypes.length === 0 && (
                        <div className="px-3 py-4 text-center text-xs text-slate-400">
                          ยังไม่มีประเภทนัดหมาย พิมพ์เพื่อเพิ่มใหม่ได้เลย
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-1 border-t border-slate-100">
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">ระยะเวลานัดหมาย</label>
                <div className="flex flex-wrap gap-1.5">
                  {DURATION_OPTIONS.map((opt) => {
                    const active = durationMinutes === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDurationMinutes(opt.value)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${active
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                          }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">หรือระบุเวลาเอง:</span>
                  <input
                    type="number"
                    min={5}
                    max={360}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) setDurationMinutes(Math.max(1, val));
                    }}
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <span className="text-[11px] font-semibold text-slate-600">นาที</span>
                </div>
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

      <ClinicCalendarModal
        isOpen={isCalendarModalOpen}
        selectedDate={date}
        onSelectDate={(nextDate) => setDate(nextDate)}
        onSelectTime={(nextTime) => {
          const [hh, mm] = nextTime.split(':');
          if (hh && mm) {
            setStartTime(`${hh}:${mm}`);
          }
        }}
        onClose={() => setIsCalendarModalOpen(false)}
      />
    </div>
  );
}
