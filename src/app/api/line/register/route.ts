import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const { identifier, lineUserId } = await req.json();

    if (!identifier || !lineUserId) {
      return NextResponse.json(
        { error: 'กรุณากรอกเบอร์โทรศัพท์หรือรหัสคนไข้ และ LINE User ID' },
        { status: 400 }
      );
    }

    const trimmed = String(identifier).trim();
    const digits = trimmed.replace(/[^0-9]/g, '');

    let patient = null;
    if (trimmed.toUpperCase().startsWith('DN-') || /^\d{6}$/.test(trimmed)) {
      patient = await prisma.patient.findUnique({ where: { dn: trimmed.toUpperCase() } });
    } else if (digits.length >= 9) {
      const all = await prisma.patient.findMany();
      patient = all.find((p) => p.phone.replace(/[^0-9]/g, '') === digits) || null;
    }

    if (!patient) {
      return NextResponse.json(
        { error: 'ไม่พบประวัติคนไข้จากเบอร์โทรหรือรหัส DN นี้' },
        { status: 404 }
      );
    }

    await prisma.patient.update({
      where: { id: patient.id },
      data: { lineUserId: String(lineUserId).trim() },
    });

    return NextResponse.json({
      success: true,
      message: `ผูกบัญชี LINE กับคุณ${patient.firstNameTh} ${patient.lastNameTh} (${patient.dn}) เรียบร้อยแล้ว`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'ไม่สามารถลงทะเบียนได้' }, { status: 500 });
  }
}
