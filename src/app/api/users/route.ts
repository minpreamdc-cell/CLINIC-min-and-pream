export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { checkRolePermission } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { authorized } = await checkRolePermission(['ADMIN']);
    if (!authorized) {
      return NextResponse.json(
        { error: 'เฉพาะผู้จัดการ (ADMIN) เท่านั้นที่สามารถสร้างผู้ใช้งานใหม่ได้' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      username,
      password,
      pinCode,
      fullName,
      role,
      phone,
      email,
      doctorNickname,
      licenseNo,
    } = body;

    const cleanUsername = String(username || '').trim();
    const cleanFullName = String(fullName || '').trim();

    if (!cleanUsername || !password || !cleanFullName || !role) {
      return NextResponse.json(
        { error: 'กรุณากรอกชื่อผู้ใช้ รหัสผ่าน ชื่อ-นามสกุล และตำแหน่งให้ครบถ้วน' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { username: cleanUsername } });
    if (existing) {
      return NextResponse.json(
        { error: `ชื่อผู้ใช้ "${cleanUsername}" มีอยู่ในระบบแล้ว` },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const defaultBranch = await prisma.branch.findFirst({ where: { isDefault: true } });

    const createdUser = await prisma.user.create({
      data: {
        username: cleanUsername,
        passwordHash,
        pinCode: pinCode ? String(pinCode).trim() : null,
        fullName: cleanFullName,
        role: String(role),
        phone: phone ? String(phone).trim() : null,
        email: email ? String(email).trim() : null,
        branchId: defaultBranch?.id || null,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        phone: true,
        email: true,
        isActive: true,
      },
    });

    // Auto-create Doctor profile if role is DENTIST
    if (String(role) === 'DENTIST') {
      const rooms = await prisma.room.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
      await prisma.doctor.create({
        data: {
          userId: createdUser.id,
          fullName: cleanFullName,
          nickname: (doctorNickname || '').trim() || cleanFullName.split(' ')[0],
          licenseNo: (licenseNo || '').trim() || 'ท.00000',
          specialty: 'ทันตกรรมทั่วไป',
          defaultRoomId: rooms[0]?.id || null,
          defaultDfRate: 0.5,
          isActive: true,
        },
      });
    }

    return NextResponse.json({ user: createdUser }, { status: 201 });
  } catch (error: any) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: error.message || 'ไม่สามารถสร้างผู้ใช้งานได้' }, { status: 500 });
  }
}
