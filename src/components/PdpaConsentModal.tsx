'use client';

import React from 'react';
import { Printer, ShieldCheck, X } from 'lucide-react';

export interface PdpaPatientInfo {
  dn?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  nickname?: string | null;
  idCardNumber?: string | null;
  phone?: string | null;
}

export interface PdpaConsentStatus {
  treatment: boolean;
  lineNotify: boolean;
  clinicalPhoto: boolean;
  consentDate?: string;
}

interface PdpaConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient?: PdpaPatientInfo;
  consentStatus?: PdpaConsentStatus;
}

export function parsePdpaFromNotes(notes?: string | null): PdpaConsentStatus | undefined {
  if (!notes) return undefined;
  const match = notes.match(/PDPA:\s*([^|]+(?:\|[^|]+)*)/);
  if (!match) return undefined;
  const segment = notes.slice(notes.indexOf('PDPA:'));
  const treatment = segment.includes('ยินยอมรักษา=ยินยอม');
  const lineNotify = segment.includes('แจ้งเตือนLINE=ยินยอม');
  const clinicalPhoto = segment.includes('ภาพถ่าย=ยินยอม');
  const dateMatch = segment.match(/วันที่=([^\s|]+)/);
  return {
    treatment,
    lineNotify,
    clinicalPhoto,
    consentDate: dateMatch?.[1],
  };
}

export function PdpaConsentModal({
  isOpen,
  onClose,
  patient,
  consentStatus,
}: PdpaConsentModalProps) {
  if (!isOpen) return null;

  const todayThai = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const fullName = [patient?.firstName, patient?.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden print:shadow-none print:border-none print:max-h-none print:max-w-none print:rounded-none">
        {/* Top bar (hidden when printing) */}
        <div className="no-print px-6 py-4 bg-gradient-to-r from-sky-800 via-teal-800 to-slate-900 text-white flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/10">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                แบบฟอร์มหนังสือให้ความยินยอม PDPA (ฉบับพิมพ์ A4)
              </h3>
              <p className="text-xs text-sky-100/80">
                พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์เอกสาร (A4)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              aria-label="ปิด"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Document Body */}
        <div className="p-6 sm:p-10 overflow-y-auto text-slate-800 text-sm leading-relaxed space-y-5 print:p-4 print:overflow-visible">
          {/* Clinic Header */}
          <div className="border-b-2 border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                คลินิกทันตกรรมหมอมิน หมอพรีม
              </h1>
              <p className="text-xs text-slate-600">
                หนังสือขอความยินยอมเก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคล (PDPA Consent Form)
              </p>
            </div>
            <div className="text-xs text-slate-600 sm:text-right">
              <div>วันที่เอกสาร: {consentStatus?.consentDate || todayThai}</div>
              {patient?.dn && (
                <div className="font-mono font-bold text-slate-900">
                  รหัสคนไข้ (DN): {patient.dn}
                </div>
              )}
            </div>
          </div>

          {/* Patient Info Box */}
          <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs print:bg-white">
            <div>
              <span className="text-slate-500 font-semibold">ชื่อ - นามสกุล: </span>
              <span className="font-bold text-slate-900">
                {fullName || '...............................................................'}
                {patient?.nickname ? ` (${patient.nickname})` : ''}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">เลขบัตรประชาชน / Passport: </span>
              <span className="font-mono font-semibold text-slate-900">
                {patient?.idCardNumber || '....................................................'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">เบอร์โทรศัพท์: </span>
              <span className="font-mono font-semibold text-slate-900">
                {patient?.phone || '........................................'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">รหัสประจำตัวผู้ป่วย (DN): </span>
              <span className="font-mono font-semibold text-slate-900">
                {patient?.dn || '........................................'}
              </span>
            </div>
          </div>

          {/* Intro */}
          <p className="text-xs text-slate-700 leading-relaxed">
            ข้าพเจ้าผู้มีรายนามข้างต้นได้รับทราบและเข้าใจรายละเอียดเกี่ยวกับการเก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคล
            และข้อมูลส่วนบุคคลอ่อนไหว (ข้อมูลสุขภาพ ประวัติการรักษา ประวัติการแพ้ยา ภาพถ่ายรังสี และภาพถ่ายทางทันตกรรม)
            ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ของคลินิกทันตกรรมหมอมิน หมอพรีม เป็นอย่างดีแล้ว
            จึงขอแสดงเจตนาให้ความยินยอมดังต่อไปนี้:
          </p>

          {/* Clauses */}
          <div className="space-y-3 text-xs">
            {/* Clause 1 */}
            <div className="border border-slate-300 rounded-xl p-3.5 space-y-2">
              <div className="font-bold text-slate-900">
                1. ข้อมูลสุขภาพและเวชระเบียนเพื่อการตรวจรักษาทางทันตกรรม (จำเป็นต่อการรักษา)
              </div>
              <p className="text-slate-700 leading-relaxed">
                ยินยอมให้คลินิกเก็บรวบรวม ใช้ และบันทึกข้อมูลส่วนบุคคลและข้อมูลสุขภาพ (เช่น โรคประจำตัว ประวัติการแพ้ยา
                ความดันโลหิต ชีพจร ภาพเอกซเรย์ และแผนการรักษา) เพื่อประโยชน์ในการตรวจวินิจฉัย วางแผนการรักษา
                ออกใบเสร็จรับเงิน/ใบรับรองแพทย์ และปฏิบัติตามกฎหมายวิชาชีพทันตกรรม
              </p>
              <div className="flex items-center gap-6 pt-1 font-semibold text-slate-800">
                <label className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-700 rounded text-[11px] font-bold">
                    {consentStatus?.treatment ? '✓' : ''}
                  </span>
                  <span>ยินยอม</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-700 rounded text-[11px] font-bold">
                    {consentStatus && !consentStatus.treatment ? '✓' : ''}
                  </span>
                  <span>ไม่ยินยอม</span>
                </label>
              </div>
            </div>

            {/* Clause 2 */}
            <div className="border border-slate-300 rounded-xl p-3.5 space-y-2">
              <div className="font-bold text-slate-900">
                2. การแจ้งเตือนนัดหมายและติดต่อสื่อสารผ่าน LINE OA / โทรศัพท์ / SMS
              </div>
              <p className="text-slate-700 leading-relaxed">
                ยินยอมให้คลินิกส่งข้อความแจ้งเตือนวันนัดหมาย แนะนำการดูแลหลังทำหัตถการ
                ติดตามอาการ รวมถึงข่าวสารและสิทธิประโยชน์ทางทันตกรรมผ่านช่องทาง LINE Official Account หรือเบอร์โทรศัพท์ที่ให้ไว้
              </p>
              <div className="flex items-center gap-6 pt-1 font-semibold text-slate-800">
                <label className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-700 rounded text-[11px] font-bold">
                    {consentStatus?.lineNotify ? '✓' : ''}
                  </span>
                  <span>ยินยอม</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-700 rounded text-[11px] font-bold">
                    {consentStatus && !consentStatus.lineNotify ? '✓' : ''}
                  </span>
                  <span>ไม่ยินยอม</span>
                </label>
              </div>
            </div>

            {/* Clause 3 */}
            <div className="border border-slate-300 rounded-xl p-3.5 space-y-2">
              <div className="font-bold text-slate-900">
                3. ภาพถ่ายในช่องปาก / ใบหน้า เพื่อการวิเคราะห์และเปรียบเทียบผลการรักษา (ไม่เปิดเผยตัวตน)
              </div>
              <p className="text-slate-700 leading-relaxed">
                ยินยอมให้คลินิกบันทึกภาพถ่ายในช่องปากหรือใบหน้าเพื่อประกอบการวางแผนรักษา
                และใช้เป็นกรณีศึกษาทางวิชาการหรือสื่อให้ความรู้โดยปกปิดข้อมูลที่สามารถระบุตัวตนของผู้ป่วยได้
              </p>
              <div className="flex items-center gap-6 pt-1 font-semibold text-slate-800">
                <label className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-700 rounded text-[11px] font-bold">
                    {consentStatus?.clinicalPhoto ? '✓' : ''}
                  </span>
                  <span>ยินยอม</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-700 rounded text-[11px] font-bold">
                    {consentStatus && !consentStatus.clinicalPhoto ? '✓' : ''}
                  </span>
                  <span>ไม่ยินยอม</span>
                </label>
              </div>
            </div>
          </div>

          {/* Rights Notice */}
          <p className="text-[11px] text-slate-600 leading-relaxed">
            <strong>หมายเหตุสิทธิของเจ้าของข้อมูล:</strong> ผู้ป่วยมีสิทธิขอเข้าถึง ขอรับสำเนา ขอแก้ไขข้อมูลให้ถูกต้อง
            หรือขอถอนความยินยอมในข้อ 2 และข้อ 3 เมื่อใดก็ได้ โดยแจ้งต่อเจ้าหน้าที่เคาน์เตอร์ของคลินิกทันตกรรมหมอมิน หมอพรีม
            ทั้งนี้การถอนความยินยอมจะไม่ส่งผลกระทบต่อการรักษาที่ได้ดำเนินการไปแล้วก่อนหน้า
          </p>

          {/* Signature Block */}
          <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs">
            <div className="text-center space-y-2">
              <div className="pt-6 border-b border-dotted border-slate-500 w-4/5 mx-auto" />
              <div className="font-semibold text-slate-800">
                ลงชื่อผู้ป่วย / ผู้แทนโดยชอบธรรม
              </div>
              <div className="text-slate-600">
                ( {fullName || '....................................................'} )
              </div>
              <div className="text-slate-500">วันที่ ........ / ........ / ............</div>
            </div>
            <div className="text-center space-y-2">
              <div className="pt-6 border-b border-dotted border-slate-500 w-4/5 mx-auto" />
              <div className="font-semibold text-slate-800">
                ลงชื่อเจ้าหน้าที่ผู้รับเอกสาร / พยาน
              </div>
              <div className="text-slate-600">
                ( .................................................... )
              </div>
              <div className="text-slate-500">วันที่ ........ / ........ / ............</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
