'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Clock,
  Calendar,
  UserPlus,
  PlusCircle,
  Search,
  UserCheck,
  CheckCircle,
  Stethoscope,
  CreditCard,
  AlertCircle,
  Filter,
  ChevronRight,
  ShieldAlert,
  Volume2,
  Tv,
  ArrowUp,
  ArrowDown,
  CalendarClock,
  Timer,
  Pencil,
  GripVertical,
  XCircle,
} from 'lucide-react';
import { formatThaiDate, formatCurrency, formatPatientFullName, formatRoomDisplayName } from '@/lib/utils';
import NewAppointmentModal from '@/components/NewAppointmentModal';
import WalkInModal from '@/components/WalkInModal';
import NewPatientModal from '@/components/NewPatientModal';
import RescheduleModal from '@/components/RescheduleModal';
import DoctorScheduleView from '@/components/DoctorScheduleView';
import PatientSearchModal from '@/components/PatientSearchModal';
import SendToExamModal from '@/components/SendToExamModal';
import CounterTreatmentModal from '@/components/CounterTreatmentModal';

function getLocalDateStr(): string {
  const now = new Date();
  const bangkok = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return bangkok.toISOString().split('T')[0];
}

function renderLineBadge(lineUserId?: string | null) {
  if (lineUserId) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0 rounded border border-emerald-200 bg-emerald-50/90 text-emerald-700 text-[9px] font-semibold leading-4"
        title="เชื่อมต่อ LINE OA แล้ว"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#06C755]" />
        LINE
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center px-1.5 py-0 rounded border border-slate-200/80 bg-slate-50 text-slate-400 text-[9px] font-medium leading-4"
      title="คนไข้ยังไม่เชื่อมต่อ LINE OA"
    >
      ยังไม่เชื่อม LINE
    </span>
  );
}

let latestFetchSeq = 0;

export default function TodayQueueCalendarPage() {
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr());
  const [rangeMode, setRangeMode] = useState<boolean>(false);
  const [endDate, setEndDate] = useState<string>(() => getLocalDateStr());
  const [viewMode, setViewMode] = useState<'ROOM' | 'DOCTOR'>('ROOM');
  const [compactSchedule, setCompactSchedule] = useState<boolean>(false);
  const [slotStepMinutes, setSlotStepMinutes] = useState<10 | 15 | 30>(30);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draggingApp, setDraggingApp] = useState<any | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [activeCardMenuId, setActiveCardMenuId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [sendExamVisit, setSendExamVisit] = useState<any | null>(null);
  const [counterTreatmentVisit, setCounterTreatmentVisit] = useState<any | null>(null);
  const [pendingDropMove, setPendingDropMove] = useState<{
    app: any;
    targetTime: string;
    targetRoomId: string;
    targetDoctorId: string;
  } | null>(null);
  const [confirmingDropMove, setConfirmingDropMove] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ username: string; fullName: string; role: string } | null>(null);
  const [forceFullClinicView, setForceFullClinicView] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setCurrentUser(data.user);
      })
      .catch(() => {});
  }, []);

  const [appointments, setAppointments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [appointmentTypes, setAppointmentTypes] = useState<any[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<any[]>([]);
  const [roomDoctors, setRoomDoctors] = useState<Record<string, string>>({});

  const [queueVisits, setQueueVisits] = useState<any[]>([]);
  const [queueStats, setQueueStats] = useState<any>({
    total: 0,
    waitingExam: 0,
    inExam: 0,
    waitingPayment: 0,
    completed: 0,
  });

  // Modals state
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<{
    appointment?: any;
    visit?: any;
  } | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Selected slot for pre-filling appointment modal
  const [modalPreFill, setModalPreFill] = useState<{
    date?: string;
    time?: string;
    doctorId?: string;
    roomId?: string;
  }>({});

  const fetchData = async () => {
    const seq = ++latestFetchSeq;
    setLoading(true);
    setLoadError(null);
    try {
      const effectiveEnd = endDate >= selectedDate ? endDate : selectedDate;
      const queryStr = rangeMode
        ? `startDate=${selectedDate}&endDate=${effectiveEnd}`
        : `date=${selectedDate}`;

      const [appRes, queueRes] = await Promise.all([
        fetch(`/api/appointments?${queryStr}`, { cache: 'no-store' }),
        fetch(`/api/queue?${queryStr}`, { cache: 'no-store' }),
      ]);

      if (appRes.status === 401 || queueRes.status === 401) {
        window.location.href = '/login';
        return;
      }

      if (!appRes.ok || !queueRes.ok) {
        throw new Error(`โหลดข้อมูลไม่สำเร็จ (${appRes.status}/${queueRes.status})`);
      }

      const [appData, queueData] = await Promise.all([
        appRes.json(),
        queueRes.json(),
      ]);

      if (seq !== latestFetchSeq) return;

      setAppointments(appData.appointments || []);
      setDoctors(appData.doctors || []);
      setRooms(appData.rooms || []);
      setAppointmentTypes(appData.appointmentTypes || []);
      setBlockedSlots(appData.blockedSlots || []);
      setRoomDoctors(appData.roomDoctors || {});

      setQueueVisits(queueData.visits || []);
      if (queueData.stats) setQueueStats(queueData.stats);
    } catch (e: any) {
      if (seq !== latestFetchSeq) return;
      console.error(e);
      setLoadError(e?.message || 'ไม่สามารถโหลดข้อมูลคิวและตารางนัดหมายได้');
    } finally {
      if (seq === latestFetchSeq) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000); // 60s live sync
    const timer = setInterval(() => setNowMs(Date.now()), 30000); // 30s wait-time refresh
    return () => {
      clearInterval(interval);
      clearInterval(timer);
    };
  }, [selectedDate, endDate, rangeMode]);

  const formatDurationMinutes = (mins: number): string => {
    if (mins < 60) return `${mins} นาที`;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hours} ชม. ${rem} นาที` : `${hours} ชม.`;
  };

  const getWaitingMinutes = (checkInTime: string | Date): number => {
    if (!checkInTime) return 0;
    return Math.max(0, Math.floor((nowMs - new Date(checkInTime).getTime()) / 60000));
  };

  const getLateMinutes = (app: any, visit?: any): number => {
    if (!app?.date || !app?.startTime) return 0;
    const apptMs = new Date(`${app.date}T${app.startTime}:00`).getTime();
    if (Number.isNaN(apptMs)) return 0;

    if (visit?.checkInTime) {
      const diff = Math.floor((new Date(visit.checkInTime).getTime() - apptMs) / 60000);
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
    const apptMs = new Date(`${app.date}T${app.startTime}:00`).getTime();
    if (Number.isNaN(apptMs)) return 0;
    const diff = Math.floor((apptMs - new Date(visit.checkInTime).getTime()) / 60000);
    return diff >= 1 ? diff : 0;
  };

  const handleReorderQueue = async (visitId: string, targetVisitId: string) => {
    setReorderingId(visitId);
    try {
      const res = await fetch('/api/queue/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitId, targetVisitId }),
      });
      if (res.ok) {
        await fetchData();
      }
    } catch (err) {
      console.error('Reorder queue error:', err);
    } finally {
      setReorderingId(null);
    }
  };

  const handleSlotClick = (timeStr: string, columnId: string) => {
    setModalPreFill({
      date: selectedDate,
      time: timeStr,
      roomId: viewMode === 'ROOM' ? columnId : undefined,
      doctorId:
        viewMode === 'DOCTOR'
          ? columnId
          : roomDoctors[columnId] || doctors.find((d) => d.defaultRoomId === columnId)?.id,
    });
    setIsAppModalOpen(true);
  };

  const handleAssignRoomDoctor = async (targetRoomId: string, targetDoctorId: string) => {
    setRoomDoctors((prev) => ({ ...prev, [targetRoomId]: targetDoctorId }));
    try {
      const res = await fetch('/api/rooms/daily-doctor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          roomId: targetRoomId,
          doctorId: targetDoctorId,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.roomDoctors) setRoomDoctors(data.roomDoctors);
      }
    } catch (err) {
      console.error('Assign daily room doctor error:', err);
    }
  };

  const handleCheckIn = async (appointmentId: string) => {
    try {
      const res = await fetch('/api/queue/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointmentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      fetchData();
    } catch (err: any) {
      console.error(err.message || 'Check-in failed');
    }
  };

  const handleUpdateVisitStatus = async (visitId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/queue/${visitId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  // Trigger Thai voice call & broadcast to TV Queue Screen
  const handleCallQueueVoice = (v: any) => {
    const patientName = `${v.patient.firstNameTh} ${v.patient.lastNameTh}`;
    const roomName = v.room.name.split('(')[0].trim();
    const doctorName = v.doctor.nickname || v.doctor.fullName;

    try {
      localStorage.setItem(
        'clinic_tv_queue_call',
        JSON.stringify({
          queueNumber: v.queueNumber,
          patientName,
          roomName,
          doctorName,
          timestamp: Date.now(),
        })
      );
    } catch {}

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(
          `ขอเชิญหมายเลขคิวที่ ${v.queueNumber}, คุณ ${patientName}, ที่ ${roomName} ค่ะ`
        );
        utterance.lang = 'th-TH';
        utterance.rate = 0.92;
        window.speechSynthesis.speak(utterance);
      } catch {}
    }
  };

  // Generate time slots from 09:00 to 22:00 according to selected interval (10 / 15 / 30 mins)
  const timeSlots: string[] = [];
  for (let m = 9 * 60; m < 22 * 60; m += slotStepMinutes) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    timeSlots.push(`${hh}:${mm}`);
  }
  timeSlots.push('22:00');

  const addMinutesToTime = (timeStr: string, minsToAdd: number): string => {
    const [h, m] = timeStr.split(':').map(Number);
    const total = h * 60 + m + minsToAdd;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };

  const columns = viewMode === 'ROOM' ? rooms : doctors;

  if (currentUser?.role === 'DENTIST' && !forceFullClinicView) {
    if (loading && rooms.length === 0) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-sm">
          <div className="w-8 h-8 border-4 border-emerald-200 border-t-emerald-700 rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-700">กำลังโหลดตารางออกตรวจทันตแพทย์...</p>
        </div>
      );
    }
    return (
      <DoctorScheduleView
        currentUser={currentUser}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        todayStr={getLocalDateStr()}
        appointments={appointments}
        queueVisits={queueVisits}
        doctors={doctors}
        rooms={rooms}
        roomDoctors={roomDoctors}
        onRefresh={fetchData}
        onUpdateVisitStatus={handleUpdateVisitStatus}
        onSwitchToFullView={() => setForceFullClinicView(true)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner: Date Selector & Quick Action Buttons */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex bg-slate-100 p-0.5 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setRangeMode(false)}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                !rangeMode ? 'bg-white text-sky-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              รายวัน
            </button>
            <button
              type="button"
              onClick={() => {
                setRangeMode(true);
                if (endDate < selectedDate) setEndDate(selectedDate);
              }}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                rangeMode ? 'bg-white text-sky-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              เลือกช่วงวันที่
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500">
              {rangeMode ? 'ตั้งแต่:' : 'เลือกวันที่:'}
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                if (endDate < e.target.value) setEndDate(e.target.value);
              }}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-xl bg-white shadow-sm focus:ring-2 focus:ring-sky-500 focus:outline-none text-slate-800"
            />
            {rangeMode && (
              <>
                <span className="text-xs font-bold text-slate-500">ถึง:</span>
                <input
                  type="date"
                  value={endDate}
                  min={selectedDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-xl bg-white shadow-sm focus:ring-2 focus:ring-sky-500 focus:outline-none text-slate-800"
                />
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().split('T')[0];
              setRangeMode(false);
              setSelectedDate(today);
              setEndDate(today);
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
          >
            วันนี้
          </button>
          <button
            type="button"
            onClick={() => {
              const today = new Date();
              const next7 = new Date(today.getTime() + 6 * 86400000);
              setRangeMode(true);
              setSelectedDate(today.toISOString().split('T')[0]);
              setEndDate(next7.toISOString().split('T')[0]);
            }}
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
          >
            7 วัน
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              const start = new Date(now.getFullYear(), now.getMonth(), 1);
              const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
              const fmt = (d: Date) =>
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              setRangeMode(true);
              setSelectedDate(fmt(start));
              setEndDate(fmt(end));
            }}
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
          >
            เดือนนี้
          </button>
          <span className="text-xs font-medium text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200">
            {rangeMode
              ? `${formatThaiDate(selectedDate)} – ${formatThaiDate(endDate >= selectedDate ? endDate : selectedDate)}`
              : formatThaiDate(selectedDate, true)}
          </span>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/tv-queue"
            target="_blank"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center gap-1.5"
          >
            <Tv className="w-4 h-4 text-indigo-600" />
            <span>เปิดจอ TV เรียกคิว</span>
          </Link>
          <button
            type="button"
            onClick={() => setIsSearchModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5"
          >
            <Search className="w-4 h-4 text-slate-500" />
            <span>ค้นหาคนไข้</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPatientModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4 text-sky-600" />
            <span>+ คนไข้ใหม่</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalPreFill({ date: selectedDate, time: '10:00' });
              setIsAppModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 shadow-md shadow-sky-600/20 transition-all flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ เพิ่มนัดหมาย</span>
          </button>
          <button
            type="button"
            onClick={() => setIsWalkInModalOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-600/20 transition-all flex items-center gap-1.5"
          >
            <UserCheck className="w-4 h-4" />
            <span>+ รับ Walk-in</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="text-xs font-medium text-rose-800">
            ⚠️ {loadError}
          </div>
          <button
            type="button"
            onClick={() => fetchData()}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 transition-colors shrink-0"
          >
            โหลดใหม่อีกครั้ง
          </button>
        </div>
      )}

      {loading && rooms.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-sm">
          <div className="w-8 h-8 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-700">กำลังโหลดคิวและตารางนัดหมาย...</p>
          <p className="text-xs text-slate-400">โปรดรอสักครู่ ระบบกำลังดึงข้อมูลห้องตรวจและรายการนัดล่าสุด</p>
        </div>
      ) : (
        <>
      {loading && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-2 text-xs font-medium text-sky-700 flex items-center gap-2">
          <span className="w-3.5 h-3.5 border-2 border-sky-300 border-t-sky-600 rounded-full animate-spin inline-block" />
          <span>กำลังอัปเดตข้อมูลล่าสุด...</span>
        </div>
      )}

      {successNotice && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl px-4 py-3 text-xs font-bold text-emerald-900 flex items-center justify-between gap-3 shadow-sm">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            className="text-[11px] underline text-emerald-700 hover:text-emerald-900 shrink-0"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Real-time Queue Board: 4 Stage Panels */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* 1. Waiting for Exam (รอตรวจ) */}
        <div className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
              <h3 className="text-xs font-bold text-amber-900">1. รอตรวจ (Waiting)</h3>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold">
              {queueStats.waitingExam}
            </span>
          </div>
          <div className="p-3 divide-y divide-slate-100 flex-1 overflow-y-auto max-h-72">
            {(() => {
              const waitingList = queueVisits.filter((v) => v.status === 'WAITING_EXAM');
              if (waitingList.length === 0) {
                return (
                  <div className="py-6 text-center text-xs text-slate-400 italic">
                    ไม่มีคนไข้รอตรวจ
                  </div>
                );
              }
              return waitingList.map((v, idx) => {
                const waitMins = getWaitingMinutes(v.checkInTime);
                const lateMins = v.appointment ? getLateMinutes(v.appointment, v) : 0;
                const earlyMins = v.appointment ? getEarlyMinutes(v.appointment, v) : 0;
                const waitBadgeClass =
                  waitMins >= 30
                    ? 'bg-rose-100 text-rose-800 border-rose-200 animate-pulse'
                    : waitMins >= 15
                    ? 'bg-orange-100 text-orange-800 border-orange-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <div key={v.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs shrink-0">
                          {v.queueNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {formatPatientFullName(v.patient, false)}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            <p className="text-[10px] text-slate-400">DN: {v.patient.dn}</p>
                            {!v.appointmentId && (
                              <span className="px-1.5 py-0 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold">
                                Walk-in
                              </span>
                            )}
                            {renderLineBadge(v.patient?.lineUserId)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || reorderingId === v.id}
                          onClick={() => handleReorderQueue(v.id, waitingList[idx - 1].id)}
                          title="เลื่อนคิวขึ้น"
                          className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-600 transition-colors"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === waitingList.length - 1 || reorderingId === v.id}
                          onClick={() => handleReorderQueue(v.id, waitingList[idx + 1].id)}
                          title="เลื่อนคิวลง"
                          className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-600 transition-colors"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                          {v.room.name.split(' ')[0]}
                        </span>
                      </div>
                    </div>

                    {/* Wait time & Late arrival badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold ${waitBadgeClass}`}
                      >
                        <Timer className="w-2.5 h-2.5" />
                        รอแล้ว {formatDurationMinutes(waitMins)}
                      </span>
                      {lateMins > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200 text-[10px] font-bold">
                          <AlertCircle className="w-2.5 h-2.5" />
                          มาเลท {formatDurationMinutes(lateMins)}
                        </span>
                      )}
                      {earlyMins > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold">
                          <CheckCircle className="w-2.5 h-2.5" />
                          มาก่อนเวลา {formatDurationMinutes(earlyMins)}
                        </span>
                      )}
                    </div>

                    {v.patient.drugAllergies && (
                      <div className="text-[10px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded flex items-center gap-1 font-semibold">
                        <ShieldAlert className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">แพ้: {v.patient.drugAllergies}</span>
                      </div>
                    )}

                    {v.appointment?.notes && v.appointment.notes.trim() && (
                      <div className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200/80 px-2 py-1 rounded flex items-start gap-1 font-medium">
                        <span className="shrink-0">📝</span>
                        <span className="break-words">{v.appointment.notes}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">
                        {v.doctor.nickname || v.doctor.fullName}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRescheduleTarget(
                              v.appointment
                                ? { appointment: { ...v.appointment, patient: v.patient } }
                                : { visit: v }
                            )
                          }
                          title="เลื่อนคิว / ย้ายห้องหรือเวลา"
                          className="px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all flex items-center gap-1"
                        >
                          <CalendarClock className="w-3 h-3" />
                          <span>เลื่อน</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCallQueueVoice(v)}
                          title="กดเรียกเสียงขานคิวและแสดงบนจอ TV"
                          className="px-2 py-1 text-[11px] font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-lg transition-all flex items-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>เรียกคิว</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateVisitStatus(v.id, 'CANCELLED')}
                          title="ยกเลิกคิวรอตรวจนี้"
                          className="px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-all"
                        >
                          ยกเลิกคิว
                        </button>
                        <button
                          type="button"
                          onClick={() => setCounterTreatmentVisit(v)}
                          title="บันทึกการรักษาโดยเคาน์เตอร์"
                          className="px-2 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-all"
                        >
                          บันทึกการรักษา
                        </button>
                        <button
                          type="button"
                          onClick={() => setSendExamVisit(v)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-sm transition-all"
                        >
                          ส่งเข้าห้องตรวจ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* 2. In Exam (กำลังตรวจ) */}
        <div className="bg-white rounded-2xl border border-sky-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-gradient-to-r from-sky-50 to-blue-50 border-b border-sky-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse"></span>
              <h3 className="text-xs font-bold text-sky-900">2. กำลังตรวจ (In Exam)</h3>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-sky-500 text-white text-[11px] font-bold">
              {queueStats.inExam}
            </span>
          </div>
          <div className="p-3 divide-y divide-slate-100 flex-1 overflow-y-auto max-h-72">
            {queueVisits.filter((v) => v.status === 'IN_EXAM').length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 italic">
                ไม่มีคนไข้อยู่ในห้องตรวจ
              </div>
            ) : (
              queueVisits
                .filter((v) => v.status === 'IN_EXAM')
                .map((v) => (
                  <div key={v.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center font-bold text-xs">
                          {v.queueNumber}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-slate-800">
                              {formatPatientFullName(v.patient, false)}
                            </p>
                            {renderLineBadge(v.patient?.lineUserId)}
                          </div>
                          <p className="text-[10px] text-slate-400">ห้อง: {v.room.name}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">
                        {v.doctor.nickname || v.doctor.fullName}
                      </span>
                      <div className="flex gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleUpdateVisitStatus(v.id, 'WAITING_EXAM')}
                          title="ยกเลิกการส่งตรวจและดึงกลับไปรอตรวจ"
                          className="px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                        >
                          ยกเลิกส่งตรวจ
                        </button>
                        <button
                          type="button"
                          onClick={() => setCounterTreatmentVisit(v)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg"
                        >
                          บันทึกการรักษา
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateVisitStatus(v.id, 'WAITING_PAYMENT')}
                          className="px-2.5 py-1 text-[11px] font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm"
                        >
                          ส่งคิดเงิน
                        </button>
                      </div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>

        {/* 3. Waiting for Payment (รอชำระเงิน) */}
        <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h3 className="text-xs font-bold text-emerald-900">3. รอชำระเงิน (Billing)</h3>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
              {queueStats.waitingPayment}
            </span>
          </div>
          <div className="p-3 divide-y divide-slate-100 flex-1 overflow-y-auto max-h-72">
            {queueVisits.filter((v) => v.status === 'WAITING_PAYMENT').length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 italic">
                ไม่มีคนไข้รอชำระเงิน
              </div>
            ) : (
              queueVisits
                .filter((v) => v.status === 'WAITING_PAYMENT')
                .map((v) => {
                  const invoice = v.invoices && v.invoices[0];
                  return (
                    <div key={v.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                            {v.queueNumber}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold text-slate-800">
                                {formatPatientFullName(v.patient, false)}
                              </p>
                              {renderLineBadge(v.patient?.lineUserId)}
                            </div>
                            <p className="text-[10px] text-slate-400">
                              {invoice ? `บิล: ${invoice.invoiceNo}` : 'รายการรักษาพร้อมคิดเงิน'}
                            </p>
                          </div>
                        </div>
                        {invoice && (
                          <span className="text-xs font-bold text-emerald-700">
                            {formatCurrency(invoice.balanceDue)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-end pt-1">
                        <Link
                          href={`/billing?visitId=${v.id}`}
                          className="px-3 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm flex items-center gap-1"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>เปิดบิล / รับชำระ</span>
                        </Link>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>

        {/* 4. Completed (เสร็จสิ้น) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-3.5 h-3.5 text-slate-500" />
              <h3 className="text-xs font-bold text-slate-700">4. เสร็จสิ้น (Done)</h3>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-600 text-white text-[11px] font-bold">
              {queueStats.completed}
            </span>
          </div>
          <div className="p-3 divide-y divide-slate-100 flex-1 overflow-y-auto max-h-72">
            {queueVisits.filter((v) => v.status === 'COMPLETED').length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 italic">
                ยังไม่มีรายการเสร็จสิ้นวันนี้
              </div>
            ) : (
              queueVisits
                .filter((v) => v.status === 'COMPLETED')
                .map((v) => (
                  <div key={v.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between text-xs">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-semibold text-slate-800">
                          {formatPatientFullName(v.patient, false)}
                        </p>
                        {renderLineBadge(v.patient?.lineUserId)}
                      </div>
                      <p className="text-[10px] text-slate-400">คิวที่ {v.queueNumber}</p>
                    </div>
                    <Link
                      href={`/patients/${v.patientId}`}
                      className="text-[11px] text-sky-600 hover:underline"
                    >
                      ดูแฟ้มประวัติ
                    </Link>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Main Calendar View: Clinical Smart Schedule Board */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Top Toolbar & Status Legend */}
        <div className="p-5 bg-gradient-to-r from-slate-50 via-white to-sky-50/40 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center shadow-md shadow-sky-600/20 shrink-0 mt-0.5">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    ตารางนัดหมายและตารางออกตรวจคลินิก
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold">
                    ทั้งหมด {appointments.length} นัดหมาย
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  คลิกช่องเวลาว่างเพื่อเพิ่มนัดหมายใหม่ทันที • การ์ดแสดงสีตามสถานะคิวจริงพร้อมปุ่มจัดการด่วน
                </p>
              </div>
            </div>

            {/* View Switchers & Compact Mode */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="inline-flex items-center bg-slate-200/70 p-1 rounded-xl text-[11px] font-bold"
                title="เลือกความละเอียดช่วงเวลาในตาราง"
              >
                <span className="px-2 text-slate-500 hidden sm:inline">ช่วงเวลา:</span>
                {([10, 15, 30] as const).map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setSlotStepMinutes(step)}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      slotStepMinutes === step
                        ? 'bg-white text-sky-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {step} นาที
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCompactSchedule(!compactSchedule)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                  compactSchedule
                    ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>{compactSchedule ? 'แสดงเฉพาะช่วงที่มีนัด' : 'ซ่อนช่องว่างทั้งหมด'}</span>
              </button>

              <div className="flex bg-slate-200/70 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setViewMode('ROOM')}
                  className={`px-3.5 py-1.5 rounded-lg transition-all ${
                    viewMode === 'ROOM'
                      ? 'bg-white text-sky-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แยกตามห้องตรวจ
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('DOCTOR')}
                  className={`px-3.5 py-1.5 rounded-lg transition-all ${
                    viewMode === 'DOCTOR'
                      ? 'bg-white text-sky-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แยกตามทันตแพทย์
                </button>
              </div>
            </div>
          </div>

          {actionNotice && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                {actionNotice}
              </span>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="text-[11px] underline text-rose-600 hover:text-rose-800 shrink-0"
              >
                ปิด
              </button>
            </div>
          )}

          {/* Color Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70 text-[11px]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-bold text-slate-500">สัญลักษณ์สถานะ:</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="w-3 h-3 rounded-md bg-sky-500 inline-block"></span>
                นัดล่วงหน้า (รอเช็กอิน)
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="w-3 h-3 rounded-md bg-amber-500 inline-block"></span>
                เช็กอินแล้ว (รอเรียกเข้าห้อง)
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="w-3 h-3 rounded-md bg-indigo-600 inline-block"></span>
                กำลังตรวจรักษาในห้อง
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="w-3 h-3 rounded-md bg-emerald-600 inline-block"></span>
                ตรวจเสร็จ / รอชำระเงิน
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="w-3 h-3 rounded-md bg-purple-600 inline-block"></span>
                เลื่อนนัดไปวันอื่น
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="w-3 h-3 rounded-md bg-fuchsia-600 inline-block"></span>
                ขอเลื่อนนัดผ่าน LINE
              </span>
            </div>
            <span className="text-slate-400 hidden sm:inline">
              💡 เอาเมาส์ชี้ที่ช่องว่างแล้วคลิกเพื่อล็อกคิวห้องตรวจได้ทันที
            </span>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="overflow-x-auto">
          <div className="min-w-[820px]">
            {/* Rich Column Headers (Room & Doctor Summary Cards) */}
            <div
              className="grid bg-slate-100/90 border-b border-slate-200 divide-x divide-slate-200"
              style={{
                gridTemplateColumns: `92px repeat(${columns.length}, minmax(260px, 1fr))`,
              }}
            >
              <div className="p-3.5 flex flex-col items-center justify-center bg-slate-100 text-slate-600">
                <Clock className="w-4 h-4 text-slate-400 mb-1" />
                <span className="text-xs font-extrabold">ช่วงเวลา</span>
              </div>

              {columns.map((col: any) => {
                const colApps = appointments.filter((a) =>
                  viewMode === 'ROOM' ? a.roomId === col.id : a.doctorId === col.id
                );
                const activeExamVisit = queueVisits.find(
                  (v) =>
                    v.status === 'IN_EXAM' &&
                    (viewMode === 'ROOM' ? v.roomId === col.id : v.doctorId === col.id)
                );
                const waitingCount = queueVisits.filter(
                  (v) =>
                    v.status === 'WAITING_EXAM' &&
                    (viewMode === 'ROOM' ? v.roomId === col.id : v.doctorId === col.id)
                ).length;

                const assignedRoomDoctorId =
                  viewMode === 'ROOM'
                    ? roomDoctors[col.id] ||
                      doctors.find((d) => d.defaultRoomId === col.id)?.id ||
                      doctors[0]?.id ||
                      ''
                    : '';
                const assignedRoomDoctor =
                  viewMode === 'ROOM'
                    ? doctors.find((d) => d.id === assignedRoomDoctorId) || null
                    : null;

                return (
                  <div
                    key={col.id}
                    className="p-3.5 bg-white flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-black text-xs shadow-sm shrink-0"
                        style={{ backgroundColor: col.colorCode || '#0284c7' }}
                      >
                        {viewMode === 'ROOM'
                          ? col.name?.replace(/[^0-9]/g, '') || 'R'
                          : col.nickname?.replace('หมอ', '') || 'DR'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                            {viewMode === 'ROOM'
                              ? formatRoomDisplayName(col.name, assignedRoomDoctor)
                              : col.name || col.fullName}
                          </h3>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {col.chairNumber
                            ? `${col.chairNumber} • นัดวันนี้ ${colApps.length} เคส`
                            : `${col.specialty || 'ทันตกรรมทั่วไป'} • นัดวันนี้ ${colApps.length} เคส`}
                        </p>
                        {viewMode === 'ROOM' && doctors.length > 0 && (
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-slate-500 shrink-0">แพทย์วันนี้:</span>
                            <select
                              aria-label={`เลือกแพทย์ประจำ ${col.name}`}
                              value={
                                roomDoctors[col.id] ||
                                doctors.find((d) => d.defaultRoomId === col.id)?.id ||
                                doctors[0]?.id ||
                                ''
                              }
                              onChange={(e) => handleAssignRoomDoctor(col.id, e.target.value)}
                              className="px-2 py-0.5 rounded-lg border border-sky-200 bg-white text-[11px] font-bold text-sky-900 focus:outline-none focus:ring-2 focus:ring-sky-400 shadow-sm max-w-[160px]"
                            >
                              {doctors.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.nickname || d.fullName}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Live Status Pill on Column Header */}
                    <div className="shrink-0 text-right">
                      {activeExamVisit ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-100 text-teal-800 text-[11px] font-extrabold border border-teal-200">
                          <span className="w-2 h-2 rounded-full bg-teal-600 animate-ping"></span>
                          กำลังตรวจ #{activeExamVisit.queueNumber}
                        </span>
                      ) : waitingCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold border border-amber-200">
                          รอเข้าห้อง {waitingCount} คิว
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          ห้องว่างพร้อมรับเคส
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Time Slot Rows */}
            <div className="divide-y divide-slate-200/70">
              {timeSlots
                .filter((timeStr) => {
                  if (!compactSchedule) return true;
                  const slotEndStr = addMinutesToTime(timeStr, slotStepMinutes);
                  return appointments.some((a) => a.startTime < slotEndStr && a.endTime > timeStr);
                })
                .map((timeStr) => {
                  const slotEndStr = addMinutesToTime(timeStr, slotStepMinutes);
                  const isFullHour = timeStr.endsWith(':00');
                  return (
                    <div
                      key={timeStr}
                      className={`grid divide-x divide-slate-200/70 transition-colors ${
                        isFullHour ? 'bg-white' : 'bg-slate-50/35'
                      }`}
                      style={{
                        gridTemplateColumns: `92px repeat(${columns.length}, minmax(260px, 1fr))`,
                      }}
                    >
                      {/* Time Column */}
                      <div
                        className={`p-2.5 flex flex-col items-center justify-center font-mono select-none ${
                          isFullHour
                            ? 'bg-slate-100/80 text-slate-800 font-extrabold text-xs'
                            : 'bg-slate-50/80 text-slate-400 font-semibold text-[11px]'
                        }`}
                      >
                        <span>{timeStr}</span>
                        {isFullHour && (
                          <span className="text-[9px] font-sans font-medium text-slate-400">น.</span>
                        )}
                      </div>

                      {/* Room / Doctor Cells */}
                      {columns.map((col: any) => {
                        const matchingApps = appointments.filter((a) => {
                          const matchesCol =
                            viewMode === 'ROOM' ? a.roomId === col.id : a.doctorId === col.id;
                          return matchesCol && a.startTime < slotEndStr && a.endTime > timeStr;
                        });
                        const app =
                          matchingApps.find(
                            (a) =>
                              a.status !== 'RESCHEDULED' &&
                              a.status !== 'CANCELLED' &&
                              a.status !== 'NO_SHOW'
                          ) || matchingApps[0];

                        const isBlocked = blockedSlots.find((b) => {
                          const matchesCol =
                            viewMode === 'ROOM' ? b.roomId === col.id : b.doctorId === col.id;
                          return matchesCol && b.startTime < slotEndStr && b.endTime > timeStr;
                        });

                        if (app) {
                          const isStartOfApp =
                            app.startTime >= timeStr && app.startTime < slotEndStr;
                          const visit = app.visit;
                          const visitStatus = visit?.status;

                          // Dynamic status styling
                          let cardBg = 'bg-sky-50/90 border-sky-500';
                          let badgeBg = 'bg-sky-100 text-sky-800 border-sky-200';
                          let statusText = 'นัดล่วงหน้า';

                          const hasLineRescheduleRequest = Boolean(
                            app.notes?.includes('[คนไข้ขอเลื่อนนัดผ่าน LINE]')
                          );

                          if (app.status === 'RESCHEDULED') {
                            cardBg = 'bg-purple-100/90 border-purple-600';
                            badgeBg = 'bg-purple-600 text-white border-purple-700';
                            statusText = 'เลื่อนคิวไปวันอื่นแล้ว';
                          } else if (app.status === 'CANCELLED' || app.status === 'NO_SHOW') {
                            cardBg = 'bg-slate-100/90 border-slate-400 opacity-80';
                            badgeBg = 'bg-rose-100 text-rose-700 border-rose-200';
                            statusText = app.status === 'CANCELLED' ? 'ยกเลิกนัด' : 'ไม่มาตามนัด';
                          } else if (hasLineRescheduleRequest && !visit) {
                            cardBg = 'bg-fuchsia-100/85 border-fuchsia-600';
                            badgeBg = 'bg-fuchsia-600 text-white border-fuchsia-700';
                            statusText = 'คนไข้ขอเลื่อนนัดผ่าน LINE';
                          } else if (visitStatus === 'WAITING_EXAM') {
                            cardBg = 'bg-amber-50/95 border-amber-500';
                            badgeBg = 'bg-amber-100 text-amber-900 border-amber-300';
                            statusText = `รอเรียกตรวจ (คิว #${visit.queueNumber})`;
                          } else if (visitStatus === 'IN_EXAM') {
                            cardBg = 'bg-indigo-50/95 border-indigo-600';
                            badgeBg = 'bg-indigo-600 text-white border-indigo-700';
                            statusText = `กำลังตรวจรักษา (คิว #${visit.queueNumber})`;
                          } else if (
                            visitStatus === 'WAITING_PAYMENT' ||
                            visitStatus === 'COMPLETED'
                          ) {
                            cardBg = 'bg-emerald-50/90 border-emerald-600';
                            badgeBg = 'bg-emerald-100 text-emerald-900 border-emerald-300';
                            statusText =
                              visitStatus === 'COMPLETED'
                                ? 'ตรวจและชำระเงินเสร็จสิ้น'
                                : 'ตรวจเสร็จ • รอชำระเงิน';
                          }

                          const hasAllergy =
                            app.patient?.drugAllergies &&
                            app.patient.drugAllergies !== 'ไม่มีประวัติแพ้ยา';
                          const lateMins = getLateMinutes(app, visit);
                          const earlyMins = getEarlyMinutes(app, visit);
                          const waitMins =
                            visit && visitStatus === 'WAITING_EXAM'
                              ? getWaitingMinutes(visit.checkInTime)
                              : 0;
                          const canDragMove =
                            (!visit || visitStatus === 'WAITING_EXAM') &&
                            app.status !== 'RESCHEDULED' &&
                            app.status !== 'CANCELLED' &&
                            app.status !== 'NO_SHOW';
                          const canEditCard =
                            app.status !== 'RESCHEDULED' &&
                            app.status !== 'CANCELLED' &&
                            app.status !== 'NO_SHOW';
                          const isMenuOpen = activeCardMenuId === app.id;

                          return (
                            <div
                              key={col.id}
                              draggable={isStartOfApp && canDragMove}
                              onDragStart={(e) => {
                                if (!isStartOfApp || !canDragMove) return;
                                setDraggingApp(app);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', app.id);
                              }}
                              onDragEnd={() => {
                                setDraggingApp(null);
                                setDragOverSlot(null);
                              }}
                              onClick={(e) => {
                                if (!isStartOfApp || !canEditCard) return;
                                const targetEl = e.target as HTMLElement;
                                if (targetEl.closest('a, button')) return;
                                setActiveCardMenuId((prev) => (prev === app.id ? null : app.id));
                              }}
                              title={
                                isStartOfApp && canDragMove
                                  ? 'คลิกเพื่อเปิดปุ่มแก้ไข หรือลากไปวางในเวลาอื่นได้เลย'
                                  : isStartOfApp && canEditCard
                                  ? 'คลิกเพื่อเปิดปุ่มแก้ไขนัดหมาย'
                                  : undefined
                              }
                              className={`p-2 min-h-[60px] border-l-4 transition-all ${cardBg} ${
                                isStartOfApp && canEditCard ? 'cursor-pointer' : ''
                              } ${draggingApp?.id === app.id ? 'opacity-50 ring-2 ring-sky-400' : ''} ${
                                isMenuOpen ? 'ring-2 ring-sky-500 shadow-md' : ''
                              }`}
                            >
                              {isStartOfApp ? (
                                <div className="space-y-2">
                                  {/* Row 1: Patient Name, DN Badge & Time Range */}
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {canDragMove && (
                                          <span
                                            className="text-slate-400 hover:text-sky-600 cursor-grab active:cursor-grabbing shrink-0"
                                            title="ลากการ์ดนี้ไปวางเวลาอื่นได้"
                                          >
                                            <GripVertical className="w-3.5 h-3.5" />
                                          </span>
                                        )}
                                        <Link
                                          href={`/patients/${app.patientId}`}
                                          className="text-xs sm:text-sm font-extrabold text-slate-900 hover:text-sky-700 hover:underline truncate"
                                        >
                                          {formatPatientFullName({ ...app.patient, title: app.patient.title || 'คุณ' })}
                                        </Link>
                                        <span className="px-1.5 py-0.5 rounded-md bg-white/90 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">
                                          {app.patient.dn}
                                        </span>
                                        {renderLineBadge(app.patient?.lineUserId)}
                                        {hasAllergy && (
                                          <span
                                            className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold flex items-center gap-0.5 shadow-sm"
                                            title={`แพ้ยา: ${app.patient.drugAllergies}`}
                                          >
                                            <ShieldAlert className="w-2.5 h-2.5" />
                                            แพ้ยา
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 mt-0.5">
                                        <span className="font-bold text-sky-900">
                                          🦷 {app.typeName || app.type?.name || 'ตรวจฟันทั่วไป'}
                                        </span>
                                        <span>•</span>
                                        <span>
                                          {viewMode === 'ROOM'
                                            ? `แพทย์: ${app.doctor?.nickname || app.doctor?.fullName}`
                                            : `ห้อง: ${app.room?.name}`}
                                        </span>
                                        {app.patient?.rights && (
                                          <>
                                            <span>•</span>
                                            <span className="px-1.5 py-0.2 rounded bg-white/80 border border-slate-200 text-[10px] font-semibold text-slate-700">
                                              {app.patient.rights}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>

                                    <span className="px-2 py-0.5 rounded-lg bg-slate-900/10 text-slate-900 font-mono text-[11px] font-extrabold whitespace-nowrap">
                                      {rangeMode ? `${app.date.slice(5)} • ` : ''}
                                      {app.startTime} - {app.endTime}
                                    </span>
                                  </div>

                                  {app.status === 'RESCHEDULED' && app.cancelReason && (
                                    <div className="px-2.5 py-1.5 rounded-lg bg-purple-200/75 border border-purple-400 text-[11px] text-purple-950 font-bold flex items-start gap-1.5 leading-snug">
                                      <span className="shrink-0">📅</span>
                                      <span className="break-words">{app.cancelReason}</span>
                                    </div>
                                  )}

                                  {app.notes && app.notes.trim() && (
                                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-50/95 border border-amber-200/90 text-[11px] text-amber-950 font-medium flex items-start gap-1.5 leading-snug">
                                      <span className="shrink-0">📝</span>
                                      <span className="break-words">{app.notes}</span>
                                    </div>
                                  )}

                                  {/* Row 2: Status Badge & Direct Action Buttons */}
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-black/5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold ${badgeBg}`}
                                      >
                                        {visit ? `✓ ${statusText}` : `🕒 ${statusText}`}
                                      </span>
                                      {lateMins > 0 && (
                                        <span className="px-2 py-0.5 rounded-lg border bg-rose-100 text-rose-800 border-rose-300 text-[10px] font-extrabold inline-flex items-center gap-1">
                                          <AlertCircle className="w-2.5 h-2.5" />
                                          {visit
                                            ? `มาเลท ${formatDurationMinutes(lateMins)}`
                                            : `เลยเวลานัด ${formatDurationMinutes(lateMins)}`}
                                        </span>
                                      )}
                                      {earlyMins > 0 && (
                                        <span className="px-2 py-0.5 rounded-lg border bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-extrabold inline-flex items-center gap-1">
                                          <CheckCircle className="w-2.5 h-2.5" />
                                          มาก่อนเวลา {formatDurationMinutes(earlyMins)}
                                        </span>
                                      )}
                                      {visit && visitStatus === 'WAITING_EXAM' && (
                                        <span
                                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-extrabold inline-flex items-center gap-1 ${
                                            waitMins >= 30
                                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                                              : waitMins >= 15
                                              ? 'bg-orange-100 text-orange-800 border-orange-300'
                                              : 'bg-white/90 text-slate-700 border-slate-300'
                                          }`}
                                        >
                                          <Timer className="w-2.5 h-2.5" />
                                          รอแล้ว {formatDurationMinutes(waitMins)}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      {(!visit || visitStatus === 'WAITING_EXAM') &&
                                        app.status !== 'RESCHEDULED' &&
                                        app.status !== 'CANCELLED' &&
                                        app.status !== 'NO_SHOW' && (
                                          <button
                                            type="button"
                                            onClick={() => setRescheduleTarget({ appointment: app })}
                                            className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[10px] font-bold flex items-center gap-1 transition-all"
                                            title="เลื่อนวัน/เวลา/ห้องตรวจ/แพทย์"
                                          >
                                            <CalendarClock className="w-3 h-3" />
                                            <span>เลื่อนคิว</span>
                                          </button>
                                        )}
                                      {(app.status === 'RESCHEDULED' ||
                                        app.status === 'CANCELLED' ||
                                        app.status === 'NO_SHOW') && (
                                        <button
                                          type="button"
                                          onClick={() => handleSlotClick(timeStr, col.id)}
                                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-sky-300 text-[10px] font-bold flex items-center gap-1 transition-all"
                                          title="ช่องเวลานี้ว่างแล้ว กดเพื่อจองคิวใหม่แทน"
                                        >
                                          <PlusCircle className="w-3 h-3" />
                                          <span>จองคิวใหม่แทนช่องนี้</span>
                                        </button>
                                      )}
                                      {!visit && (app.status === 'BOOKED' || app.status === 'CONFIRMED') && (
                                        <button
                                          type="button"
                                          onClick={() => handleCheckIn(app.id)}
                                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm transition-all flex items-center gap-1"
                                        >
                                          <UserCheck className="w-3 h-3" />
                                          <span>เช็กอินรับคิว</span>
                                        </button>
                                      )}

                                      {visit && visitStatus === 'WAITING_EXAM' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleCallQueueVoice({
                                                ...visit,
                                                patient: app.patient,
                                                room: app.room,
                                                doctor: app.doctor,
                                              })
                                            }
                                            className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold flex items-center gap-1"
                                          >
                                            <Volume2 className="w-3 h-3" />
                                            <span>เรียกคิว</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCounterTreatmentVisit({
                                                ...visit,
                                                patient: app.patient,
                                                doctor: app.doctor,
                                                room: app.room,
                                              })
                                            }
                                            className="px-2 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[10px] font-bold"
                                          >
                                            บันทึกการรักษา
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSendExamVisit({
                                                ...visit,
                                                patient: app.patient,
                                                appointment: app,
                                                doctor: app.doctor,
                                                room: app.room,
                                              })
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold shadow-sm"
                                          >
                                            ส่งเข้าห้องตรวจ
                                          </button>
                                        </>
                                      )}

                                      {visit && visitStatus === 'IN_EXAM' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleUpdateVisitStatus(visit.id, 'WAITING_EXAM')
                                            }
                                            title="ยกเลิกการส่งตรวจและดึงกลับมารอตรวจ"
                                            className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold"
                                          >
                                            ยกเลิกการส่งตรวจ
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setCounterTreatmentVisit({
                                                ...visit,
                                                patient: app.patient,
                                                doctor: app.doctor,
                                                room: app.room,
                                              })
                                            }
                                            className="px-2 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[10px] font-bold"
                                          >
                                            บันทึกการรักษา
                                          </button>
                                          <Link
                                            href={`/emr/${visit.id}`}
                                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold shadow-sm"
                                          >
                                            เปิดหน้าตรวจ EMR
                                          </Link>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {isMenuOpen && canEditCard && (
                                    <div className="pt-2 mt-1 border-t border-sky-200/80 flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="text-[10px] font-bold text-sky-900">
                                        จัดการนัดหมายนี้:
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {visit && visitStatus === 'WAITING_PAYMENT' && (
                                          <>
                                            <Link
                                              href={`/billing?visitId=${visit.id}`}
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setActiveCardMenuId(null);
                                              }}
                                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs"
                                            >
                                              <CreditCard className="w-3 h-3" />
                                              <span>ชำระเงิน</span>
                                            </Link>
                                            <button
                                              type="button"
                                              onClick={async (e) => {
                                                e.stopPropagation();
                                                if (!confirm('ต้องการยกเลิกสถานะรอชำระเงิน และย้อนกลับไปแก้ไขรายการรักษาใช่หรือไม่?')) return;
                                                await handleUpdateVisitStatus(visit.id, 'IN_EXAM');
                                                setActiveCardMenuId(null);
                                              }}
                                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold flex items-center gap-1"
                                            >
                                              <XCircle className="w-3 h-3" />
                                              <span>ยกเลิกการชำระเงิน</span>
                                            </button>
                                          </>
                                        )}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveCardMenuId(null);
                                            setRescheduleTarget({ appointment: app });
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs"
                                        >
                                          <Pencil className="w-3 h-3" />
                                          <span>แก้ไขนัดหมาย</span>
                                        </button>
                                        {canDragMove && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setActiveCardMenuId(null);
                                              setRescheduleTarget({ appointment: app });
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 text-sky-800 border border-sky-300 text-[10px] font-bold flex items-center gap-1"
                                          >
                                            <CalendarClock className="w-3 h-3" />
                                            <span>เลื่อนวัน/เวลา</span>
                                          </button>
                                        )}
                                        {!visit && app.status === 'BOOKED' && (
                                          <button
                                            type="button"
                                            onClick={async (e) => {
                                              e.stopPropagation();
                                              await fetch(`/api/appointments/${app.id}`, {
                                                method: 'PATCH',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({ status: 'CONFIRMED' }),
                                              });
                                              setActiveCardMenuId(null);
                                              fetchData();
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold flex items-center gap-1"
                                          >
                                            <CheckCircle className="w-3 h-3" />
                                            <span>ยืนยันนัด</span>
                                          </button>
                                        )}
                                        {visit && visitStatus === 'WAITING_EXAM' && (
                                          <button
                                            type="button"
                                            onClick={async (e) => {
                                              e.stopPropagation();
                                              await handleUpdateVisitStatus(visit.id, 'CANCELLED');
                                              setActiveCardMenuId(null);
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold flex items-center gap-1"
                                          >
                                            <XCircle className="w-3 h-3" />
                                            <span>ยกเลิกคิวรอตรวจ</span>
                                          </button>
                                        )}
                                        {!visit && (
                                          <button
                                            type="button"
                                            onClick={async (e) => {
                                              e.stopPropagation();
                                              await fetch(`/api/appointments/${app.id}`, {
                                                method: 'PATCH',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                  status: 'CANCELLED',
                                                  cancelReason: 'ยกเลิกจากตารางนัดหมาย',
                                                }),
                                              });
                                              setActiveCardMenuId(null);
                                              fetchData();
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold flex items-center gap-1"
                                          >
                                            <XCircle className="w-3 h-3" />
                                            <span>ยกเลิกนัด</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="h-full flex items-center justify-between text-[11px] text-slate-500 px-1 italic">
                                  <span>
                                    ↳ ต่อเนื่อง: คุณ{app.patient.firstNameTh} (
                                    {app.typeName || 'ทำหัตถการ'})
                                  </span>
                                  <span className="font-mono text-[10px]">
                                    ถึง {app.endTime} น.
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        }

                        if (isBlocked) {
                          return (
                            <div
                              key={col.id}
                              className="p-2.5 min-h-[60px] bg-slate-100/90 border-l-4 border-slate-400 text-slate-500 text-xs flex items-center justify-center italic"
                            >
                              ⛔ ปิดรับนัด: {isBlocked.reason}
                            </div>
                          );
                        }

                        // Empty Interactive Slot
                        const slotKey = `${timeStr}__${col.id}`;
                        const isDropTarget = dragOverSlot === slotKey;
                        return (
                          <div
                            key={col.id}
                            onClick={() => handleSlotClick(timeStr, col.id)}
                            onDragOver={(e) => {
                              if (!draggingApp) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverSlot !== slotKey) setDragOverSlot(slotKey);
                            }}
                            onDragLeave={() => {
                              if (dragOverSlot === slotKey) setDragOverSlot(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (!draggingApp) return;
                              const movedApp = draggingApp;
                              setDraggingApp(null);
                              setDragOverSlot(null);
                              setActionNotice(null);

                              const targetRoomId =
                                viewMode === 'ROOM' ? col.id : movedApp.roomId;
                              const targetDoctorId =
                                viewMode === 'ROOM'
                                  ? roomDoctors[col.id] ||
                                    doctors.find((d) => d.defaultRoomId === col.id)?.id ||
                                    movedApp.doctorId
                                  : col.id;

                              // When dropping in ROOM view, prevent mismatched doctor-room moves if different
                              if (
                                viewMode === 'ROOM' &&
                                targetDoctorId &&
                                targetDoctorId !== movedApp.doctorId
                              ) {
                                const assignedDoc = doctors.find((d) => d.id === targetDoctorId);
                                const docName = assignedDoc?.nickname || assignedDoc?.fullName || 'แพทย์ประจำห้อง';
                                const movedDoc = doctors.find((d) => d.id === movedApp.doctorId);
                                const movedDocName = movedDoc?.nickname || movedDoc?.fullName || 'แพทย์เดิม';
                                setActionNotice(
                                  `⚠️ ไม่สามารถย้ายคิวของ ${movedDocName} มาห้องของ ${docName} ได้ (ห้องกับแพทย์ต้องตรงกัน)`
                                );
                                return;
                              }

                              if (
                                timeStr === movedApp.startTime &&
                                targetRoomId === movedApp.roomId &&
                                targetDoctorId === movedApp.doctorId
                              ) {
                                return;
                              }

                              setPendingDropMove({
                                app: movedApp,
                                targetTime: timeStr,
                                targetRoomId,
                                targetDoctorId,
                              });
                            }}
                            className={`p-2 min-h-[60px] cursor-pointer group transition-all flex items-center justify-center ${
                              isDropTarget
                                ? 'bg-sky-100/80 ring-2 ring-inset ring-sky-500'
                                : draggingApp
                                ? 'bg-sky-50/40'
                                : 'hover:bg-sky-50/60'
                            }`}
                          >
                            {isDropTarget ? (
                              <div className="w-full h-full min-h-[42px] rounded-xl border-2 border-dashed border-sky-600 bg-white flex items-center justify-center gap-1.5 text-xs font-extrabold text-sky-800 shadow-sm px-3 py-1.5">
                                <CalendarClock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                <span>วางเพื่อย้ายมาเวลา {timeStr} น.</span>
                              </div>
                            ) : (
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity w-full h-full min-h-[42px] rounded-xl border border-dashed border-sky-400 bg-white/90 flex items-center justify-center gap-1.5 text-xs font-bold text-sky-700 shadow-sm px-3 py-1.5">
                                <PlusCircle className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                <span>
                                  จองนัด {timeStr} น. ({col.name?.split(' ')[0] || col.nickname})
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Modals */}
      <NewAppointmentModal
        isOpen={isAppModalOpen}
        onClose={() => setIsAppModalOpen(false)}
        onSuccess={fetchData}
        initialDate={modalPreFill.date}
        initialTime={modalPreFill.time}
        initialDoctorId={modalPreFill.doctorId}
        initialRoomId={modalPreFill.roomId}
        doctors={doctors}
        rooms={rooms}
        appointmentTypes={appointmentTypes}
        roomDoctors={roomDoctors}
      />

      <WalkInModal
        isOpen={isWalkInModalOpen}
        onClose={() => setIsWalkInModalOpen(false)}
        onSuccess={(createdVisit) => {
          const today = getLocalDateStr();
          if (rangeMode) setRangeMode(false);
          if (selectedDate !== today) setSelectedDate(today);
          if (createdVisit?.queueNumber) {
            setSuccessNotice(
              `ออกบัตรคิว Walk-in สำเร็จ: คิวที่ #${createdVisit.queueNumber} — ${formatPatientFullName(
                createdVisit.patient,
                false
              )} (แสดงอยู่ในช่อง "1. รอตรวจ (Waiting)" ด้านบนแล้ว)`
            );
          }
          fetchData();
        }}
        doctors={doctors}
        rooms={rooms}
      />

      <NewPatientModal
        isOpen={isPatientModalOpen}
        onClose={() => setIsPatientModalOpen(false)}
        onSuccess={() => {
          fetchData();
        }}
        doctors={doctors}
      />

      <RescheduleModal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        onSuccess={fetchData}
        appointment={rescheduleTarget?.appointment}
        visit={rescheduleTarget?.visit}
        doctors={doctors}
        rooms={rooms}
        appointmentTypes={appointmentTypes}
      />

      <PatientSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        onBookAppointment={() => {
          setIsSearchModalOpen(false);
          setModalPreFill({ date: selectedDate, time: '10:00' });
          setIsAppModalOpen(true);
        }}
      />

      <SendToExamModal
        isOpen={Boolean(sendExamVisit)}
        onClose={() => setSendExamVisit(null)}
        visit={sendExamVisit}
        doctors={doctors}
        rooms={rooms}
        roomDoctors={roomDoctors}
        onConfirm={async ({ visitId, doctorId, roomId, notes }) => {
          const res = await fetch(`/api/queue/${visitId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: 'IN_EXAM',
              doctorId,
              roomId,
              notes,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'ไม่สามารถส่งเข้าห้องตรวจได้');
          }
          if (sendExamVisit) {
            const targetDoc = doctors.find((d) => d.id === doctorId) || sendExamVisit.doctor;
            const targetRoom = rooms.find((r) => r.id === roomId) || sendExamVisit.room;
            handleCallQueueVoice({
              ...sendExamVisit,
              doctorId,
              roomId,
              doctor: targetDoc,
              room: targetRoom,
            });
          }
          await fetchData();
        }}
      />

      {pendingDropMove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overscroll-contain animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-sky-50 to-teal-50 border-b border-slate-200 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  ยืนยันการเลื่อนเวลานัดหมาย
                </h3>
                <p className="text-[11px] text-slate-600">
                  {formatPatientFullName({
                    ...pendingDropMove.app.patient,
                    title: pendingDropMove.app.patient?.title || 'คุณ',
                  })}{' '}
                  ({pendingDropMove.app.patient?.dn})
                </p>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">เดิม</span>
                <p className="font-bold text-slate-700">
                  เวลา {pendingDropMove.app.startTime} - {pendingDropMove.app.endTime} น.
                </p>
                <p className="text-[11px] text-slate-500">
                  {pendingDropMove.app.room?.name || ''} •{' '}
                  {pendingDropMove.app.doctor?.nickname || pendingDropMove.app.doctor?.fullName || ''}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                <span className="text-[10px] font-bold text-sky-600 uppercase">ย้ายไปเป็น</span>
                <p className="font-extrabold text-sky-950 text-sm">
                  เวลา {pendingDropMove.targetTime} น. (ระยะเวลา{' '}
                  {pendingDropMove.app.durationMinutes || 30} นาที)
                </p>
                <p className="text-[11px] text-sky-800">
                  {(() => {
                    const r = rooms.find((rm) => rm.id === pendingDropMove.targetRoomId);
                    const d = doctors.find((doc) => doc.id === pendingDropMove.targetDoctorId);
                    return `${formatRoomDisplayName(r?.name || '', d)} • ${
                      d?.nickname || d?.fullName || ''
                    }`;
                  })()}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={confirmingDropMove}
                  onClick={() => setPendingDropMove(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={confirmingDropMove}
                  onClick={async () => {
                    setConfirmingDropMove(true);
                    setActionNotice(null);
                    try {
                      const res = await fetch(`/api/appointments/${pendingDropMove.app.id}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'RESCHEDULE',
                          date: pendingDropMove.app.date,
                          startTime: pendingDropMove.targetTime,
                          roomId: pendingDropMove.targetRoomId,
                          doctorId: pendingDropMove.targetDoctorId,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        setActionNotice(data.error || 'ไม่สามารถย้ายเวลานัดหมายได้');
                      } else {
                        await fetchData();
                      }
                    } catch {
                      setActionNotice('เกิดข้อผิดพลาดในการย้ายเวลานัดหมาย');
                    } finally {
                      setConfirmingDropMove(false);
                      setPendingDropMove(null);
                    }
                  }}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-sm disabled:opacity-50 transition-colors"
                >
                  {confirmingDropMove ? 'กำลังย้ายเวลา...' : '✓ ยืนยันการเปลี่ยน'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <CounterTreatmentModal
        isOpen={Boolean(counterTreatmentVisit)}
        onClose={() => setCounterTreatmentVisit(null)}
        visit={counterTreatmentVisit}
        doctors={doctors}
        onRefresh={fetchData}
      />
    </div>
  );
}
