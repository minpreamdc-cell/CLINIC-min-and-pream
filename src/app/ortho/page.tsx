'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Smile, Plus, Edit3, Trash2, X } from 'lucide-react';
import { formatThaiDate, formatCurrency } from '@/lib/utils';
import LineStatusBadge from '@/components/LineStatusBadge';

export default function OrthodonticsPage() {
  const [patientPackages, setPatientPackages] = useState<any[]>([]);
  const [masterPackages, setMasterPackages] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal for new adjustment log
  const [selectedPkg, setSelectedPkg] = useState<any | null>(null);
  const [upperWire, setUpperWire] = useState('.014 NiTi');
  const [lowerWire, setLowerWire] = useState('.014 NiTi');
  const [elastics, setElastics] = useState('Class II 3/16 4.5oz');
  const [procNotes, setProcNotes] = useState('ปรับเครื่องมือ เปลี่ยนยาง O-ring สีฟ้า');
  const [nextTarget, setNextTarget] = useState('เปลี่ยนลวด .016 NiTi ในอีก 4 สัปดาห์');
  const [submittingLog, setSubmittingLog] = useState(false);

  // Modal for creating/editing master ortho package
  const [isPkgModalOpen, setIsPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<any | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgTotal, setPkgTotal] = useState('');
  const [pkgDown, setPkgDown] = useState('');
  const [pkgCount, setPkgCount] = useState('24');
  const [pkgInstallment, setPkgInstallment] = useState('');
  const [pkgDfPercent, setPkgDfPercent] = useState('50');
  const [pkgPaymentType, setPkgPaymentType] = useState<'INSTALLMENT' | 'ONE_TIME'>('INSTALLMENT');
  const [pkgItems, setPkgItems] = useState<Array<{ nameTh: string; nameEn: string; price: string }>>([]);
  const [showCustomDoctorDf, setShowCustomDoctorDf] = useState(false);
  const [doctorDfEnabled, setDoctorDfEnabled] = useState<Record<string, boolean>>({});
  const [doctorDfValues, setDoctorDfValues] = useState<Record<string, string>>({});
  const [savingPkg, setSavingPkg] = useState(false);
  const [pkgError, setPkgError] = useState<string | null>(null);
  const [pkgFeedback, setPkgFeedback] = useState<string | null>(null);

  const fetchOrthoData = async () => {
    setLoading(true);
    try {
      const [ppRes, mpRes, setRes] = await Promise.all([
        fetch('/api/ortho/patient-packages'),
        fetch('/api/ortho/packages'),
        fetch('/api/settings'),
      ]);
      const ppData = await ppRes.json();
      const mpData = await mpRes.json();
      const setData = await setRes.json();
      setPatientPackages(ppData.patientPackages || []);
      setMasterPackages(mpData.packages || []);
      setDoctors(Array.isArray(setData?.doctors) ? setData.doctors : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrthoData();
  }, []);

  const openCreatePkgModal = () => {
    setEditingPkg(null);
    setPkgName('');
    setPkgDesc('');
    setPkgTotal('45000');
    setPkgDown('5000');
    setPkgCount('24');
    setPkgInstallment('1500');
    setPkgDfPercent('50');
    setPkgPaymentType('INSTALLMENT');
    setPkgItems([]);
    setShowCustomDoctorDf(false);
    setDoctorDfEnabled({});
    setDoctorDfValues({});
    setPkgError(null);
    setIsPkgModalOpen(true);
  };

  const openEditPkgModal = (pkg: any) => {
    setEditingPkg(pkg);
    setPkgName(pkg.name || '');
    setPkgDesc(pkg.description || '');
    setPkgTotal(String(pkg.totalAmount ?? ''));
    setPkgDown(String(pkg.downPayment ?? ''));
    setPkgCount(String(pkg.installmentCount ?? '24'));
    setPkgInstallment(String(pkg.installmentAmount ?? ''));
    setPkgDfPercent(String(pkg.defaultDfPercent ?? 50));
    setPkgPaymentType(pkg.paymentType === 'ONE_TIME' ? 'ONE_TIME' : 'INSTALLMENT');
    setPkgItems(
      Array.isArray(pkg.items)
        ? pkg.items.map((it: any) => ({
            nameTh: it.nameTh || '',
            nameEn: it.nameEn || '',
            price: String(it.price ?? ''),
          }))
        : []
    );
    const overrides = pkg.doctorDfOverrides || {};
    const enabledMap: Record<string, boolean> = {};
    const valueMap: Record<string, string> = {};
    for (const [docId, val] of Object.entries(overrides)) {
      enabledMap[docId] = true;
      valueMap[docId] = String(val);
    }
    setDoctorDfEnabled(enabledMap);
    setDoctorDfValues(valueMap);
    setShowCustomDoctorDf(Object.keys(enabledMap).length > 0);
    setPkgError(null);
    setIsPkgModalOpen(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) {
      setPkgError('กรุณาระบุชื่อแพ็คเกจจัดฟัน');
      return;
    }
    setSavingPkg(true);
    setPkgError(null);
    try {
      const doctorDfOverrides: Record<string, number> = {};
      for (const [docId, isOn] of Object.entries(doctorDfEnabled)) {
        if (isOn && doctorDfValues[docId] !== undefined && doctorDfValues[docId] !== '') {
          const num = Number(doctorDfValues[docId]);
          if (!Number.isNaN(num) && num >= 0) {
            doctorDfOverrides[docId] = num;
          }
        }
      }
      const cleanItems = pkgItems
        .map((it) => ({
          nameTh: it.nameTh.trim(),
          nameEn: it.nameEn.trim(),
          price: Math.max(0, Number(it.price || 0)),
        }))
        .filter((it) => it.nameTh.length > 0);
      const itemsSum = cleanItems.reduce((sum, it) => sum + it.price, 0);
      const finalTotal = cleanItems.length > 0 ? itemsSum : Number(pkgTotal || 0);

      const payload = {
        name: pkgName.trim(),
        description: pkgDesc.trim() || null,
        totalAmount: finalTotal,
        downPayment: pkgPaymentType === 'ONE_TIME' ? finalTotal : Number(pkgDown || 0),
        installmentCount: pkgPaymentType === 'ONE_TIME' ? 1 : Math.max(1, Number(pkgCount || 1)),
        installmentAmount: pkgPaymentType === 'ONE_TIME' ? 0 : Number(pkgInstallment || 0),
        paymentType: pkgPaymentType,
        items: cleanItems,
        defaultDfPercent: Number(pkgDfPercent || 0),
        doctorDfOverrides,
      };
      const url = editingPkg ? `/api/ortho/packages/${editingPkg.id}` : '/api/ortho/packages';
      const method = editingPkg ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'ไม่สามารถบันทึกแพ็คเกจได้');
      }
      setIsPkgModalOpen(false);
      setPkgFeedback(
        editingPkg
          ? `แก้ไขแพ็คเกจ "${payload.name}" เรียบร้อยแล้ว`
          : `เพิ่มแพ็คเกจ "${payload.name}" เรียบร้อยแล้ว`
      );
      await fetchOrthoData();
    } catch (err: any) {
      setPkgError(err?.message || 'เกิดข้อผิดพลาด');
    } finally {
      setSavingPkg(false);
    }
  };

  const handleDeletePackage = async (pkg: any) => {
    if (!confirm(`ต้องการลบแพ็คเกจ "${pkg.name}" ใช่หรือไม่?`)) return;
    try {
      const res = await fetch(`/api/ortho/packages/${pkg.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || 'ไม่สามารถลบแพ็คเกจได้');
        return;
      }
      setPkgFeedback(
        data?.deactivated
          ? `ซ่อนแพ็คเกจ "${pkg.name}" แล้ว (เนื่องจากมีคนไข้ใช้คอร์สนี้อยู่)`
          : `ลบแพ็คเกจ "${pkg.name}" เรียบร้อยแล้ว`
      );
      await fetchOrthoData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveAdjustmentLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setSubmittingLog(true);
    try {
      const res = await fetch('/api/ortho/patient-packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADJUSTMENT_LOG',
          patientOrthoPackageId: selectedPkg.id,
          upperArchWire: upperWire,
          lowerArchWire: lowerWire,
          elasticNotes: elastics,
          procedureNotes: procNotes,
          nextVisitTarget: nextTarget,
        }),
      });
      if (res.ok) {
        setSelectedPkg(null);
        fetchOrthoData();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingLog(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Smile className="w-5 h-5 text-purple-600" />
            <span>งานทันตกรรมจัดฟัน & ตารางงวด</span>
          </h1>
          <p className="text-xs text-slate-500">
            ติดตามแผนผ่อนชำระ ประวัติปรับเครื่องมือ (ลวด/ยาง) และเป้าหมายการนัดหมายครั้งถัดไป
          </p>
        </div>
        <button
          type="button"
          onClick={openCreatePkgModal}
          className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 self-start sm:self-auto transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มแพ็คเกจจัดฟัน</span>
        </button>
      </div>

      {pkgFeedback && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span>✓ {pkgFeedback}</span>
          <button
            type="button"
            onClick={() => setPkgFeedback(null)}
            className="text-emerald-600 hover:text-emerald-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Master Packages Card Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {masterPackages.map((pkg) => (
          <div key={pkg.id} className="p-4 bg-white rounded-2xl border border-purple-200 shadow-sm space-y-2 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-slate-900 text-sm">{pkg.name}</span>
                <span className="text-xs font-mono font-bold text-purple-700 shrink-0">{formatCurrency(pkg.totalAmount)}</span>
              </div>
              <p className="text-[11px] text-slate-500">{pkg.description || 'แพ็กเกจจัดฟันมาตรฐานคลินิก'}</p>
              {Array.isArray(pkg.items) && pkg.items.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-slate-100">
                  {pkg.items.slice(0, 4).map((it: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-[11px] text-slate-600">
                      <span className="truncate">{idx + 1}. {it.nameTh}</span>
                      <span className="font-mono shrink-0">{formatCurrency(it.price)}</span>
                    </div>
                  ))}
                  {pkg.items.length > 4 && (
                    <div className="text-[10px] text-slate-400">+{pkg.items.length - 4} รายการเพิ่มเติม</div>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-2 pt-1">
              <div className="text-[11px] text-slate-600 flex justify-between border-t border-slate-100 pt-1.5">
                {pkg.paymentType === 'ONE_TIME' ? (
                  <>
                    <span className="font-bold text-emerald-700">ชำระทีเดียวเต็มจำนวน</span>
                    <span className="font-mono font-bold">{formatCurrency(pkg.totalAmount)}</span>
                  </>
                ) : (
                  <>
                    <span>ติดเครื่องมือ/มัดจำ: {formatCurrency(pkg.downPayment)}</span>
                    <span>{pkg.installmentCount} งวด x {formatCurrency(pkg.installmentAmount)}</span>
                  </>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-50">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold">
                    DF: {pkg.defaultDfPercent ?? 50}%
                  </span>
                  {pkg.doctorDfOverrides && Object.keys(pkg.doctorDfOverrides).length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                      เฉพาะแพทย์ {Object.keys(pkg.doctorDfOverrides).length} ท่าน
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditPkgModal(pkg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>แก้ไข</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePackage(pkg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบ</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Active Patients with Ortho Package */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-800">
          รายการคนไข้จัดฟันที่กำลังรักษาอยู่ ({patientPackages.length} เคส)
        </h2>

        {patientPackages.map((pp) => (
          <div key={pp.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs">
                  {pp.patient.dn.slice(-4)}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/patients/${pp.patientId}`}
                      className="font-bold text-slate-900 hover:text-sky-600 text-sm"
                    >
                      {pp.patient.title} {pp.patient.firstNameTh} {pp.patient.lastNameTh}
                    </Link>
                    <LineStatusBadge connected={pp.patient?.lineUserId} />
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
                      {pp.packageName}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    โทร: {pp.patient.phone} | เริ่มติดเครื่องมือ: {formatThaiDate(pp.startedDate)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right text-xs font-mono">
                  <span className="text-slate-400 block text-[10px]">ชำระแล้ว / คงเหลือ</span>
                  <strong className="text-emerald-700">{formatCurrency(pp.paidAmount)}</strong> /{' '}
                  <strong className="text-amber-700">{formatCurrency(pp.balanceDue)}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPkg(pp)}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs rounded-xl shadow-sm"
                >
                  + บันทึกปรับเครื่องมือ
                </button>
              </div>
            </div>

            {/* Installments Progress Bar & Summary */}
            <div>
              <span className="text-[11px] font-bold text-slate-500 block mb-2">ตารางงวดชำระ (Installment Status):</span>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {pp.installments && pp.installments.map((inst: any) => (
                  <div
                    key={inst.id}
                    className={`p-1.5 rounded-lg border text-center text-[10px] ${
                      inst.status === 'PAID'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <div>งวด {inst.installmentNo}</div>
                    <div className="text-[9px] mt-0.5">{inst.status === 'PAID' ? '✓ จ่าย' : 'รอ'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Adjustment Logs */}
            {pp.adjustmentLogs && pp.adjustmentLogs.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <span className="text-[11px] font-bold text-slate-500 block">
                  ประวัติการปรับเครื่องมือล่าสุด (Recent Adjustment Logs):
                </span>
                <div className="space-y-1.5">
                  {pp.adjustmentLogs.slice(0, 3).map((log: any) => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between items-center">
                      <div>
                        <span className="font-semibold text-slate-800">{log.procedureNotes}</span>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          ลวดบน: <strong className="text-slate-700">{log.upperArchWire || '-'}</strong> | ลวดล่าง: <strong className="text-slate-700">{log.lowerArchWire || '-'}</strong> | ยางดึง: {log.elasticNotes || '-'}
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-slate-500">
                        <span>{formatThaiDate(log.date)}</span>
                        {log.nextVisitTarget && (
                          <span className="block text-purple-700 font-semibold">{log.nextVisitTarget}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Adjustment Log Modal */}
      {selectedPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-800">
              บันทึกการปรับเครื่องมือจัดฟัน: {selectedPkg.patient.firstNameTh} {selectedPkg.patient.lastNameTh}
            </h3>

            <form onSubmit={handleSaveAdjustmentLog} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ลวดฟันบน (Upper Arch)</label>
                  <input
                    type="text"
                    value={upperWire}
                    onChange={(e) => setUpperWire(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ลวดฟันล่าง (Lower Arch)</label>
                  <input
                    type="text"
                    value={lowerWire}
                    onChange={(e) => setLowerWire(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">รายละเอียดยางดึง (Elastics)</label>
                <input
                  type="text"
                  value={elastics}
                  onChange={(e) => setElastics(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">หัตถการที่ทำในครั้งนี้</label>
                <input
                  type="text"
                  value={procNotes}
                  onChange={(e) => setProcNotes(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">เป้าหมายนัดครั้งถัดไป</label>
                <input
                  type="text"
                  value={nextTarget}
                  onChange={(e) => setNextTarget(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setSelectedPkg(null)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingLog}
                  className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg shadow-sm"
                >
                  {submittingLog ? 'กำลังบันทึก...' : 'บันทึกการปรับเครื่องมือ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Master Ortho Package Modal */}
      {isPkgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-purple-700 to-indigo-700 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingPkg ? 'แก้ไขแพ็คเกจจัดฟัน' : 'เพิ่มแพ็คเกจจัดฟันใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsPkgModalOpen(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePackage} className="p-6 space-y-3 text-xs overflow-y-auto">
              {pkgError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {pkgError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อแพ็คเกจจัดฟัน *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น จัดฟันโลหะ Damon Q"
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">รายละเอียด / ของแถม</label>
                <textarea
                  rows={2}
                  placeholder="เช่น รวมเอกซเรย์ พิมพ์ปาก และรีเทนเนอร์ 1 คู่"
                  value={pkgDesc}
                  onChange={(e) => setPkgDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Payment Mode Toggle: จ่ายทีเดียว / จ่ายผ่อน */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">รูปแบบการชำระเงิน *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPkgPaymentType('ONE_TIME')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      pkgPaymentType === 'ONE_TIME'
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    จ่ายทีเดียว (ชำระเต็มจำนวน)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPkgPaymentType('INSTALLMENT')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      pkgPaymentType === 'INSTALLMENT'
                        ? 'bg-purple-600 border-purple-600 text-white shadow-sm'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    จ่ายผ่อน (แบ่งชำระรายงวด)
                  </button>
                </div>
              </div>

              {/* Ortho Line Items Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-100 px-3 py-2 grid grid-cols-12 gap-2 text-[11px] font-bold text-slate-700 border-b border-slate-200">
                  <div className="col-span-1 text-center">#</div>
                  <div className="col-span-4">รายการจัดฟัน</div>
                  <div className="col-span-4">รายการจัดฟัน (Eng)</div>
                  <div className="col-span-2 text-right">ราคา</div>
                  <div className="col-span-1" />
                </div>

                {pkgItems.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                    ยังไม่มีรายการย่อย (กด &quot;+ เพิ่มรายการ&quot; เพื่อแยกรายการ เช่น ติดเครื่องมือบน/ล่าง ปรับเครื่องมือ)
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {pkgItems.map((it, idx) => (
                      <div key={idx} className="px-3 py-2 grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-1 text-center font-bold text-slate-500">
                          {idx + 1}.
                        </div>
                        <div className="col-span-4">
                          <input
                            type="text"
                            placeholder="เช่น ติดเครื่องมือบน"
                            value={it.nameTh}
                            onChange={(e) => {
                              const next = [...pkgItems];
                              next[idx] = { ...next[idx], nameTh: e.target.value };
                              setPkgItems(next);
                            }}
                            className="w-full px-2.5 py-1.5 bg-sky-50/70 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                          />
                        </div>
                        <div className="col-span-4">
                          <input
                            type="text"
                            placeholder="ภาษาอังกฤษ (ถ้ามี)"
                            value={it.nameEn}
                            onChange={(e) => {
                              const next = [...pkgItems];
                              next[idx] = { ...next[idx], nameEn: e.target.value };
                              setPkgItems(next);
                            }}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                          />
                        </div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={it.price}
                            onChange={(e) => {
                              const next = [...pkgItems];
                              next[idx] = { ...next[idx], price: e.target.value };
                              setPkgItems(next);
                              const sum = next.reduce((acc, row) => acc + (Number(row.price) || 0), 0);
                              setPkgTotal(String(sum));
                            }}
                            className="w-full px-2 py-1.5 bg-sky-50/70 border border-slate-200 rounded-lg text-xs font-mono text-right focus:outline-none focus:ring-2 focus:ring-purple-500"
                          />
                        </div>
                        <div className="col-span-1 flex justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              const next = pkgItems.filter((_, i) => i !== idx);
                              setPkgItems(next);
                              if (next.length > 0) {
                                const sum = next.reduce((acc, row) => acc + (Number(row.price) || 0), 0);
                                setPkgTotal(String(sum));
                              }
                            }}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-500 hover:bg-rose-50 transition-colors"
                            aria-label="ลบรายการ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="px-3 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setPkgItems([...pkgItems, { nameTh: '', nameEn: '', price: '' }])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มรายการ</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">ราคารวม:</span>
                    <input
                      type="number"
                      min="0"
                      readOnly={pkgItems.length > 0}
                      value={
                        pkgItems.length > 0
                          ? String(pkgItems.reduce((acc, row) => acc + (Number(row.price) || 0), 0))
                          : pkgTotal
                      }
                      onChange={(e) => setPkgTotal(e.target.value)}
                      className="w-28 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono text-xs text-right font-bold text-slate-900 read-only:bg-slate-200"
                    />
                  </div>
                </div>
              </div>

              {pkgPaymentType === 'INSTALLMENT' ? (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">เงินดาวน์/ติดเครื่องมือ (บาท) *</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={pkgDown}
                        onChange={(e) => setPkgDown(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">จำนวนงวดผ่อน *</label>
                      <input
                        type="number"
                        required
                        min="1"
                        value={pkgCount}
                        onChange={(e) => setPkgCount(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">ผ่อนงวดละ (บาท) *</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={pkgInstallment}
                        onChange={(e) => setPkgInstallment(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                      />
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-[11px] text-purple-800">
                    ยอดรวมเงินดาวน์ + งวดผ่อน:{' '}
                    <strong className="font-mono">
                      {formatCurrency(
                        Number(pkgDown || 0) + Number(pkgCount || 0) * Number(pkgInstallment || 0)
                      )}
                    </strong>
                  </div>
                </>
              ) : (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-semibold">
                  ✓ ชำระทีเดียวเต็มจำนวน:{' '}
                  <strong className="font-mono">
                    {formatCurrency(
                      pkgItems.length > 0
                        ? pkgItems.reduce((acc, row) => acc + (Number(row.price) || 0), 0)
                        : Number(pkgTotal || 0)
                    )}
                  </strong>
                </div>
              )}

              {/* DF Settings */}
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center gap-2">
                  <label className="font-bold text-slate-700 shrink-0">DF:</label>
                  <div className="flex flex-1 rounded-xl overflow-hidden border border-slate-300">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={pkgDfPercent}
                      onChange={(e) => setPkgDfPercent(e.target.value)}
                      className="flex-1 px-3 py-2 bg-sky-50/60 font-mono text-slate-900 focus:outline-none"
                    />
                    <span className="px-3 py-2 bg-slate-100 border-l border-slate-300 font-bold text-slate-600 flex items-center">
                      %
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCustomDoctorDf((prev) => !prev)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                      showCustomDoctorDf
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-600 hover:bg-slate-700 text-white'
                    }`}
                  >
                    DF เฉพาะท่าน
                  </button>
                </div>

                {showCustomDoctorDf && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      กรุณาเลือกแพทย์ที่ต้องการให้ DF เฉพาะท่าน
                      <br />
                      ในกรณีที่ไม่ได้เลือก DF จะคิดเท่ากับ &quot;DF แพ็กเกจ&quot;
                    </p>

                    {doctors.length === 0 ? (
                      <div className="text-[11px] text-slate-400">ไม่พบรายชื่อแพทย์ในระบบ</div>
                    ) : (
                      <div className="space-y-2">
                        {doctors.map((doc: any) => {
                          const isOn = !!doctorDfEnabled[doc.id];
                          return (
                            <div
                              key={doc.id}
                              className="flex items-center justify-between gap-3"
                            >
                              <span className="text-xs font-semibold text-slate-700 truncate">
                                {doc.fullName || doc.nickname} :
                              </span>
                              <div className="flex items-center rounded-xl overflow-hidden border border-slate-300 bg-white w-48 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDoctorDfEnabled((prev) => {
                                      const next = !prev[doc.id];
                                      if (next && !doctorDfValues[doc.id]) {
                                        setDoctorDfValues((vals) => ({
                                          ...vals,
                                          [doc.id]: pkgDfPercent || '50',
                                        }));
                                      }
                                      return { ...prev, [doc.id]: next };
                                    })
                                  }
                                  className="px-2.5 py-2 bg-slate-100 border-r border-slate-300 flex items-center"
                                  aria-label={`เปิด/ปิด DF เฉพาะ ${doc.fullName || doc.nickname}`}
                                >
                                  <span
                                    className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                                      isOn ? 'bg-teal-600 justify-end' : 'bg-slate-300 justify-start'
                                    }`}
                                  >
                                    <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
                                  </span>
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.5"
                                  disabled={!isOn}
                                  placeholder={isOn ? pkgDfPercent || '50' : ''}
                                  value={isOn ? doctorDfValues[doc.id] ?? '' : ''}
                                  onChange={(e) =>
                                    setDoctorDfValues((prev) => ({
                                      ...prev,
                                      [doc.id]: e.target.value,
                                    }))
                                  }
                                  className="w-full px-2.5 py-1.5 font-mono text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none"
                                />
                                <span className="px-2.5 py-1.5 bg-slate-100 border-l border-slate-300 font-bold text-slate-500">
                                  %
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPkgModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingPkg}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold shadow-sm disabled:opacity-50"
                >
                  {savingPkg ? 'กำลังบันทึก...' : 'บันทึกแพ็คเกจ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
