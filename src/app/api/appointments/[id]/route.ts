import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: params.id },
      include: {
        patient: true,
        doctor: true,
        room: true,
        type: true,
        visit: true,
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'ไม่พบนัดหมาย' }, { status: 404 });
    }

    return NextResponse.json({ appointment });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch appointment' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const {
      action,
      status,
      cancelReason,
      date,
      startTime,
      durationMinutes,
      doctorId,
      roomId,
      notes,
      typeId,
      typeName,
    } = body;

    const existing = await prisma.appointment.findUnique({
      where: { id: params.id },
      include: { visit: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'ไม่พบนัดหมาย' }, { status: 404 });
    }

    let resolvedTypeName = typeName;
    if (typeId !== undefined && typeId !== existing.typeId && !resolvedTypeName) {
      if (typeId) {
        const typeObj = await prisma.appointmentType.findUnique({ where: { id: typeId } });
        if (typeObj) resolvedTypeName = typeObj.name;
      } else {
        resolvedTypeName = null;
      }
    }

    // 1. Reschedule or edit date/time/room/doctor/duration
    if (action === 'RESCHEDULE' || date || startTime || durationMinutes || doctorId || roomId) {
      const targetDate = date || existing.date;
      const targetStart = startTime || existing.startTime;
      const targetDuration = durationMinutes ? Number(durationMinutes) : existing.durationMinutes;
      const targetDoctorId = doctorId || existing.doctorId;
      const targetRoomId = roomId || existing.roomId;

      const startMin = timeToMinutes(targetStart);
      const endMin = startMin + targetDuration;
      const targetEnd = minutesToTime(endMin);

      // ROOM-DOCTOR MATCH VALIDATION:
      const [targetRoom, allActiveDoctors, dailySetting] = await Promise.all([
        prisma.room.findUnique({ where: { id: targetRoomId } }),
        prisma.doctor.findMany({ where: { isActive: true } }),
        prisma.clinicSetting.findUnique({ where: { id: `room_doctors_${targetDate}` } }),
      ]);
      let dailyRoomMap: Record<string, string> = {};
      if (dailySetting?.clinicNameEn) {
        try {
          const parsed = JSON.parse(dailySetting.clinicNameEn);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            dailyRoomMap = parsed;
          }
        } catch {}
      }
      const assignedDoctorId =
        dailyRoomMap[targetRoomId] ||
        allActiveDoctors.find((d: any) => d.defaultRoomId === targetRoomId)?.id ||
        null;
      if (assignedDoctorId && assignedDoctorId !== targetDoctorId) {
        const assignedDoc = allActiveDoctors.find((d: any) => d.id === assignedDoctorId);
        const roomLabel = targetRoom?.name || 'ห้องตรวจนี้';
        const docLabel = assignedDoc?.nickname || assignedDoc?.fullName || 'แพทย์ประจำห้อง';
        return NextResponse.json(
          {
            error: `${roomLabel} วันที่ ${targetDate} เป็นของ ${docLabel} ไม่สามารถย้าย/ลงนัดแพทย์ที่ไม่ตรงห้องได้`,
          },
          { status: 400 }
        );
      }

      // Check collision
      const collisions = await prisma.appointment.findMany({
        where: {
          id: { not: existing.id },
          date: targetDate,
          status: { in: ['BOOKED', 'CONFIRMED'] },
          OR: [{ doctorId: targetDoctorId }, { roomId: targetRoomId }],
        },
        include: { doctor: true, room: true },
      });

      for (const col of collisions) {
        const colStart = timeToMinutes(col.startTime);
        const colEnd = timeToMinutes(col.endTime);
        if (startMin < colEnd && endMin > colStart) {
          return NextResponse.json(
            {
              error: `ไม่สามารถเลื่อนนัดได้เนื่องจากมีนัดซ้อน: ${
                col.doctorId === targetDoctorId
                  ? `แพทย์มีนัดแล้ว (${col.startTime} - ${col.endTime})`
                  : `ห้องตรวจมีนัดแล้ว (${col.startTime} - ${col.endTime})`
              }`,
            },
            { status: 409 }
          );
        }
      }

      // Only keep a RESCHEDULED marker on the original day when moving to a DIFFERENT date
      if (!existing.visit && targetDate !== existing.date) {
        const formatShortDate = (d: string) => {
          const parts = d.split('-');
          return parts.length === 3 ? `${parts[2]}/${parts[1]}/${Number(parts[0]) + 543}` : d;
        };

        await prisma.appointment.update({
          where: { id: params.id },
          data: {
            status: 'RESCHEDULED',
            cancelReason: `เลื่อนนัดไปวันที่ ${formatShortDate(targetDate)} เวลา ${targetStart} - ${targetEnd} น.`,
            updatedBy: user?.fullName || 'เจ้าหน้าที่เคาน์เตอร์',
          },
        });

        const created = await prisma.appointment.create({
          data: {
            patientId: existing.patientId,
            doctorId: targetDoctorId,
            roomId: targetRoomId,
            typeId: typeId !== undefined ? typeId || null : existing.typeId,
            typeName: resolvedTypeName !== undefined ? resolvedTypeName : existing.typeName,
            date: targetDate,
            startTime: targetStart,
            endTime: targetEnd,
            durationMinutes: targetDuration,
            status: status || (existing.status === 'CONFIRMED' ? 'CONFIRMED' : 'BOOKED'),
            notes: notes !== undefined ? notes : existing.notes,
            createdBy: user?.fullName || 'เจ้าหน้าที่เคาน์เตอร์',
          },
          include: { patient: true, doctor: true, room: true, type: true },
        });

        return NextResponse.json({ appointment: created });
      }

      const updated = await prisma.appointment.update({
        where: { id: params.id },
        data: {
          date: targetDate,
          startTime: targetStart,
          endTime: targetEnd,
          durationMinutes: targetDuration,
          doctorId: targetDoctorId,
          roomId: targetRoomId,
          typeId: typeId !== undefined ? typeId || null : existing.typeId,
          typeName: resolvedTypeName !== undefined ? resolvedTypeName : existing.typeName,
          status: status || existing.status,
          notes: notes !== undefined ? notes : existing.notes,
          updatedBy: user?.fullName || 'เจ้าหน้าที่เคาน์เตอร์',
        },
        include: { patient: true, doctor: true, room: true, type: true },
      });

      if (existing.visit) {
        await prisma.visit.update({
          where: { id: existing.visit.id },
          data: {
            doctorId: targetDoctorId,
            roomId: targetRoomId,
            visitDate: targetDate,
          },
        });
      }

      return NextResponse.json({ success: true, appointment: updated });
    }

    // 2. Status update (Confirm, Cancel, No-Show)
    const updateData: any = {
      updatedBy: user?.fullName || 'เจ้าหน้าที่เคาน์เตอร์',
    };

    if (status) {
      updateData.status = status;
      if (status === 'CANCELLED' && cancelReason) {
        updateData.cancelReason = cancelReason;
      }
    }

    if (notes !== undefined) {
      updateData.notes = notes;
    }
    if (typeId !== undefined) {
      updateData.typeId = typeId || null;
      updateData.typeName = resolvedTypeName ?? null;
    }

    const updated = await prisma.appointment.update({
      where: { id: params.id },
      data: updateData,
      include: { patient: true, doctor: true, room: true, type: true },
    });

    return NextResponse.json({ success: true, appointment: updated });
  } catch (error: any) {
    console.error('Update appointment error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update' }, { status: 500 });
  }
}
