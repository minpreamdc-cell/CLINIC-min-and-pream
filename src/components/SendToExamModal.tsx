'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Stethoscope,
  ShieldAlert,
  HeartPulse,
  Phone,
  DoorOpen,
  MessageSquareText,
  Send,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { formatPatientFullName, formatRoomDisplayName } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';

interface SendToExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    visitId: string;
    doctorId: string;
    roomId: string;
    notes: string;
  }) => Promise<void>;
  visit: any | null;
  doctors: any[];
  rooms: any[];
  roomDoctors?: Record<string, string>;
}

const QUICK_ROOM_NOTES = [
  'เตรียม X-Ray',
  'คนไข้กังวล/กลัวทำฟัน',
  'สียางจัดฟัน',
  'เช็กประวัติแพ้ยา/ความดัน',
];

export default function SendToExamModal({
  isOpen,
  onClose,
  onConfirm,
  visit,
  doctors,
  rooms,
  roomDoctors = {},
}: SendToExamModalProps) {
  const [doctorId, setDoctorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [notes, setNotes] = useState('');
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
    if (!isOpen || !visit) return;
    setError('');
    setDoctorId(visit.doctorId || doctors[0]?.id || '');
    setRoomId(visit.roomId || rooms[0]?.id || '');
    setNotes(visit.notes || '');
  }, [isOpen, visit, doctors, rooms]);

  if (!isOpen || !visit) return null;

  const patient = visit.patient || {};
  const hasAllergy =
    patient.drugAllergies && patient.drugAllergies !== 'ไม่มีประวัติแพ้ยา';
  const hasChronic =
    patient.chronicDiseases && patient.chronicDiseases !== 'ไม่มีโรคประจำตัว';
  const purposeText =
    visit.appointment?.typeName ||
    visit.appointment?.type?.name ||
    visit.treatmentItems?.map((t: any) => t.procedureName).join(', ') ||
    'ตรวจรักษาทั่วไป';

  const handleRoomPick = (selectedRoomId: string) => {
    setRoomId(selectedRoomId);
    const assignedId =
      roomDoctors[selectedRoomId] ||
      doctors.find((d) => d.defaultRoomId === selectedRoomId)?.id;
    if (assignedId) {
      setDoctorId(assignedId);
    }
  };

  const appendQuickNote = (tag: string) => {
    setNotes((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return tag;
      if (trimmed.includes(tag)) return prev;
      return `${trimmed} • ${tag}`;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onConfirm({
        visitId: visit.id,
        doctorId,
        roomId,
        notes,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'ไม่สามารถส่งเข้าห้องตรวจได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overscroll-contain animate-in fade-in duration-150">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] overscroll-contain">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
              <Stethoscope className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold">ส่งคนไข้เข้าห้องตรวจ</h3>
                {visit.queueNumber && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                    คิว #{visit.queueNumber}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-sky-200/90">
                ตรวจสอบข้อมูลสุขภาพ เลือกห้องตรวจ และส่งหมายเหตุถึงทันตแพทย์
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
            <div className="flex flex-wrap items-start justify-between gap-3">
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
                  <p className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3 text-sky-600" />
                      {patient.phone || '-'}
                    </span>
                    <span>•</span>
                    <span>สิทธิ: {patient.rights || 'จ่ายเอง'}</span>
                  </p>
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-right">
                <span className="text-[10px] font-bold text-purple-600 block">หัตถการ / นัดเพื่อ</span>
                <span className="text-xs font-extrabold text-purple-950">{purposeText}</span>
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

          {/* Room & Doctor Selection Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
              <DoorOpen className="w-4 h-4 text-teal-600" />
              <span>เลือกห้องตรวจ & ทันตแพทย์ผู้รักษา</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rooms.map((r) => {
                const active = roomId === r.id;
                const docId = roomDoctors[r.id];
                const assignedDoc =
                  doctors.find((d) => d.id === docId) ||
                  doctors.find((d) => d.defaultRoomId === r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleRoomPick(r.id)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600 shadow-sm ring-2 ring-teal-200'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-extrabold">
                        {formatRoomDisplayName(r.name, assignedDoc)}
                      </div>
                      <div
                        className={`text-[11px] ${
                          active ? 'text-teal-100' : 'text-slate-500'
                        }`}
                      >
                        แพทย์ประจำห้อง: {assignedDoc?.nickname || assignedDoc?.fullName || '-'}
                      </div>
                    </div>
                    {active && (
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold shrink-0">
                        เลือกแล้ว
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                ทันตแพทย์ผู้ตรวจ (ปรับเปลี่ยนได้)
              </label>
              <select
                required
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

          {/* Note to Exam Room */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <MessageSquareText className="w-4 h-4 text-sky-600" />
                <span>ข้อความแจ้งห้องตรวจ / ทันตแพทย์</span>
              </label>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-sky-500" />
                กดเลือกข้อความลัดได้
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_ROOM_NOTES.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => appendQuickNote(tag)}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-800 border border-slate-200 hover:border-sky-300 text-[11px] font-semibold transition-colors"
                >
                  + {tag}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="พิมพ์ข้อความเพิ่มเติมถึงห้องตรวจ เช่น สียาง, เตรียมฟิล์ม, คนไข้รีบ..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 shadow-md shadow-sky-600/20 disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'กำลังส่งเข้าห้องตรวจ...' : 'ยืนยันส่งเข้าห้องตรวจ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
