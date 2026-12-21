import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export interface LabCatalogItem {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  labVendor: string;
  dfDeductType: 'PERCENT' | 'FIXED';
  dfDeductValue: number;
  createdAt: string;
}

const DEFAULT_LAB_ITEMS: LabCatalogItem[] = [
  { id: 'def-crown', code: 'CROWN', nameTh: 'ครอบฟัน', nameEn: 'Crown', labVendor: 'แลปมาตรฐานคลินิก', dfDeductType: 'PERCENT', dfDeductValue: 50, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'def-bridge', code: 'BRIDGE', nameTh: 'สะพานฟัน', nameEn: 'Bridge', labVendor: 'แลปมาตรฐานคลินิก', dfDeductType: 'PERCENT', dfDeductValue: 50, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'def-denture', code: 'DENTURE', nameTh: 'ฟันปลอม', nameEn: 'Denture', labVendor: 'แลปมาตรฐานคลินิก', dfDeductType: 'PERCENT', dfDeductValue: 50, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'def-retainer', code: 'RETAINER', nameTh: 'รีเทนเนอร์', nameEn: 'Retainer', labVendor: 'แลปมาตรฐานคลินิก', dfDeductType: 'PERCENT', dfDeductValue: 50, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'def-aligner', code: 'ALIGNER', nameTh: 'แผ่นจัดฟันใส', nameEn: 'Aligner', labVendor: 'แลปมาตรฐานคลินิก', dfDeductType: 'PERCENT', dfDeductValue: 50, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'def-ng', code: 'NIGHT_GUARD', nameTh: 'เฝือกสบฟัน', nameEn: 'Night Guard', labVendor: 'แลปมาตรฐานคลินิก', dfDeductType: 'PERCENT', dfDeductValue: 50, createdAt: '2026-01-01T00:00:00.000Z' },
];

const DEFAULT_VENDORS = ['แลปมาตรฐานคลินิก', 'บริษัท ไทยเดนทัลแลป จำกัด'];

const CATALOG_KEY = 'lab_catalog_items';
const VENDORS_KEY = 'lab_vendors_list';

async function loadCatalog(): Promise<LabCatalogItem[]> {
  try {
    const s = await prisma.clinicSetting.findUnique({ where: { id: CATALOG_KEY } });
    if (s?.clinicNameEn) {
      const parsed = JSON.parse(s.clinicNameEn);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_LAB_ITEMS;
}

async function saveCatalog(items: LabCatalogItem[]) {
  await prisma.clinicSetting.upsert({
    where: { id: CATALOG_KEY },
    create: {
      id: CATALOG_KEY,
      clinicNameTh: 'ลิสต์งานแลป',
      clinicNameEn: JSON.stringify(items),
    },
    update: {
      clinicNameTh: 'ลิสต์งานแลป',
      clinicNameEn: JSON.stringify(items),
    },
  });
}

async function loadVendors(): Promise<string[]> {
  try {
    const s = await prisma.clinicSetting.findUnique({ where: { id: VENDORS_KEY } });
    if (s?.clinicNameEn) {
      const parsed = JSON.parse(s.clinicNameEn);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_VENDORS;
}

async function saveVendors(vendors: string[]) {
  await prisma.clinicSetting.upsert({
    where: { id: VENDORS_KEY },
    create: {
      id: VENDORS_KEY,
      clinicNameTh: 'รายชื่อบริษัทแลป',
      clinicNameEn: JSON.stringify(vendors),
    },
    update: {
      clinicNameTh: 'รายชื่อบริษัทแลป',
      clinicNameEn: JSON.stringify(vendors),
    },
  });
}

export async function GET() {
  try {
    const [items, vendors] = await Promise.all([loadCatalog(), loadVendors()]);
    return NextResponse.json({ items, vendors });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถโหลดลิสต์งานแลปได้' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Quick add vendor action
    if (body?.action === 'ADD_VENDOR') {
      const vendorName = String(body?.vendorName || '').trim();
      if (!vendorName) {
        return NextResponse.json({ error: 'กรุณาระบุชื่อบริษัทแลป' }, { status: 400 });
      }
      const vendors = await loadVendors();
      if (!vendors.includes(vendorName)) {
        vendors.push(vendorName);
        await saveVendors(vendors);
      }
      return NextResponse.json({ success: true, vendors });
    }

    const nameTh = String(body?.nameTh || '').trim();
    if (!nameTh) {
      return NextResponse.json({ error: 'กรุณาระบุชื่อรายการแลป (ไทย)' }, { status: 400 });
    }
    const items = await loadCatalog();
    const vendors = await loadVendors();
    const labVendor = String(body?.labVendor || vendors[0] || 'แลปมาตรฐานคลินิก').trim();
    if (labVendor && !vendors.includes(labVendor)) {
      vendors.push(labVendor);
      await saveVendors(vendors);
    }

    const newItem: LabCatalogItem = {
      id: `lab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: String(body?.code || `LAB${items.length + 1}`).trim().toUpperCase(),
      nameTh,
      nameEn: String(body?.nameEn || '').trim(),
      labVendor,
      dfDeductType: body?.dfDeductType === 'FIXED' ? 'FIXED' : 'PERCENT',
      dfDeductValue: Math.max(0, Number(body?.dfDeductValue ?? 50)),
      createdAt: new Date().toISOString(),
    };

    const next = [newItem, ...items];
    await saveCatalog(next);
    return NextResponse.json({ success: true, item: newItem, items: next, vendors }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถเพิ่มรายการแลปได้' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'ไม่พบรหัสรายการ' }, { status: 400 });
    }
    const items = await loadCatalog();
    const idx = items.findIndex((x) => x.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: 'ไม่พบรายการแลปที่ต้องการแก้ไข' }, { status: 404 });
    }
    const vendors = await loadVendors();
    const labVendor =
      body?.labVendor !== undefined ? String(body.labVendor).trim() : items[idx].labVendor;
    if (labVendor && !vendors.includes(labVendor)) {
      vendors.push(labVendor);
      await saveVendors(vendors);
    }

    items[idx] = {
      ...items[idx],
      code: body?.code !== undefined ? String(body.code).trim().toUpperCase() : items[idx].code,
      nameTh: body?.nameTh !== undefined ? String(body.nameTh).trim() : items[idx].nameTh,
      nameEn: body?.nameEn !== undefined ? String(body.nameEn).trim() : items[idx].nameEn,
      labVendor,
      dfDeductType: body?.dfDeductType === 'FIXED' ? 'FIXED' : body?.dfDeductType === 'PERCENT' ? 'PERCENT' : items[idx].dfDeductType,
      dfDeductValue:
        body?.dfDeductValue !== undefined
          ? Math.max(0, Number(body.dfDeductValue) || 0)
          : items[idx].dfDeductValue,
    };

    await saveCatalog(items);
    return NextResponse.json({ success: true, item: items[idx], items, vendors });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถแก้ไขรายการแลปได้' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ error: 'ไม่พบรหัสรายการ' }, { status: 400 });
    }
    const items = await loadCatalog();
    const next = items.filter((x) => x.id !== id);
    await saveCatalog(next);
    return NextResponse.json({ success: true, items: next });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถลบรายการแลปได้' },
      { status: 500 }
    );
  }
}
