'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Stethoscope,
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Tag,
  X,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface ProcedureItem {
  id: string;
  code: string;
  nameTh: string;
  nameEn?: string | null;
  category: string;
  defaultPrice: number;
  defaultDfType: 'PERCENT' | 'FIXED';
  defaultDfRate: number;
  defaultDurationMinutes: number;
  isActive: boolean;
}

const CATEGORIES = [
  'ตรวจวินิจฉัย',
  'ทันตกรรมป้องกัน',
  'ทันตกรรมบูรณะ',
  'ศัลยศาสตร์ช่องปาก',
  'รักษารากฟัน',
  'ทันตกรรมประดิษฐ์',
  'ทันตกรรมเพื่อความงาม',
  'ทันตกรรมจัดฟัน',
  'ทันตกรรมทั่วไป',
];

const EMPTY_FORM = {
  code: '',
  nameTh: '',
  nameEn: '',
  category: 'ทันตกรรมป้องกัน',
  defaultPrice: '',
  defaultDfType: 'PERCENT' as 'PERCENT' | 'FIXED',
  defaultDfRate: '50',
  defaultDurationMinutes: '30',
};

export default function ProceduresCatalogPage() {
  const [procedures, setProcedures] = useState<ProcedureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showInactive, setShowInactive] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProcedureItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchProcedures = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/procedures');
      const data = await res.json();
      if (Array.isArray(data?.procedures)) {
        setProcedures(data.procedures);
      }
    } catch (e) {
      console.error('Load procedures error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProcedures();
  }, []);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of procedures) {
      if (!showInactive && !p.isActive) continue;
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [procedures, showInactive]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return procedures.filter((p) => {
      if (!showInactive && !p.isActive) return false;
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.nameTh.toLowerCase().includes(q) ||
        (p.nameEn && p.nameEn.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [procedures, search, selectedCategory, showInactive]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: ProcedureItem) => {
    setEditingItem(item);
    setForm({
      code: item.code,
      nameTh: item.nameTh,
      nameEn: item.nameEn || '',
      category: item.category,
      defaultPrice: String(item.defaultPrice),
      defaultDfType: item.defaultDfType === 'FIXED' ? 'FIXED' : 'PERCENT',
      defaultDfRate: String(item.defaultDfRate),
      defaultDurationMinutes: String(item.defaultDurationMinutes || 30),
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        nameTh: form.nameTh.trim(),
        nameEn: form.nameEn.trim() || null,
        category: form.category,
        defaultPrice: Number(form.defaultPrice),
        defaultDfType: form.defaultDfType,
        defaultDfRate: Number(form.defaultDfRate || 0),
        defaultDurationMinutes: Number(form.defaultDurationMinutes || 30),
      };

      const url = editingItem ? `/api/procedures/${editingItem.id}` : '/api/procedures';
      const method = editingItem ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'บันทึกรายการไม่สำเร็จ');
      }

      setIsModalOpen(false);
      setFeedback(
        editingItem
          ? `อัปเดตรายการ "${payload.nameTh}" เรียบร้อยแล้ว`
          : `เพิ่มรายการ "${payload.nameTh}" เรียบร้อยแล้ว`
      );
      await fetchProcedures();
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: ProcedureItem) => {
    try {
      const res = await fetch(`/api/procedures/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (res.ok) {
        await fetchProcedures();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (item: ProcedureItem) => {
    if (!confirm(`ต้องการลบรายการ "${item.code} - ${item.nameTh}" ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(`/api/procedures/${item.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || 'ไม่สามารถลบรายการได้');
        return;
      }
      setFeedback(`ลบรายการ "${item.nameTh}" แล้ว`);
      await fetchProcedures();
    } catch (e) {
      console.error(e);
    }
  };

  const activeCount = procedures.filter((p) => p.isActive).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
            <Stethoscope className="w-7 h-7 text-teal-300" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              รายการรักษา & ราคามาตรฐาน (Procedures)
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/85 mt-0.5">
              จัดการรหัสหัตถการ ราคากลาง และค่ามือแพทย์ (DF) ใช้ร่วมกันทั้งหน้าเคาน์เตอร์และห้องตรวจหมอ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-md flex items-center gap-2 self-start sm:self-auto transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มรายการรักษาใหม่</span>
        </button>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span>✓ {feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-600 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหารหัส (เช่น D10) หรือชื่อรายการรักษา..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded text-sky-600"
              />
              <span>แสดงรายการที่ปิดใช้งานด้วย</span>
            </label>
            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 font-bold border border-sky-200">
              ใช้งานอยู่ {activeCount} รายการ
            </span>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-sky-700 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            ทั้งหมด ({Object.values(categoryCounts).reduce((a, b) => a + b, 0)})
          </button>
          {Object.keys(categoryCounts).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat} ({categoryCounts[cat]})
            </button>
          ))}
        </div>
      </div>

      {/* Procedures Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            กำลังโหลดรายการรักษา...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            ไม่พบรายการรักษาที่ตรงกับเงื่อนไข
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-4">รหัส</th>
                  <th className="py-3 px-4">ชื่อรายการรักษา / หัตถการ</th>
                  <th className="py-3 px-4">หมวดหมู่</th>
                  <th className="py-3 px-4 text-right">ราคามาตรฐาน</th>
                  <th className="py-3 px-4 text-right">ค่ามือหมอ (DF)</th>
                  <th className="py-3 px-4 text-center">เวลา (นาที)</th>
                  <th className="py-3 px-4 text-center">สถานะ</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-sky-50/40 transition-colors ${
                      !item.isActive ? 'opacity-55 bg-slate-50/70' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-bold text-sky-800">
                      {item.code}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{item.nameTh}</div>
                      {item.nameEn && (
                        <div className="text-[11px] text-slate-500">{item.nameEn}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        <Tag className="w-3 h-3 text-teal-600" />
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-extrabold text-slate-900">
                      {formatCurrency(item.defaultPrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-teal-700 font-bold">
                      {item.defaultDfType === 'FIXED'
                        ? formatCurrency(item.defaultDfRate)
                        : `${item.defaultDfRate}%`}
                    </td>
                    <td className="py-3 px-4 text-center text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {item.defaultDurationMinutes || 30}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                          item.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        {item.isActive ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>เปิดใช้งาน</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>ปิดชั่วคราว</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-100 transition-colors"
                          title="แก้ไข"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 transition-colors"
                          title="ลบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingItem ? 'แก้ไขรายการรักษา' : 'เพิ่มรายการรักษาใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">รหัสหัตถการ *</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น D10"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">หมวดหมู่ *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อรายการรักษา (ภาษาไทย) *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ขูดหินปูนทั้งปากพร้อมขัดฟัน"
                  value={form.nameTh}
                  onChange={(e) => setForm({ ...form, nameTh: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อภาษาอังกฤษ (ถ้ามี)</label>
                <input
                  type="text"
                  placeholder="เช่น Full Mouth Scaling & Polishing"
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ราคามาตรฐาน (บาท) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    placeholder="1200"
                    value={form.defaultPrice}
                    onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ประเภท DF</label>
                  <select
                    value={form.defaultDfType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        defaultDfType: e.target.value === 'FIXED' ? 'FIXED' : 'PERCENT',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="PERCENT">เปอร์เซ็นต์ (%)</option>
                    <option value="FIXED">บาทคงที่</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ค่า DF ({form.defaultDfType === 'FIXED' ? 'บาท' : '%'})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={form.defaultDfRate}
                    onChange={(e) => setForm({ ...form, defaultDfRate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ระยะเวลาโดยประมาณ (นาที)</label>
                <input
                  type="number"
                  min="5"
                  max="360"
                  step="5"
                  value={form.defaultDurationMinutes}
                  onChange={(e) =>
                    setForm({ ...form, defaultDurationMinutes: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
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
                  className="px-5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold shadow-sm disabled:opacity-50"
                >
                  {saving ? 'กำลังบันทึก...' : 'บันทึกรายการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
