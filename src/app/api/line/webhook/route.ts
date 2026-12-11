import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

async function replyLine(replyToken: string, text: string, accessToken: string) {
  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'text', text }],
    }),
  });
}

async function handleAppointmentAction(
  action: string,
  appointmentId: string | null,
  userId: string,
  replyToken: string,
  token: string
) {
  const patient = await prisma.patient.findFirst({
    where: { lineUserId: userId },
  });

  if (!patient) {
    if (replyToken && token) {
      await replyLine(
        replyToken,
        'กรุณาพิมพ์เบอร์โทรศัพท์หรือรหัสคนไข้ (DN) เพื่อผูกบัญชีก่อนนะคะ',
        token
      );
    }
    return;
  }

  let appt = appointmentId
    ? await prisma.appointment.findUnique({ where: { id: appointmentId } })
    : null;

  if (!appt) {
    appt = await prisma.appointment.findFirst({
      where: {
        patientId: patient.id,
        status: { in: ['BOOKED', 'CONFIRMED'] },
      },
      orderBy: { date: 'asc' },
    });
  }

  if (action === 'confirm_appt') {
    if (appt) {
      await prisma.appointment.update({
        where: { id: appt.id },
        data: { status: 'CONFIRMED', updatedBy: 'คนไข้ยืนยันผ่าน LINE' },
      });
      await prisma.auditLog.create({
        data: {
          userName: `${patient.firstNameTh} ${patient.lastNameTh} (LINE)`,
          action: 'LINE_CONFIRM_APPOINTMENT',
          entityType: 'Appointment',
          entityId: appt.id,
          details: `คนไข้กดยืนยันมาตามนัด (${appt.date} ${appt.startTime} น.) ผ่าน LINE`,
        },
      });
    }
    if (replyToken && token) {
      await replyLine(
        replyToken,
        `ยืนยันนัดหมายเรียบร้อยแล้วค่ะ ✅\nคุณ${patient.firstNameTh} ${patient.lastNameTh}${
          appt ? ` (${appt.date} เวลา ${appt.startTime} น.)` : ''
        }\nแล้วพบกันที่คลินิกทันตกรรมหมอมิน หมอพรีมนะคะ 🦷✨`,
        token
      );
    }
    return;
  }

  if (action === 'reschedule_appt') {
    if (appt) {
      const prevNotes = appt.notes ? `${appt.notes}\n` : '';
      await prisma.appointment.update({
        where: { id: appt.id },
        data: {
          notes: `${prevNotes}[คนไข้ขอเลื่อนนัดผ่าน LINE เมื่อ ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}]`,
          updatedBy: 'คนไข้ขอเลื่อนนัดผ่าน LINE',
        },
      });
      await prisma.auditLog.create({
        data: {
          userName: `${patient.firstNameTh} ${patient.lastNameTh} (LINE)`,
          action: 'LINE_RESCHEDULE_REQUEST',
          entityType: 'Appointment',
          entityId: appt.id,
          details: `คนไข้กดขอเลื่อนนัดผ่าน LINE (${appt.date} ${appt.startTime} น.)`,
        },
      });
    }
    if (replyToken && token) {
      await replyLine(
        replyToken,
        `รับทราบคำขอเลื่อนนัดค่ะ 📅\nคุณ${patient.firstNameTh} สามารถพิมพ์ "วันและเวลาที่สะดวกใหม่" ส่งมาในแชทนี้ได้เลยนะคะ เจ้าหน้าที่จะรีบตรวจสอบคิวและยืนยันกลับให้ค่ะ 🦷`,
        token
      );
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const setting = await prisma.clinicSetting.findUnique({ where: { id: 'default' } });

    if (setting?.lineOaChannelSecret) {
      const signature = req.headers.get('x-line-signature') || '';
      const expected = crypto
        .createHmac('sha256', setting.lineOaChannelSecret)
        .update(rawBody)
        .digest('base64');
      if (signature !== expected) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody);
    const events = payload?.events || [];
    const token = setting?.lineOaChannelToken || '';

    for (const ev of events) {
      const userId = ev?.source?.userId;
      const replyToken = ev?.replyToken;

      if (ev.type === 'follow' && replyToken && token) {
        await replyLine(
          replyToken,
          'ยินดีต้อนรับสู่คลินิกทันตกรรมหมอมิน หมอพรีมค่ะ 🦷✨\nกรุณาพิมพ์ "เบอร์โทรศัพท์" (เช่น 0812345678) หรือ "รหัสคนไข้ (DN)" เพื่อเชื่อมต่อรับการแจ้งเตือนนัดหมายอัตโนมัติค่ะ',
          token
        );
      } else if (ev.type === 'postback' && userId) {
        const params = new URLSearchParams(ev.postback?.data || '');
        const action = params.get('action');
        const appointmentId = params.get('appointmentId');

        if (action === 'confirm_appt' || action === 'reschedule_appt') {
          await handleAppointmentAction(action, appointmentId, userId, replyToken, token);
        } else if (action === 'book_recall' && replyToken && token) {
          await replyLine(
            replyToken,
            'ขอบพระคุณค่ะ 😊 กรุณาพิมพ์วัน-เวลา และบริการที่ต้องการนัดเข้ามาในแชทนี้ได้เลยนะคะ เจ้าหน้าที่จะติดต่อกลับเพื่อยืนยันคิวให้ค่ะ 🦷',
            token
          );
        }
      } else if (ev.type === 'message' && ev.message?.type === 'text' && userId) {
        const text = String(ev.message.text || '').trim();
        const digits = text.replace(/[^0-9]/g, '');

        // Handle text replies like "มา" / "ยืนยัน" / "เลื่อนนัด"
        if (text === 'มา' || text.includes('ยืนยันมาตามนัด') || text === 'ยืนยัน') {
          await handleAppointmentAction('confirm_appt', null, userId, replyToken, token);
          continue;
        }
        if (text.includes('เลื่อนนัด')) {
          await handleAppointmentAction('reschedule_appt', null, userId, replyToken, token);
          continue;
        }

        let matchedPatient = null;
        if (text.toUpperCase().startsWith('DN-')) {
          matchedPatient = await prisma.patient.findUnique({
            where: { dn: text.toUpperCase() },
          });
        } else if (digits.length >= 9 && digits.length <= 10) {
          const allPatients = await prisma.patient.findMany();
          matchedPatient =
            allPatients.find((p) => p.phone.replace(/[^0-9]/g, '') === digits) || null;
        }

        if (matchedPatient) {
          await prisma.patient.update({
            where: { id: matchedPatient.id },
            data: { lineUserId: userId },
          });
          if (replyToken && token) {
            await replyLine(
              replyToken,
              `เชื่อมต่อบัญชีสำเร็จค่ะ ✅\nคุณ${matchedPatient.firstNameTh} ${matchedPatient.lastNameTh} (${matchedPatient.dn})\nระบบจะแจ้งเตือนนัดหมายและข้อมูลการรักษาผ่านช่องทางนี้ค่ะ`,
              token
            );
          }
        } else if (replyToken && token && (digits.length >= 9 || text.toUpperCase().startsWith('DN-'))) {
          await replyLine(
            replyToken,
            'ไม่พบข้อมูลเบอร์โทรหรือรหัสคนไข้ในระบบค่ะ กรุณาตรวจสอบอีกครั้ง หรือติดต่อเจ้าหน้าที่เคาน์เตอร์คลินิกนะคะ',
            token
          );
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('LINE webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
