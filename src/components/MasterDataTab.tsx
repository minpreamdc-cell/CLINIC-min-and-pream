'use client';

import React, { useState, useEffect } from 'react';
import {
  Database,
  Wifi,
  PlusCircle,
  Stethoscope,
  DoorOpen,
  UserPlus,
  CheckCircle,
  AlertCircle,
  Copy,
} from 'lucide-react';

export default function MasterDataTab() {
  const [procedures, setProcedures] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [networkInfo, setNetworkInfo] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add forms
  const [newProc, setNewProc] = useState({
    code: '',
    nameTh: '',
    category: 'ทันตกรรมทั่วไป',
    defaultPrice: '800',
    defaultDfRate: '50',
  });
  const [newDoc, setNewDoc] = useState({
    licenseNo: '',
    title: 'ทพ.',
    fullName: '',
    nickname: '',
    specialty: 'ทันตกรรมทั่วไป',
    defaultDfRate: '50',
    defaultRoomId: '',
  });
  const [newRoom, setNewRoom] = useState({
    name: '',
    chairNumber: '',
    colorCode: '#0284c7',
  });
  const [newUser, setNewUser] = useState({
    username: '',
    fullName: '',
    role: 'COUNTER',
    password: 'password123',
    pinCode: '1234',
    phone: '',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [mRes, nRes] = await Promise.all([
        fetch('/api/settings/master'),
        fetch('/api/settings/network'),
      ]);
      const mData = await mRes.json();
      const nData = await nRes.json();
      setProcedures(mData.procedures || []);
      setDoctors(mData.doctors || []);
      setRooms(mData.rooms || []);
      setUsers(mData.users || []);
      setNetworkInfo(nData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleCreate = async (entity: string, data: any, resetFn: () => void) => {
    try {
      const res = await fetch('/api/settings/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity, data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'บันทึกไม่สำเร็จ');
      resetFn();
      flash('ok', 'เพิ่มข้อมูลเรียบร้อยแล้ว');
      loadAll();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handlePatch = async (entity: string, id: string, data: any) => {
    try {
      const res = await fetch('/api/settings/master', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity, id, data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'อัปเดตไม่สำเร็จ');
      flash('ok', 'อัปเดตข้อมูลเรียบร้อยแล้ว');
      loadAll();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
        กำลังโหลดข้อมูลพื้นฐาน...
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl border font-bold flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-rose-50 border-rose-300 text-rose-700'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 1. Multi-Device / LAN Network Card */}
      <div className="bg-gradient-to-r from-sky-50 to-teal-50 rounded-2xl border border-sky-200 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Wifi className="w-5 h-5 text-sky-600" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              เชื่อมต่อหลายเครื่องพร้อมกันในคลินิก (Multi-Device / LAN)
            </h3>
            <p className="text-[11px] text-slate-600">
              เปิดใช้งาน SQLite WAL Mode แล้ว (รองรับเคาน์เตอร์ + ห้องตรวจ 1 + ห้องตรวจ 2 + จอ TV พร้อมกันไม่ชนกัน)
            </p>
          </div>
        </div>

        <div className="bg-white/90 rounded-xl border border-sky-100 p-3.5 space-y-2">
          <p className="font-bold text-slate-800">
            1) รันเซิร์ฟเวอร์ด้วยคำสั่ง <code className="px-1.5 py-0.5 bg-slate-100 rounded text-sky-800">npm run dev:lan</code> (หรือ <code className="px-1.5 py-0.5 bg-slate-100 rounded text-sky-800">npm run start:lan</code>)
          </p>
          <p className="font-bold text-slate-800">2) นำลิงก์ด้านล่างไปเปิดบนเครื่องห้องหมอ / แท็บเล็ต / จอ TV ในวง Wi-Fi เดียวกัน:</p>
          <div className="flex flex-wrap gap-2">
            {(networkInfo?.addresses || []).map((net: any) => (
              <div
                key={net.address}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 font-mono text-sky-900 font-bold"
              >
                <span>{net.url}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(net.url);
                    flash('ok', `คัดลอกลิงก์ ${net.url} แล้ว`);
                  }}
                  className="text-sky-600 hover:text-sky-800"
                  title="คัดลอก"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Procedures & Prices */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <Database className="w-4 h-4 text-sky-600" />
          <h3 className="text-sm font-bold text-slate-800">
            รายการหัตถการ ราคากลาง และอัตรา DF (%) ({procedures.length} รายการ)
          </h3>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate('PROCEDURE', newProc, () =>
              setNewProc({
                code: '',
                nameTh: '',
                category: 'ทันตกรรมทั่วไป',
                defaultPrice: '800',
                defaultDfRate: '50',
              })
            );
          }}
          className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
        >
          <input
            type="text"
            required
            placeholder="รหัส เช่น D99"
            value={newProc.code}
            onChange={(e) => setNewProc({ ...newProc, code: e.target.value })}
            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
          />
          <input
            type="text"
            required
            placeholder="ชื่อหัตถการ"
            value={newProc.nameTh}
            onChange={(e) => setNewProc({ ...newProc, nameTh: e.target.value })}
            className="sm:col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
          />
          <input
            type="number"
            required
            placeholder="ราคา (บาท)"
            value={newProc.defaultPrice}
            onChange={(e) => setNewProc({ ...newProc, defaultPrice: e.target.value })}
            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
          />
          <input
            type="number"
            required
            placeholder="DF %"
            value={newProc.defaultDfRate}
            onChange={(e) => setNewProc({ ...newProc, defaultDfRate: e.target.value })}
            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg flex items-center justify-center gap-1"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>เพิ่ม</span>
          </button>
        </form>

        <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
          {procedures.map((p) => (
            <div key={p.id} className="p-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-mono font-bold">
                  {p.code}
                </span>
                <span className={`font-bold ${p.isActive ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                  {p.nameTh}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-500">ราคา:</label>
                <input
                  type="number"
                  defaultValue={p.defaultPrice}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (val !== p.defaultPrice) handlePatch('PROCEDURE', p.id, { defaultPrice: val });
                  }}
                  className="w-20 px-2 py-1 border border-slate-300 rounded-lg font-mono text-right"
                />
                <label className="text-[11px] text-slate-500">DF%:</label>
                <input
                  type="number"
                  defaultValue={p.defaultDfRate}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (val !== p.defaultDfRate) handlePatch('PROCEDURE', p.id, { defaultDfRate: val });
                  }}
                  className="w-16 px-2 py-1 border border-slate-300 rounded-lg font-mono text-right"
                />
                <button
                  type="button"
                  onClick={() => handlePatch('PROCEDURE', p.id, { isActive: !p.isActive })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    p.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {p.isActive ? 'เปิดใช้' : 'ปิดไว้'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Doctors & DF% */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <Stethoscope className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-800">
            ทันตแพทย์ & อัตราค่ามือหมอ (DF %) ({doctors.length} ท่าน)
          </h3>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate('DOCTOR', newDoc, () =>
              setNewDoc({
                licenseNo: '',
                title: 'ทพ.',
                fullName: '',
                nickname: '',
                specialty: 'ทันตกรรมทั่วไป',
                defaultDfRate: '50',
                defaultRoomId: '',
              })
            );
          }}
          className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
        >
          <input
            type="text"
            required
            placeholder="ชื่อ-นามสกุลแพทย์"
            value={newDoc.fullName}
            onChange={(e) => setNewDoc({ ...newDoc, fullName: e.target.value })}
            className="sm:col-span-2 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
          />
          <input
            type="text"
            required
            placeholder="ชื่อเล่น เช่น หมอเอ"
            value={newDoc.nickname}
            onChange={(e) => setNewDoc({ ...newDoc, nickname: e.target.value })}
            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
          />
          <input
            type="text"
            placeholder="เลข ท.บ."
            value={newDoc.licenseNo}
            onChange={(e) => setNewDoc({ ...newDoc, licenseNo: e.target.value })}
            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
          />
          <input
            type="number"
            required
            placeholder="DF %"
            value={newDoc.defaultDfRate}
            onChange={(e) => setNewDoc({ ...newDoc, defaultDfRate: e.target.value })}
            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg flex items-center justify-center gap-1"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>เพิ่มแพทย์</span>
          </button>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {doctors.map((d) => (
            <div key={d.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">
                  {d.fullName} ({d.nickname})
                </p>
                <p className="text-[11px] text-slate-500">
                  {d.licenseNo} • {d.specialty || 'ทันตกรรมทั่วไป'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-500">DF เริ่มต้น (%):</label>
                <input
                  type="number"
                  defaultValue={d.defaultDfRate}
                  onBlur={(e) => {
                    const val = Number(e.target.value);
                    if (val !== d.defaultDfRate) handlePatch('DOCTOR', d.id, { defaultDfRate: val });
                  }}
                  className="w-16 px-2 py-1 border border-slate-300 rounded-lg font-mono text-right"
                />
                <button
                  type="button"
                  onClick={() => handlePatch('DOCTOR', d.id, { isActive: !d.isActive })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    d.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {d.isActive ? 'ปฏิบัติงาน' : 'พักงาน'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Rooms & Users Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rooms */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <DoorOpen className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800">ห้องตรวจ ({rooms.length} ห้อง)</h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreate('ROOM', newRoom, () =>
                setNewRoom({ name: '', chairNumber: '', colorCode: '#0284c7' })
              );
            }}
            className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
          >
            <input
              type="text"
              required
              placeholder="ชื่อห้อง เช่น ห้องตรวจ 3"
              value={newRoom.name}
              onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="ยูนิตทำฟัน 3"
              value={newRoom.chairNumber}
              onChange={(e) => setNewRoom({ ...newRoom, chairNumber: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg"
            >
              + เพิ่มห้อง
            </button>
          </form>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {rooms.map((r) => (
              <div key={r.id} className="p-2.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{r.name}</p>
                  <p className="text-[11px] text-slate-500">{r.chairNumber || '-'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handlePatch('ROOM', r.id, { isActive: !r.isActive })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    r.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {r.isActive ? 'เปิดใช้งาน' : 'ปิดไว้'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Staff Users */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <UserPlus className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-800">บัญชีพนักงาน & PIN ({users.length} บัญชี)</h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreate('USER', newUser, () =>
                setNewUser({
                  username: '',
                  fullName: '',
                  role: 'COUNTER',
                  password: 'password123',
                  pinCode: '1234',
                  phone: '',
                })
              );
            }}
            className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
          >
            <input
              type="text"
              required
              placeholder="Username (อังกฤษ)"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
            />
            <input
              type="text"
              required
              placeholder="ชื่อ-นามสกุลพนักงาน"
              value={newUser.fullName}
              onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
            >
              <option value="COUNTER">COUNTER (เคาน์เตอร์)</option>
              <option value="DENTIST">DENTIST (ทันตแพทย์)</option>
              <option value="ASSISTANT">ASSISTANT (ผู้ช่วย)</option>
              <option value="FINANCE">FINANCE (การเงิน)</option>
              <option value="ADMIN">ADMIN (ผู้ดูแลระบบ)</option>
            </select>
            <input
              type="text"
              required
              placeholder="PIN 4 หลัก (เช่น 1234)"
              value={newUser.pinCode}
              onChange={(e) => setNewUser({ ...newUser, pinCode: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
            />
            <input
              type="password"
              required
              placeholder="รหัสผ่านเริ่มต้น"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg"
            >
              + เพิ่มพนักงาน
            </button>
          </form>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-56 overflow-y-auto">
            {users.map((u) => (
              <div key={u.id} className="p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{u.fullName}</p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    @{u.username} • {u.role}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="text-[10px] text-slate-500">PIN:</label>
                  <input
                    type="text"
                    defaultValue={u.pinCode || ''}
                    onBlur={(e) => {
                      if (e.target.value && e.target.value !== u.pinCode) {
                        handlePatch('USER', u.id, { pinCode: e.target.value });
                      }
                    }}
                    className="w-14 px-1.5 py-1 border border-slate-300 rounded text-center font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => handlePatch('USER', u.id, { isActive: !u.isActive })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                      u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {u.isActive ? 'ใช้งาน' : 'ปิด'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
