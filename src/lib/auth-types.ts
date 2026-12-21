export type UserRole = 'ADMIN' | 'HEAD_COUNTER' | 'COUNTER' | 'DENTIST' | 'ASSISTANT' | 'FINANCE';

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  email?: string | null;
  phone?: string | null;
  branchId?: string | null;
  doctorId?: string | null;
  doctorNickname?: string | null;
}

export const ROLE_NAMES_TH: Record<UserRole, string> = {
  ADMIN: 'ผู้จัดการ',
  HEAD_COUNTER: 'หัวหน้าเคาน์เตอร์',
  COUNTER: 'เคาน์เตอร์',
  DENTIST: 'ทันตแพทย์',
  ASSISTANT: 'ผู้ช่วย',
  FINANCE: 'หัวหน้าเคาน์เตอร์ / การเงิน',
};

export const MENU_PERMISSIONS: Record<string, UserRole[]> = {
  dashboard: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'FINANCE'],
  queue: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST', 'ASSISTANT', 'FINANCE'],
  'tv-queue': ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST', 'ASSISTANT', 'FINANCE'],
  appointments: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'ASSISTANT'],
  patients: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'ASSISTANT'],
  procedures: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST', 'ASSISTANT', 'FINANCE'],
  recall: ['ADMIN', 'HEAD_COUNTER', 'COUNTER'],
  emr: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST', 'ASSISTANT'],
  billing: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'FINANCE'],
  ortho: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST'],
  lab: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'ASSISTANT'],
  'lab-catalog': ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'ASSISTANT', 'DENTIST'],
  'lab-fees': ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'FINANCE'],
  inventory: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'ASSISTANT'],
  operations: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'ASSISTANT'],
  reports: ['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'FINANCE', 'DENTIST'],
  settings: ['ADMIN'],
};

export function canAccessMenu(role: UserRole, menuKey: string): boolean {
  const allowed = MENU_PERMISSIONS[menuKey];
  if (!allowed) return true;
  return allowed.includes(role);
}

export function canVoidBilling(role?: string | null): boolean {
  return role === 'ADMIN' || role === 'HEAD_COUNTER' || role === 'FINANCE';
}

export function canManageUsers(role?: string | null): boolean {
  return role === 'ADMIN';
}
