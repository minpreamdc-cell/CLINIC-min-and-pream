export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: 'กรุณาออกจากระบบและเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่านผ่านหน้า Login เท่านั้น' },
    { status: 403 }
  );
}
