import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username: String(username).trim() },
      include: { doctorProfile: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'ไม่พบบัญชีผู้ใช้งาน หรือบัญชีถูกปิดใช้งาน' },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(String(password), user.passwordHash);
    const isPinValid = Boolean(user.pinCode && String(password) === user.pinCode);

    if (!isPasswordValid && !isPinValid) {
      return NextResponse.json(
        { error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' },
        { status: 401 }
      );
    }

    const token = signSessionToken(user.username);
    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        doctorId: user.doctorProfile?.id || null,
        doctorNickname: user.doctorProfile?.nickname || null,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' }, { status: 500 });
  }
}
