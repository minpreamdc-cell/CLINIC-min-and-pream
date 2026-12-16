import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const clinicMapImage =
  'https://min-and-pream-clinic.minpream-dental.workers.dev/clinic-map.jpg';
const clinicGoogleMaps =
  'https://www.google.com/maps/search/?api=1&query=720%2F6+Baromtailokanart+Rd%2C+Wat+Chan%2C+Phitsanulok+65000&query_place_id=ChIJfzFveJWQMEsR5ttwure29I8';

function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

async function replyLineMessages(replyToken: string, messages: any[], accessToken: string) {
  return fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      replyToken,
      messages,
    }),
  });
}

async function replyLine(replyToken: string, text: string, accessToken: string) {
  await replyLineMessages(replyToken, [{ type: 'text', text }], accessToken);
}

function buildReschedulePickerFlex(patientName: string, appointmentId: string, noteText?: string) {
  const nowBkk = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const minDt = `${nowBkk.toISOString().slice(0, 10)}T09:00`;

  return {
    type: 'flex',
    altText: 'กรุณาเลือกวันและเวลาที่สะดวกใหม่จากปฏิทิน',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#d97706',
        paddingAll: '14px',
        contents: [
          {
            type: 'text',
            text: '📅 ขอเลื่อนนัดหมาย',
            color: '#ffffff',
            size: 'md',
            weight: 'bold',
          },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: `เรียน คุณ${patientName}`,
            weight: 'bold',
            size: 'sm',
            color: '#0f172a',
          },
          {
            type: 'text',
            text:
              noteText ||
              'กรุณากดปุ่มด้านล่างเพื่อเลือกวันและเวลาจากปฏิทิน หรือพิมพ์แจ้งในแชทนี้ได้เลยค่ะ',
            size: 'xs',
            color: '#334155',
            wrap: true,
          },
          {
            type: 'text',
            text: 'ตัวอย่างถ้าพิมพ์เอง: "15/12/2026 14:00"',
            size: 'xxs',
            color: '#64748b',
            wrap: true,
            margin: 'sm',
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '12px',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: '#0284c7',
            height: 'sm',
            action: {
              type: 'datetimepicker',
              label: '📅 เลือกวัน-เวลาใหม่ (ปฏิทิน)',
              data: `action=pick_reschedule_dt&appointmentId=${appointmentId}`,
              mode: 'datetime',
              min: minDt,
            },
          },
        ],
      },
    },
  };
}

async function handleAppointmentAction(
  action: string,
  appointmentId: string | null,
  userId: string,
  replyToken: string,
  token: string,
  pickedDatetime?: string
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
    ? await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { visit: true } })
    : null;

  if (!appt) {
    appt = await prisma.appointment.findFirst({
      where: {
        patientId: patient.id,
        status: { in: ['BOOKED', 'CONFIRMED'] },
        visit: { is: null },
      },
      include: { visit: true },
      orderBy: { date: 'asc' },
    });
  }

  if (action === 'confirm_appt') {
    if (appt) {
      if (appt.notes?.includes('[คนไข้ขอเลื่อนนัดผ่าน LINE]')) {
        if (replyToken && token) {
          await replyLine(
            replyToken,
            `คุณ${patient.firstNameTh} ได้กด "ขอเลื่อนนัด" สำหรับนัดหมายนี้ไปแล้วค่ะ 📅\nกรุณาเลือกวัน-เวลาใหม่จากปฏิทินด้านบน หรือติดต่อเจ้าหน้าที่เคาน์เตอร์คลินิกนะคะ`,
            token
          );
        }
        return;
      }

      if (appt.updatedBy === 'คนไข้ยืนยันผ่าน LINE' && appt.status === 'CONFIRMED') {
        if (replyToken && token) {
          await replyLine(
            replyToken,
            `คุณ${patient.firstNameTh} ได้ยืนยันนัดหมายนี้เรียบร้อยแล้วค่ะ ✅ (${appt.date} เวลา ${appt.startTime} น.)`,
            token
          );
        }
        return;
      }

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
      if (appt.visit || appt.status === 'RESCHEDULED' || appt.status === 'CANCELLED') {
        if (replyToken && token) {
          await replyLine(
            replyToken,
            appt.visit
              ? `นัดหมายนี้ได้เช็คอินเข้ารับบริการแล้ว ไม่สามารถขอเลื่อนนัดย้อนหลังได้ค่ะ 🙏`
              : `นัดหมายนี้ได้ถูกเปลี่ยนเวลา/ยกเลิกไปแล้วค่ะ กรุณาตรวจสอบนัดหมายล่าสุดหรือติดต่อเจ้าหน้าที่เคาน์เตอร์นะคะ`,
            token
          );
        }
        return;
      }

      if (appt.updatedBy === 'คนไข้ยืนยันผ่าน LINE' && appt.status === 'CONFIRMED') {
        if (replyToken && token) {
          await replyLine(
            replyToken,
            `คุณ${patient.firstNameTh} ได้กด "ยืนยันมาตามนัด" สำหรับนัดหมายนี้ไปแล้วค่ะ ✅\nหากต้องการเปลี่ยนแปลงเวลา กรุณาติดต่อเจ้าหน้าที่เคาน์เตอร์คลินิกนะคะ`,
            token
          );
        }
        return;
      }

      if (appt.notes?.includes('[คนไข้ขอเลื่อนนัดผ่าน LINE]')) {
        if (replyToken && token) {
          await replyLineMessages(
            replyToken,
            [
              buildReschedulePickerFlex(
                patient.firstNameTh,
                appt.id,
                'คุณได้กดขอเลื่อนนัดไปแล้ว กรุณากดปุ่มด้านล่างเพื่อเลือกวัน-เวลาใหม่ค่ะ'
              ),
            ],
            token
          );
        }
        return;
      }

      const prevNotes = appt.notes ? `${appt.notes}\n` : '';
      await prisma.appointment.update({
        where: { id: appt.id },
        data: {
          notes: `${prevNotes}[คนไข้ขอเลื่อนนัดผ่าน LINE]`,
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
      if (replyToken && token) {
        await replyLineMessages(
          replyToken,
          [buildReschedulePickerFlex(patient.firstNameTh, appt.id)],
          token
        );
      }
    } else if (replyToken && token) {
      await replyLine(
        replyToken,
        `รับทราบค่ะ คุณ${patient.firstNameTh} สามารถพิมพ์วันและเวลาที่สะดวกใหม่ส่งมาในแชทนี้ได้เลยนะคะ (เช่น "15/12/2026 14:00") 🦷`,
        token
      );
    }
    return;
  }

  if (action === 'pick_reschedule_dt' && pickedDatetime && appt) {
    const [newDate, rawTime] = pickedDatetime.split('T');
    const newTime = (rawTime || '10:00').slice(0, 5);
    const startMin = timeToMinutes(newTime);
    const endMin = startMin + (appt.durationMinutes || 30);
    const newEnd = minutesToTime(endMin);

    const collisions = await prisma.appointment.findMany({
      where: {
        id: { not: appt.id },
        date: newDate,
        status: { in: ['BOOKED', 'CONFIRMED'] },
        OR: [{ doctorId: appt.doctorId }, { roomId: appt.roomId }],
      },
    });

    const hasConflict = collisions.some((c) => {
      const cs = timeToMinutes(c.startTime);
      const ce = timeToMinutes(c.endTime);
      return startMin < ce && endMin > cs;
    });

    if (hasConflict) {
      if (replyToken && token) {
        await replyLineMessages(
          replyToken,
          [
            buildReschedulePickerFlex(
              patient.firstNameTh,
              appt.id,
              `ขออภัยค่ะ วัน-เวลา ${newDate} เวลา ${newTime} น. มีคิวเต็มแล้ว กรุณากดเลือกเวลาอื่นอีกครั้งนะคะ`
            ),
          ],
          token
        );
      }
      return;
    }

    const formatShortDate = (d: string) => {
      const parts = d.split('-');
      return parts.length === 3 ? `${parts[2]}/${parts[1]}/${Number(parts[0]) + 543}` : d;
    };

    let targetEntityId = appt.id;
    if (newDate !== appt.date || newTime !== appt.startTime) {
      await prisma.appointment.update({
        where: { id: appt.id },
        data: {
          status: 'RESCHEDULED',
          cancelReason: `คนไข้เลื่อนนัดผ่าน LINE ไปวันที่ ${formatShortDate(newDate)} เวลา ${newTime} - ${newEnd} น.`,
          updatedBy: 'คนไข้เลื่อนนัดเองผ่าน LINE',
        },
      });

      const cleanNotes = (appt.notes || '')
        .replace(/\[คนไข้ขอเลื่อนนัดผ่าน LINE\]/g, '')
        .trim();

      const newAppt = await prisma.appointment.create({
        data: {
          patientId: appt.patientId,
          doctorId: appt.doctorId,
          roomId: appt.roomId,
          typeId: appt.typeId,
          typeName: appt.typeName,
          date: newDate,
          startTime: newTime,
          endTime: newEnd,
          durationMinutes: duration,
          status: 'CONFIRMED',
          notes: cleanNotes || null,
          createdBy: 'คนไข้เลื่อนนัดเองผ่าน LINE',
        },
      });
      targetEntityId = newAppt.id;
    } else {
      await prisma.appointment.update({
        where: { id: appt.id },
        data: {
          date: newDate,
          startTime: newTime,
          endTime: newEnd,
          status: 'CONFIRMED',
          updatedBy: 'คนไข้เลื่อนนัดเองผ่าน LINE',
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        userName: `${patient.firstNameTh} ${patient.lastNameTh} (LINE)`,
        action: 'LINE_RESCHEDULE_CONFIRMED',
        entityType: 'Appointment',
        entityId: targetEntityId,
        details: `คนไข้เลื่อนนัดผ่านปฏิทิน LINE เป็น ${newDate} เวลา ${newTime} น.`,
      },
    });

    if (replyToken && token) {
      await replyLine(
        replyToken,
        `เลื่อนนัดหมายสำเร็จแล้วค่ะ ✅\nคุณ${patient.firstNameTh} ${patient.lastNameTh}\nวัน-เวลาใหม่: ${newDate} เวลา ${newTime} - ${newEnd} น.\nแล้วพบกันที่คลินิกนะคะ 🦷✨`,
        token
      );
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const setting = await prisma.clinicSetting.findUnique({ where: { id: 'default' } });

    const secret = setting?.lineOaChannelSecret;
    if (!secret) {
      return NextResponse.json({ error: 'LINE webhook not configured' }, { status: 503 });
    }

    const signature = Buffer.from(req.headers.get('x-line-signature') || '', 'utf8');
    const expected = Buffer.from(
      crypto.createHmac('sha256', secret).update(rawBody).digest('base64'),
      'utf8'
    );
    if (signature.length !== expected.length || !crypto.timingSafeEqual(signature, expected)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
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
        const pickedDatetime = ev.postback?.params?.datetime;

        if (
          action === 'confirm_appt' ||
          action === 'reschedule_appt' ||
          action === 'pick_reschedule_dt'
        ) {
          await handleAppointmentAction(
            action,
            appointmentId,
            userId,
            replyToken,
            token,
            pickedDatetime
          );
        } else if (action === 'book_recall' && replyToken && token) {
          await replyLine(
            replyToken,
            'ขอบพระคุณค่ะ 😊 กรุณาพิมพ์วัน-เวลา และบริการที่ต้องการนัดเข้ามาในแชทนี้ได้เลยนะคะ (เช่น "15/12/2026 14:00 ขูดหินปูน") เจ้าหน้าที่จะติดต่อกลับเพื่อยืนยันคิวให้ค่ะ 🦷',
            token
          );
        }
      } else if (ev.type === 'message' && ev.message?.type === 'text' && userId) {
        const text = String(ev.message.text || '').trim();

        if (text === 'ขอพิกัด') {
          if (!token || !replyToken) {
            continue;
          }
          const reply = await replyLineMessages(
            replyToken,
            [
              {
                type: 'image',
                originalContentUrl: clinicMapImage,
                previewImageUrl: clinicMapImage,
              },
              {
                type: 'text',
                text: [
                  '📍 คลินิกทันตกรรมหมอมิน หมอพรีม',
                  '720/6 ถนนบรมไตรโลกนารถ ต.วัดจันทร์ อ.เมืองพิษณุโลก 65000',
                  '',
                  'เปิดพิกัดใน Google Maps',
                  clinicGoogleMaps,
                ].join('\n'),
              },
            ],
            token
          );
          if (!reply.ok) {
            console.error('LINE location reply failed with status', reply.status);
          }
          continue;
        }

        const digits = text.replace(/[^0-9]/g, '');

        if (text === 'มา' || text.includes('ยืนยันมาตามนัด') || text === 'ยืนยัน') {
          await handleAppointmentAction('confirm_appt', null, userId, replyToken, token);
          continue;
        }
        if (text.includes('เลื่อนนัด')) {
          await handleAppointmentAction('reschedule_appt', null, userId, replyToken, token);
          continue;
        }

        let matchedPatient = null;
        if (text.toUpperCase().startsWith('DN-') || /^\d{6}$/.test(text)) {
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
        } else if (replyToken && token && (digits.length >= 9 || /^\d{6}$/.test(text) || text.toUpperCase().startsWith('DN-'))) {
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
