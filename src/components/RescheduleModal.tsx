'use client';

import React, { useState, useEffect } from 'react';
import LineStatusBadge from '@/components/LineStatusBadge';
import { X, CalendarClock, AlertCircle } from 'lucide-react';

interface RescheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  appointment?: any | null;
  visit?: any | null;
  doctors: any[];
  rooms: any[];
  appointmentTypes?: any[];
}

export default function RescheduleModal({
  isOpen,
  onClose,
  onSuccess,
  appointment,
  visit,
  doctors,
  rooms,
  appointmentTypes = [],
}: RescheduleModalProps) {
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [doctorId, setDoctorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [typeId, setTypeId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isAppointment = Boolean(appointment);
  const patient = appointment?.patient || visit?.patient;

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
    if (appointment) {
      setDate(appointment.date || '');
      setStartTime(appointment.startTime || '09:00');
      setDurationMinutes(appointment.durationMinutes || 30);
      setDoctorId(appointment.doctorId || '');
      setRoomId(appointment.roomId || '');
      setTypeId(appointment.typeId || '');
      setNotes(appointment.notes || '');
    } else if (visit) {
      setDate(visit.visitDate || '');
      setDoctorId(visit.doctorId || '');
      setRoomId(visit.roomId || '');
    }
  }, [isOpen, appointment, visit]);

  if (!isOpen || (!appointment && !visit)) return null;

  const timeOptions: string[] = [];
  for (let h = 9; h <= 21; h++) {
    timeOptions.push(`${String(h).padStart(2, '0')}:00`);
    timeOptions.push(`${String(h).padStart(2, '0')}:30`);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isAppointment && appointment) {
        const res = await fetch(`/api/appointments/${appointment.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'RESCHEDULE',
            date,
            startTime,
            durationMinutes: Number(durationMinutes),
            doctorId,
            roomId,
            typeId: typeId || null,
            notes,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'ไม่สามารถเลื่อนนัดหมายได้');
      } else if (visit) {
        const res = await fetch(`/api/queue/${visit.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doctorId,
            roomId,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'ไม่สามารถย้ายห้อง/แพทย์ได้');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overscroll-contain">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] overscroll-contain">
        <div className="px-5 py-4 bg-gradient-to-r from-sky-50 to-indigo-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAppointment ? 'แก้ไข / เลื่อนเวลานัดหมาย' : 'ย้ายห้องตรวจ / เปลี่ยนทันตแพทย์'}
              </h3>
              {patient && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-xs text-slate-600">
                    คุณ{patient.firstNameTh} {patient.lastNameTh} ({patient.dn})
                  </p>
                  <LineStatusBadge connected={patient.lineUserId} />
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto overscroll-contain">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isAppointment && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่นัดใหม่
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    เวลาเริ่มใหม่
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="ชั่วโมงเริ่มใหม่"
                      value={startTime.split(':')[0] || '09'}
                      onChange={(e) => {
                        const mins = startTime.split(':')[1] || '00';
                        setStartTime(`${e.target.value}:${mins}`);
                      }}
                      className="w-full px-2.5 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
                    >
                      {Array.from({ length: 13 }, (_, i) => String(i + 9).padStart(2, '0')).map((h) => (
                        <option key={h} value={h}>
                          {h} น.
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-400 font-bold">:</span>
                    <select
                      aria-label="นาทีเริ่มใหม่"
                      value={startTime.split(':')[1] || '00'}
                      onChange={(e) => {
                        const hrs = startTime.split(':')[0] || '09';
                        setStartTime(`${hrs}:${e.target.value}`);
                      }}
                      className="w-full px-2.5 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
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

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ระยะเวลานัดหมาย (นาที)
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={[20, 30, 45, 60, 90, 120].includes(durationMinutes) ? durationMinutes : 'custom'}
                    onChange={(e) => {
                      if (e.target.value !== 'custom') setDurationMinutes(Number(e.target.value));
                    }}
                    className="flex-1 px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
                  >
                    <option value={20}>20 นาที</option>
                    <option value={30}>30 นาที</option>
                    <option value={45}>45 นาที</option>
                    <option value={60}>60 นาที (1 ชม.)</option>
                    <option value={90}>90 นาที (1 ชม. 30 นาที)</option>
                    <option value={120}>120 นาที (2 ชม.)</option>
                    {![20, 30, 45, 60, 90, 120].includes(durationMinutes) && (
                      <option value="custom">กำหนดเอง ({durationMinutes} นาที)</option>
                    )}
                  </select>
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
                    className="w-20 px-2.5 py-2 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <span className="text-xs font-semibold text-slate-500">นาที</span>
                </div>
              </div>

              {appointmentTypes.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    นัดเพื่อ (ประเภทการรักษา)
                  </label>
                  <select
                    value={typeId}
                    onChange={(e) => setTypeId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
                  >
                    <option value="">ตรวจรักษาทั่วไป</option>
                    {appointmentTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  อาการเบื้องต้น / หมายเหตุ
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ระบุซี่ฟัน อาการปวด หรือหมายเหตุ..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ห้องตรวจ
            </label>
            <select
              required
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ทันตแพทย์ผู้รักษา
            </label>
            <select
              required
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName} {d.nickname ? `(${d.nickname})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 shadow-sm transition-colors"
            >
              {loading ? 'กำลังบันทึก...' : isAppointment ? '✓ บันทึกการแก้ไขนัดหมาย' : '✓ บันทึกการย้ายห้อง/แพทย์'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
