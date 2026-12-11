import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, pinOrPassword } = await req.json();
    if (!username || !pinOrPassword) {
      return NextResponse.json(
        { error: 'กรุณากรอกรหัส PIN หรือรหัสผ่านเพื่อยืนยันตัวตน' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username: String(username).trim() },
      include: { doctorProfile: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'ไม่พบผู้ใช้งาน หรือบัญชีถูกปิดใช้งาน' },
        { status: 404 }
      );
    }

    const pinMatch = Boolean(user.pinCode && String(pinOrPassword) === user.pinCode);
    const passMatch = await bcrypt.compare(String(pinOrPassword), user.passwordHash);

    if (!pinMatch && !passMatch) {
      return NextResponse.json(
        { error: 'รหัส PIN หรือรหัสผ่านไม่ถูกต้อง' },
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
    console.error('Switch user error:', error);
    return NextResponse.json({ error: 'ไม่สามารถสลับผู้ใช้งานได้' }, { status: 500 });
  }
}
