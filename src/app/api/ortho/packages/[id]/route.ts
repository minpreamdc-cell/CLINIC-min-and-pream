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

    const cleanItems = Array.isArray(body?.items)
      ? body.items
          .map((it: any) => ({
            nameTh: typeof it?.nameTh === 'string' ? it.nameTh.trim() : '',
            nameEn: typeof it?.nameEn === 'string' ? it.nameEn.trim() : '',
            price: Math.max(0, Number(it?.price) || 0),
          }))
          .filter((it: any) => it.nameTh.length > 0)
      : undefined;

    const resolvedPaymentType: 'INSTALLMENT' | 'ONE_TIME' | undefined =
      body?.paymentType === 'ONE_TIME'
        ? 'ONE_TIME'
        : body?.paymentType === 'INSTALLMENT'
        ? 'INSTALLMENT'
        : undefined;

    const data: Record<string, any> = {};
    if (typeof body?.name === 'string' && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (body?.description !== undefined) {
      data.description = typeof body.description === 'string' ? body.description.trim() || null : null;
    }
    if (cleanItems && cleanItems.length > 0) {
      data.totalAmount = cleanItems.reduce((sum: number, it: any) => sum + it.price, 0);
    } else if (body?.totalAmount !== undefined && !Number.isNaN(Number(body.totalAmount))) {
      data.totalAmount = Math.max(0, Number(body.totalAmount));
    }

    if (resolvedPaymentType === 'ONE_TIME') {
      const totalForOneTime = data.totalAmount ?? Number(body?.totalAmount || 0);
      data.downPayment = totalForOneTime;
      data.installmentCount = 1;
      data.installmentAmount = 0;
    } else {
      if (body?.downPayment !== undefined && !Number.isNaN(Number(body.downPayment))) {
        data.downPayment = Math.max(0, Number(body.downPayment));
      }
      if (body?.installmentCount !== undefined && !Number.isNaN(Number(body.installmentCount))) {
        data.installmentCount = Math.max(1, Number(body.installmentCount));
      }
      if (body?.installmentAmount !== undefined && !Number.isNaN(Number(body.installmentAmount))) {
        data.installmentAmount = Math.max(0, Number(body.installmentAmount));
      }
    }

    if (typeof body?.isActive === 'boolean') {
      data.isActive = body.isActive;
    }

    const updated = await prisma.orthoPackage.update({
      where: { id },
      data,
    });

    if (
      body?.defaultDfPercent !== undefined ||
      body?.doctorDfOverrides !== undefined ||
      resolvedPaymentType !== undefined ||
      cleanItems !== undefined
    ) {
      // Load existing config to preserve untouched fields
      let existingCfg: any = {};
      try {
        const s = await prisma.clinicSetting.findUnique({ where: { id: `ortho_df_${id}` } });
        if (s?.clinicNameEn) existingCfg = JSON.parse(s.clinicNameEn);
      } catch {}

      const cleanOverrides: Record<string, number> = {};
      if (body?.doctorDfOverrides && typeof body.doctorDfOverrides === 'object') {
        for (const [k, v] of Object.entries(body.doctorDfOverrides)) {
          const num = Number(v);
          if (!Number.isNaN(num) && num >= 0) {
            cleanOverrides[k] = num;
          }
        }
      }

      const dfConfig = {
        defaultDfPercent:
          body?.defaultDfPercent !== undefined && !Number.isNaN(Number(body.defaultDfPercent))
            ? Math.max(0, Number(body.defaultDfPercent))
            : existingCfg.defaultDfPercent ?? 50,
        doctorDfOverrides:
          body?.doctorDfOverrides !== undefined
            ? cleanOverrides
            : existingCfg.doctorDfOverrides || {},
        paymentType: resolvedPaymentType ?? existingCfg.paymentType ?? 'INSTALLMENT',
        items: cleanItems !== undefined ? cleanItems : existingCfg.items || [],
      };

      await prisma.clinicSetting.upsert({
        where: { id: `ortho_df_${id}` },
        create: {
          id: `ortho_df_${id}`,
          clinicNameTh: `DF แพ็คเกจจัดฟัน ${updated.name}`,
          clinicNameEn: JSON.stringify(dfConfig),
        },
        update: {
          clinicNameTh: `DF แพ็คเกจจัดฟัน ${updated.name}`,
          clinicNameEn: JSON.stringify(dfConfig),
        },
      });
    }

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
      await prisma.orthoPackage.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({ success: true, deactivated: true });
    }

    await prisma.orthoPackage.delete({ where: { id } });
    try {
      await prisma.clinicSetting.delete({ where: { id: `ortho_df_${id}` } });
    } catch {}
    return NextResponse.json({ success: true, deleted: true });
  } catch (error: any) {
    console.error('Delete ortho package error:', error);
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถลบแพ็คเกจจัดฟันได้' },
      { status: 500 }
    );
  }
}
