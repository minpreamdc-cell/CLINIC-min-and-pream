'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Calendar,
  Clock,
  Users,
  CreditCard,
  Smile,
  FlaskConical,
  Package,
  BarChart3,
  Settings,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Pin,
  PinOff,
  Menu,
  X,
  Tv,
  BellRing,
  ShieldCheck,
  LogOut,
  Lock,
  LayoutDashboard,
  Stethoscope,
  ListChecks,
  FileSpreadsheet,
} from 'lucide-react';
import { SessionUser, UserRole, ROLE_NAMES_TH, MENU_PERMISSIONS } from '@/lib/auth-types';
import { formatThaiDate } from '@/lib/utils';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [loadingRole, setLoadingRole] = useState(false);
  const [isCatalogGroupOpen, setIsCatalogGroupOpen] = useState(true);
  const [dbUsers, setDbUsers] = useState<any[]>([]);
  const [pendingSwitchUser, setPendingSwitchUser] = useState<{
    username: string;
    label: string;
  } | null>(null);
  const [switchPin, setSwitchPin] = useState('');
  const [switchError, setSwitchError] = useState('');
  const [showTvConfirm, setShowTvConfirm] = useState(false);

  const isPublicPage =
    pathname === '/login' ||
    pathname === '/line-register' ||
    pathname === '/tv-queue' ||
    pathname === '/book';

  // Auto-collapse sidebar state
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const isExpanded = isHovered || isPinned;

  useEffect(() => {
    // Load persisted pin preference if any
    try {
      const savedPin = localStorage.getItem('sidebar_pinned');
      if (savedPin !== null) setIsPinned(savedPin === 'true');
    } catch {}

    // Load cached user immediately to prevent menu flicker on navigation/refresh
    if (!isPublicPage) {
      try {
        const cached = sessionStorage.getItem('minpreem_user');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.role) setCurrentUser(parsed);
        }
      } catch {}

      fetch('/api/auth/me', { cache: 'no-store' })
        .then(async (res) => {
          if (res.status === 401) {
            try { sessionStorage.removeItem('minpreem_user'); } catch {}
            router.push('/login');
            return null;
          }
          return res.ok ? res.json() : null;
        })
        .then((data) => {
          if (data?.user) {
            setCurrentUser(data.user);
            try { sessionStorage.setItem('minpreem_user', JSON.stringify(data.user)); } catch {}
          }
        })
        .catch(() => {});
    }

    // Clock ticker
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('th-TH', {
          timeZone: 'Asia/Bangkok',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto close mobile drawer on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  const togglePin = () => {
    const next = !isPinned;
    setIsPinned(next);
    try {
      localStorage.setItem('sidebar_pinned', String(next));
    } catch {}
  };

  const handleConfirmSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSwitchUser) return;
    setLoadingRole(true);
    setSwitchError('');
    try {
      const res = await fetch('/api/auth/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: pendingSwitchUser.username,
          pinOrPassword: switchPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'รหัส PIN หรือรหัสผ่านไม่ถูกต้อง');
      }
      if (data?.user) {
        setCurrentUser(data.user);
        setPendingSwitchUser(null);
        setSwitchPin('');
        setIsRoleDropdownOpen(false);
        window.location.reload();
      }
    } catch (e: any) {
      setSwitchError(e.message || 'ไม่สามารถสลับผู้ใช้งานได้');
    } finally {
      setLoadingRole(false);
    }
  };

  const handleLogout = async () => {
    try { sessionStorage.removeItem('minpreem_user'); } catch {}
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  const catalogGroupKeys = ['procedures', 'ortho', 'lab'];
  const isInsideCatalogGroup =
    pathname.startsWith('/procedures') ||
    pathname.startsWith('/ortho') ||
    pathname.startsWith('/lab-catalog') ||
    pathname.startsWith('/inventory');

  const navItems = [
    { key: 'dashboard', label: 'แดชบอร์ด & รายรับจ่าย', href: '/dashboard', icon: LayoutDashboard },
    { key: 'queue', label: 'คิววันนี้', href: '/', icon: Clock },
    { key: 'appointments', label: 'ประวัติรายการนัดหมาย', href: '/appointments', icon: Calendar },
    { key: 'patients', label: 'คนไข้ & X-Ray', href: '/patients', icon: Users },
    { key: 'recall', label: 'ติดตามคนไข้ & LINE', href: '/recall', icon: BellRing },
    { key: 'billing', label: 'การเงิน & ใบเสร็จ', href: '/billing', icon: CreditCard },
    { key: 'lab-fees', label: 'จัดการค่าแลป', href: '/lab-fees', icon: FileSpreadsheet },
    { key: 'catalog_group', label: 'หมวดหมู่ / แพ็คเกจจัดฟัน', href: '/ortho', icon: Smile, isGroup: true },
    { key: 'operations', label: 'อบเครื่องมือ & ตารางหมอ', href: '/operations', icon: ShieldCheck },
    { key: 'reports', label: 'รายงาน & DF แพทย์', href: '/reports', icon: BarChart3 },
    { key: 'settings', label: 'ตั้งค่า', href: '/settings', icon: Settings },
  ];

  const catalogSubItems = [
    { key: 'procedures', label: 'เพิ่มรายการรักษา & ราคา', href: '/procedures', icon: Stethoscope },
    { key: 'ortho', label: 'เพิ่มรายการจัดฟัน', href: '/ortho', icon: Smile },
    { key: 'lab-catalog', label: 'เพิ่มรายการงานแลป', href: '/lab-catalog', icon: ListChecks },
    { key: 'inventory', label: 'เพิ่มรายการคลังเวชภัณฑ์', href: '/inventory', icon: Package },
  ];

  const currentRole = currentUser?.role;

  const visibleCatalogSubItems = currentRole
    ? catalogSubItems.filter((item) => {
        const allowed = MENU_PERMISSIONS[item.key];
        if (!allowed) return true;
        return allowed.includes(currentRole as UserRole);
      })
    : [];

  const visibleNavItems = currentRole
    ? navItems.filter((item) => {
        if ((item as any).isGroup) {
          return visibleCatalogSubItems.length > 0;
        }
        const allowed = MENU_PERMISSIONS[item.key];
        if (!allowed) return true;
        return allowed.includes(currentRole as UserRole);
      })
    : [];

  const roleColorMap: Record<string, string> = {
    ADMIN: 'bg-teal-600',
    HEAD_COUNTER: 'bg-sky-500',
    COUNTER: 'bg-blue-700',
    DENTIST: 'bg-purple-600',
    ASSISTANT: 'bg-amber-600',
    FINANCE: 'bg-sky-500',
  };

  const availableUsers =
    dbUsers.length > 0
      ? dbUsers.map((u) => ({
          username: u.username,
          label: u.fullName,
          role: u.role,
          color: roleColorMap[u.role] || 'bg-slate-500',
        }))
      : [
          { username: 'counter', label: 'คุณสมศรี (เคาน์เตอร์)', role: 'COUNTER', color: 'bg-emerald-500' },
          { username: 'doctormin', label: 'ทพ. มินตรา (หมอมิน)', role: 'DENTIST', color: 'bg-sky-500' },
          { username: 'doctorpreem', label: 'ทพญ. พรีมญา (หมอพรีม)', role: 'DENTIST', color: 'bg-teal-500' },
          { username: 'admin', label: 'ผู้จัดการระบบ (เจ้าของ)', role: 'ADMIN', color: 'bg-indigo-600' },
          { username: 'finance', label: 'คุณบัญชา (การเงิน)', role: 'FINANCE', color: 'bg-amber-500' },
          { username: 'assistant', label: 'คุณน้ำหวาน (ผู้ช่วย)', role: 'ASSISTANT', color: 'bg-purple-500' },
        ];

  if (isPublicPage) return null;

  return (
    <>
      {/* Mobile Header Bar */}
      <div className="md:hidden bg-white border-b border-slate-200 sticky top-0 z-40 px-4 py-2.5 flex items-center justify-between shadow-sm no-print">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsMobileOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="เปิดเมนู"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-0.5 shadow-sm">
              <img src="/logo.png" alt="Min & Preem Dental Clinic" className="w-full h-full object-contain" />
            </div>
            <span className="font-bold text-sm text-slate-800">หมอมิน หมอพรีม</span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-sky-700 font-bold bg-sky-50 px-2 py-1 rounded-md border border-sky-100">
            {currentTime || '--:--:--'} น.
          </span>
        </div>
      </div>

      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 no-print"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Desktop Spacer so main content doesn't get covered by the collapsed rail */}
      <div
        className={`hidden md:block shrink-0 transition-all duration-300 ease-in-out no-print ${
          isPinned ? 'w-64' : 'w-20'
        }`}
      />

      {/* Left Sidebar (Auto-collapse on mouse leave, expand on mouse enter) */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          if (!isPinned) setIsRoleDropdownOpen(false);
        }}
        className={`fixed top-0 left-0 bottom-0 z-50 bg-white border-r border-slate-200 flex flex-col justify-between transition-all duration-300 ease-in-out no-print ${
          isExpanded ? 'w-64 shadow-2xl shadow-slate-900/10' : 'w-20 shadow-sm'
        } ${isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Top Section: Brand & Pin Button */}
        <div>
          <div className="h-16 px-3.5 flex items-center justify-between border-b border-slate-100">
            <Link href="/" className="flex items-center gap-3 min-w-0 group">
              <div className="w-11 h-11 shrink-0 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-1 shadow-sm group-hover:scale-105 transition-transform">
                <img src="/logo.png" alt="Min & Preem Dental Clinic" className="w-full h-full object-contain" />
              </div>
              <div
                className={`overflow-hidden transition-all duration-300 ${
                  isExpanded || isMobileOpen ? 'opacity-100 w-auto' : 'opacity-0 w-0'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-slate-800 tracking-tight whitespace-nowrap">
                    คลินิกหมอมิน หมอพรีม
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-sky-50 text-sky-700 border border-sky-200 whitespace-nowrap">
                    Min & Preem Dental
                  </span>
                </div>
              </div>
            </Link>

            {/* Pin / Auto-collapse Toggle Button (Desktop) */}
            {(isExpanded || isMobileOpen) && (
              <div className="flex items-center">
                <button
                  onClick={togglePin}
                  title={isPinned ? 'ปลดหมุด (ให้พับเก็บอัตโนมัติ)' : 'ปักหมุดแถบเมนูค้างไว้'}
                  className={`hidden md:flex p-1.5 rounded-lg border transition-colors ${
                    isPinned
                      ? 'bg-sky-50 border-sky-200 text-sky-600 hover:bg-sky-100'
                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {isPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => setIsMobileOpen(false)}
                  className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Live Date & Time Pill inside Sidebar */}
          <div className="px-3 pt-3 pb-1">
            <div
              className={`bg-slate-50 border border-slate-200/80 rounded-xl transition-all duration-300 flex items-center ${
                isExpanded || isMobileOpen
                  ? 'px-3 py-2 justify-between'
                  : 'p-2 flex-col justify-center gap-0.5'
              }`}
              title={formatThaiDate(new Date(), true)}
            >
              {isExpanded || isMobileOpen ? (
                <>
                  <span className="text-[11px] text-slate-500 truncate">
                    {formatThaiDate(new Date(), true)}
                  </span>
                  <span className="font-mono text-xs text-sky-700 font-bold whitespace-nowrap">
                    {currentTime || '--:--:--'} น.
                  </span>
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  <span className="font-mono text-[10px] text-sky-700 font-bold leading-tight">
                    {currentTime ? currentTime.slice(0, 5) : '--:--'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Navigation Menu Links */}
          <nav className="px-3 py-2 space-y-1 overflow-y-auto max-h-[calc(100vh-210px)] no-scrollbar">
            {!currentRole ? (
              <div className="space-y-2 py-2 px-1">
                <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : (
            visibleNavItems.map((item) => {
              const Icon = item.icon;

              if ((item as any).isGroup) {
                const groupExpanded = isCatalogGroupOpen || isInsideCatalogGroup;
                return (
                  <div key={item.key} className="space-y-1">
                    <button
                      type="button"
                      title={!isExpanded ? item.label : undefined}
                      onClick={() => setIsCatalogGroupOpen((prev) => !prev)}
                      className={`group relative w-full flex items-center rounded-xl transition-all duration-200 ${
                        isExpanded || isMobileOpen
                          ? 'px-3.5 py-2.5 gap-3 justify-between'
                          : 'p-3 justify-center'
                      } ${
                        isInsideCatalogGroup
                          ? 'bg-sky-50 text-sky-900 font-bold border border-sky-200/70'
                          : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900 font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                            isInsideCatalogGroup ? 'text-teal-600' : 'text-slate-500 group-hover:text-sky-600'
                          }`}
                        />
                        <span
                          className={`text-xs whitespace-nowrap transition-all duration-200 ${
                            isExpanded || isMobileOpen
                              ? 'opacity-100 translate-x-0'
                              : 'opacity-0 -translate-x-2 hidden'
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      {(isExpanded || isMobileOpen) &&
                        (groupExpanded ? (
                          <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
                        ))}

                      {!isExpanded && !isMobileOpen && (
                        <div className="pointer-events-none fixed left-20 ml-2 px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-50">
                          {item.label}
                        </div>
                      )}
                    </button>

                    {groupExpanded && (isExpanded || isMobileOpen) && (
                      <div className="ml-4 pl-3 border-l-2 border-slate-200 space-y-1">
                        {visibleCatalogSubItems.map((sub) => {
                          const SubIcon = sub.icon;
                          const isSubActive =
                            pathname === sub.href || pathname.startsWith(`${sub.href}/`);
                          return (
                            <Link
                              key={sub.key}
                              href={sub.href}
                              onClick={() => {
                                if (!isPinned) setIsHovered(false);
                              }}
                              className={`group flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all ${
                                isSubActive
                                  ? 'bg-gradient-to-r from-sky-600 to-teal-500 text-white font-semibold shadow-sm shadow-sky-500/20'
                                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                              }`}
                            >
                              <SubIcon
                                className={`w-4 h-4 shrink-0 ${
                                  isSubActive ? 'text-white' : 'text-slate-400 group-hover:text-sky-600'
                                }`}
                              />
                              <span className="whitespace-nowrap">{sub.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const isActive =
                pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  title={!isExpanded ? item.label : undefined}
                  onClick={() => {
                    // Automatically fold back on click unless pinned
                    if (!isPinned) setIsHovered(false);
                  }}
                  className={`group relative flex items-center rounded-xl transition-all duration-200 ${
                    isExpanded || isMobileOpen
                      ? 'px-3.5 py-2.5 gap-3'
                      : 'p-3 justify-center'
                  } ${
                    isActive
                      ? 'bg-gradient-to-r from-sky-600 to-teal-500 text-white font-semibold shadow-sm shadow-sky-500/20'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-white' : 'text-slate-500 group-hover:text-sky-600'
                    }`}
                  />
                  <span
                    className={`text-xs whitespace-nowrap transition-all duration-200 ${
                      isExpanded || isMobileOpen
                        ? 'opacity-100 translate-x-0'
                        : 'opacity-0 -translate-x-2 hidden'
                    }`}
                  >
                    {item.label}
                  </span>

                  {/* Floating Tooltip when collapsed */}
                  {!isExpanded && !isMobileOpen && (
                    <div className="pointer-events-none fixed left-20 ml-2 px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-50">
                      {item.label}
                    </div>
                  )}
                </Link>
              );
            })
            )}
          </nav>
        </div>

        {/* Bottom Section: TV Queue (Separated) + Role Switcher & Active User Profile */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50 relative space-y-2">
          {/* Separated TV Queue Button at Bottom */}
          <button
            type="button"
            onClick={() => setShowTvConfirm(true)}
            title={!isExpanded ? 'จอ TV เรียกคิว' : undefined}
            className={`w-full flex items-center rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-800 transition-all text-xs font-bold ${
              isExpanded || isMobileOpen ? 'px-3 py-2 gap-2.5' : 'p-2.5 justify-center'
            }`}
          >
            <Tv className="w-4 h-4 text-indigo-600 shrink-0" />
            {(isExpanded || isMobileOpen) && <span>จอ TV เรียกคิว</span>}
          </button>
          {/* Collapse hint indicator */}
          <div
            className={`mb-2 flex items-center justify-between text-[10px] text-slate-400 px-1 transition-opacity duration-200 ${
              isExpanded || isMobileOpen ? 'opacity-100' : 'opacity-0 hidden'
            }`}
          >
            <span>{isPinned ? '📌 ปักหมุดเมนูไว้' : '✨ พับเก็บอัตโนมัติเมื่อเลื่อนเมาส์ออก'}</span>
          </div>

          <div
            className={`w-full flex items-center rounded-xl border border-slate-200 bg-white text-xs text-slate-800 shadow-2xs ${
              isExpanded || isMobileOpen ? 'px-3 py-2 justify-between gap-2' : 'p-2 flex-col gap-1.5 justify-center'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 font-bold flex items-center justify-center text-xs">
                  {currentUser?.fullName ? currentUser.fullName.charAt(0) : 'U'}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              </div>
              {(isExpanded || isMobileOpen) && (
                <div className="text-left truncate">
                  <div className="font-semibold text-slate-900 leading-tight truncate">
                    {currentUser?.fullName || 'กำลังโหลด...'}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {currentUser?.role ? ROLE_NAMES_TH[currentUser.role] : 'สิทธิ์ผู้ใช้งาน'}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="ออกจากระบบ (เข้าสู่ระบบด้วยรหัสอื่น)"
              className={`shrink-0 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1 font-bold ${
                isExpanded || isMobileOpen ? 'px-2 py-1.5 text-[11px] border border-rose-200 bg-rose-50/50' : 'p-1.5'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              {(isExpanded || isMobileOpen) && <span>ออก</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* TV Queue Confirmation Modal */}
      {showTvConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xs p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Tv className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">เปิดหน้าจอ TV เรียกคิว?</h4>
                <p className="text-xs text-slate-500">ต้องการสลับไปหน้าจอแสดงคิวสำหรับทีวีใช่หรือไม่</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTvConfirm(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowTvConfirm(false);
                  if (!isPinned) setIsHovered(false);
                  router.push('/tv-queue');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700"
              >
                ตกลง
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
