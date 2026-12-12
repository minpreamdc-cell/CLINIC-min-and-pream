'use client';

import React, { useState, useEffect } from 'react';
import LineStatusBadge from '@/components/LineStatusBadge';
import {
  X,
  UserPlus,
  AlertCircle,
  Search,
  Stethoscope,
  FileText,
  Sparkles,
  HeartPulse,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (visit: any) => void;
  doctors: any[];
  rooms: any[];
}

const QUICK_SYMPTOMS = [
  'ตรวจสุขภาพฟัน / ปรึกษา',
  'ขูดหินปูนทั้งปาก',
  'อุดฟัน / เสียวฟัน',
  'ปวดฟันฉุกเฉิน',
  'ถอนฟัน / ผ่าฟันคุด',
  'ปรับเครื่องมือจัดฟัน',
];

export default function WalkInModal({ isOpen, onClose, onSuccess, doctors, rooms }: Props) {
  const [patients, setPatients] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  const [doctorId, setDoctorId] = useState(doctors[0]?.id || '');
  const [roomId, setRoomId] = useState(rooms[0]?.id || '');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (doctors.length > 0 && !doctorId) setDoctorId(doctors[0].id);
    if (rooms.length > 0 && !roomId) setRoomId(rooms[0].id);
  }, [doctors, rooms, doctorId, roomId]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) {
      setErrorMsg('กรุณาค้นหาและเลือกคนไข้เพื่อออกบัตรคิว');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/queue/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          doctorId,
          roomId,
          notes: notes || 'Walk-in เข้ารับการรักษา',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถออกคิว Walk-in ได้');
      }

      onSuccess(data.visit);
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
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Signature Top Header Bar */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-800 via-emerald-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shadow-inner">
              <UserPlus className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-extrabold tracking-tight text-white">
                  ออกคิวตรวจผู้ป่วย Walk-in
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-[11px] font-bold">
                  ส่งขึ้นจอ TV ทันที
                </span>
              </div>
              <p className="text-xs text-emerald-100/80">
                รับคิวคนไข้หน้าร้านเข้าห้องตรวจโดยไม่ต้องนัดล่วงหน้า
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

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5 shadow-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-bold">{errorMsg}</span>
            </div>
          )}

          {/* Card 1: Patient Selection */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <label className="block text-xs font-extrabold text-slate-800">
              1. ค้นหาและเลือกคนไข้ <span className="text-rose-500">*</span>
            </label>
            {selectedPatient ? (
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs font-extrabold text-slate-900">
                        {selectedPatient.title}
                        {selectedPatient.firstNameTh} {selectedPatient.lastNameTh} ({selectedPatient.dn})
                      </p>
                      <LineStatusBadge connected={selectedPatient.lineUserId} />
                    </div>
                    <p className="text-[11px] text-emerald-700 font-mono">เบอร์โทร: {selectedPatient.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-xs text-emerald-700 font-bold"
                  >
                    เปลี่ยน
                  </button>
                </div>
                {selectedPatient.drugAllergies &&
                  selectedPatient.drugAllergies !== 'ไม่มีประวัติแพ้ยา' && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
                      <HeartPulse className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>แพ้ยา: {selectedPatient.drugAllergies}</span>
                    </div>
                  )}
              </div>
            ) : (
              <div className="space-y-2">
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
                    className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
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
                        className="text-teal-600 hover:underline font-semibold"
                      >
                        แสดงทั้งหมด
                      </button>
                    )}
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 bg-white">
                    {patients.length === 0 ? (
                      <div className="py-5 text-center text-xs text-slate-400">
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
                          className="px-3 py-2 text-xs hover:bg-emerald-50/80 cursor-pointer flex items-center justify-between gap-2 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 font-mono text-[10px] font-bold shrink-0">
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

          {/* Card 2: Doctor & Room */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-teal-600" />
              <span className="text-xs font-extrabold text-slate-800">2. เลือกทันตแพทย์ & ห้องตรวจ</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">ทันตแพทย์ผู้ตรวจ *</label>
                <select
                  value={doctorId}
                  onChange={(e) => handleDoctorSelect(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.nickname})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">ห้องตรวจ *</label>
                <select
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Card 3: Quick Symptom Tags & Notes */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600" />
              <span className="text-xs font-extrabold text-slate-800">3. อาการสำคัญ / หัตถการที่ต้องการทำ</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SYMPTOMS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setNotes(sym)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all ${
                    notes === sym
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-400'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ระบุอาการเพิ่มเติม..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>ออกหมายเลขคิวอัตโนมัติพร้อมแสดงบนจอ TV</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 rounded-xl shadow-md shadow-teal-600/20"
              >
                {loading ? 'กำลังออกคิว...' : '✓ ออกคิวรอตรวจทันที'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
