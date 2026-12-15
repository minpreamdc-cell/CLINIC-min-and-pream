'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  Search,
  Phone,
  ShieldAlert,
  HeartPulse,
  Calendar,
  ExternalLink,
  User,
  CalendarPlus,
} from 'lucide-react';
import { formatThaiDate, formatPatientFullName } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';

interface PatientSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookAppointment?: (patient: any) => void;
}

export default function PatientSearchModal({
  isOpen,
  onClose,
  onBookAppointment,
}: PatientSearchModalProps) {
  const [search, setSearch] = useState('');
  const [patients, setPatients] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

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
    setLoadingList(true);
    const timer = setTimeout(() => {
      const q = search.trim()
        ? `/api/patients?search=${encodeURIComponent(search.trim())}&limit=20`
        : '/api/patients?limit=20';
      fetch(q, { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          const list = data.patients || [];
          setPatients(list);
          if (!selectedPatient && list.length > 0) {
            setSelectedPatient(list[0]);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingList(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [search, isOpen]);

  useEffect(() => {
    if (!isOpen || !selectedPatient?.id) {
      setDetailData(null);
      return;
    }
    setLoadingDetail(true);
    fetch(`/api/patients/${selectedPatient.id}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.patient) setDetailData(data.patient);
      })
      .catch(() => {})
      .finally(() => setLoadingDetail(false));
  }, [selectedPatient?.id, isOpen]);

  if (!isOpen) return null;

  const activePatient = detailData || selectedPatient;
  const hasAllergy =
    activePatient?.drugAllergies &&
    activePatient.drugAllergies !== 'ไม่มีประวัติแพ้ยา';
  const latestVisits = (detailData?.visits || []).slice(0, 3);
  const upcomingAppts = (detailData?.appointments || [])
    .filter((a: any) => a.status === 'BOOKED' || a.status === 'CONFIRMED')
    .slice(0, 3);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overscroll-contain animate-in fade-in duration-150">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] overscroll-contain">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
              <Search className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">ค้นหาและดูข้อมูลคนไข้</h2>
              <p className="text-[11px] text-sky-200/90">
                พิมพ์ชื่อ, นามสกุล, ชื่อเล่น, เบอร์โทร หรือรหัส DN เพื่อดูข้อมูลทันที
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

        {/* Search Input Bar */}
        <div className="p-4 bg-white border-b border-slate-200 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              autoFocus
              placeholder="พิมพ์ชื่อคนไข้, เบอร์โทร (มีขีดหรือไม่มีขีดก็ได้), เลข DN หรือเลขบัตรประชาชน..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Body: 2 Columns */}
        <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* Left: Patient Results List */}
          <div className="md:col-span-5 border-r border-slate-200 bg-white overflow-y-auto overscroll-contain divide-y divide-slate-100 max-h-[45vh] md:max-h-full">
            {loadingList ? (
              <div className="py-10 text-center text-xs text-slate-400">กำลังค้นหา...</div>
            ) : patients.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 italic">
                ไม่พบข้อมูลคนไข้ที่ค้นหา
              </div>
            ) : (
              patients.map((p) => {
                const isSelected = selectedPatient?.id === p.id;
                const pAllergy = p.drugAllergies && p.drugAllergies !== 'ไม่มีประวัติแพ้ยา';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPatient(p)}
                    className={`w-full text-left px-4 py-3 transition-colors flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-sky-50/90 border-l-4 border-l-sky-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {formatPatientFullName(p)}
                      </span>
                      <LineStatusBadge connected={p.lineUserId} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-sky-700">{p.dn}</span>
                      <span className="font-mono">{p.phone}</span>
                    </div>
                    {pAllergy && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded w-fit">
                        <ShieldAlert className="w-3 h-3" />
                        แพ้ยา: {p.drugAllergies}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Patient Details */}
          <div className="md:col-span-7 overflow-y-auto p-5 space-y-4 bg-slate-50/70">
            {!activePatient ? (
              <div className="h-full flex flex-col items-center justify-center text-xs text-slate-400 py-12">
                <User className="w-10 h-10 text-slate-300 mb-2" />
                <span>เลือกคนไข้จากรายการด้านซ้ายเพื่อดูรายละเอียด</span>
              </div>
            ) : (
              <>
                {/* Profile Summary Card */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-800 font-mono text-xs font-extrabold">
                          {activePatient.dn}
                        </span>
                        <LineStatusBadge connected={activePatient.lineUserId} />
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 mt-1.5">
                        {formatPatientFullName(activePatient)}
                      </h3>
                      <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700">
                          <Phone className="w-3.5 h-3.5 text-sky-600" />
                          {activePatient.phone}
                        </span>
                        <span>•</span>
                        <span>สิทธิ: {activePatient.rights || 'จ่ายเอง'}</span>
                        {activePatient.birthDate && (
                          <>
                            <span>•</span>
                            <span>เกิด: {formatThaiDate(activePatient.birthDate)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {hasAllergy ? (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>แพ้ยา: {activePatient.drugAllergies}</span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>ประวัติแพ้ยา: ไม่มีประวัติแพ้ยา</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-slate-100">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[10px] font-bold text-slate-400 block">โรคประจำตัว</span>
                      <span className="font-semibold text-slate-800">
                        {activePatient.chronicDiseases || 'ไม่มีโรคประจำตัว'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[10px] font-bold text-slate-400 block">ยาที่ใช้ประจำ</span>
                      <span className="font-semibold text-slate-800">
                        {activePatient.currentMedications || 'ไม่มี'}
                      </span>
                    </div>
                  </div>

                  {activePatient.notes && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      <span className="font-bold block text-[10px] text-amber-700 mb-0.5">
                        บันทึก / หมายเหตุคนไข้
                      </span>
                      <span>{activePatient.notes}</span>
                    </div>
                  )}
                </div>

                {/* Appointments & Recent Visits */}
                {loadingDetail ? (
                  <div className="text-center text-xs text-slate-400 py-3">
                    กำลังโหลดประวัตินัดหมายและการรักษา...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {upcomingAppts.length > 0 && (
                      <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2">
                        <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-sky-600" />
                          <span>นัดหมายที่กำลังจะมาถึง</span>
                        </h4>
                        <div className="space-y-1.5">
                          {upcomingAppts.map((a: any) => (
                            <div
                              key={a.id}
                              className="text-xs p-2 rounded-xl bg-sky-50/70 border border-sky-200 flex items-center justify-between gap-2"
                            >
                              <div>
                                <span className="font-bold text-sky-950">
                                  {formatThaiDate(a.date)} เวลา {a.startTime} - {a.endTime} น.
                                </span>
                                <p className="text-[11px] text-slate-600">
                                  {a.typeName || 'ตรวจรักษาทั่วไป'} • {a.doctor?.nickname || ''}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2">
                      <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                        <HeartPulse className="w-3.5 h-3.5 text-teal-600" />
                        <span>ประวัติการรักษาล่าสุด</span>
                      </h4>
                      {latestVisits.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">ยังไม่มีประวัติการรักษา</p>
                      ) : (
                        <div className="space-y-2">
                          {latestVisits.map((v: any) => (
                            <div
                              key={v.id}
                              className="text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5"
                            >
                              <div className="font-bold text-slate-800">
                                {formatThaiDate(v.visitDate)} • {v.doctor?.nickname || ''}
                              </div>
                              {v.treatmentItems?.length > 0 && (
                                <div className="text-[11px] text-teal-800 font-semibold">
                                  หัตถการ: {v.treatmentItems.map((t: any) => t.procedureName).join(', ')}
                                </div>
                              )}
                              {v.medicalRecord?.treatmentDescription && (
                                <div className="text-[11px] text-slate-600">
                                  {v.medicalRecord.treatmentDescription}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  {onBookAppointment && (
                    <button
                      type="button"
                      onClick={() => onBookAppointment(activePatient)}
                      className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>+ จองนัดให้คนนี้</span>
                    </button>
                  )}
                  <Link
                    href={`/patients/${activePatient.id}`}
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>เปิดประวัติเต็ม (OPD)</span>
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
