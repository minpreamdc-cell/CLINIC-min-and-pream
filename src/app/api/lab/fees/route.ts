import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export interface LabFeeRecord {
  id: string;
  recordedAt: string; // ISO date
  receivedDate: string; // YYYY-MM-DD
  dfCalcDate: string; // YYYY-MM-DD
  sameDayAsReceived: boolean;
  invoiceNo: string;
  patientId: string;
  patientName: string;
  patientDn: string;
  doctorId: string;
  doctorName: string;
  labItemCode: string;
  labItemName: string;
  labVendor: string;
  price: number;
  dfDeductType: 'PERCENT' | 'FIXED';
  dfDeductValue: number;
  doctorDeductAmount: number;
  clinicDeductAmount: number;
}

const FEES_KEY = 'lab_fees_records';

async function loadFees(): Promise<LabFeeRecord[]> {
  try {
    const s = await prisma.clinicSetting.findUnique({ where: { id: FEES_KEY } });
    if (s?.clinicNameEn) {
      const parsed = JSON.parse(s.clinicNameEn);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

async function saveFees(records: LabFeeRecord[]) {
  await prisma.clinicSetting.upsert({
    where: { id: FEES_KEY },
    create: {
      id: FEES_KEY,
      clinicNameTh: 'จัดการค่าแลป',
      clinicNameEn: JSON.stringify(records),
    },
    update: {
      clinicNameTh: 'จัดการค่าแลป',
      clinicNameEn: JSON.stringify(records),
    },
  });
}

function calcSplits(price: number, dfDeductType: 'PERCENT' | 'FIXED', dfDeductValue: number) {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeVal = Math.max(0, Number(dfDeductValue) || 0);
  const rawDoc =
    dfDeductType === 'FIXED' ? safeVal : (safePrice * Math.min(100, safeVal)) / 100;
  const doctorDeductAmount = Math.min(safePrice, Math.round(rawDoc * 100) / 100);
  const clinicDeductAmount = Math.max(0, Math.round((safePrice - doctorDeductAmount) * 100) / 100);
  return { doctorDeductAmount, clinicDeductAmount };
}

export async function GET() {
  try {
    const records = await loadFees();
    return NextResponse.json({ records });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถโหลดรายการค่าแลปได้' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const price = Math.max(0, Number(body?.price) || 0);
    const dfDeductType: 'PERCENT' | 'FIXED' =
      body?.dfDeductType === 'FIXED' ? 'FIXED' : 'PERCENT';
    const dfDeductValue = Math.max(0, Number(body?.dfDeductValue) || 0);
    const { doctorDeductAmount, clinicDeductAmount } = calcSplits(
      price,
      dfDeductType,
      dfDeductValue
    );

    const todayStr = new Date().toLocaleDateString('en-CA');
    const receivedDate = String(body?.receivedDate || todayStr);
    const sameDayAsReceived = Boolean(body?.sameDayAsReceived ?? true);
    const dfCalcDate = sameDayAsReceived
      ? receivedDate
      : String(body?.dfCalcDate || receivedDate);

    const record: LabFeeRecord = {
      id: `lf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordedAt: new Date().toISOString(),
      receivedDate,
      dfCalcDate,
      sameDayAsReceived,
      invoiceNo: String(body?.invoiceNo || '').trim(),
      patientId: String(body?.patientId || '').trim(),
      patientName: String(body?.patientName || '').trim(),
      patientDn: String(body?.patientDn || '').trim(),
      doctorId: String(body?.doctorId || '').trim(),
      doctorName: String(body?.doctorName || '').trim(),
      labItemCode: String(body?.labItemCode || '').trim(),
      labItemName: String(body?.labItemName || '').trim(),
      labVendor: String(body?.labVendor || '').trim(),
      price,
      dfDeductType,
      dfDeductValue,
      doctorDeductAmount,
      clinicDeductAmount,
    };

    if (!record.patientName || !record.doctorName || !record.labItemName) {
      return NextResponse.json(
        { error: 'กรุณาระบุคนไข้ แพทย์ และชื่อรายการแลปให้ครบถ้วน' },
        { status: 400 }
      );
    }

    const records = await loadFees();
    const next = [record, ...records];
    await saveFees(next);
    return NextResponse.json({ success: true, record, records: next }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถบันทึกค่าแลปได้' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    if (!id) return NextResponse.json({ error: 'ไม่พบรหัสรายการ' }, { status: 400 });

    const records = await loadFees();
    const idx = records.findIndex((r) => r.id === id);
    if (idx === -1) return NextResponse.json({ error: 'ไม่พบรายการค่าแลป' }, { status: 404 });

    const price = body?.price !== undefined ? Math.max(0, Number(body.price) || 0) : records[idx].price;
    const dfDeductType: 'PERCENT' | 'FIXED' =
      body?.dfDeductType === 'FIXED'
        ? 'FIXED'
        : body?.dfDeductType === 'PERCENT'
        ? 'PERCENT'
        : records[idx].dfDeductType;
    const dfDeductValue =
      body?.dfDeductValue !== undefined
        ? Math.max(0, Number(body.dfDeductValue) || 0)
        : records[idx].dfDeductValue;
    const { doctorDeductAmount, clinicDeductAmount } = calcSplits(
      price,
      dfDeductType,
      dfDeductValue
    );

    const receivedDate = body?.receivedDate || records[idx].receivedDate;
    const sameDayAsReceived =
      body?.sameDayAsReceived !== undefined
        ? Boolean(body.sameDayAsReceived)
        : records[idx].sameDayAsReceived;
    const dfCalcDate = sameDayAsReceived
      ? receivedDate
      : body?.dfCalcDate || records[idx].dfCalcDate;

    records[idx] = {
      ...records[idx],
      receivedDate,
      dfCalcDate,
      sameDayAsReceived,
      invoiceNo: body?.invoiceNo !== undefined ? String(body.invoiceNo).trim() : records[idx].invoiceNo,
      patientId: body?.patientId !== undefined ? String(body.patientId).trim() : records[idx].patientId,
      patientName: body?.patientName !== undefined ? String(body.patientName).trim() : records[idx].patientName,
      patientDn: body?.patientDn !== undefined ? String(body.patientDn).trim() : records[idx].patientDn,
      doctorId: body?.doctorId !== undefined ? String(body.doctorId).trim() : records[idx].doctorId,
      doctorName: body?.doctorName !== undefined ? String(body.doctorName).trim() : records[idx].doctorName,
      labItemCode: body?.labItemCode !== undefined ? String(body.labItemCode).trim() : records[idx].labItemCode,
      labItemName: body?.labItemName !== undefined ? String(body.labItemName).trim() : records[idx].labItemName,
      labVendor: body?.labVendor !== undefined ? String(body.labVendor).trim() : records[idx].labVendor,
      price,
      dfDeductType,
      dfDeductValue,
      doctorDeductAmount,
      clinicDeductAmount,
    };

    await saveFees(records);
    return NextResponse.json({ success: true, record: records[idx], records });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถแก้ไขรายการค่าแลปได้' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id') || '';
    if (!id) return NextResponse.json({ error: 'ไม่พบรหัสรายการ' }, { status: 400 });
    const records = await loadFees();
    const next = records.filter((r) => r.id !== id);
    await saveFees(next);
    return NextResponse.json({ success: true, records: next });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'ไม่สามารถลบรายการค่าแลปได้' },
      { status: 500 }
    );
  }
}
