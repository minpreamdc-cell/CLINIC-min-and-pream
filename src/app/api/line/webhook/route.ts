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
      } else if (ev.type === 'message' && ev.message?.type === 'text' && userId) {
        const text = String(ev.message.text || '').trim();
        const digits = text.replace(/[^0-9]/g, '');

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
