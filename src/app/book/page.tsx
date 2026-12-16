'use client';

import React, { useState, useEffect } from 'react';
import {
  CalendarPlus,
  Search,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  Clock,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export default function PatientSelfBookingPortal() {
  const [tab, setTab] = useState<'book' | 'history' | 'promo'>('book');
  const [portalData, setPortalData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Self booking state
  const [phone, setPhone] = useState('');
  const [firstNameTh, setFirstNameTh] = useState('');
  const [lastNameTh, setLastNameTh] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [typeId, setTypeId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [pdpaAccepted, setPdpaAccepted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bookMsg, setBookMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // History lookup
  const [lookupQuery, setLookupQuery] = useState('');
  const [historyData, setHistoryData] = useState<any | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  useEffect(() => {
    fetch('/api/portal')
      .then((r) => r.json())
      .then((d) => {
        setPortalData(d);
        if (d.doctors?.[0]) setDoctorId(d.doctors[0].id);
        if (d.appointmentTypes?.[0]) setTypeId(d.appointmentTypes[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdpaAccepted) {
      setBookMsg({ type: 'err', text: 'กรุณาติ๊กยินยอมข้อกำหนด PDPA ก่อนยืนยันการจองนัด' });
      return;
    }
    setSubmitting(true);
    setBookMsg(null);
    try {
      const pdpaNote = `PDPA: ยินยอมออนไลน์ (${new Date().toISOString().slice(0, 10)})`;
      const finalNotes = [notes.trim(), pdpaNote].filter(Boolean).join(' | ');
      const res = await fetch('/api/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          firstNameTh,
          lastNameTh,
          doctorId,
          typeId,
          date,
          startTime,
          notes: finalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBookMsg({ type: 'ok', text: data.message });
      setNotes('');
    } catch (err: any) {
      setBookMsg({ type: 'err', text: err.message || 'ไม่สามารถจองนัดได้' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/portal?query=${encodeURIComponent(lookupQuery.trim())}`);
      const data = await res.json();
      setHistoryData(data.patientHistory || { notFound: true });
    } finally {
      setLookupLoading(false);
    }
  };

  const timeSlots: string[] = [];
  for (let h = 9; h <= 20; h++) {
    timeSlots.push(`${String(h).padStart(2, '0')}:00`);
    timeSlots.push(`${String(h).padStart(2, '0')}:30`);
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Brand Header */}
        <div className="bg-gradient-to-r from-sky-600 via-teal-600 to-emerald-500 text-white p-6 rounded-3xl shadow-lg flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shrink-0 shadow">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold">
              {portalData?.setting?.clinicNameTh || 'คลินิกทันตกรรมหมอมิน หมอพรีม'}
            </h1>
            <p className="text-xs text-sky-100 mt-0.5">
              บริการคนไข้: จองนัดออนไลน์ • ตรวจสอบประวัติ & ใบเสร็จ • โปรโมชั่นคลินิก
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('book')}
            className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              tab === 'book' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <CalendarPlus className="w-4 h-4" />
            <span>จองนัดออนไลน์</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              tab === 'history' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>ประวัติ & ใบเสร็จ</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('promo')}
            className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
              tab === 'promo' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>โปรโมชั่น ({portalData?.promotions?.length || 0})</span>
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">กำลังโหลด...</div>
        ) : (
          <>
            {/* TAB 1: SELF BOOKING */}
            {tab === 'book' && (
              <form
                onSubmit={handleBook}
                className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-xs"
              >
                <h2 className="text-base font-extrabold text-slate-900">จองนัดทำฟันด้วยตัวเอง</h2>

                {bookMsg && (
                  <div
                    className={`p-3.5 rounded-xl border font-bold flex items-center gap-2 ${
                      bookMsg.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    {bookMsg.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{bookMsg.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เบอร์โทรศัพท์ *</label>
                    <input
                      type="tel"
                      required
                      placeholder="เช่น 0812345678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ชื่อ (ถ้าคนไข้ใหม่)</label>
                    <input
                      type="text"
                      placeholder="ชื่อจริง"
                      value={firstNameTh}
                      onChange={(e) => setFirstNameTh(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">นามสกุล (ถ้าคนไข้ใหม่)</label>
                    <input
                      type="text"
                      placeholder="นามสกุล"
                      value={lastNameTh}
                      onChange={(e) => setLastNameTh(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เลือกทันตแพทย์ *</label>
                    <select
                      value={doctorId}
                      onChange={(e) => setDoctorId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      {(portalData?.doctors || []).map((d: any) => (
                        <option key={d.id} value={d.id}>
                          {d.fullName} ({d.nickname})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">บริการ / หัตถการ</label>
                    <select
                      value={typeId}
                      onChange={(e) => setTypeId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      {(portalData?.appointmentTypes || []).map((t: any) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">วันที่ต้องการนัด *</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เวลาที่สะดวก *</label>
                    <select
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      {timeSlots.map((t) => (
                        <option key={t} value={t}>
                          {t} น.
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">อาการเบื้องต้น / หมายเหตุ</label>
                  <input
                    type="text"
                    placeholder="เช่น ปวดฟันกรามล่างขวา, ต้องการขูดหินปูน"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <label className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pdpaAccepted}
                    onChange={(e) => setPdpaAccepted(e.target.checked)}
                    className="mt-0.5 rounded text-emerald-600"
                  />
                  <span>
                    <strong className="text-slate-900">ยินยอมให้คลินิกเก็บและใช้ข้อมูลส่วนบุคคล (PDPA) *</strong>{' '}
                    เพื่อการติดต่อนัดหมายและจัดทำเวชระเบียนในการตรวจรักษาทางทันตกรรม
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm shadow-md"
                >
                  {submitting ? 'กำลังตรวจสอบคิวและจองนัด...' : 'ยืนยันจองนัดออนไลน์'}
                </button>
              </form>
            )}

            {/* TAB 2: PATIENT HISTORY & RECEIPTS */}
            {tab === 'history' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 text-xs">
                <h2 className="text-base font-extrabold text-slate-900">ตรวจสอบประวัติการรักษา & ใบเสร็จ</h2>
                <form onSubmit={handleLookupHistory} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      placeholder="กรอกเบอร์โทรศัพท์ หรือ รหัสคนไข้ (DN-xxxxxx)"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="px-4 py-2 bg-sky-600 text-white font-bold rounded-xl"
                  >
                    {lookupLoading ? 'ค้นหา...' : 'ตรวจสอบ'}
                  </button>
                </form>

                {historyData?.notFound && (
                  <p className="text-rose-600 font-semibold">ไม่พบประวัติคนไข้จากเบอร์โทรหรือรหัส DN นี้</p>
                )}

                {historyData?.patient && (
                  <div className="space-y-4 pt-2">
                    <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl">
                      <p className="font-extrabold text-sky-950 text-sm">
                        {historyData.patient.name} ({historyData.patient.dn})
                      </p>
                      <p className="text-slate-600">สิทธิการรักษา: {historyData.patient.rights}</p>
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-800 mb-1.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-sky-600" /> นัดหมายล่าสุด
                      </h3>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-3">
                        {historyData.appointments.length === 0 ? (
                          <p className="py-3 text-slate-400 italic">ไม่มีรายการนัดหมาย</p>
                        ) : (
                          historyData.appointments.map((a: any) => (
                            <div key={a.id} className="py-2 flex justify-between">
                              <span>
                                {a.date} เวลา {a.startTime} น. • {a.typeName || 'ตรวจฟัน'} ({a.doctor?.nickname})
                              </span>
                              <span className="font-bold text-sky-700">{a.status}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-800 mb-1.5 flex items-center gap-1">
                        <Printer className="w-3.5 h-3.5 text-emerald-600" /> ประวัติการรักษา & ใบเสร็จ
                      </h3>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-3">
                        {historyData.visits.length === 0 ? (
                          <p className="py-3 text-slate-400 italic">ยังไม่มีประวัติการรักษา</p>
                        ) : (
                          historyData.visits.map((v: any) => (
                            <div key={v.id} className="py-2">
                              <p className="font-bold text-slate-800">
                                {v.visitDate} • แพทย์: {v.doctor?.nickname}
                              </p>
                              <p className="text-slate-600">
                                {v.treatmentItems?.map((t: any) => t.procedureName).join(', ') || 'ตรวจช่องปาก'}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                      {historyData.receipts.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {historyData.receipts.map((r: any) => (
                            <div
                              key={r.id}
                              className="p-2 bg-emerald-50 border border-emerald-200 rounded-xl flex justify-between items-center"
                            >
                              <span className="font-mono font-bold text-emerald-900">
                                ใบเสร็จ {r.receiptNo}
                              </span>
                              <span className="font-mono font-bold text-emerald-800">
                                {formatCurrency(r.paidAmount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PROMOTIONS & NEWS */}
            {tab === 'promo' && (
              <div className="space-y-3">
                {(portalData?.promotions || []).length === 0 ? (
                  <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center text-xs text-slate-400 italic">
                    ยังไม่มีประกาศโปรโมชั่นในขณะนี้
                  </div>
                ) : (
                  portalData.promotions.map((p: any) => (
                    <div
                      key={p.id}
                      className="bg-white p-5 rounded-3xl border border-amber-200 shadow-sm space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900">{p.title}</h3>
                        {p.badgeText && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                            {p.badgeText}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{p.description}</p>
                      {p.validUntil && (
                        <p className="text-[11px] text-slate-400">ถึงวันที่: {p.validUntil}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
