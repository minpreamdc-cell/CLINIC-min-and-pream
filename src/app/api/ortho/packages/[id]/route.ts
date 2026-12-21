import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const data: Record<string, any> = {};
    if (typeof body?.name === 'string' && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (body?.description !== undefined) {
      data.description = typeof body.description === 'string' ? body.description.trim() || null : null;
    }
    if (body?.totalAmount !== undefined && !Number.isNaN(Number(body.totalAmount))) {
      data.totalAmount = Math.max(0, Number(body.totalAmount));
    }
    if (body?.downPayment !== undefined && !Number.isNaN(Number(body.downPayment))) {
      data.downPayment = Math.max(0, Number(body.downPayment));
    }
    if (body?.installmentCount !== undefined && !Number.isNaN(Number(body.installmentCount))) {
      data.installmentCount = Math.max(1, Number(body.installmentCount));
    }
    if (body?.installmentAmount !== undefined && !Number.isNaN(Number(body.installmentAmount))) {
      data.installmentAmount = Math.max(0, Number(body.installmentAmount));
    }
    if (typeof body?.isActive === 'boolean') {
      data.isActive = body.isActive;
    }

    const updated = await prisma.orthoPackage.update({
      where: { id },
      data,
    });

    return NextResponse.json({ success: true, package: updated });
  } catch (error: any) {
    console.error('Update ortho package error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถแก้ไขแพ็คเกจจัดฟันได้' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const usedCount = await prisma.patientOrthoPackage.count({
      where: { orthoPackageId: id },
    });

    if (usedCount > 0) {
      // Soft-delete if any patient is already enrolled in this package
      await prisma.orthoPackage.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({ success: true, deactivated: true });
    }

    await prisma.orthoPackage.delete({ where: { id } });
    return NextResponse.json({ success: true, deleted: true });
  } catch (error: any) {
    console.error('Delete ortho package error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถลบแพ็คเกจจัดฟันได้' },
      { status: 500 }
    );
  }
}
