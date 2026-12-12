export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function getRoomDoctorsMap(
  rawJson: string | null | undefined,
  rooms: Array<{ id: string }>,
  doctors: Array<{ id: string; defaultRoomId: string | null }>
): Record<string, string> {
  let saved: Record<string, string> = {};
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        saved = parsed;
      }
    } catch {
      saved = {};
    }
  }

  const result: Record<string, string> = {};
  for (const r of rooms) {
    if (saved[r.id] && doctors.some((d) => d.id === saved[r.id])) {
      result[r.id] = saved[r.id];
    } else {
      const defaultDoc = doctors.find((d) => d.defaultRoomId === r.id) || doctors[0];
      if (defaultDoc) {
        result[r.id] = defaultDoc.id;
      }
    }
  }
  return result;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const [setting, rooms, doctors] = await Promise.all([
      prisma.clinicSetting.findUnique({ where: { id: `room_doctors_${date}` } }),
      prisma.room.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      prisma.doctor.findMany({ where: { isActive: true }, orderBy: { fullName: 'asc' } }),
    ]);

    const roomDoctors = getRoomDoctorsMap(setting?.clinicNameEn, rooms, doctors);
    return NextResponse.json({ date, roomDoctors });
  } catch (error) {
    console.error('GET daily-doctor error:', error);
    return NextResponse.json({ error: 'Failed to load daily room doctors' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { date, roomId, doctorId } = body;

    if (!date || !roomId || !doctorId) {
      return NextResponse.json(
        { error: 'กรุณาระบุวันที่ ห้องตรวจ และทันตแพทย์ให้ครบถ้วน' },
        { status: 400 }
      );
    }

    const settingId = `room_doctors_${date}`;
    const [existing, rooms, doctors] = await Promise.all([
      prisma.clinicSetting.findUnique({ where: { id: settingId } }),
      prisma.room.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      prisma.doctor.findMany({ where: { isActive: true }, orderBy: { fullName: 'asc' } }),
    ]);

    const currentMap = getRoomDoctorsMap(existing?.clinicNameEn, rooms, doctors);
    currentMap[roomId] = doctorId;

    await prisma.clinicSetting.upsert({
      where: { id: settingId },
      create: {
        id: settingId,
        clinicNameTh: `แพทย์ประจำห้องตรวจ ${date}`,
        clinicNameEn: JSON.stringify(currentMap),
      },
      update: {
        clinicNameEn: JSON.stringify(currentMap),
      },
    });

    return NextResponse.json({ date, roomDoctors: currentMap });
  } catch (error) {
    console.error('POST daily-doctor error:', error);
    return NextResponse.json({ error: 'ไม่สามารถบันทึกแพทย์ประจำห้องได้' }, { status: 500 });
  }
}
