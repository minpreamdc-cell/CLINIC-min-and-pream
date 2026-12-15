'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Clock,
  Play,
  X,
  Phone,
  CheckCircle2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  RefreshCw,
} from 'lucide-react';
import { formatThaiDate, formatCurrency, formatPatientFullName, formatRoomDisplayName } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';

interface DoctorScheduleViewProps {
  currentUser: { username: string; fullName: string; role: string } | null;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  todayStr: string;
  appointments: any[];
  queueVisits: any[];
  doctors: any[];
  rooms: any[];
  roomDoctors: Record<string, string>;
  onRefresh: () => void;
  onUpdateVisitStatus: (visitId: string, newStatus: string) => Promise<void>;
  onSwitchToFullView?: () => void;
}

function formatShortThaiDayDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function getThaiAge(birthDate?: string | null): string {
  if (!birthDate) return '';
  const bd = new Date(birthDate);
  if (Number.isNaN(bd.getTime())) return '';
  const now = new Date();
  let years = now.getFullYear() - bd.getFullYear();
  let months = now.getMonth() - bd.getMonth();
  if (months < 0 || (months === 0 && now.getDate() < bd.getDate())) {
    years -= 1;
    months += 12;
  }
  return `${years} ปี ${months} เดือน`;
}

function formatTimeHHMM(isoStr?: string | null): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export default function DoctorScheduleView({
  currentUser,
  selectedDate,
  setSelectedDate,
  todayStr,
  appointments,
  queueVisits,
  doctors,
  rooms,
  roomDoctors,
  onRefresh,
  onUpdateVisitStatus,
  onSwitchToFullView,
}: DoctorScheduleViewProps) {
  const router = useRouter();
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [drawerData, setDrawerData] = useState<{ appointment?: any; visit?: any; patientId: string } | null>(null);
  const [patientDetail, setPatientDetail] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [moveRoomMap, setMoveRoomMap] = useState<Record<string, string>>({});
  const [movingVisitId, setMovingVisitId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Match logged-in dentist to Doctor record
  useEffect(() => {
    if (doctors.length === 0) return;
    if (selectedDoctorId && doctors.some((d) => d.id === selectedDoctorId)) return;

    const uName = (currentUser?.username || '').toLowerCase();
    const fName = (currentUser?.fullName || '').toLowerCase();

    const matched =
      doctors.find((d) => {
        const docName = (d.fullName || '').toLowerCase();
        const docNick = (d.nickname || '').toLowerCase();
        if (fName && (docName.includes(fName) || fName.includes(docName) || (docNick && fName.includes(docNick)))) {
          return true;
        }
        if (uName.includes('min') && (docNick.includes('มิน') || docName.includes('มิน'))) return true;
        if (uName.includes('preem') && (docNick.includes('พรีม') || docName.includes('พรีม'))) return true;
        return false;
      }) || doctors[0];

    if (matched) setSelectedDoctorId(matched.id);
  }, [doctors, currentUser, selectedDoctorId]);

  const activeDoctor = doctors.find((d) => d.id === selectedDoctorId) || doctors[0];

  // Fetch full patient details when drawer opens
  useEffect(() => {
    if (!drawerData?.patientId) {
      setPatientDetail(null);
      return;
    }
    setLoadingDetail(true);
    fetch(`/api/patients/${drawerData.patientId}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.patient) setPatientDetail(data.patient);
      })
      .catch(() => {})
      .finally(() => setLoadingDetail(false));
  }, [drawerData?.patientId]);

  // Filter doctor's appointments for the selected date
  const myAppointments = appointments
    .filter((a) => !selectedDoctorId || a.doctorId === selectedDoctorId)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Determine the room(s) assigned to this doctor today (prioritize daily room assignment, fallback to defaultRoomId)
  const myRooms = rooms.filter((r) => {
    if (!selectedDoctorId) return true;
    const assignedDocId = roomDoctors[r.id];
    const hasAssignedInRoomDoctors = Object.values(roomDoctors).includes(selectedDoctorId);
    const hasActiveVisitInRoom = queueVisits.some(
      (v) =>
        v.roomId === r.id &&
        v.doctorId === selectedDoctorId &&
        (v.status === 'WAITING_EXAM' || v.status === 'IN_EXAM')
    );

    if (hasAssignedInRoomDoctors) {
      return assignedDocId === selectedDoctorId || hasActiveVisitInRoom;
    }
    return activeDoctor?.defaultRoomId === r.id || hasActiveVisitInRoom;
  });

  const displayRooms = myRooms.length > 0 ? myRooms : rooms.slice(0, 1);

  const shiftDate = (days: number) => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const getWaitMins = (checkInTime?: string | null): number => {
    if (!checkInTime) return 0;
    const ms = new Date(checkInTime).getTime();
    if (Number.isNaN(ms)) return 0;
    return Math.max(0, Math.floor((nowMs - ms) / 60000));
  };

  const getLateMinutes = (app: any, visit?: any): number => {
    if (!app?.date || !app?.startTime) return 0;
    const apptMs = new Date(`${app.date}T${app.startTime}:00+07:00`).getTime();
    if (Number.isNaN(apptMs)) return 0;
    if (visit?.checkInTime) {
      const checkInMs = new Date(visit.checkInTime).getTime();
      const diff = Math.floor((checkInMs - apptMs) / 60000);
      return diff >= 1 ? diff : 0;
    }
    if (app.status === 'BOOKED' || app.status === 'CONFIRMED') {
      const diff = Math.floor((nowMs - apptMs) / 60000);
      return diff >= 1 ? diff : 0;
    }
    return 0;
  };

  const getEarlyMinutes = (app: any, visit?: any): number => {
    if (!app?.date || !app?.startTime || !visit?.checkInTime) return 0;
    const apptMs = new Date(`${app.date}T${app.startTime}:00+07:00`).getTime();
    const checkInMs = new Date(visit.checkInTime).getTime();
    if (Number.isNaN(apptMs) || Number.isNaN(checkInMs)) return 0;
    const diff = Math.floor((apptMs - checkInMs) / 60000);
    return diff >= 1 ? diff : 0;
  };

  const handleMoveRoom = async (visitId: string, currentRoomId: string) => {
    const targetRoomId = moveRoomMap[visitId] || currentRoomId;
    if (!targetRoomId || targetRoomId === currentRoomId) return;
    setMovingVisitId(visitId);
    try {
      const targetDocId = roomDoctors[targetRoomId] || selectedDoctorId;
      const res = await fetch(`/api/queue/${visitId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: targetRoomId,
          doctorId: targetDocId,
        }),
      });
      if (res.ok) onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setMovingVisitId(null);
    }
  };

  const handleStartExam = async (visitId: string) => {
    await onUpdateVisitStatus(visitId, 'IN_EXAM');
    router.push(`/emr/${visitId}`);
  };

  const getApptBadge = (app: any) => {
    const vStatus = app.visit?.status;
    if (app.status === 'RESCHEDULED') {
      return { text: 'เลื่อนนัด', cls: 'bg-purple-100 text-purple-800 border border-purple-200' };
    }
    if (app.status === 'CANCELLED' || app.status === 'NO_SHOW') {
      return { text: 'ยกเลิก', cls: 'bg-rose-100 text-rose-700 border border-rose-200' };
    }
    if (vStatus === 'COMPLETED') {
      return { text: 'เสร็จ', cls: 'bg-emerald-100 text-emerald-800 border border-emerald-200' };
    }
    if (vStatus === 'WAITING_PAYMENT') {
      return { text: 'รอชำระ', cls: 'bg-sky-100 text-sky-800 border border-sky-200' };
    }
    if (vStatus === 'IN_EXAM') {
      return { text: 'กำลังรักษา', cls: 'bg-teal-100 text-teal-800 border border-teal-200' };
    }
    if (vStatus === 'WAITING_EXAM') {
      return { text: 'มาแล้ว', cls: 'bg-blue-100 text-blue-800 border border-blue-200' };
    }
    if (app.notes?.includes('[คนไข้ขอเลื่อนนัดผ่าน LINE]')) {
      return { text: 'ขอเลื่อน LINE', cls: 'bg-fuchsia-100 text-fuchsia-800 border border-fuchsia-200' };
    }
    return { text: 'ยังไม่มา', cls: 'bg-slate-200/80 text-slate-600' };
  };

  // Drawer computed values
  const drawerVisit = drawerData?.visit || drawerData?.appointment?.visit;
  const drawerAppt = drawerData?.appointment || drawerVisit?.appointment;
  const drawerPatient = patientDetail || drawerAppt?.patient || drawerVisit?.patient;

  const drawerUnpaidTotal = (patientDetail?.invoices || []).reduce(
    (sum: number, inv: any) => sum + Number(inv.balanceDue || 0),
    0
  );
  const drawerDepositTotal = (patientDetail?.deposits || []).reduce(
    (sum: number, dep: any) => sum + Number(dep.remainingAmount ?? dep.amount ?? 0),
    0
  );
  const drawerNextAppt = (patientDetail?.appointments || [])
    .filter((a: any) => a.date > selectedDate && (a.status === 'BOOKED' || a.status === 'CONFIRMED'))
    .sort((a: any, b: any) => a.date.localeCompare(b.date))[0];
  const drawerPastVisits = (patientDetail?.visits || []).slice(0, 5);
  const drawerImages = (patientDetail?.documents || []).filter((doc: any) =>
    doc.fileUrl?.startsWith('data:image') || doc.fileType === 'XRAY' || doc.fileType === 'PHOTO'
  );

  // Timeline stage for drawer
  const vStat = drawerVisit?.status;
  const stageIdx =
    vStat === 'COMPLETED'
      ? 5
      : vStat === 'WAITING_PAYMENT'
      ? 4
      : vStat === 'IN_EXAM'
      ? 3
      : vStat === 'WAITING_EXAM'
      ? 2
      : drawerAppt
      ? 0
      : 1;

  // Summary stats for Top Bar (matches Screenshot #1: นัด X · ✓ Y · 🚫 Z · ? W · ยกเลิก/เลื่อน K)
  const statTotal = myAppointments.filter(
    (a) => a.status !== 'CANCELLED' && a.status !== 'RESCHEDULED'
  ).length;
  const statArrived = myAppointments.filter((a) => Boolean(a.visit)).length;
  const statNoShow = myAppointments.filter((a) => a.status === 'NO_SHOW').length;
  const statPending = myAppointments.filter(
    (a) => !a.visit && (a.status === 'BOOKED' || a.status === 'CONFIRMED')
  ).length;
  const statCancelOrMoved = myAppointments.filter(
    (a) => a.status === 'CANCELLED' || a.status === 'RESCHEDULED'
  ).length;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white px-4 py-2.5 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-slate-900 font-extrabold text-sm">
            <span>หน้าหลัก</span>
            <span className="text-slate-400">•</span>
            {doctors.length > 1 ? (
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="px-2 py-0.5 rounded-lg border border-transparent hover:border-slate-200 bg-transparent text-sm font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nickname || d.fullName}
                  </option>
                ))}
              </select>
            ) : (
              <span>{activeDoctor?.nickname || activeDoctor?.fullName || 'ตารางหมอ'}</span>
            )}
          </div>

          {/* Combined Thai Date Picker Bar: < เสาร์ 12 ธ.ค. 2569 ▾ > + วันนี้ */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50/70 divide-x divide-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="px-2 py-1.5 hover:bg-white text-slate-600 transition-colors"
                title="วันก่อนหน้า"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <label className="relative px-3 py-1 text-xs font-bold text-slate-800 cursor-pointer hover:bg-white flex items-center gap-1.5 select-none">
                <span>{formatShortThaiDayDate(selectedDate)}</span>
                <span className="text-[10px] text-slate-400">▾</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </label>
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="px-2 py-1.5 hover:bg-white text-slate-600 transition-colors"
                title="วันถัดไป"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="px-3 py-1.5 rounded-xl bg-[#1e5c45] hover:bg-emerald-900 text-white text-xs font-bold shadow-xs transition-colors"
            >
              วันนี้
            </button>

            {/* Summary Stats */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 font-medium pl-1">
              <span>
                นัด <strong className="text-slate-900">{statTotal}</strong>
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-emerald-700 font-semibold">
                ✓ {statArrived}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-rose-600 font-semibold" title="ไม่มาตามนัด">
                🚫 {statNoShow}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-600 font-semibold" title="ยังไม่มา">
                ? {statPending}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">
                ยกเลิก/เลื่อน <strong className="text-slate-800">{statCancelOrMoved}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="รีเฟรชข้อมูล"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          {onSwitchToFullView && (
            <button
              type="button"
              onClick={onSwitchToFullView}
              className="px-2.5 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 text-[11px] font-bold text-slate-600"
            >
              ดูตารางรวมคลินิก
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Doctor Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-start">
        {/* LEFT COLUMN (Compact 340px): นัดของฉันวันนี้ */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-[#1e5c45] text-white flex items-center justify-between">
            <h2 className="text-sm font-extrabold">
              นัดของฉันวันนี้ ({myAppointments.length})
            </h2>
            <span className="text-[11px] text-emerald-100 font-medium">
              คลิกชื่อเพื่อดูประวัติ
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[72vh] overflow-y-auto">
            {myAppointments.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 italic">
                ไม่มีนัดหมายสำหรับวันนี้
              </div>
            ) : (
              myAppointments.map((app) => {
                const badge = getApptBadge(app);
                const lateM = getLateMinutes(app, app.visit);
                const isDone =
                  ['IN_EXAM', 'WAITING_PAYMENT', 'COMPLETED'].includes(app.visit?.status) ||
                  app.status === 'RESCHEDULED' ||
                  app.status === 'CANCELLED' ||
                  app.status === 'NO_SHOW';
                const isSelected = drawerData?.appointment?.id === app.id;
                return (
                  <div
                    key={app.id}
                    onClick={() =>
                      setDrawerData({
                        appointment: app,
                        visit: app.visit || undefined,
                        patientId: app.patientId,
                      })
                    }
                    className={`px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/90 border-l-4 border-l-emerald-700'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-slate-500 shrink-0 w-10">
                        {app.startTime}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {formatPatientFullName(app.patient)}
                          </span>
                          <LineStatusBadge connected={app.patient?.lineUserId} />
                        </div>
                        {app.notes && (
                          <p className="text-[10px] text-amber-700 truncate mt-0.5">
                            📝 {app.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isDone && lateM > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold">
                          ช้า {lateM} น.
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: ห้องตรวจ & คิวรอตรวจ */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {displayRooms.map((room) => {
              const roomVisits = queueVisits.filter(
                (v) =>
                  v.roomId === room.id &&
                  (!selectedDoctorId || v.doctorId === selectedDoctorId)
              );
              const inExamList = roomVisits.filter((v) => v.status === 'IN_EXAM');
              const waitingList = roomVisits.filter((v) => v.status === 'WAITING_EXAM');
              const maxWait = waitingList.reduce(
                (max, v) => Math.max(max, getWaitMins(v.checkInTime)),
                0
              );
              const maxDelay = waitingList.reduce(
                (max, v) => Math.max(max, getWaitMins(v.checkInTime), getLateMinutes(v.appointment, v)),
                0
              );

              return (
                <div
                  key={room.id}
                  className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden w-full max-w-[380px]"
                >
                  {/* Room Dark Green Header */}
                  <div className="px-4 py-3 bg-[#1e5c45] text-white space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold">
                        {(room.name || '').replace(/\s*\([^)]*\)\s*$/, '').trim()} · รักษา {inExamList.length} · รอ {waitingList.length}
                      </h3>
                      {(maxDelay > 0 || maxWait > 0) && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold inline-flex items-center gap-1 shadow-sm">
                          <Clock className="w-3 h-3" />
                          <span>ช้ากว่านัด ~{maxDelay || maxWait} น.</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-100">
                      {activeDoctor?.nickname || activeDoctor?.fullName} • 09:00–20:00
                    </p>
                  </div>

                  <div className="p-3.5 space-y-3">
                    {/* In Exam Section */}
                    {inExamList.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold text-teal-700 text-center">
                          — กำลังรักษา —
                        </div>
                        {inExamList.map((v) => (
                          <div
                            key={v.id}
                            className="p-3 rounded-xl border-2 border-teal-400 bg-teal-50/50 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                <span className="px-2 py-0.5 rounded-md bg-teal-700 text-white font-mono text-xs font-extrabold shrink-0">
                                  {v.queueNumber}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDrawerData({
                                          visit: v,
                                          appointment: v.appointment,
                                          patientId: v.patientId,
                                        })
                                      }
                                      className="text-xs font-extrabold text-slate-900 hover:text-teal-700 text-left"
                                    >
                                      {v.patient.title} {v.patient.firstNameTh} {v.patient.lastNameTh}
                                      {formatPatientFullName(v.patient, false).includes('(')
                                        ? ` (${formatPatientFullName(v.patient, false).split('(')[1]}`
                                        : ''}
                                    </button>
                                    <LineStatusBadge connected={v.patient?.lineUserId} />
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {v.patient.dn} • {v.visitNumber} • {formatTimeHHMM(v.checkInTime)} น.
                                  </p>
                                  <p className="text-[11px] text-slate-600">
                                    {v.doctor?.nickname || activeDoctor?.nickname}
                                    {v.appointment?.typeName ? ` • ${v.appointment.typeName}` : ''}
                                  </p>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold shrink-0">
                                กำลังตรวจ
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/emr/${v.id}`}
                                className="px-3 py-1.5 rounded-lg bg-[#1e40af] hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1 shadow-sm"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>เริ่มรักษา</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() =>
                                  setDrawerData({
                                    visit: v,
                                    appointment: v.appointment,
                                    patientId: v.patientId,
                                  })
                                }
                                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold"
                              >
                                เปิดการรักษา
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/70">
                              <select
                                value={moveRoomMap[v.id] || v.roomId}
                                onChange={(e) =>
                                  setMoveRoomMap((prev) => ({ ...prev, [v.id]: e.target.value }))
                                }
                                className="flex-1 px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-slate-700"
                              >
                                {rooms.map((r) => {
                                  const rDoc = doctors.find((d) => d.id === roomDoctors[r.id]);
                                  return (
                                    <option key={r.id} value={r.id}>
                                      {formatRoomDisplayName(r.name, rDoc)}
                                    </option>
                                  );
                                })}
                              </select>
                              <button
                                type="button"
                                disabled={
                                  movingVisitId === v.id ||
                                  (moveRoomMap[v.id] || v.roomId) === v.roomId
                                }
                                onClick={() => handleMoveRoom(v.id, v.roomId)}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold text-slate-700"
                              >
                                ย้าย
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Waiting Queue Section */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-slate-400 text-center">
                        — รอคิว —
                      </div>
                      {waitingList.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-400 italic">
                          ไม่มีคนไข้รอคิวในห้องนี้
                        </div>
                      ) : (
                        waitingList.map((v) => {
                          const waitM = getWaitMins(v.checkInTime);
                          const lateM = v.appointment ? getLateMinutes(v.appointment, v) : 0;
                          const earlyM = v.appointment ? getEarlyMinutes(v.appointment, v) : 0;
                          return (
                            <div
                              key={v.id}
                              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                  <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white font-mono text-xs font-extrabold shrink-0">
                                    {v.queueNumber}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDrawerData({
                                            visit: v,
                                            appointment: v.appointment,
                                            patientId: v.patientId,
                                          })
                                        }
                                        className="text-xs font-extrabold text-slate-900 hover:text-sky-700 text-left"
                                      >
                                        {v.patient.title} {v.patient.firstNameTh} {v.patient.lastNameTh}
                                      {formatPatientFullName(v.patient, false).includes('(')
                                        ? ` (${formatPatientFullName(v.patient, false).split('(')[1]}`
                                        : ''}
                                      </button>
                                      <LineStatusBadge connected={v.patient?.lineUserId} />
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      {v.patient.dn} • {formatTimeHHMM(v.checkInTime)} น.
                                    </p>
                                    <p className="text-[11px] text-slate-600">
                                      {v.doctor?.nickname || activeDoctor?.nickname}
                                      {v.appointment?.typeName ? ` • ${v.appointment.typeName}` : ''}
                                    </p>
                                    {lateM > 0 && (
                                      <p className="text-[11px] font-bold text-rose-600 mt-0.5">
                                        มาช้ากว่านัด {lateM} น.
                                      </p>
                                    )}
                                    {earlyM > 0 && (
                                      <p className="text-[11px] text-slate-600 mt-0.5">
                                        มาก่อนนัด {earlyM} น.
                                      </p>
                                    )}
                                    {v.appointment?.notes && (
                                      <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 mt-1">
                                        📝 {v.appointment.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <span
                                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-rose-600 text-white shadow-sm"
                                >
                                  รอ {waitM} น.
                                </span>
                              </div>

                              {/* Action Buttons */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleStartExam(v.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#1e40af] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1 shadow-sm"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>เริ่มรักษา</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDrawerData({
                                      visit: v,
                                      appointment: v.appointment,
                                      patientId: v.patientId,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold"
                                >
                                  เปิดการรักษา
                                </button>
                              </div>

                              {/* Move Room Row */}
                              <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/70">
                                <select
                                  value={moveRoomMap[v.id] || v.roomId}
                                  onChange={(e) =>
                                    setMoveRoomMap((prev) => ({ ...prev, [v.id]: e.target.value }))
                                  }
                                  className="flex-1 px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-slate-700"
                                >
                                  {rooms.map((r) => {
                                    const rDoc = doctors.find((d) => d.id === roomDoctors[r.id]);
                                    return (
                                      <option key={r.id} value={r.id}>
                                        {formatRoomDisplayName(r.name, rDoc)}
                                      </option>
                                    );
                                  })}
                                </select>
                                <button
                                  type="button"
                                  disabled={
                                    movingVisitId === v.id ||
                                    (moveRoomMap[v.id] || v.roomId) === v.roomId
                                  }
                                  onClick={() => handleMoveRoom(v.id, v.roomId)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-[11px] font-bold text-slate-700"
                                >
                                  ย้าย
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SLIDE-OVER PATIENT SUMMARY DRAWER (Matches Screenshot #2) */}
      {drawerData && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {formatPatientFullName(drawerPatient)}
                  </h3>
                  <LineStatusBadge connected={drawerPatient?.lineUserId} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-semibold text-slate-700">{drawerPatient?.dn}</span>
                  {drawerPatient?.birthDate && (
                    <>
                      <span>•</span>
                      <span>{getThaiAge(drawerPatient.birthDate)}</span>
                    </>
                  )}
                  {drawerPatient?.phone && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 font-mono text-rose-700 font-semibold">
                        <Phone className="w-3 h-3" />
                        {drawerPatient.phone}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerData(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingDetail && !patientDetail && (
                <div className="text-xs text-slate-400 text-center py-2">กำลังโหลดประวัติคนไข้...</div>
              )}

              {/* Today Status Card */}
              <div
                className={`p-3.5 rounded-xl border space-y-1 ${
                  vStat === 'COMPLETED'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : vStat === 'IN_EXAM'
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : vStat === 'WAITING_EXAM'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
                }`}
              >
                <div className="text-sm font-extrabold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {vStat === 'COMPLETED'
                      ? 'เสร็จแล้ววันนี้'
                      : vStat === 'WAITING_PAYMENT'
                      ? 'ตรวจเสร็จ • รอชำระเงิน'
                      : vStat === 'IN_EXAM'
                      ? `กำลังตรวจรักษา (คิว #${drawerVisit.queueNumber})`
                      : vStat === 'WAITING_EXAM'
                      ? `เช็กอินแล้ว • รอตรวจ (คิว #${drawerVisit.queueNumber})`
                      : drawerAppt?.status === 'RESCHEDULED'
                      ? 'เลื่อนนัดไปวันอื่นแล้ว'
                      : 'นัดหมายวันนี้ (ยังไม่เช็กอิน)'}
                  </span>
                </div>
                {drawerVisit?.checkInTime && (
                  <p className="text-xs opacity-80">
                    เช็คอินเวลา {formatTimeHHMM(drawerVisit.checkInTime)} น.
                  </p>
                )}
              </div>

              {/* 6-Step Progress Timeline */}
              <div className="px-1 py-2">
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  {['นัด', 'เช็คอิน', 'รอตรวจ', 'กำลังรักษา', 'รอชำระ', 'เสร็จ'].map((label, idx) => {
                    const done = idx <= stageIdx;
                    return (
                      <div key={label} className="flex flex-col items-center gap-1 flex-1">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            done
                              ? 'bg-emerald-700 text-white'
                              : 'bg-slate-200 text-slate-400'
                          }`}
                        >
                          {done ? '✓' : idx + 1}
                        </span>
                        <span className={done ? 'font-bold text-slate-800' : 'text-slate-400'}>
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* X-Ray / Images Strip */}
              {drawerImages.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {drawerImages.slice(0, 4).map((doc: any) => (
                      <div
                        key={doc.id}
                        className="w-16 h-16 rounded-lg border border-slate-200 bg-slate-900 overflow-hidden shrink-0 relative"
                      >
                        <img
                          src={doc.fileUrl}
                          alt={doc.title || 'X-Ray'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                    <Link
                      href={`/patients/${drawerData.patientId}`}
                      className="text-xs font-bold text-sky-700 hover:underline shrink-0 flex items-center gap-1 px-2"
                    >
                      <span>ดูภาพทั้งหมด</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}

              {/* Financial Summary Pills */}
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                  ค้างชำระ {formatCurrency(drawerUnpaidTotal)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                  เงินล่วงหน้าคงเหลือ {formatCurrency(drawerDepositTotal)}
                </span>
              </div>

              {/* Today's Appointment Details */}
              {drawerAppt && (
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <h4 className="text-xs font-extrabold text-slate-800">วันนี้</h4>
                  <p className="text-xs text-slate-700">
                    นัด {drawerAppt.startTime} • {drawerAppt.doctor?.nickname || activeDoctor?.nickname} •{' '}
                    {drawerAppt.typeName || drawerAppt.type?.name || 'ตรวจรักษาทั่วไป'}
                  </p>
                  {drawerAppt.notes && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      📝 {drawerAppt.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Next Appointment */}
              {drawerNextAppt && (
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <h4 className="text-xs font-extrabold text-slate-800">นัดถัดไป</h4>
                  <p className="text-xs text-slate-700">
                    {formatThaiDate(drawerNextAppt.date)} {drawerNextAppt.startTime} •{' '}
                    {drawerNextAppt.doctor?.nickname || ''} •{' '}
                    {drawerNextAppt.typeName || drawerNextAppt.type?.name || 'นัดติดตาม'}
                  </p>
                </div>
              )}

              {/* Recent Treatments */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-extrabold text-slate-800">การรักษาล่าสุด</h4>
                {drawerPastVisits.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">ยังไม่มีประวัติการรักษาก่อนหน้า</p>
                ) : (
                  <div className="space-y-2.5">
                    {drawerPastVisits.map((pv: any) => (
                      <div key={pv.id} className="text-xs space-y-0.5 pb-2 border-b border-slate-100 last:border-b-0">
                        <p className="font-bold text-slate-800">
                          {formatThaiDate(pv.visitDate)} • {pv.doctor?.nickname || ''}
                          {pv.treatmentItems?.length > 0
                            ? ` • ${pv.treatmentItems.map((t: any) => t.procedureName).join(', ')}`
                            : ''}
                        </p>
                        {pv.medicalRecord?.treatmentDescription && (
                          <p className="text-slate-600 leading-snug">
                            {pv.medicalRecord.treatmentDescription}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer Buttons */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center gap-2">
              <Link
                href={`/patients/${drawerData.patientId}`}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-800"
              >
                เปิดประวัติเต็ม
              </Link>
              {drawerVisit ? (
                <Link
                  href={`/emr/${drawerVisit.id}`}
                  className="flex-1 text-center px-4 py-2 rounded-xl bg-[#1e5c45] hover:bg-emerald-900 text-white text-xs font-bold shadow-sm"
                >
                  เปิด visit วันนี้ / เข้าตรวจ EMR
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setDrawerData(null)}
                  className="flex-1 px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-700"
                >
                  ปิดหน้าต่าง
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
