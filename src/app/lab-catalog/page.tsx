'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ListChecks,
  Search,
  Plus,
  Edit3,
  Trash2,
  X,
  Building2,
} from 'lucide-react';
import { formatThaiDate } from '@/lib/utils';

interface LabCatalogItem {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  labVendor: string;
  dfDeductType: 'PERCENT' | 'FIXED';
  dfDeductValue: number;
  createdAt: string;
}

export default function LabCatalogPage() {
  const [items, setItems] = useState<LabCatalogItem[]>([]);
  const [vendors, setVendors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LabCatalogItem | null>(null);
  const [code, setCode] = useState('');
  const [nameTh, setNameTh] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [labVendor, setLabVendor] = useState('');
  const [dfDeductType, setDfDeductType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [dfDeductValue, setDfDeductValue] = useState('50');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add vendor inline state
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');

  const fetchCatalog = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/lab/catalog', { cache: 'no-store' });
      const data = await res.json();
      setItems(Array.isArray(data?.items) ? data.items : []);
      setVendors(Array.isArray(data?.vendors) ? data.vendors : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.code.toLowerCase().includes(q) ||
        it.nameTh.toLowerCase().includes(q) ||
        it.nameEn.toLowerCase().includes(q) ||
        it.labVendor.toLowerCase().includes(q)
    );
  }, [items, search]);

  const openCreateModal = () => {
    setEditingItem(null);
    setCode('');
    setNameTh('');
    setNameEn('');
    setLabVendor(vendors[0] || 'แลปมาตรฐานคลินิก');
    setDfDeductType('PERCENT');
    setDfDeductValue('50');
    setShowAddVendor(false);
    setNewVendorName('');
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: LabCatalogItem) => {
    setEditingItem(item);
    setCode(item.code || '');
    setNameTh(item.nameTh || '');
    setNameEn(item.nameEn || '');
    setLabVendor(item.labVendor || vendors[0] || 'แลปมาตรฐานคลินิก');
    setDfDeductType(item.dfDeductType === 'FIXED' ? 'FIXED' : 'PERCENT');
    setDfDeductValue(String(item.dfDeductValue ?? 50));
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
    if (!nameTh.trim()) {
      setErrorMsg('กรุณาระบุชื่อรายการ (ไทย)');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = editingItem
        ? {
            id: editingItem.id,
            code: code.trim().toUpperCase(),
            nameTh: nameTh.trim(),
            nameEn: nameEn.trim(),
            labVendor: labVendor.trim(),
            dfDeductType,
            dfDeductValue: Number(dfDeductValue || 0),
          }
        : {
            code: code.trim().toUpperCase(),
            nameTh: nameTh.trim(),
            nameEn: nameEn.trim(),
            labVendor: labVendor.trim(),
            dfDeductType,
            dfDeductValue: Number(dfDeductValue || 0),
          };
      const res = await fetch('/api/lab/catalog', {
        method: editingItem ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'บันทึกไม่สำเร็จ');
      setIsModalOpen(false);
      setFeedback(
        editingItem
          ? `แก้ไขรายการแลป "${payload.nameTh}" เรียบร้อยแล้ว`
          : `เพิ่มรายการแลป "${payload.nameTh}" เรียบร้อยแล้ว`
      );
      await fetchCatalog();
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: LabCatalogItem) => {
    if (!confirm(`ต้องการลบรายการแลป "${item.nameTh}" ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(`/api/lab/catalog?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setFeedback(`ลบรายการแลป "${item.nameTh}" แล้ว`);
        await fetchCatalog();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Main Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200">
              <ListChecks className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">ลิสต์งานแลป</h1>
              <p className="text-xs text-slate-500">
                จัดการประเภทงานแลป, บริษัทแลป และการคำนวณหัก DF แพทย์ (เชื่อมกับหน้าสั่งงานแลปอัตโนมัติ)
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

        {/* Search & + เพิ่มรายการ */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหารายการแลป"
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 bg-sky-50/40 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มรายการ</span>
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-2.5 px-3">รหัส</th>
                <th className="py-2.5 px-3">รายการแลป</th>
                <th className="py-2.5 px-3">รายการแลป (Eng)</th>
                <th className="py-2.5 px-3">บริษัทแลป</th>
                <th className="py-2.5 px-3 text-center">คำนวณหัก DF</th>
                <th className="py-2.5 px-3 text-center">วันที่สร้าง</th>
                <th className="py-2.5 px-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    กำลังโหลดลิสต์งานแลป...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    ไม่พบรายการแลป
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-sky-50/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-sky-800">{item.code}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{item.nameTh}</td>
                    <td className="py-2.5 px-3 text-slate-600">{item.nameEn || '-'}</td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        {item.labVendor}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-teal-700">
                      {item.dfDeductType === 'FIXED'
                        ? `${Number(item.dfDeductValue).toLocaleString()} บาท`
                        : `${item.dfDeductValue}%`}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-500 whitespace-nowrap">
                      {formatThaiDate(item.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-100 mr-1"
                        title="แก้ไข"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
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

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingItem ? 'แก้ไขรายการแลป' : 'รายการแลป'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">รหัส:</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="เว้นว่างเพื่อรันอัตโนมัติ"
                  className="col-span-8 px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">
                  ชื่อรายการ (ไทย): <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameTh}
                  onChange={(e) => setNameTh(e.target.value)}
                  placeholder="เช่น รีเทนเนอร์"
                  className="col-span-8 px-3 py-2 bg-sky-50/70 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">
                  ชื่อรายการ (Eng):
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="เช่น Retainer"
                  className="col-span-8 px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-12 items-center gap-3">
                <label className="col-span-4 text-right font-bold text-slate-700">
                  บริษัทแลป:
                </label>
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
                <label className="col-span-4 text-right font-bold text-slate-700">
                  หัก DF:
                </label>
                <div className="col-span-8 flex flex-wrap items-center gap-3">
                  <div className="flex rounded-xl overflow-hidden border border-slate-300 flex-1 min-w-[120px]">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={dfDeductValue}
                      onChange={(e) => setDfDeductValue(e.target.value)}
                      className="w-full px-3 py-2 bg-sky-50/70 font-mono font-bold text-slate-900 focus:outline-none"
                    />
                    <span className="px-3 py-2 bg-slate-100 border-l border-slate-300 text-slate-600 font-bold flex items-center">
                      {dfDeductType === 'FIXED' ? '฿' : '%'}
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="dfDeductType"
                      checked={dfDeductType === 'PERCENT'}
                      onChange={() => setDfDeductType('PERCENT')}
                      className="text-sky-600"
                    />
                    <span>Percent</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="dfDeductType"
                      checked={dfDeductType === 'FIXED'}
                      onChange={() => setDfDeductType('FIXED')}
                      className="text-sky-600"
                    />
                    <span>Fixed</span>
                  </label>
                </div>
              </div>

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
                  {saving ? 'กำลังบันทึก...' : 'สร้างรายการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
