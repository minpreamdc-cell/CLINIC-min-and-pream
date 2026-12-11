import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const prescriptions = await prisma.prescriptionItem.findMany({
      where: { visitId: params.id },
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json({ prescriptions });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch prescriptions' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const {
      drugName,
      inventoryItemId,
      quantity = 1,
      unit = 'เม็ด',
      dosageInstructions,
      notes,
    } = body;

    const visit = await prisma.visit.findUnique({
      where: { id: params.id },
    });

    if (!visit) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลการมารักษา' }, { status: 404 });
    }

    if (!drugName || !dosageInstructions) {
      return NextResponse.json({ error: 'กรุณาระบุชื่อยาและวิธีใช้' }, { status: 400 });
    }

    const numericQty = Math.max(1, Number(quantity) || 1);

    // Find matching drug in InventoryItem
    let invItem = null;
    if (inventoryItemId) {
      invItem = await prisma.inventoryItem.findUnique({ where: { id: inventoryItemId } });
    } else {
      const allDrugs = await prisma.inventoryItem.findMany({
        where: { isActive: true, category: 'DRUG' },
      });
      const lower = String(drugName).trim().toLowerCase();
      invItem =
        allDrugs.find((d) => d.name.toLowerCase() === lower) ||
        allDrugs.find(
          (d) =>
            lower.includes(d.name.toLowerCase()) ||
            d.name.toLowerCase().includes(lower)
        ) ||
        null;
    }

    // Calculate stock deduction quantity (e.g., if prescribed in tablets 'เม็ด' and stock unit is 'แผง (10 เม็ด)')
    let deductQty = numericQty;
    if (invItem && unit === 'เม็ด' && invItem.unit.includes('10 เม็ด')) {
      deductQty = Math.max(1, Math.ceil(numericQty / 10));
    }

    if (invItem && invItem.currentStock < deductQty) {
      return NextResponse.json(
        {
          error: `สต๊อกยา "${invItem.name}" ไม่เพียงพอ (คงเหลือ ${invItem.currentStock} ${invItem.unit}, ต้องการ ${deductQty})`,
        },
        { status: 400 }
      );
    }

    const unitPrice = invItem?.salePrice || 0;
    const totalPrice = unitPrice * deductQty;

    const result = await prisma.$transaction(async (tx) => {
      let treatmentItemId: string | null = null;

      if (invItem) {
        const updatedItem = await tx.inventoryItem.update({
          where: { id: invItem.id },
          data: { currentStock: { decrement: deductQty } },
        });

        await tx.inventoryMovement.create({
          data: {
            itemId: invItem.id,
            movementType: 'DISPENSE',
            qty: -deductQty,
            balanceAfter: updatedItem.currentStock,
            referenceType: 'VISIT',
            referenceId: visit.id,
            reason: `จ่ายยาให้คนไข้: ${drugName} (${numericQty} ${unit})`,
            performedBy: user?.fullName || 'ทันตแพทย์',
          },
        });

        if (totalPrice > 0) {
          const tItem = await tx.treatmentItem.create({
            data: {
              visitId: visit.id,
              patientId: visit.patientId,
              doctorId: visit.doctorId,
              procedureCode: invItem.code,
              procedureName: `ค่ายา: ${drugName} (${numericQty} ${unit})`,
              category: 'MEDICATION',
              qty: deductQty,
              unitPrice,
              discountAmount: 0,
              netAmount: totalPrice,
              dfType: 'PERCENT',
              dfRate: 0,
              dfCalculated: 0,
              labCostDeducted: 0,
              dfFinal: 0,
              stockDeducted: true,
              status: 'PENDING',
            },
          });
          treatmentItemId = tItem.id;
        }
      }

      const prescription = await tx.prescriptionItem.create({
        data: {
          visitId: visit.id,
          patientId: visit.patientId,
          drugName,
          inventoryItemId: invItem?.id || null,
          quantity: numericQty,
          unit,
          unitPrice,
          totalPrice,
          stockDeducted: Boolean(invItem),
          treatmentItemId,
          dosageInstructions,
          notes: notes || null,
          printedLabelAt: new Date(),
        },
      });

      return prescription;
    });

    return NextResponse.json({
      success: true,
      prescription: result,
      lowStockWarning:
        invItem && invItem.currentStock - deductQty <= invItem.minStockAlert
          ? `แจ้งเตือน: ยา ${invItem.name} เหลือใกล้หมดสต๊อก (${invItem.currentStock - deductQty} ${invItem.unit})`
          : null,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to order prescription' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get('itemId');

    if (!itemId) {
      return NextResponse.json({ error: 'กรุณาระบุรายการยาที่ต้องการลบ' }, { status: 400 });
    }

    const pi = await prisma.prescriptionItem.findUnique({ where: { id: itemId } });
    if (!pi || pi.visitId !== params.id) {
      return NextResponse.json({ error: 'ไม่พบรายการยานี้' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      if (pi.stockDeducted && pi.inventoryItemId) {
        const invItem = await tx.inventoryItem.findUnique({
          where: { id: pi.inventoryItemId },
        });
        if (invItem) {
          let restoreQty = pi.quantity;
          if (pi.unit === 'เม็ด' && invItem.unit.includes('10 เม็ด')) {
            restoreQty = Math.max(1, Math.ceil(pi.quantity / 10));
          }
          const updatedItem = await tx.inventoryItem.update({
            where: { id: invItem.id },
            data: { currentStock: { increment: restoreQty } },
          });
          await tx.inventoryMovement.create({
            data: {
              itemId: invItem.id,
              movementType: 'ADJUST_IN',
              qty: restoreQty,
              balanceAfter: updatedItem.currentStock,
              referenceType: 'VISIT',
              referenceId: params.id,
              reason: `คืนสต็อกจากการยกเลิกรายการยา: ${pi.drugName}`,
              performedBy: user?.fullName || 'ระบบอัตโนมัติ',
            },
          });
        }
      }

      if (pi.treatmentItemId) {
        await tx.treatmentItem.deleteMany({
          where: { id: pi.treatmentItemId },
        });
      }

      await tx.prescriptionItem.delete({ where: { id: pi.id } });
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'ไม่สามารถลบรายการยาได้' },
      { status: 500 }
    );
  }
}
