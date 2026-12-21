'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Calendar,
} from 'lucide-react';
import { formatThaiDate, formatCurrency } from '@/lib/utils';

interface LabFeeRecord {
  id: string;
  recordedAt: string;
  receivedDate: string;
  dfCalcDate: string;
  sameDayAsReceived: boolean;
  invoiceNo: string;
  patientId: string;
  patientName: string;
  patientDn: string;
  doctorId: string;
  doctorName: string;
  labItemCode: string;
  labItemName: string;
  labVendor: string;
  price: number;
  dfDeductType: 'PERCENT' | 'FIXED';
  dfDeductValue: number;
  doctorDeductAmount: number;
  clinicDeductAmount: number;
}

export default function LabFeesPage() {
  const todayStr = new Date().toLocaleDateString('en-CA');
  const firstOfMonth = `${todayStr.slice(0, 7)}-01`;

  const [records, setRecords] = useState<LabFeeRecord[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [vendors, setVendors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [dateField, setDateField] = useState<'recordedAt' | 'receivedDate' | 'dfCalcDate'>('recordedAt');
  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(todayStr);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LabFeeRecord | null>(null);
  const [receivedDate, setReceivedDate] = useState(todayStr);
  const [dfCalcDate, setDfCalcDate] = useState(todayStr);
  const [sameDayAsReceived, setSameDayAsReceived] = useState(true);
  const [patientQuery, setPatientQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [showPatientList, setShowPatientList] = useState(false);
  const [doctorId, setDoctorId] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [labVendor, setLabVendor] = useState('');
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');
  const [price, setPrice] = useState('0');
  const [dfDeductType, setDfDeductType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [dfDeductValue, setDfDeductValue] = useState('50');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [feeRes, setRes, patRes, catRes] = await Promise.all([
        fetch('/api/lab/fees', { cache: 'no-store' }),
        fetch('/api/settings', { cache: 'no-store' }),
        fetch('/api/patients?limit=200', { cache: 'no-store' }),
        fetch('/api/lab/catalog', { cache: 'no-store' }),
      ]);
      const feeData = await feeRes.json();
      const setData = await setRes.json();
      const patData = await patRes.json();
      const catData = await catRes.json();

      setRecords(Array.isArray(feeData?.records) ? feeData.records : []);
      setDoctors(Array.isArray(setData?.doctors) ? setData.doctors : []);
      setPatients(Array.isArray(patData?.patients) ? patData.patients : []);
      setCatalog(Array.isArray(catData?.items) ? catData.items : []);
      setVendors(Array.isArray(catData?.vendors) ? catData.vendors : ['แลปมาตรฐานคลินิก']);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const rawVal =
        dateField === 'recordedAt'
          ? new Date(r.recordedAt).toLocaleDateString('en-CA')
          : dateField === 'receivedDate'
          ? r.receivedDate
          : r.dfCalcDate;
      if (startDate && rawVal < startDate) return false;
      if (endDate && rawVal > endDate) return false;
      return true;
    });
  }, [records, dateField, startDate, endDate]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        price: acc.price + (Number(r.price) || 0),
        doctor: acc.doctor + (Number(r.doctorDeductAmount) || 0),
        clinic: acc.clinic + (Number(r.clinicDeductAmount) || 0),
      }),
      { price: 0, doctor: 0, clinic: 0 }
    );
  }, [filteredRecords]);

  const matchedPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return patients.slice(0, 10);
    return patients
      .filter((p: any) => {
        const name = `${p.firstNameTh || ''} ${p.lastNameTh || ''} ${p.dn || ''} ${p.phone || ''}`.toLowerCase();
        return name.includes(q);
      })
      .slice(0, 10);
  }, [patients, patientQuery]);

  const openCreateModal = () => {
    setEditingItem(null);
    setReceivedDate(todayStr);
    setDfCalcDate(todayStr);
    setSameDayAsReceived(true);
    setSelectedPatient(null);
    setPatientQuery('');
    setShowPatientList(false);
    setDoctorId(doctors[0]?.id || '');
    setInvoiceNo('');
    const firstCat = catalog[0];
    setSelectedCatalogId(firstCat?.id || '');
    setLabVendor(firstCat?.labVendor || vendors[0] || 'แลปมาตรฐานคลินิก');
    setDfDeductType(firstCat?.dfDeductType === 'FIXED' ? 'FIXED' : 'PERCENT');
    setDfDeductValue(String(firstCat?.dfDeductValue ?? 50));
    setPrice('0');
    setShowAddVendor(false);
    setNewVendorName('');
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (rec: LabFeeRecord) => {
    setEditingItem(rec);
    setReceivedDate(rec.receivedDate);
    setDfCalcDate(rec.dfCalcDate);
    setSameDayAsReceived(Boolean(rec.sameDayAsReceived));
    setSelectedPatient({
      id: rec.patientId,
      dn: rec.patientDn,
      firstNameTh: rec.patientName,
      lastNameTh: '',
    });
    setPatientQuery(`${rec.patientName} (${rec.patientDn})`);
    setShowPatientList(false);
    setDoctorId(rec.doctorId || doctors[0]?.id || '');
    setInvoiceNo(rec.invoiceNo || '');
    const foundCat = catalog.find(
      (c) => c.code === rec.labItemCode || c.nameTh === rec.labItemName
    );
    setSelectedCatalogId(foundCat?.id || '');
    setLabVendor(rec.labVendor || vendors[0] || '');
    setPrice(String(rec.price ?? 0));
    setDfDeductType(rec.dfDeductType === 'FIXED' ? 'FIXED' : 'PERCENT');
    setDfDeductValue(String(rec.dfDeductValue ?? 50));
    setShowAddVendor(false);
    setNewVendorName('');
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleAddVendor = async () => {
    const trimmed = newVendorName.trim();
    if (!trimmed) return;
    try {
      const res = await fetch('/api/lab/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ADD_VENDOR', vendorName: trimmed }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.vendors)) {
        setVendors(data.vendors);
        setLabVendor(trimmed);
        setNewVendorName('');
        setShowAddVendor(false);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) {
      setErrorMsg('กรุณาเลือกชื่อคนไข้');
      return;
    }
    const chosenDoc = doctors.find((d) => d.id === doctorId);
    const chosenCat = catalog.find((c) => c.id === selectedCatalogId);
    if (!chosenDoc) {
      setErrorMsg('กรุณาเลือกทันตแพทย์');
      return;
    }
    if (!chosenCat && !editingItem) {
      setErrorMsg('กรุณาเลือกชื่อรายการแลป');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...(editingItem ? { id: editingItem.id } : {}),
        receivedDate,
        dfCalcDate: sameDayAsReceived ? receivedDate : dfCalcDate,
        sameDayAsReceived,
        invoiceNo: invoiceNo.trim(),
        patientId: selectedPatient.id || '',
        patientName:
          `${selectedPatient.firstNameTh || ''} ${selectedPatient.lastNameTh || ''}`.trim() ||
          patientQuery.trim(),
        patientDn: selectedPatient.dn || '',
        doctorId: chosenDoc.id,
        doctorName: chosenDoc.fullName || chosenDoc.nickname || '-',
        labItemCode: chosenCat?.code || editingItem?.labItemCode || '',
        labItemName: chosenCat?.nameTh || editingItem?.labItemName || '',
        labVendor: labVendor || chosenCat?.labVendor || '',
        price: Math.max(0, Number(price) || 0),
        dfDeductType,
        dfDeductValue: Math.max(0, Number(dfDeductValue) || 0),
      };

      const res = await fetch('/api/lab/fees', {
        method: editingItem ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'บันทึกไม่สำเร็จ');
      setIsModalOpen(false);
      setFeedback(editingItem ? 'แก้ไขรายการค่าแลปเรียบร้อยแล้ว' : 'เพิ่มรายการค่าแลปเรียบร้อยแล้ว');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec: LabFeeRecord) => {
    if (!confirm(`ต้องการลบรายการค่าแลป "${rec.labItemName}" ของ ${rec.patientName} ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(`/api/lab/fees?id=${encodeURIComponent(rec.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setFeedback('ลบรายการค่าแลปเรียบร้อยแล้ว');
        await loadAll();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const livePrice = Math.max(0, Number(price) || 0);
  const liveDocDeduct = Math.min(
    livePrice,
    dfDeductType === 'FIXED'
      ? Math.max(0, Number(dfDeductValue) || 0)
      : Math.round(((livePrice * Math.min(100, Math.max(0, Number(dfDeductValue) || 0))) / 100) * 100) / 100
  );
  const liveClinicDeduct = Math.max(0, Math.round((livePrice - liveDocDeduct) * 100) / 100);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
        {/* Title */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">จัดการค่าแลป</h1>
              <p className="text-xs text-slate-500">
                บันทึกค่าใช้จ่ายงานแลป คำนวณส่วนแบ่งหัก DF แพทย์ และหักคลินิกอัตโนมัติ
              </p>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
            <span>✓ {feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-emerald-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700">ค้นหาจาก:</span>
            <select
              value={dateField}
              onChange={(e) => setDateField(e.target.value as any)}
              className="px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
            >
              <option value="recordedAt">วันที่บันทึก</option>
              <option value="receivedDate">วันที่รับงาน</option>
              <option value="dfCalcDate">วันคำนวณ DF</option>
            </select>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 border border-slate-300 rounded-xl bg-white">
            <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs text-slate-700 focus:outline-none"
            />
            <span className="text-slate-400">~</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs text-slate-700 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="ml-auto px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มแลป</span>
          </button>
        </div>

        {/* Summary Chips */}
        {filteredRecords.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="font-semibold text-slate-600">ยอดค่าแลปรวม</span>
              <span className="font-mono font-black text-slate-900">{formatCurrency(totals.price)}</span>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <span className="font-semibold text-rose-700">รวมหักแพทย์</span>
              <span className="font-mono font-black text-rose-800">{formatCurrency(totals.doctor)}</span>
            </div>
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between">
              <span className="font-semibold text-teal-700">รวมหักคลินิก</span>
              <span className="font-mono font-black text-teal-800">{formatCurrency(totals.clinic)}</span>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold whitespace-nowrap">
                <th className="py-2.5 px-3">วันที่บันทึก</th>
                <th className="py-2.5 px-3">วันที่รับงาน</th>
                <th className="py-2.5 px-3">วันคำนวณ DF</th>
                <th className="py-2.5 px-3">เลขที่ invoice</th>
                <th className="py-2.5 px-3">งานแลป</th>
                <th className="py-2.5 px-3">ชื่อบริษัท</th>
                <th className="py-2.5 px-3">ชื่อคนไข้</th>
                <th className="py-2.5 px-3">ชื่อแพทย์</th>
                <th className="py-2.5 px-3 text-right">ราคา(บาท)</th>
                <th className="py-2.5 px-3 text-right">หักแพทย์</th>
                <th className="py-2.5 px-3 text-right">หักคลินิก</th>
                <th className="py-2.5 px-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-slate-400">
                    กำลังโหลดข้อมูลค่าแลป...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-slate-400">
                    ยังไม่มีรายการค่าแลปในช่วงวันที่ที่เลือก
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-sky-50/40 whitespace-nowrap">
                    <td className="py-2.5 px-3 text-slate-600">{formatThaiDate(rec.recordedAt)}</td>
                    <td className="py-2.5 px-3 text-slate-700">{formatThaiDate(rec.receivedDate)}</td>
                    <td className="py-2.5 px-3 text-slate-700">{formatThaiDate(rec.dfCalcDate)}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{rec.invoiceNo || '-'}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{rec.labItemName}</td>
                    <td className="py-2.5 px-3 text-slate-600">{rec.labVendor || '-'}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{rec.patientName}</div>
                      {rec.patientDn && (
                        <div className="text-[10px] font-mono text-slate-400">{rec.patientDn}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{rec.doctorName}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {Number(rec.price || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                      {Number(rec.doctorDeductAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-700">
                      {Number(rec.clinicDeductAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-100 mr-1"
                        title="แก้ไข"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(rec)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100"
                        title="ลบ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Lab Fee Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingItem ? 'แก้ไขรายการแลป' : 'เพิ่มรายการแลป'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-3.5 text-xs overflow-y-auto">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">
                  วันที่ได้รับงาน*:
                </label>
                <input
                  type="date"
                  required
                  value={receivedDate}
                  onChange={(e) => {
                    setReceivedDate(e.target.value);
                    if (sameDayAsReceived) setDfCalcDate(e.target.value);
                  }}
                  className="col-span-8 px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-12 items-start gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700 pt-2">
                  วันที่คำนวณ DF*:
                </label>
                <div className="col-span-8 space-y-1.5">
                  <input
                    type="date"
                    required
                    disabled={sameDayAsReceived}
                    value={sameDayAsReceived ? receivedDate : dfCalcDate}
                    onChange={(e) => setDfCalcDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl disabled:bg-slate-100 disabled:text-slate-500"
                  />
                  <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !sameDayAsReceived;
                        setSameDayAsReceived(next);
                        if (next) setDfCalcDate(receivedDate);
                      }}
                    >
                      <span
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                          sameDayAsReceived ? 'bg-sky-600 justify-end' : 'bg-slate-300 justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>
                    <span>วันเดียวกับวันรับงาน</span>
                  </label>
                </div>
              </div>

              {/* Searchable Patient Dropdown */}
              <div className="grid grid-cols-12 items-start gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700 pt-2">
                  ชื่อคนไข้*:
                </label>
                <div className="col-span-8 relative">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={patientQuery}
                      onFocus={() => setShowPatientList(true)}
                      onChange={(e) => {
                        setPatientQuery(e.target.value);
                        setSelectedPatient(null);
                        setShowPatientList(true);
                      }}
                      placeholder="พิมพ์ค้นหาจากชื่อ หรือ DN."
                      className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  {showPatientList && matchedPatients.length > 0 && (
                    <div className="absolute z-20 left-0 right-0 mt-1 max-h-44 overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-lg divide-y divide-slate-100">
                      {matchedPatients.map((p: any) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPatient(p);
                            setPatientQuery(`${p.firstNameTh || ''} ${p.lastNameTh || ''} (${p.dn})`);
                            setShowPatientList(false);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between gap-2"
                        >
                          <span className="font-semibold text-slate-900">
                            {p.firstNameTh} {p.lastNameTh}
                          </span>
                          <span className="font-mono text-[10px] text-sky-700">{p.dn}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">แพทย์*:</label>
                <select
                  required
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="col-span-8 px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} {d.nickname ? `(${d.nickname})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">
                  เลขที่ invoice:
                </label>
                <input
                  type="text"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  placeholder="เช่น 11111"
                  className="col-span-8 px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div className="grid grid-cols-12 items-start gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700 pt-2">
                  ชื่อรายการ*:
                </label>
                <div className="col-span-8 space-y-1">
                  <select
                    required={!editingItem}
                    value={selectedCatalogId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedCatalogId(id);
                      const found = catalog.find((c) => c.id === id);
                      if (found) {
                        if (found.labVendor) setLabVendor(found.labVendor);
                        setDfDeductType(found.dfDeductType === 'FIXED' ? 'FIXED' : 'PERCENT');
                        setDfDeductValue(String(found.dfDeductValue ?? 50));
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    {catalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameTh} {c.nameEn ? `-[${c.nameEn}]` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-500">
                    เพิ่มรายการได้ที่หน้า{' '}
                    <Link
                      href="/lab-catalog"
                      className="text-sky-600 font-bold underline underline-offset-2"
                    >
                      ลิสต์แลป
                    </Link>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">บริษัท:</label>
                <div className="col-span-8 flex items-center gap-2">
                  <select
                    value={labVendor}
                    onChange={(e) => setLabVendor(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {vendors.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowAddVendor((prev) => !prev)}
                    className="p-2 rounded-xl bg-slate-600 hover:bg-slate-700 text-white shrink-0"
                    title="เพิ่มบริษัทแลปใหม่"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showAddVendor && (
                <div className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4" />
                  <div className="col-span-8 flex gap-2">
                    <input
                      type="text"
                      value={newVendorName}
                      onChange={(e) => setNewVendorName(e.target.value)}
                      placeholder="ชื่อบริษัทแลปใหม่..."
                      className="flex-1 px-3 py-1.5 border border-sky-300 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={handleAddVendor}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                    >
                      เพิ่ม
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">ราคา*:</label>
                <div className="col-span-8 flex rounded-xl overflow-hidden border border-slate-300">
                  <input
                    type="number"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 font-mono font-bold text-slate-900 focus:outline-none"
                  />
                  <span className="px-3 py-2 bg-slate-100 border-l border-slate-300 font-semibold text-slate-600">
                    บาท
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">
                  ส่วนแบ่งหัก DF*:
                </label>
                <div className="col-span-8 flex flex-wrap items-center gap-3">
                  <div className="flex rounded-xl overflow-hidden border border-slate-300 flex-1 min-w-[120px]">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={dfDeductValue}
                      onChange={(e) => setDfDeductValue(e.target.value)}
                      className="w-full px-3 py-2 font-mono font-bold text-slate-900 focus:outline-none"
                    />
                    <span className="px-3 py-2 bg-slate-100 border-l border-slate-300 font-bold text-slate-600">
                      {dfDeductType === 'FIXED' ? '฿' : '%'}
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="feeDfType"
                      checked={dfDeductType === 'PERCENT'}
                      onChange={() => setDfDeductType('PERCENT')}
                      className="text-sky-600"
                    />
                    <span>Percent</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="feeDfType"
                      checked={dfDeductType === 'FIXED'}
                      onChange={() => setDfDeductType('FIXED')}
                      className="text-sky-600"
                    />
                    <span>Fixed</span>
                  </label>
                </div>
              </div>

              {/* Live Split Preview */}
              {livePrice > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-[11px]">
                  <span className="text-rose-700 font-bold">
                    หักแพทย์: {liveDocDeduct.toLocaleString()} บาท
                  </span>
                  <span className="text-teal-700 font-bold">
                    หักคลินิก: {liveClinicDeduct.toLocaleString()} บาท
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold shadow-sm disabled:opacity-50"
                >
                  {saving ? 'กำลังบันทึก...' : 'เพิ่มรายการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
