import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawName = typeof body?.name === 'string' ? body.name.trim() : '';
    const defaultDurationMinutes = Number(body?.defaultDurationMinutes) || 30;

    if (!rawName) {
      return NextResponse.json({ error: 'กรุณาระบุชื่อประเภทนัดหมาย' }, { status: 400 });
    }

    const existingList = await prisma.appointmentType.findMany();
    const matched = existingList.find(
      (t: any) => t.name.trim().toLowerCase() === rawName.toLowerCase()
    );

    if (matched) {
      if (!matched.isActive) {
        const reactivated = await prisma.appointmentType.update({
          where: { id: matched.id },
          data: { isActive: true },
        });
        return NextResponse.json({ appointmentType: reactivated });
      }
      return NextResponse.json({ appointmentType: matched });
    }

    const created = await prisma.appointmentType.create({
      data: {
        name: rawName,
        defaultDurationMinutes: Math.max(5, Math.min(360, defaultDurationMinutes)),
        isActive: true,
      },
    });

    return NextResponse.json({ appointmentType: created }, { status: 201 });
  } catch (error: any) {
    console.error('Create appointment type error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถเพิ่มประเภทนัดหมายได้' },
      { status: 500 }
    );
  }
}
