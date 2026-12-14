'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, Lock, User, AlertCircle, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      }
      try {
        if (data?.user) {
          sessionStorage.setItem('minpreem_user', JSON.stringify(data.user));
        } else {
          sessionStorage.removeItem('minpreem_user');
        }
      } catch {}
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="p-6 bg-gradient-to-tr from-sky-600 via-teal-600 to-emerald-500 text-white text-center space-y-2">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-white p-2 flex items-center justify-center shadow-md">
            <img src="/logo.png" alt="Min & Preem Dental Clinic" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight">คลินิกทันตกรรมหมอมิน หมอพรีม</h1>
          <p className="text-xs text-sky-100">เข้าสู่ระบบบริหารจัดการคลินิก (Min & Preem Dental Clinic)</p>
        </div>

        <form onSubmit={handleLogin} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ชื่อผู้ใช้งาน (Username)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                autoFocus
                placeholder="เช่น admin, headcounter, counter, doctormin, assistant"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              รหัสผ่าน หรือ PIN
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                placeholder="กรอกรหัสผ่าน หรือ PIN 4 หลัก"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-extrabold shadow-md shadow-sky-600/20 transition-all"
          >
            {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </button>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <p className="font-bold text-slate-800">บัญชีเริ่มต้นสำหรับเข้าใช้งาน (รหัสผ่าน: password123 / PIN: 1234)</p>
            <div className="grid grid-cols-2 gap-1 pt-1 font-mono text-[10px]">
              <span>• admin (ผู้จัดการ)</span>
              <span>• headcounter (หัวหน้าเคาน์เตอร์)</span>
              <span>• counter (เคาน์เตอร์)</span>
              <span>• assistant (ผู้ช่วย)</span>
              <span>• doctormin (ทันตแพทย์ มิน)</span>
              <span>• doctorpreem (ทันตแพทย์ พรีม)</span>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
