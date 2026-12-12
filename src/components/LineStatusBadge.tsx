'use client';

import React from 'react';

interface LineStatusBadgeProps {
  connected?: boolean | string | null;
  className?: string;
}

export default function LineStatusBadge({ connected, className = '' }: LineStatusBadgeProps) {
  if (connected) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#06C755] text-white text-[10px] font-bold shadow-sm shrink-0 ${className}`}
        title="เชื่อมต่อ LINE OA แล้ว"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white" />
        LINE
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-400 text-[10px] font-medium shrink-0 ${className}`}
      title="คนไข้ยังไม่เชื่อมต่อ LINE OA"
    >
      ยังไม่เชื่อม LINE
    </span>
  );
}
