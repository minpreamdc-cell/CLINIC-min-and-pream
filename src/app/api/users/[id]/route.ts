export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { checkRolePermission } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { authorized } = await checkRolePermission(['ADMIN']);
    if (!authorized) {
      return NextResponse.json(
        { error: 'เฉพาะผู้จัดการ (ADMIN) เท่านั้นที่สามารถแก้ไขข้อมูลผู้ใช้ได้' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { fullName, role, phone, isActive, password, pinCode } = body;

    const updateData: any = {};
    if (fullName !== undefined) updateData.fullName = String(fullName).trim();
    if (role !== undefined) updateData.role = String(role);
    if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (password) {
      updateData.passwordHash = await bcrypt.hash(String(password), 10);
    }
    if (pinCode !== undefined) {
      updateData.pinCode = pinCode ? String(pinCode).trim() : null;
    }

    const updated = await prisma.user.update({
      where: { id: params.id },
      data: updateData,
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        phone: true,
        isActive: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error: any) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: error.message || 'ไม่สามารถอัปเดตผู้ใช้งานได้' }, { status: 500 });
  }
}
