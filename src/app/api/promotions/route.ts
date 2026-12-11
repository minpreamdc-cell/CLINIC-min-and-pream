export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const DEFAULT_RULES = [
  {
    ruleKey: 'APPT_REMINDER_24H',
    nameTh: 'แจ้งเตือนนัดหมายล่วงหน้า (ก่อนวันนัด)',
    daysOffset: 1,
    channel: 'LINE',
    templateMessage: 'สวัสดีค่ะคุณ {name} ขอยืนยันนัดหมาย "{procedure}" วันที่ {date} เวลา {time} น.',
  },
  {
    ruleKey: 'POST_OP_CARE',
    nameTh: 'ติดตามอาการหลังทำหัตถการ (Post-Op Care)',
    daysOffset: 1,
    channel: 'LINE',
    templateMessage: 'สวัสดีค่ะคุณ {name} คลินิกขอสอบถามอาการหลังทำฟัน หากมีอาการปวดบวมสามารถทักแชทแจ้งได้นะคะ',
  },
  {
    ruleKey: 'SIX_MONTH_RECALL',
    nameTh: 'แจ้งเตือนตรวจสุขภาพฟันและขูดหินปูน (ทุก 6 เดือน)',
    daysOffset: 180,
    channel: 'ALL',
    templateMessage: 'สวัสดีค่ะคุณ {name} ครบกำหนด 6 เดือนตรวจฟันและขูดหินปูนแล้วนะคะ',
  },
];

export async function GET() {
  try {
    let rules = await prisma.notificationRule.findMany({ orderBy: { ruleKey: 'asc' } });
    if (rules.length === 0) {
      for (const r of DEFAULT_RULES) {
        await prisma.notificationRule.upsert({
          where: { ruleKey: r.ruleKey },
          update: {},
          create: r,
        });
      }
      rules = await prisma.notificationRule.findMany({ orderBy: { ruleKey: 'asc' } });
    }

    const promotions = await prisma.clinicPromotion.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ promotions, rules });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load promotions' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'CREATE_PROMO') {
      const promo = await prisma.clinicPromotion.create({
        data: {
          title: body.title,
          description: body.description,
          badgeText: body.badgeText || null,
          validUntil: body.validUntil || null,
          isActive: true,
        },
      });
      return NextResponse.json({ success: true, promo });
    }

    if (action === 'TOGGLE_PROMO') {
      const promo = await prisma.clinicPromotion.update({
        where: { id: body.id },
        data: { isActive: Boolean(body.isActive) },
      });
      return NextResponse.json({ success: true, promo });
    }

    if (action === 'UPDATE_RULE') {
      const rule = await prisma.notificationRule.update({
        where: { id: body.id },
        data: {
          daysOffset: Number(body.daysOffset),
          channel: body.channel,
          templateMessage: body.templateMessage,
          isActive: Boolean(body.isActive),
        },
      });
      return NextResponse.json({ success: true, rule });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Operation failed' }, { status: 500 });
  }
}
