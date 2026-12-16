import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }
    if (!['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST'].includes(user.role)) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์แก้ไขรายการรักษา' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await req.json();

    const data: Record<string, any> = {};
    if (typeof body?.code === 'string' && body.code.trim()) {
      data.code = body.code.trim().toUpperCase();
    }
    if (typeof body?.nameTh === 'string' && body.nameTh.trim()) {
      data.nameTh = body.nameTh.trim();
    }
    if (body?.nameEn !== undefined) {
      data.nameEn = typeof body.nameEn === 'string' ? body.nameEn.trim() || null : null;
    }
    if (typeof body?.category === 'string' && body.category.trim()) {
      data.category = body.category.trim();
    }
    if (body?.defaultPrice !== undefined && !Number.isNaN(Number(body.defaultPrice))) {
      data.defaultPrice = Math.max(0, Number(body.defaultPrice));
    }
    if (body?.defaultDfType === 'FIXED' || body?.defaultDfType === 'PERCENT') {
      data.defaultDfType = body.defaultDfType;
    }
    if (body?.defaultDfRate !== undefined && !Number.isNaN(Number(body.defaultDfRate))) {
      data.defaultDfRate = Math.max(0, Number(body.defaultDfRate));
    }
    if (
      body?.defaultDurationMinutes !== undefined &&
      !Number.isNaN(Number(body.defaultDurationMinutes))
    ) {
      data.defaultDurationMinutes = Math.max(
        5,
        Math.min(360, Number(body.defaultDurationMinutes))
      );
    }
    if (typeof body?.isActive === 'boolean') {
      data.isActive = body.isActive;
    }

    const updated = await prisma.procedureCatalog.update({
      where: { id },
      data,
    });

    return NextResponse.json({ procedure: updated });
  } catch (error: any) {
    console.error('Update procedure error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถแก้ไขรายการรักษาได้' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }
    if (!['ADMIN', 'HEAD_COUNTER'].includes(user.role)) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์ลบรายการรักษา' }, { status: 403 });
    }

    const { id } = await context.params;
    await prisma.procedureCatalog.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('Delete procedure error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถลบรายการรักษาได้' },
      { status: 500 }
    );
  }
}
