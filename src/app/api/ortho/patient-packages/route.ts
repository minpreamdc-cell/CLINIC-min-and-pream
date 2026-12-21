import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const patientId = searchParams.get('patientId');
    const where: any = {};
    if (patientId) where.patientId = patientId;

    const packages = await prisma.patientOrthoPackage.findMany({
      where,
      include: {
        patient: true,
        package: true,
        installments: {
          orderBy: { installmentNo: 'asc' },
        },
        adjustmentLogs: {
          orderBy: { date: 'desc' },
        },
      },
      orderBy: { startedDate: 'desc' },
    });

    return NextResponse.json({ patientPackages: packages });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch patient ortho packages' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const {
      action,
      patientId,
      packageId,
      notes,
      patientOrthoPackageId,
      upperArchWire,
      lowerArchWire,
      elasticNotes,
      procedureNotes,
      nextVisitTarget,
      customName,
      customTotalAmount,
      customDownPayment,
      customInstallmentCount,
      customInstallmentAmount,
    } = body;

    // 1. Record Adjustment Log
    if (action === 'ADJUSTMENT_LOG') {
      if (!patientOrthoPackageId) {
        return NextResponse.json({ error: 'patientOrthoPackageId is required' }, { status: 400 });
      }

      const log = await prisma.orthoAdjustmentLog.create({
        data: {
          patientOrthoPackageId,
          upperArchWire: upperArchWire || null,
          lowerArchWire: lowerArchWire || null,
          elasticNotes: elasticNotes || null,
          procedureNotes: procedureNotes || 'ปรับเครื่องมือจัดฟันประจำเดือน',
          doctorId: user?.doctorId || null,
          nextVisitTarget: nextVisitTarget || null,
        },
      });

      return NextResponse.json({ success: true, log });
    }

    // 1.5 Cancel active patient package
    if (action === 'CANCEL_PACKAGE') {
      if (!patientOrthoPackageId) {
        return NextResponse.json({ error: 'patientOrthoPackageId is required' }, { status: 400 });
      }
      const cancelled = await prisma.patientOrthoPackage.update({
        where: { id: patientOrthoPackageId },
        data: { status: 'CANCELLED' },
      });
      return NextResponse.json({ success: true, patientPackage: cancelled });
    }

    // 2. Assign package to patient (from template or custom package)
    if (!patientId) {
      return NextResponse.json({ error: 'patientId is required' }, { status: 400 });
    }

    let masterPkg: any = null;
    if (packageId) {
      masterPkg = await prisma.orthoPackage.findUnique({ where: { id: packageId } });
      if (!masterPkg) {
        return NextResponse.json({ error: 'ไม่พบแพ็กเกจจัดฟัน' }, { status: 404 });
      }
    } else if (!customName || !customTotalAmount) {
      return NextResponse.json(
        { error: 'กรุณาเลือกแพ็กเกจหรือระบุชื่อและราคาแพ็กเกจเฉพาะบุคคล' },
        { status: 400 }
      );
    }

    const finalName = customName?.trim() || masterPkg.name;
    const finalTotal =
      customTotalAmount !== undefined && customTotalAmount !== ''
        ? Number(customTotalAmount)
        : masterPkg.totalAmount;
    const finalDownPayment =
      customDownPayment !== undefined && customDownPayment !== ''
        ? Number(customDownPayment)
        : masterPkg?.downPayment ?? 0;
    const finalInstallmentCount =
      customInstallmentCount !== undefined && customInstallmentCount !== ''
        ? Math.max(1, Number(customInstallmentCount))
        : masterPkg?.installmentCount ?? 12;
    const finalInstallmentAmount =
      customInstallmentAmount !== undefined && customInstallmentAmount !== ''
        ? Number(customInstallmentAmount)
        : masterPkg?.installmentAmount ??
          Math.max(0, Math.round((finalTotal - finalDownPayment) / finalInstallmentCount));

    const result = await prisma.$transaction(async (tx) => {
      let resolvedPackageId = masterPkg?.id;
      if (!resolvedPackageId) {
        const customMaster = await tx.orthoPackage.create({
          data: {
            name: finalName,
            totalAmount: finalTotal,
            downPayment: finalDownPayment,
            installmentCount: finalInstallmentCount,
            installmentAmount: finalInstallmentAmount,
            description: 'แพ็กเกจเฉพาะบุคคล',
            isActive: false,
          },
        });
        resolvedPackageId = customMaster.id;
      }

      // Create snapshot package
      const patientPkg = await tx.patientOrthoPackage.create({
        data: {
          patientId,
          packageId: resolvedPackageId,
          packageName: finalName,
          totalAmount: finalTotal,
          downPayment: finalDownPayment,
          paidAmount: 0,
          balanceDue: finalTotal,
          status: 'ACTIVE',
          notes: notes || null,
        },
      });

      // Generate planned installment entries
      for (let i = 1; i <= finalInstallmentCount; i++) {
        await tx.orthoInstallment.create({
          data: {
            patientOrthoPackageId: patientPkg.id,
            installmentNo: i,
            plannedAmount: finalInstallmentAmount,
            paidAmount: 0,
            status: 'PENDING',
          },
        });
      }

      return patientPkg;
    });

    return NextResponse.json({ success: true, patientPackage: result });
  } catch (error: any) {
    console.error('Assign ortho package error:', error);
    return NextResponse.json({ error: error.message || 'Failed' }, { status: 500 });
  }
}
