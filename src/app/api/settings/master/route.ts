export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { checkRolePermission } from '@/lib/auth';

export async function GET() {
  try {
    const [procedures, doctors, rooms, users] = await Promise.all([
      prisma.procedureCatalog.findMany({ orderBy: { code: 'asc' } }),
      prisma.doctor.findMany({ include: { defaultRoom: true }, orderBy: { fullName: 'asc' } }),
      prisma.room.findMany({ orderBy: { name: 'asc' } }),
      prisma.user.findMany({
        select: {
          id: true,
          username: true,
          fullName: true,
          role: true,
          phone: true,
          pinCode: true,
          isActive: true,
        },
        orderBy: { role: 'asc' },
      }),
    ]);

    return NextResponse.json({ procedures, doctors, rooms, users });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load master data' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { authorized } = await checkRolePermission(['ADMIN']);
    if (!authorized) {
      return NextResponse.json({ error: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่แก้ไขได้' }, { status: 403 });
    }

    const body = await req.json();
    const { entity, data } = body;
    const defaultBranch = await prisma.branch.findFirst({ where: { isDefault: true } });
    const branchId = defaultBranch?.id;

    if (entity === 'PROCEDURE') {
      const created = await prisma.procedureCatalog.create({
        data: {
          code: String(data.code).trim().toUpperCase(),
          nameTh: String(data.nameTh).trim(),
          category: data.category || 'ทั่วไป',
          defaultPrice: Number(data.defaultPrice) || 0,
          defaultDfType: data.defaultDfType || 'PERCENT',
          defaultDfRate: Number(data.defaultDfRate) || 50,
          defaultDurationMinutes: Number(data.defaultDurationMinutes) || 30,
          isActive: true,
        },
      });
      return NextResponse.json({ success: true, item: created });
    }

    if (entity === 'DOCTOR') {
      const created = await prisma.doctor.create({
        data: {
          licenseNo: String(data.licenseNo || 'ท.บ. 00000').trim(),
          title: data.title || 'ทพ.',
          fullName: String(data.fullName).trim(),
          nickname: String(data.nickname || data.fullName).trim(),
          specialty: data.specialty || 'ทันตกรรมทั่วไป',
          defaultDfRate: Number(data.defaultDfRate) || 50,
          defaultRoomId: data.defaultRoomId || null,
          isActive: true,
        },
      });
      return NextResponse.json({ success: true, item: created });
    }

    if (entity === 'ROOM') {
      if (!branchId) {
        return NextResponse.json({ error: 'ไม่พบข้อมูลสาขาหลัก' }, { status: 400 });
      }
      const created = await prisma.room.create({
        data: {
          branchId,
          name: String(data.name).trim(),
          chairNumber: data.chairNumber || null,
          colorCode: data.colorCode || '#0284c7',
          isActive: true,
        },
      });
      return NextResponse.json({ success: true, item: created });
    }

    if (entity === 'USER') {
      const passwordHash = await bcrypt.hash(String(data.password || 'password123'), 10);
      const created = await prisma.user.create({
        data: {
          username: String(data.username).trim(),
          passwordHash,
          pinCode: String(data.pinCode || '1234').trim(),
          fullName: String(data.fullName).trim(),
          role: data.role || 'COUNTER',
          phone: data.phone || null,
          branchId: branchId || null,
          isActive: true,
        },
        select: {
          id: true,
          username: true,
          fullName: true,
          role: true,
          phone: true,
          pinCode: true,
          isActive: true,
        },
      });
      return NextResponse.json({ success: true, item: created });
    }

    return NextResponse.json({ error: 'Unknown entity type' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'บันทึกข้อมูลไม่สำเร็จ' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { authorized } = await checkRolePermission(['ADMIN']);
    if (!authorized) {
      return NextResponse.json({ error: 'เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่แก้ไขได้' }, { status: 403 });
    }

    const body = await req.json();
    const { entity, id, data } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    }

    if (entity === 'PROCEDURE') {
      const updated = await prisma.procedureCatalog.update({
        where: { id },
        data: {
          ...(data.nameTh !== undefined ? { nameTh: data.nameTh } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.defaultPrice !== undefined ? { defaultPrice: Number(data.defaultPrice) } : {}),
          ...(data.defaultDfRate !== undefined ? { defaultDfRate: Number(data.defaultDfRate) } : {}),
          ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
        },
      });
      return NextResponse.json({ success: true, item: updated });
    }

    if (entity === 'DOCTOR') {
      const updated = await prisma.doctor.update({
        where: { id },
        data: {
          ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
          ...(data.nickname !== undefined ? { nickname: data.nickname } : {}),
          ...(data.specialty !== undefined ? { specialty: data.specialty } : {}),
          ...(data.defaultDfRate !== undefined ? { defaultDfRate: Number(data.defaultDfRate) } : {}),
          ...(data.defaultRoomId !== undefined ? { defaultRoomId: data.defaultRoomId || null } : {}),
          ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
        },
      });
      return NextResponse.json({ success: true, item: updated });
    }

    if (entity === 'ROOM') {
      const updated = await prisma.room.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.chairNumber !== undefined ? { chairNumber: data.chairNumber } : {}),
          ...(data.colorCode !== undefined ? { colorCode: data.colorCode } : {}),
          ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
        },
      });
      return NextResponse.json({ success: true, item: updated });
    }

    if (entity === 'USER') {
      const updatePayload: any = {};
      if (data.fullName !== undefined) updatePayload.fullName = data.fullName;
      if (data.role !== undefined) updatePayload.role = data.role;
      if (data.pinCode !== undefined) updatePayload.pinCode = String(data.pinCode);
      if (data.isActive !== undefined) updatePayload.isActive = Boolean(data.isActive);
      if (data.password) {
        updatePayload.passwordHash = await bcrypt.hash(String(data.password), 10);
      }

      const updated = await prisma.user.update({
        where: { id },
        data: updatePayload,
        select: {
          id: true,
          username: true,
          fullName: true,
          role: true,
          phone: true,
          pinCode: true,
          isActive: true,
        },
      });
      return NextResponse.json({ success: true, item: updated });
    }

    return NextResponse.json({ error: 'Unknown entity type' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'อัปเดตข้อมูลไม่สำเร็จ' }, { status: 500 });
  }
}
