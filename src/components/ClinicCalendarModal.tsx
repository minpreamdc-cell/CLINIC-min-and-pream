'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X, Stethoscope, CheckCircle2 } from 'lucide-react';
import { formatPatientFullName, formatThaiDate } from '@/lib/utils';

interface ClinicCalendarModalProps {
  isOpen: boolean;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onSelectTime?: (timeStr: string) => void;
  onClose: () => void;
}

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function parseDateParts(dateStr: string): { year: number; month: number } {
  const parts = (dateStr || '').split('-').map(Number);
  if (parts.length >= 2 && parts[0] > 2000 && parts[1] >= 1 && parts[1] <= 12) {
    return { year: parts[0], month: parts[1] - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function toYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getBangkokTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default function ClinicCalendarModal({
  isOpen,
  selectedDate,
  onSelectDate,
  onSelectTime,
  onClose,
}: ClinicCalendarModalProps) {
  const initial = parseDateParts(selectedDate);
  const [viewYear, setViewYear] = useState<number>(initial.year);
  const [viewMonth, setViewMonth] = useState<number>(initial.month);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const next = parseDateParts(selectedDate);
    setViewYear(next.year);
    setViewMonth(next.month);
  }, [isOpen, selectedDate]);

  useEffect(() => {
    if (!isOpen) return;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startDate = toYmd(viewYear, viewMonth, 1);
    const endDate = toYmd(viewYear, viewMonth, daysInMonth);

    setLoading(true);
    fetch(`/api/appointments?startDate=${startDate}&endDate=${endDate}&sort=asc`, {
      cache: 'no-store',
    })
      .then((res) => res.json())
      .then((data) => {
        setAppointments(data.appointments || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen, viewYear, viewMonth]);

  const activeAppointments = useMemo(
    () => appointments.filter((a) => a.status !== 'CANCELLED'),
    [appointments]
  );

  const countsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const app of activeAppointments) {
      map[app.date] = (map[app.date] || 0) + 1;
    }
    return map;
  }, [activeAppointments]);

  const selectedDayAppointments = useMemo(
    () =>
      activeAppointments
        .filter((a) => a.date === selectedDate)
        .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || '')),
    [activeAppointments, selectedDate]
  );

  if (!isOpen) return null;

  const todayStr = getBangkokTodayStr();
  const isSelectedPast = selectedDate < todayStr;
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overscroll-contain animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[88vh] overscroll-contain">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">ปฏิทินและตารางนัดหมายของคลินิก</h3>
              <p className="text-[11px] text-sky-200/90">
                คลิกเลือกวันที่บนปฏิทินเพื่อดูตารางนัดหมายของคลินิกและเลือกวันนัดได้ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* Left: Monthly Calendar */}
          <div className="md:col-span-6 p-4 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/40 overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-sm font-extrabold text-slate-900">
                {THAI_MONTHS[viewMonth]} พ.ศ. {viewYear + 543}
              </div>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-3 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px]">
              <span className="font-bold text-amber-900">
                วันปัจจุบัน: {formatThaiDate(todayStr)}
              </span>
              <button
                type="button"
                onClick={() => {
                  const t = parseDateParts(todayStr);
                  setViewYear(t.year);
                  setViewMonth(t.month);
                  onSelectDate(todayStr);
                }}
                className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] transition-colors shrink-0"
              >
                ไปวันนี้
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
              {WEEKDAYS.map((day, idx) => (
                <div
                  key={day}
                  className={`text-[11px] font-bold py-1 ${
                    idx === 0 ? 'text-rose-500' : 'text-slate-500'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((day, idx) => {
                if (!day) {
                  return <div key={`empty-${idx}`} className="h-12 rounded-xl" />;
                }
                const dateStr = toYmd(viewYear, viewMonth, day);
                const count = countsByDate[dateStr] || 0;
                const isSelected = dateStr === selectedDate;
                const isToday = dateStr === todayStr;
                const isPast = dateStr < todayStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => onSelectDate(dateStr)}
                    className={`h-12 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all relative ${
                      isSelected
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm ring-2 ring-sky-200'
                        : isToday
                        ? 'bg-amber-50 text-amber-950 border-amber-400 ring-2 ring-amber-200 hover:bg-amber-100/70'
                        : isPast
                        ? 'bg-slate-50/70 text-slate-400 border-slate-200/60 hover:bg-slate-100/70'
                        : count > 0
                        ? 'bg-white text-slate-800 border-sky-200 hover:border-sky-400 hover:bg-sky-50/50'
                        : 'bg-white text-slate-600 border-slate-200/80 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isToday && (
                      <span
                        className={`absolute -top-1.5 px-1 rounded text-[8px] font-extrabold leading-tight ${
                          isSelected ? 'bg-amber-400 text-slate-950' : 'bg-amber-500 text-white'
                        }`}
                      >
                        วันนี้
                      </span>
                    )}
                    <span className="text-xs font-extrabold leading-none">{day}</span>
                    {count > 0 ? (
                      <span
                        className={`text-[9px] font-bold px-1.5 rounded-full leading-tight ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : isPast
                            ? 'bg-slate-200/80 text-slate-500'
                            : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        {count} นัด
                      </span>
                    ) : (
                      <span className={`text-[9px] leading-tight ${isSelected ? 'text-sky-100' : 'text-slate-300'}`}>
                        {isPast ? '-' : 'ว่าง'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Clinic Schedule for Selected Date */}
          <div className="md:col-span-6 p-4 flex flex-col min-h-0 bg-white">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 shrink-0">
              <div>
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                  <span>ตารางนัดหมายคลินิก: {formatThaiDate(selectedDate)}</span>
                  {selectedDate === todayStr && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      วันนี้
                    </span>
                  )}
                  {isSelectedPast && (
                    <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                      ผ่านมาแล้ว
                    </span>
                  )}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {loading
                    ? 'กำลังโหลดข้อมูล...'
                    : `มีทั้งหมด ${selectedDayAppointments.length} นัดหมายในวันนี้`}
                </p>
              </div>
              {!isSelectedPast && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ใช้วันนี้</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain mt-3 space-y-2 pr-1">
              {loading ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  กำลังโหลดตารางนัดหมายคลินิก...
                </div>
              ) : selectedDayAppointments.length === 0 ? (
                <div className="py-10 text-center rounded-2xl bg-emerald-50/50 border border-dashed border-emerald-200 px-4">
                  <p className="text-xs font-bold text-emerald-800">
                    วันนี้ยังไม่มีรายการนัดหมาย
                  </p>
                  <p className="text-[11px] text-emerald-600 mt-0.5">
                    คลินิกว่าง สามารถเลือกเวลาที่ต้องการได้เลย
                  </p>
                </div>
              ) : (
                selectedDayAppointments.map((app) => (
                  <div
                    key={app.id}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-colors flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 text-[11px] font-mono font-bold">
                          <Clock className="w-3 h-3" />
                          {app.startTime} - {app.endTime} น.
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 truncate">
                          {formatPatientFullName(app.patient, false)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 flex items-center gap-1.5 flex-wrap">
                        <Stethoscope className="w-3 h-3 text-teal-600 shrink-0" />
                        <span>{app.doctor?.nickname || app.doctor?.fullName || '-'}</span>
                        <span>•</span>
                        <span>{app.room?.name?.split(' ')[0] || ''}</span>
                        <span>•</span>
                        <span className="text-sky-800 font-semibold">
                          {app.typeName || 'ตรวจทั่วไป'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          app.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : app.status === 'RESCHEDULE_REQUESTED'
                            ? 'bg-fuchsia-100 text-fuchsia-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {app.status === 'CONFIRMED'
                          ? 'ยืนยันแล้ว'
                          : app.status === 'RESCHEDULE_REQUESTED'
                          ? 'ขอเลื่อนนัด'
                          : 'นัดแล้ว'}
                      </span>
                      {!isSelectedPast && onSelectTime && app.endTime && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTime(app.endTime);
                            onClose();
                          }}
                          className="text-[10px] font-bold text-sky-700 hover:underline"
                        >
                          ต่อคิว {app.endTime} น.
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
