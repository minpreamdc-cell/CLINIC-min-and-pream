'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageSquare, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

function LineRegisterContent() {
  const searchParams = useSearchParams();
  const [identifier, setIdentifier] = useState('');
  const [lineUserId, setLineUserId] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const uid = searchParams.get('lineUserId') || searchParams.get('uid');
    if (uid) setLineUserId(uid);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await fetch('/api/line/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, lineUserId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccessMsg(data.message);
    } catch (err: any) {
      setErrorMsg(err.message || 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="p-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-white/20 flex items-center justify-center">
            <MessageSquare className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold">ลงทะเบียนรับแจ้งเตือนผ่าน LINE OA</h1>
          <p className="text-xs text-emerald-100">คลินิกทันตกรรมหมอมิน หมอพรีม</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              เบอร์โทรศัพท์ หรือ รหัสคนไข้ (DN)
            </label>
            <input
              type="text"
              required
              placeholder="เช่น 0812345678 หรือ DN-260001"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              LINE User ID
            </label>
            <input
              type="text"
              required
              placeholder="เช่น U1234567890abcdef..."
              value={lineUserId}
              onChange={(e) => setLineUserId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              * หากคนไข้แอด LINE OA แล้วพิมพ์เบอร์โทรส่งมาในแชท ระบบ Webhook จะผูกให้โดยอัตโนมัติ
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-extrabold shadow-md"
          >
            {loading ? 'กำลังบันทึก...' : 'ยืนยันผูกบัญชี LINE'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LineRegisterPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-slate-400">กำลังโหลด...</div>}>
      <LineRegisterContent />
    </Suspense>
  );
}
