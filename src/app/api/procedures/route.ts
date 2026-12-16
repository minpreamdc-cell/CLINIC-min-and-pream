import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const activeOnly = req.nextUrl.searchParams.get('activeOnly') === '1';
    const where = activeOnly ? { isActive: true } : {};

    const procedures = await prisma.procedureCatalog.findMany({
      where,
      orderBy: [{ category: 'asc' }, { code: 'asc' }],
    });

    return NextResponse.json({ procedures });
  } catch (error: any) {
    console.error('Fetch procedures error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถโหลดรายการรักษาได้' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, { status: 401 });
    }
    if (!['ADMIN', 'HEAD_COUNTER', 'COUNTER', 'DENTIST'].includes(user.role)) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์เพิ่มรายการรักษา' }, { status: 403 });
    }

    const body = await req.json();
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    const nameTh = typeof body?.nameTh === 'string' ? body.nameTh.trim() : '';
    const nameEn = typeof body?.nameEn === 'string' ? body.nameEn.trim() : null;
    const category = typeof body?.category === 'string' && body.category.trim()
      ? body.category.trim()
      : 'ทันตกรรมทั่วไป';
    const defaultPrice = Number(body?.defaultPrice);
    const defaultDfType = body?.defaultDfType === 'FIXED' ? 'FIXED' : 'PERCENT';
    const defaultDfRate = body?.defaultDfRate !== undefined ? Number(body.defaultDfRate) : 50;
    const defaultDurationMinutes = Number(body?.defaultDurationMinutes) || 30;

    if (!code || !nameTh || Number.isNaN(defaultPrice) || defaultPrice < 0) {
      return NextResponse.json(
        { error: 'กรุณาระบุรหัสหัตถการ ชื่อรายการ และราคาให้ถูกต้อง' },
        { status: 400 }
      );
    }

    const existing = await prisma.procedureCatalog.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: `รหัสหัตถการ "${code}" มีอยู่ในระบบแล้ว` },
        { status: 409 }
      );
    }

    const created = await prisma.procedureCatalog.create({
      data: {
        code,
        nameTh,
        nameEn,
        category,
        defaultPrice,
        defaultDfType,
        defaultDfRate: Number.isNaN(defaultDfRate) ? 50 : defaultDfRate,
        defaultDurationMinutes: Math.max(5, Math.min(360, defaultDurationMinutes)),
        isActive: true,
      },
    });

    return NextResponse.json({ procedure: created }, { status: 201 });
  } catch (error: any) {
    console.error('Create procedure error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถเพิ่มรายการรักษาได้' },
      { status: 500 }
    );
  }
}
