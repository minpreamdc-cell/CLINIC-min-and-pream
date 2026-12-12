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
        className={`inline-flex items-center gap-1 px-1.5 py-0 rounded border border-emerald-200 bg-emerald-50/90 text-emerald-700 text-[9px] font-semibold shrink-0 leading-4 ${className}`}
        title="เชื่อมต่อ LINE OA แล้ว"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#06C755]" />
        LINE
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0 rounded border border-slate-200/80 bg-slate-50 text-slate-400 text-[9px] font-medium shrink-0 leading-4 ${className}`}
      title="คนไข้ยังไม่เชื่อมต่อ LINE OA"
    >
      ยังไม่เชื่อม LINE
    </span>
  );
}
