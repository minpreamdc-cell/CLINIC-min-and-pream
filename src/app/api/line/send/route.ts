import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

function buildClinicFlexMessage(params: {
  clinicName: string;
  title: string;
  patientName: string;
  message: string;
  appointmentId?: string;
  dateText?: string;
  timeText?: string;
  doctorName?: string;
  roomName?: string;
  procedureName?: string;
}) {
  const {
    clinicName,
    title,
    patientName,
    message,
    appointmentId,
    dateText,
    timeText,
    doctorName,
    roomName,
    procedureName,
  } = params;

  const infoRows: any[] = [];
  if (procedureName) {
    infoRows.push({
      type: 'box',
      layout: 'baseline',
      spacing: 'sm',
      contents: [
        { type: 'text', text: 'รายการ', color: '#64748b', size: 'xs', flex: 2 },
        { type: 'text', text: procedureName, color: '#0f172a', size: 'xs', weight: 'bold', flex: 5, wrap: true },
      ],
    });
  }
  if (dateText || timeText) {
    infoRows.push({
      type: 'box',
      layout: 'baseline',
      spacing: 'sm',
      contents: [
        { type: 'text', text: 'วัน-เวลา', color: '#64748b', size: 'xs', flex: 2 },
        {
          type: 'text',
          text: `${dateText || ''} ${timeText ? `เวลา ${timeText} น.` : ''}`.trim(),
          color: '#0369a1',
          size: 'xs',
          weight: 'bold',
          flex: 5,
          wrap: true,
        },
      ],
    });
  }
  if (doctorName) {
    infoRows.push({
      type: 'box',
      layout: 'baseline',
      spacing: 'sm',
      contents: [
        { type: 'text', text: 'ทันตแพทย์', color: '#64748b', size: 'xs', flex: 2 },
        {
          type: 'text',
          text: `${doctorName}${roomName ? ` (${roomName})` : ''}`,
          color: '#0f172a',
          size: 'xs',
          weight: 'bold',
          flex: 5,
          wrap: true,
        },
      ],
    });
  }

  const footerButtons: any[] = appointmentId
    ? [
        {
          type: 'button',
          style: 'primary',
          color: '#059669',
          height: 'sm',
          action: {
            type: 'postback',
            label: '✅ ยืนยันมาตามนัด',
            data: `action=confirm_appt&appointmentId=${appointmentId}`,
            displayText: 'ยืนยันมาตามนัดค่ะ ✅',
          },
        },
        {
          type: 'button',
          style: 'secondary',
          color: '#fef3c7',
          height: 'sm',
          action: {
            type: 'postback',
            label: '📅 ขอเลื่อนนัด',
            data: `action=reschedule_appt&appointmentId=${appointmentId}`,
            displayText: 'ขอเลื่อนนัดค่ะ 📅',
          },
        },
      ]
    : [
        {
          type: 'button',
          style: 'primary',
          color: '#0284c7',
          height: 'sm',
          action: {
            type: 'postback',
            label: '📅 ติดต่อทำนัด / สอบถาม',
            data: 'action=book_recall',
            displayText: 'สนใจทำนัด / สอบถามเพิ่มเติมค่ะ 📅',
          },
        },
      ];

  return {
    type: 'flex',
    altText: message,
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#0284c7',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: clinicName,
            color: '#e0f2fe',
            size: 'xs',
            weight: 'bold',
          },
          {
            type: 'text',
            text: `🦷 ${title}`,
            color: '#ffffff',
            size: 'md',
            weight: 'bold',
            margin: 'xs',
          },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'md',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: `เรียน ${patientName}`,
            weight: 'bold',
            size: 'sm',
            color: '#0f172a',
          },
          ...(infoRows.length > 0
            ? [
                {
                  type: 'box',
                  layout: 'vertical',
                  backgroundColor: '#f8fafc',
                  cornerRadius: '10px',
                  paddingAll: '12px',
                  spacing: 'sm',
                  contents: infoRows,
                },
              ]
            : []),
          {
            type: 'text',
            text: message,
            size: 'xs',
            color: '#334155',
            wrap: true,
            lineSpacing: '4px',
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        paddingAll: '12px',
        contents: footerButtons,
      },
    },
  };
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const {
      patientId,
      phone,
      appointmentId,
      message,
      type = 'REMINDER',
      useFlex = true,
      flexMeta,
    } = await req.json();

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

    const linePayloadMessage = useFlex
      ? buildClinicFlexMessage({
          clinicName: setting.clinicNameTh || 'คลินิกทันตกรรมหมอมิน หมอพรีม',
          title: flexMeta?.title || (appointmentId ? 'แจ้งเตือนและยืนยันนัดหมาย' : 'ข้อความดูแลคนไข้'),
          patientName: `${patient.title || 'คุณ'}${patient.firstNameTh} ${patient.lastNameTh}`,
          message,
          appointmentId,
          dateText: flexMeta?.dateText,
          timeText: flexMeta?.timeText,
          doctorName: flexMeta?.doctorName,
          roomName: flexMeta?.roomName,
          procedureName: flexMeta?.procedureName,
        })
      : { type: 'text', text: message };

    const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setting.lineOaChannelToken}`,
      },
      body: JSON.stringify({
        to: patient.lineUserId,
        messages: [linePayloadMessage],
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
      message: `ส่ง Flex Message LINE ถึงคุณ${patient.firstNameTh} เรียบร้อยแล้ว`,
    });
  } catch (error: any) {
    console.error('LINE send error:', error);
    return NextResponse.json(
      { error: error.message || 'ไม่สามารถส่งข้อความ LINE ได้' },
      { status: 500 }
    );
  }
}
