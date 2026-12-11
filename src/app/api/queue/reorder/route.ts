import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { visitId, targetVisitId } = body;

    if (!visitId || !targetVisitId || visitId === targetVisitId) {
      return NextResponse.json(
        { error: 'ข้อมูลคิวไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const [visitA, visitB] = await Promise.all([
      prisma.visit.findUnique({ where: { id: visitId } }),
      prisma.visit.findUnique({ where: { id: targetVisitId } }),
    ]);

    if (!visitA || !visitB) {
      return NextResponse.json(
        { error: 'ไม่พบข้อมูลคิวที่ต้องการสลับ' },
        { status: 404 }
      );
    }

    if (visitA.visitDate !== visitB.visitDate) {
      return NextResponse.json(
        { error: 'ไม่สามารถสลับคิวต่างวันได้' },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.visit.update({
        where: { id: visitA.id },
        data: { queueNumber: visitB.queueNumber },
      }),
      prisma.visit.update({
        where: { id: visitB.id },
        data: { queueNumber: visitA.queueNumber },
      }),
    ]);

    return NextResponse.json({
      success: true,
      swapped: [
        { id: visitA.id, queueNumber: visitB.queueNumber },
        { id: visitB.id, queueNumber: visitA.queueNumber },
      ],
    });
  } catch (error: any) {
    console.error('Reorder queue error:', error);
    return NextResponse.json(
      { error: error.message || 'ไม่สามารถเลื่อนลำดับคิวได้' },
      { status: 500 }
    );
  }
}
