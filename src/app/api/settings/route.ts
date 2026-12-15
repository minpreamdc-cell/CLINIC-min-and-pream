import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRolePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [setting, dfSetting, branches, rooms, doctors, users] = await Promise.all([
      prisma.clinicSetting.findUnique({ where: { id: 'default' } }),
      prisma.clinicSetting.findUnique({ where: { id: 'df_defaults' } }),
      prisma.branch.findMany(),
      prisma.room.findMany(),
      prisma.doctor.findMany({ include: { defaultRoom: true } }),
      prisma.user.findMany({ select: { id: true, username: true, fullName: true, role: true, email: true, phone: true, isActive: true } }),
    ]);

    let standardDfPercent = 50;
    let orthoDfPercent = 50;
    if (dfSetting?.clinicNameEn) {
      try {
        const parsed = JSON.parse(dfSetting.clinicNameEn);
        if (typeof parsed.standardDfPercent === 'number') standardDfPercent = parsed.standardDfPercent;
        if (typeof parsed.orthoDfPercent === 'number') orthoDfPercent = parsed.orthoDfPercent;
      } catch {}
    }

    return NextResponse.json({
      setting: setting ? { ...setting, standardDfPercent, orthoDfPercent } : { standardDfPercent, orthoDfPercent },
      branches,
      rooms,
      doctors,
      users,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { authorized } = await checkRolePermission(['ADMIN']);
    if (!authorized) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์แก้ไขการตั้งค่าระบบ' }, { status: 403 });
    }

    const body = await req.json();
    const {
      id: _id,
      updatedAt: _updatedAt,
      standardDfPercent,
      orthoDfPercent,
      ...rest
    } = body;
    if (rest.lineOaChannelToken === '' || rest.lineOaChannelToken === null) {
      delete rest.lineOaChannelToken;
    }
    if (rest.lineOaChannelSecret === '' || rest.lineOaChannelSecret === null) {
      delete rest.lineOaChannelSecret;
    }

    const updated = await prisma.clinicSetting.upsert({
      where: { id: 'default' },
      update: rest,
      create: {
        id: 'default',
        ...rest,
      },
    });

    if (standardDfPercent !== undefined || orthoDfPercent !== undefined) {
      const dfPayload = JSON.stringify({
        standardDfPercent: Number(standardDfPercent ?? 50),
        orthoDfPercent: Number(orthoDfPercent ?? 50),
      });
      await prisma.clinicSetting.upsert({
        where: { id: 'df_defaults' },
        create: {
          id: 'df_defaults',
          clinicNameTh: 'ค่า DF มาตรฐาน',
          clinicNameEn: dfPayload,
        },
        update: {
          clinicNameEn: dfPayload,
        },
      });
    }

    return NextResponse.json({
      success: true,
      setting: {
        ...updated,
        standardDfPercent: Number(standardDfPercent ?? 50),
        orthoDfPercent: Number(orthoDfPercent ?? 50),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update settings' }, { status: 500 });
  }
}
