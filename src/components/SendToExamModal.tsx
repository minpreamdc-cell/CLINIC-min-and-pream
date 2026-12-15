'use client';

import React, { useState, useEffect } from 'react';
import { X, User, AlertCircle } from 'lucide-react';
import { formatPatientFullName, formatRoomDisplayName } from '@/lib/utils';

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
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] overscroll-contain">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
          <h3 className="text-sm font-extrabold text-slate-900">ส่งตรวจ</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto overscroll-contain">
          {error && (
            <div className="mb-4 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left: Patient Info */}
            <div className="md:col-span-4 md:border-r md:border-slate-200 md:pr-4 flex flex-col items-start gap-2.5">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-600 text-white flex items-center justify-center shadow-sm border-2 border-white ring-1 ring-slate-200">
                <User className="w-12 h-12" />
              </div>

              <div className="space-y-1 w-full text-xs">
                <p className="font-mono text-[11px] font-bold text-slate-500">
                  DN: {patient.dn || '-'}
                </p>
                <p className="font-extrabold text-slate-900 text-sm leading-snug">
                  {formatPatientFullName({ ...patient, title: patient.title || 'คุณ' })}
                </p>
                <p className="text-slate-600 pt-1 border-t border-slate-100">
                  โทร: {patient.phone || '-'}
                </p>
              </div>

              <div className="w-full space-y-1 pt-1 border-t border-slate-100 text-xs">
                <p className={hasChronic ? 'text-rose-600 font-bold' : 'text-slate-600'}>
                  โรคประจำตัว: {patient.chronicDiseases || 'ไม่มี'}
                </p>
                <p className={hasAllergy ? 'text-rose-600 font-bold' : 'text-slate-600'}>
                  แพ้ยา: {patient.drugAllergies || 'ไม่มีประวัติแพ้ยา'}
                </p>
              </div>
            </div>

            {/* Right: Doctor, Room, Purpose & Message */}
            <div className="md:col-span-8 space-y-3.5">
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-3 text-right text-xs font-bold text-slate-700 pr-2">
                  แพทย์:
                </label>
                <div className="col-span-9">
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

              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-3 text-right text-xs font-bold text-slate-700 pr-2">
                  ห้อง:
                </label>
                <div className="col-span-9">
                  <select
                    required
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {rooms.map((r) => {
                      const docId = roomDoctors[r.id];
                      const doc = doctors.find((d) => d.id === docId) || doctors.find((d) => d.defaultRoomId === r.id);
                      return (
                        <option key={r.id} value={r.id}>
                          {formatRoomDisplayName(r.name, doc)}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 items-start gap-2 pt-0.5">
                <span className="col-span-3 text-right text-xs font-bold text-slate-700 pr-2">
                  เพื่อ:
                </span>
                <div className="col-span-9 text-xs font-bold text-slate-900">
                  • {purposeText}
                </div>
              </div>

              <div>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ส่งข้อความให้ห้องตรวจ เช่น สียาง"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-sm disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'กำลังส่งตรวจ...' : 'ส่งตรวจ'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
