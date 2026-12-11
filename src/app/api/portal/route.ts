export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('query')?.trim();

    const [promotions, doctors, appointmentTypes, setting] = await Promise.all([
      prisma.clinicPromotion.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.doctor.findMany({
        where: { isActive: true },
        select: { id: true, fullName: true, nickname: true, specialty: true, defaultRoomId: true },
      }),
      prisma.appointmentType.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      prisma.clinicSetting.findUnique({
        where: { id: 'default' },
        select: { clinicNameTh: true, phone: true, address: true, lineId: true },
      }),
    ]);

    let patientHistory: any = null;
    if (query) {
      const digits = query.replace(/[^0-9]/g, '');
      let patient = null;
      if (query.toUpperCase().startsWith('DN-')) {
        patient = await prisma.patient.findUnique({ where: { dn: query.toUpperCase() } });
      } else if (digits.length >= 9) {
        const all = await prisma.patient.findMany();
        patient = all.find((p) => p.phone.replace(/[^0-9]/g, '') === digits) || null;
      }

      if (patient) {
        const [appointments, visits, receipts] = await Promise.all([
          prisma.appointment.findMany({
            where: { patientId: patient.id },
            include: { doctor: true, room: true },
            orderBy: { date: 'desc' },
            take: 10,
          }),
          prisma.visit.findMany({
            where: { patientId: patient.id },
            include: { doctor: true, treatmentItems: true, medicalRecord: true },
            orderBy: { visitDate: 'desc' },
            take: 10,
          }),
          prisma.receipt.findMany({
            where: { patientId: patient.id, isVoided: false },
            orderBy: { receiptDate: 'desc' },
            take: 10,
          }),
        ]);

        patientHistory = {
          patient: {
            dn: patient.dn,
            name: `${patient.title}${patient.firstNameTh} ${patient.lastNameTh}`,
            phone: patient.phone,
            rights: patient.rights,
          },
          appointments,
          visits,
          receipts,
        };
      }
    }

    return NextResponse.json({
      setting,
      promotions,
      doctors,
      appointmentTypes,
      patientHistory,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Portal load failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone, firstNameTh, lastNameTh, doctorId, date, startTime, typeId, notes } = body;

    if (!phone || !doctorId || !date || !startTime) {
      return NextResponse.json(
        { error: 'กรุณากรอกเบอร์โทรศัพท์, ทันตแพทย์, วันที่ และเวลา' },
        { status: 400 }
      );
    }

    const digits = String(phone).replace(/[^0-9]/g, '');
    const allPatients = await prisma.patient.findMany();
    let patient = allPatients.find((p) => p.phone.replace(/[^0-9]/g, '') === digits) || null;

    if (!patient) {
      if (!firstNameTh || !lastNameTh) {
        return NextResponse.json(
          { error: 'ไม่พบเบอร์โทรในระบบ กรุณากรอกชื่อและนามสกุลเพื่อลงทะเบียนใหม่' },
          { status: 400 }
        );
      }
      const setting = await prisma.clinicSetting.findUnique({ where: { id: 'default' } });
      const nextDn = setting?.nextDnNumber || 1010;
      const dn = `DN-26${String(nextDn).padStart(4, '0')}`;
      if (setting) {
        await prisma.clinicSetting.update({
          where: { id: 'default' },
          data: { nextDnNumber: nextDn + 1 },
        });
      }
      patient = await prisma.patient.create({
        data: {
          dn,
          title: 'คุณ',
          firstNameTh: String(firstNameTh).trim(),
          lastNameTh: String(lastNameTh).trim(),
          phone: String(phone).trim(),
          rights: 'จ่ายเอง',
          marketingSource: 'จองออนไลน์ (/book)',
        },
      });
    }

    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
    const defaultBranch = await prisma.branch.findFirst({ where: { isDefault: true } });
    const fallbackRoom = await prisma.room.findFirst({ where: { isActive: true } });
    const roomId = doctor?.defaultRoomId || fallbackRoom?.id;

    if (!defaultBranch || !roomId) {
      return NextResponse.json({ error: 'ระบบยังไม่มีข้อมูลสาขาหรือห้องตรวจ' }, { status: 400 });
    }

    const apptType = typeId
      ? await prisma.appointmentType.findUnique({ where: { id: typeId } })
      : null;
    const durationMinutes = apptType?.defaultDurationMinutes || 30;
    const startMin = timeToMinutes(startTime);
    const endMin = startMin + durationMinutes;
    const endTime = minutesToTime(endMin);

    const collisions = await prisma.appointment.findMany({
      where: {
        date,
        status: { in: ['BOOKED', 'CONFIRMED'] },
        OR: [{ doctorId }, { roomId }],
      },
    });

    const hasConflict = collisions.some((c) => {
      const cs = timeToMinutes(c.startTime);
      const ce = timeToMinutes(c.endTime);
      return startMin < ce && endMin > cs;
    });

    if (hasConflict) {
      return NextResponse.json(
        { error: `ช่วงเวลา ${startTime} น. ของวันที่ ${date} มีนัดหมายแล้ว กรุณาเลือกเวลาอื่น` },
        { status: 409 }
      );
    }

    const appointment = await prisma.appointment.create({
      data: {
        branchId: defaultBranch.id,
        patientId: patient.id,
        doctorId,
        roomId,
        date,
        startTime,
        endTime,
        durationMinutes,
        typeId: apptType?.id || null,
        typeName: apptType?.name || 'ตรวจฟัน / ปรึกษา',
        status: 'BOOKED',
        notes: notes ? `[จองออนไลน์] ${notes}` : '[คนไข้จองนัดออนไลน์ด้วยตัวเอง]',
        bookedBy: 'คนไข้จองออนไลน์',
      },
      include: { doctor: true, room: true, patient: true },
    });

    return NextResponse.json({
      success: true,
      appointment,
      message: `จองนัดสำเร็จ! (${appointment.patient.dn}) วันที่ ${date} เวลา ${startTime} น. กับ ${appointment.doctor.nickname}`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'ไม่สามารถจองนัดได้' }, { status: 500 });
  }
}
