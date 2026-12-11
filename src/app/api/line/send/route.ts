import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const { patientId, phone, appointmentId, message, type = 'REMINDER' } = await req.json();

    if (!message) {
      return NextResponse.json({ error: 'กรุณาระบุข้อความที่ต้องการส่ง' }, { status: 400 });
    }

    const setting = await prisma.clinicSetting.findUnique({ where: { id: 'default' } });
    if (!setting?.lineOaEnabled || !setting?.lineOaChannelToken) {
      return NextResponse.json(
        {
          error:
            'ยังไม่ได้เปิดใช้งานหรือกรอก Channel Access Token ในหน้า ตั้งค่า → LINE OA',
        },
        { status: 400 }
      );
    }

    let patient = null;
    if (patientId) {
      patient = await prisma.patient.findUnique({ where: { id: patientId } });
    } else if (phone) {
      const normalized = String(phone).replace(/[^0-9]/g, '');
      const candidates = await prisma.patient.findMany();
      patient =
        candidates.find(
          (p) => p.phone.replace(/[^0-9]/g, '') === normalized
        ) || null;
    }

    if (!patient) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลคนไข้ในระบบ' }, { status: 404 });
    }

    if (!patient.lineUserId) {
      return NextResponse.json(
        {
          error: `คุณ${patient.firstNameTh} ยังไม่ได้ผูกบัญชี LINE (ยังไม่มี LINE User ID) — กรุณาให้คนไข้แอด LINE OA และพิมพ์เบอร์โทรหรือเลข DN เพื่อผูกบัญชี`,
        },
        { status: 400 }
      );
    }

    const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setting.lineOaChannelToken}`,
      },
      body: JSON.stringify({
        to: patient.lineUserId,
        messages: [{ type: 'text', text: message }],
      }),
    });

    if (!lineRes.ok) {
      const errBody = await lineRes.text();
      return NextResponse.json(
        { error: `LINE API ตอบกลับผิดพลาด (${lineRes.status}): ${errBody}` },
        { status: 502 }
      );
    }

    if (appointmentId) {
      await prisma.appointment.update({
        where: { id: appointmentId },
        data: { reminderSent: true },
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: user?.id,
        userName: user?.fullName || 'ระบบอัตโนมัติ',
        action: 'LINE_PUSH_MESSAGE',
        entityType: 'Patient',
        entityId: patient.id,
        details: `ส่งข้อความ LINE (${type}) ถึง ${patient.firstNameTh} ${patient.lastNameTh}`,
      },
    });

    return NextResponse.json({
      success: true,
      message: `ส่งข้อความ LINE ถึงคุณ${patient.firstNameTh} เรียบร้อยแล้ว`,
    });
  } catch (error: any) {
    console.error('LINE send error:', error);
    return NextResponse.json(
      { error: error.message || 'ไม่สามารถส่งข้อความ LINE ได้' },
      { status: 500 }
    );
  }
}
