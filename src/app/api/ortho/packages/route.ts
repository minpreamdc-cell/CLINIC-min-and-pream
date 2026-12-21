import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export interface OrthoPackageLineItem {
  nameTh: string;
  nameEn?: string;
  price: number;
}

export interface OrthoDfConfig {
  defaultDfPercent: number;
  doctorDfOverrides: Record<string, number>;
  paymentType: 'INSTALLMENT' | 'ONE_TIME';
  items: OrthoPackageLineItem[];
}

function parseDfConfig(raw?: string | null): OrthoDfConfig {
  if (!raw) {
    return { defaultDfPercent: 50, doctorDfOverrides: {}, paymentType: 'INSTALLMENT', items: [] };
  }
  try {
    const parsed = JSON.parse(raw);
    const defaultDfPercent =
      typeof parsed?.defaultDfPercent === 'number' && !Number.isNaN(parsed.defaultDfPercent)
        ? parsed.defaultDfPercent
        : 50;
    const doctorDfOverrides: Record<string, number> = {};
    if (parsed?.doctorDfOverrides && typeof parsed.doctorDfOverrides === 'object') {
      for (const [k, v] of Object.entries(parsed.doctorDfOverrides)) {
        const num = Number(v);
        if (!Number.isNaN(num) && num >= 0) {
          doctorDfOverrides[k] = num;
        }
      }
    }
    const paymentType = parsed?.paymentType === 'ONE_TIME' ? 'ONE_TIME' : 'INSTALLMENT';
    const items: OrthoPackageLineItem[] = Array.isArray(parsed?.items)
      ? parsed.items
          .map((it: any) => ({
            nameTh: typeof it?.nameTh === 'string' ? it.nameTh.trim() : '',
            nameEn: typeof it?.nameEn === 'string' ? it.nameEn.trim() : '',
            price: Number(it?.price) || 0,
          }))
          .filter((it: OrthoPackageLineItem) => it.nameTh.length > 0)
      : [];
    return { defaultDfPercent, doctorDfOverrides, paymentType, items };
  } catch {
    return { defaultDfPercent: 50, doctorDfOverrides: {}, paymentType: 'INSTALLMENT', items: [] };
  }
}

export async function GET() {
  try {
    const [packages, settings] = await Promise.all([
      prisma.orthoPackage.findMany({
        where: { isActive: true },
        include: {
          _count: { select: { patientPackages: true } },
        },
        orderBy: { totalAmount: 'asc' },
      }),
      prisma.clinicSetting.findMany(),
    ]);

    const dfMap = new Map<string, OrthoDfConfig>();
    for (const s of settings || []) {
      if (typeof s?.id === 'string' && s.id.startsWith('ortho_df_')) {
        const pkgId = s.id.slice('ortho_df_'.length);
        dfMap.set(pkgId, parseDfConfig(s.clinicNameEn));
      }
    }

    const enriched = packages.map((pkg: any) => {
      const cfg = dfMap.get(pkg.id) || {
        defaultDfPercent: 50,
        doctorDfOverrides: {},
        paymentType: 'INSTALLMENT' as const,
        items: [],
      };
      return {
        ...pkg,
        defaultDfPercent: cfg.defaultDfPercent,
        doctorDfOverrides: cfg.doctorDfOverrides,
        paymentType: cfg.paymentType,
        items: cfg.items,
      };
    });

    return NextResponse.json({ packages: enriched });
  } catch (error) {
    console.error('Fetch ortho packages error:', error);
    return NextResponse.json({ error: 'Failed to fetch ortho packages' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      totalAmount,
      downPayment,
      installmentCount,
      installmentAmount,
      description,
      defaultDfPercent,
      doctorDfOverrides,
      paymentType,
      items,
    } = body;

    const cleanItems: OrthoPackageLineItem[] = Array.isArray(items)
      ? items
          .map((it: any) => ({
            nameTh: typeof it?.nameTh === 'string' ? it.nameTh.trim() : '',
            nameEn: typeof it?.nameEn === 'string' ? it.nameEn.trim() : '',
            price: Math.max(0, Number(it?.price) || 0),
          }))
          .filter((it: OrthoPackageLineItem) => it.nameTh.length > 0)
      : [];

    const itemsTotal = cleanItems.reduce((sum, it) => sum + it.price, 0);
    const resolvedTotal = cleanItems.length > 0 ? itemsTotal : Number(totalAmount || 0);
    const resolvedPaymentType: 'INSTALLMENT' | 'ONE_TIME' =
      paymentType === 'ONE_TIME' ? 'ONE_TIME' : 'INSTALLMENT';

    const newPkg = await prisma.orthoPackage.create({
      data: {
        name,
        totalAmount: resolvedTotal,
        downPayment: resolvedPaymentType === 'ONE_TIME' ? resolvedTotal : Number(downPayment || 0),
        installmentCount:
          resolvedPaymentType === 'ONE_TIME' ? 1 : Math.max(1, Number(installmentCount || 1)),
        installmentAmount:
          resolvedPaymentType === 'ONE_TIME' ? 0 : Number(installmentAmount || 0),
        description: description || null,
        isActive: true,
      },
    });

    const cleanOverrides: Record<string, number> = {};
    if (doctorDfOverrides && typeof doctorDfOverrides === 'object') {
      for (const [k, v] of Object.entries(doctorDfOverrides)) {
        const num = Number(v);
        if (!Number.isNaN(num) && num >= 0) {
          cleanOverrides[k] = num;
        }
      }
    }
    const dfConfig: OrthoDfConfig = {
      defaultDfPercent:
        defaultDfPercent !== undefined && !Number.isNaN(Number(defaultDfPercent))
          ? Math.max(0, Number(defaultDfPercent))
          : 50,
      doctorDfOverrides: cleanOverrides,
      paymentType: resolvedPaymentType,
      items: cleanItems,
    };

    await prisma.clinicSetting.upsert({
      where: { id: `ortho_df_${newPkg.id}` },
      create: {
        id: `ortho_df_${newPkg.id}`,
        clinicNameTh: `DF แพ็คเกจจัดฟัน ${newPkg.name}`,
        clinicNameEn: JSON.stringify(dfConfig),
      },
      update: {
        clinicNameTh: `DF แพ็คเกจจัดฟัน ${newPkg.name}`,
        clinicNameEn: JSON.stringify(dfConfig),
      },
    });

    return NextResponse.json({
      success: true,
      package: {
        ...newPkg,
        defaultDfPercent: dfConfig.defaultDfPercent,
        doctorDfOverrides: dfConfig.doctorDfOverrides,
        paymentType: dfConfig.paymentType,
        items: dfConfig.items,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create package' },
      { status: 500 }
    );
  }
}
