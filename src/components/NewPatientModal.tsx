'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  UserPlus,
  AlertTriangle,
  ShieldAlert,
  HeartPulse,
  PhoneCall,
  MapPin,
  ShieldCheck,
  Megaphone,
  UserCheck,
  CreditCard,
  Camera,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp,
  Upload,
  Clock,
  RotateCcw,
  Printer,
} from 'lucide-react';
import { PdpaConsentModal } from './PdpaConsentModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (patient: any) => void;
  doctors: any[];
}

const MARKETING_CHANNELS = [
  'โฆษณา Facebook',
  'โฆษณา Google',
  'โฆษณา Instagram',
  'โฆษณา TikTok',
  'YouTube',
  'เว็บไซต์คลินิก',
  'แนะนำจากเพื่อน/ครอบครัว',
  'แนะนำจากคุณหมอ',
  'Walk-in (เข้ามาเอง)',
  'สื่อสิ่งพิมพ์/ป้ายคลินิก',
  'งานอีเวนต์/บูธสุขภาพ',
  'อื่นๆ',
];

const RIGHTS_OPTIONS = [
  {
    value: 'จ่ายเอง',
    label: 'ชำระเงินเอง (Self-Pay / ทั่วไป)',
    requiresPolicy: false,
    defaultLimit: '',
  },
  {
    value: 'ประกันสังคม (สปส.)',
    label: 'สิทธิประกันสังคม ม.33 / ม.39 (ทำฟัน 900 บาท/ปี ไม่ต้องสำรองจ่าย)',
    requiresPolicy: true,
    defaultLimit: '900',
  },
  {
    value: 'สปสช. (บัตรทอง)',
    label: 'สิทธิหลักประกันสุขภาพแห่งชาติ (บัตรทอง 30 บาท / สปสช.)',
    requiresPolicy: true,
    defaultLimit: 'ตามเกณฑ์ สปสช.',
  },
  {
    value: 'สิทธิข้าราชการ / กรมบัญชีกลาง',
    label: 'สิทธิสวัสดิการข้าราชการ / กรมบัญชีกลาง / รัฐวิสาหกิจ',
    requiresPolicy: true,
    defaultLimit: 'เบิกตามระเบียบกรมบัญชีกลาง',
  },
  {
    value: 'ประกันสุขภาพเอกชน (AIA / FWD / เมืองไทย / อลิอันซ์ ฯลฯ)',
    label: 'ประกันสุขภาพเอกชน / ประกันกลุ่ม (Group Dental Insurance)',
    requiresPolicy: true,
    defaultLimit: '3000',
  },
  {
    value: 'ประกันคู่สัญญา / สวัสดิการบริษัท',
    label: 'สวัสดิการพนักงานบริษัทคู่สัญญาคลินิก (Corporate Contract)',
    requiresPolicy: true,
    defaultLimit: '5000',
  },
  {
    value: 'สวัสดิการนักเรียน / นักศึกษา',
    label: 'สิทธิสวัสดิการนักเรียน / นักศึกษามหาวิทยาลัย',
    requiresPolicy: false,
    defaultLimit: '',
  },
];

export default function NewPatientModal({ isOpen, onClose, onSuccess, doctors }: Props) {
  const [lang, setLang] = useState<'TH' | 'EN'>('TH');
  const [showMoreInfo, setShowMoreInfo] = useState(true);
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [pulse, setPulse] = useState('');
  const [bpHistory, setBpHistory] = useState<string[]>([]);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [showPdpaPrintModal, setShowPdpaPrintModal] = useState(false);

  useEffect(() => {
    if (restSecondsLeft === null || restSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setRestSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [restSecondsLeft]);

  const sysNum = bpSys ? Number(bpSys) : 0;
  const diaNum = bpDia ? Number(bpDia) : 0;
  const pulseNum = pulse ? Number(pulse) : 0;

  const isHighBp = sysNum >= 140 || diaNum >= 90;
  const isLowBp = (sysNum > 0 && sysNum < 90) || (diaNum > 0 && diaNum < 60);
  const isAbnormalPulse = pulseNum > 0 && (pulseNum < 60 || pulseNum > 100);
  const isAbnormalVital = isHighBp || isLowBp || isAbnormalPulse;

  const vitalWarnings: string[] = [];
  if (isHighBp) vitalWarnings.push(`ความดันสูง (${bpSys || '-'}/${bpDia || '-'} mmHg)`);
  if (isLowBp) vitalWarnings.push(`ความดันต่ำ (${bpSys || '-'}/${bpDia || '-'} mmHg)`);
  if (pulseNum > 100) vitalWarnings.push(`ชีพจรเร็ว (${pulse} bpm)`);
  if (pulseNum > 0 && pulseNum < 60) vitalWarnings.push(`ชีพจรช้า (${pulse} bpm)`);

  const handleRetakeVital = () => {
    const recordParts: string[] = [];
    if (bpSys || bpDia) recordParts.push(`${bpSys || '-'}/${bpDia || '-'} mmHg`);
    if (pulse) recordParts.push(`ชีพจร ${pulse} bpm`);
    if (recordParts.length > 0) {
      setBpHistory((prev) => [...prev, `ครั้งที่ ${prev.length + 1}: ${recordParts.join(' • ')}`]);
    }
    setBpSys('');
    setBpDia('');
    setPulse('');
    setRestSecondsLeft(null);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.8));
        } else {
          setPhotoDataUrl(String(reader.result || ''));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const [formData, setFormData] = useState({
    // 1. Personal Info
    dn: '',
    idType: 'เลขที่บัตรประชาชน',
    idCardNumber: '',
    title: 'คุณ',
    firstNameTh: '',
    lastNameTh: '',
    titleEn: 'Khun',
    firstNameEn: '',
    lastNameEn: '',
    nickname: '',
    gender: 'FEMALE',
    nationality: 'ไทย (Thai)',
    birthDate: '',

    // 2. Emergency Contact
    emergencyContactName: '',
    emergencyRelation: '',
    emergencyPhoneCountry: 'TH +66',
    emergencyContactPhone: '',

    // 3. Medical History (Explicit มี / ไม่มี toggles + details)
    hasChronicDisease: false,
    chronicDiseases: '',
    hasCurrentMedications: false,
    currentMedications: '',
    hasDrugAllergy: false,
    drugAllergies: '',

    // 4. Contact Info
    mobileCountry: 'TH +66',
    phone: '',
    homePhoneCountry: 'TH +66',
    secondaryPhone: '',
    lineId: '',
    email: '',

    // 5. Rights & Treatment
    rights: 'จ่ายเอง',
    insuranceProvider: '',
    policyNumber: '',
    rightsCreditLimit: '',
    hospitalRightBranch: '',
    attendingDoctorId: doctors[0]?.id || '',

    // 6. Address
    addressLine: '',
    subDistrict: '',
    district: '',
    province: 'กรุงเทพมหานคร',
    postalCode: '',
    country: 'ประเทศไทย (Thailand)',

    // 7. Marketing Source
    marketingSource: 'Walk-in (เข้ามาเอง)',

    // 8. Additional Info (Documents, Patient Group, Notes)
    patientGroup: 'คนไข้ทั่วไป (Standard - 0%)',
    consentSigned: true,
    pdpaAccepted: true,
    pdpaLineConsent: true,
    pdpaPhotoConsent: false,
    notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<any[] | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    if (name === 'rights') {
      const found = RIGHTS_OPTIONS.find((r) => r.value === value);
      setFormData({
        ...formData,
        rights: value,
        rightsCreditLimit: found?.defaultLimit || '',
      });
    } else {
      setFormData({ ...formData, [name]: value });
    }
    if (duplicateWarning) setDuplicateWarning(null);
  };

  const handleScanCard = (mode: 'DCB' | 'MOI') => {
    setFormData({
      ...formData,
      idType: 'เลขที่บัตรประชาชน',
      idCardNumber: mode === 'DCB' ? '1-1005-01289-44-2' : '3-1009-00451-82-9',
      title: 'นางสาว',
      firstNameTh: mode === 'DCB' ? 'พิมลพรรณ' : 'กานต์ธิดา',
      lastNameTh: mode === 'DCB' ? 'สิริเวชกุล' : 'รัตนโชติ',
      titleEn: 'Miss',
      firstNameEn: mode === 'DCB' ? 'Pimonphan' : 'Kanthida',
      lastNameEn: mode === 'DCB' ? 'Sirivejkul' : 'Rattanachot',
      nickname: mode === 'DCB' ? 'พิม' : 'กานต์',
      gender: 'FEMALE',
      nationality: 'ไทย (Thai)',
      birthDate: '1995-08-21',
      addressLine: '128/45 ถนนสุขุมวิท 55 (ทองหล่อ)',
      subDistrict: 'คลองตันเหนือ',
      district: 'วัฒนา',
      province: 'กรุงเทพมหานคร',
      postalCode: '10110',
      country: 'ประเทศไทย (Thailand)',
    });
  };

  const selectedRightConfig =
    RIGHTS_OPTIONS.find((r) => r.value === formData.rights) || RIGHTS_OPTIONS[0];

  const submitPatient = async (force: boolean = false) => {
    if (!formData.firstNameTh.trim() || !formData.lastNameTh.trim() || !formData.phone.trim()) {
      setErrorMsg('กรุณากรอก ชื่อจริง, นามสกุล และเบอร์โทรมือถือ (ช่องที่มีเครื่องหมาย *) ให้ครบถ้วน');
      return;
    }

    const cleanPhone = formData.phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 9 || cleanPhone.length > 10) {
      setErrorMsg('รูปแบบเบอร์โทรมือถือไม่ถูกต้อง กรุณากรอกตัวเลข 9-10 หลัก (เช่น 0891234567)');
      return;
    }

    if (!formData.pdpaAccepted) {
      setErrorMsg('กรุณาติ๊กยินยอมการเก็บและใช้ข้อมูลสุขภาพ (PDPA) เพื่อการรักษา ก่อนสร้างประวัติคนไข้');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const combinedAddress = [
      formData.addressLine,
      formData.subDistrict && `ต./แขวง ${formData.subDistrict}`,
      formData.district && `อ./เขต ${formData.district}`,
      formData.province && `จ.${formData.province}`,
      formData.postalCode,
      formData.country,
    ]
      .filter(Boolean)
      .join(' ');

    const bpText =
      bpSys || bpDia || pulse
        ? `สัญญาณชีพแรกรับ: BP ${bpSys || '-'}/${bpDia || '-'} mmHg${pulse ? `, ชีพจร ${pulse} bpm` : ''}${
            bpHistory.length > 0 ? ` (วัดก่อนพัก: ${bpHistory.join(' ; ')})` : ''
          }`
        : bpHistory.length > 0
        ? `สัญญาณชีพ: ${bpHistory.join(' ; ')}`
        : '';

    const combinedNotes = [
      bpText,
      formData.nickname ? `ชื่อเล่น: ${formData.nickname}` : '',
      formData.nationality ? `สัญชาติ: ${formData.nationality}` : '',
      formData.lineId ? `LINE ID: ${formData.lineId}` : '',
      formData.patientGroup ? `กลุ่มผู้ป่วย: ${formData.patientGroup}` : '',
      formData.insuranceProvider ? `บริษัท/หน่วยงานสิทธิ: ${formData.insuranceProvider}` : '',
      formData.policyNumber ? `เลขกรมธรรม์/เลขบัตรสิทธิ: ${formData.policyNumber}` : '',
      formData.rightsCreditLimit ? `วงเงินสิทธิ: ${formData.rightsCreditLimit} บาท` : '',
      formData.hospitalRightBranch ? `รพ.ตามสิทธิ: ${formData.hospitalRightBranch}` : '',
      `PDPA: ยินยอมรักษา=${formData.pdpaAccepted ? 'ยินยอม' : 'ไม่ยินยอม'} | แจ้งเตือนLINE=${formData.pdpaLineConsent ? 'ยินยอม' : 'ไม่ยินยอม'} | ภาพถ่าย=${formData.pdpaPhotoConsent ? 'ยินยอม' : 'ไม่ยินยอม'} | วันที่=${new Date().toISOString().slice(0, 10)}`,
      formData.notes,
    ]
      .filter(Boolean)
      .join(' | ');

    try {
      const res = await fetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dn: formData.dn.trim() || undefined,
          title: formData.title,
          firstNameTh: formData.firstNameTh.trim(),
          lastNameTh: formData.lastNameTh.trim(),
          firstNameEn: formData.firstNameEn.trim() || null,
          lastNameEn: formData.lastNameEn.trim() || null,
          gender: formData.gender,
          birthDate: formData.birthDate || null,
          idCardNumber: formData.idCardNumber.trim() || null,
          phone: cleanPhone,
          secondaryPhone: formData.secondaryPhone.trim() || null,
          email: formData.email.trim() || null,
          address: combinedAddress || null,
          emergencyContactName: formData.emergencyContactName.trim() || null,
          emergencyRelation: formData.emergencyRelation.trim() || null,
          emergencyContactPhone: formData.emergencyContactPhone.trim() || null,
          rights: formData.rights,
          attendingDoctorId: formData.attendingDoctorId || null,
          drugAllergies: formData.hasDrugAllergy
            ? formData.drugAllergies.trim() || 'มีประวัติแพ้ยา (รอซักถามเพิ่มเติม)'
            : 'ไม่มีประวัติแพ้ยา',
          chronicDiseases: formData.hasChronicDisease
            ? formData.chronicDiseases.trim() || 'มีโรคประจำตัว'
            : 'ไม่มีโรคประจำตัว',
          currentMedications: formData.hasCurrentMedications
            ? formData.currentMedications.trim() || 'มีประวัติการใช้ยาประจำ'
            : 'ไม่มี',
          marketingSource: formData.marketingSource,
          notes: combinedNotes || null,
          photoDataUrl: photoDataUrl || null,
          force,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.isWarning && data.duplicates) {
          setDuplicateWarning(data.duplicates);
          return;
        }
        throw new Error(data.error || 'บันทึกข้อมูลคนไข้ใหม่ไม่สำเร็จ');
      }

      onSuccess(data.patient);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-slate-100 rounded-3xl shadow-2xl border border-slate-300/80 w-full max-w-[1260px] overflow-hidden flex flex-col max-h-[96vh]">
        {/* TOP HEADER BAR */}
        <div className="px-6 py-3.5 bg-gradient-to-r from-teal-800 via-sky-800 to-slate-900 text-white flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shadow-inner">
              <UserPlus className="w-5 h-5 text-teal-300" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                {lang === 'TH' ? 'ทะเบียนประวัติข้อมูลคนไข้' : 'Patient Clinical Profile'}
              </h2>
              <span className="px-3 py-0.5 rounded-lg bg-white/15 border border-white/25 text-teal-200 text-xs font-bold">
                DN กำหนดอัตโนมัติ
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* TH / EN Language Toggle */}
            <div className="inline-flex rounded-xl bg-slate-950/40 p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => setLang('TH')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all ${
                  lang === 'TH' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                TH
              </button>
              <button
                type="button"
                onClick={() => setLang('EN')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition-all ${
                  lang === 'EN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-rose-500 text-white flex items-center justify-center transition-colors"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ALERTS & DUPLICATE WARNINGS */}
        {(errorMsg || (duplicateWarning && duplicateWarning.length > 0)) && (
          <div className="px-6 pt-3.5 shrink-0 space-y-2">
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5 shadow-sm">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-bold">{errorMsg}</span>
              </div>
            )}

            {duplicateWarning && duplicateWarning.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>พบรายชื่อหรือเบอร์โทรศัพท์ซ้ำในระบบ:</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {duplicateWarning.map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-0.5 bg-white rounded-lg border border-amber-200 font-bold"
                      >
                        {d.firstNameTh} {d.lastNameTh} ({d.dn}) • โทร {d.phone}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => submitPatient(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm"
                  >
                    ยืนยันสร้างคนไข้ใหม่ต่อ
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuplicateWarning(null)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-800 font-semibold text-xs"
                  >
                    ตรวจสอบอีกครั้ง
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3-COLUMN BENTO GRID FORM */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* =====================================================================
              COLUMN 1: ข้อมูลส่วนตัว & ผู้ติดต่อกรณีฉุกเฉิน (4 Cols)
          ===================================================================== */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* CARD 1.1: ข้อมูลส่วนตัว */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-800">ข้อมูลส่วนตัว</h3>
                    <p className="text-[10px] text-slate-400">ชื่อ บัตรประชาชน วันเกิด สัญชาติ</p>
                  </div>
                </div>
                {/* ปุ่มสแกนบัตร DCB & MOI */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleScanCard('DCB')}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-sky-50 text-sky-700 border border-slate-200 hover:border-sky-300 text-[11px] font-bold flex items-center gap-1 transition-all"
                    title="อ่านบัตรประชาชนผ่านเครื่องอ่าน Smart Card (DCB)"
                  >
                    <CreditCard className="w-3 h-3" />
                    <span>สแกนบัตร</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScanCard('MOI')}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-teal-50 text-teal-700 border border-slate-200 hover:border-teal-300 text-[11px] font-bold flex items-center gap-1 transition-all"
                    title="ดึงข้อมูลทะเบียนราษฎร์ (MOI)"
                  >
                    <CreditCard className="w-3 h-3" />
                    <span>ดึงข้อมูลรัฐ</span>
                  </button>
                </div>
              </div>

              {/* รูปโปรไฟล์ + ประเภทบัตร & เลขบัตร */}
              <div className="flex items-center gap-3">
                <label className="relative w-20 h-20 rounded-2xl bg-slate-100 border border-slate-200 hover:border-sky-400 hover:bg-sky-50/40 flex flex-col items-center justify-center text-slate-400 shrink-0 cursor-pointer transition-all group">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt="รูปถ่ายคนไข้"
                      className="w-full h-full object-cover rounded-2xl"
                    />
                  ) : (
                    <>
                      <UserCheck className="w-8 h-8 text-slate-300 group-hover:text-sky-500 transition-colors" />
                      <span className="text-[9px] font-semibold text-slate-400 mt-0.5">รูปถ่ายคนไข้</span>
                    </>
                  )}
                  <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-sky-600 group-hover:bg-sky-700 text-white flex items-center justify-center shadow">
                    <Camera className="w-3.5 h-3.5" />
                  </span>
                </label>
                <div className="flex-1 space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ประเภทบัตร</label>
                    <select
                      name="idType"
                      value={formData.idType}
                      onChange={handleChange}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="เลขที่บัตรประชาชน">เลขที่บัตรประชาชน (13 หลัก)</option>
                      <option value="หนังสือเดินทาง (Passport)">หนังสือเดินทาง (Passport)</option>
                      <option value="บัตรประจำตัวคนซึ่งไม่มีสัญชาติไทย">บัตรต่างด้าว / อื่นๆ</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">เลขบัตร</label>
                    <input
                      type="text"
                      name="idCardNumber"
                      value={formData.idCardNumber}
                      onChange={handleChange}
                      placeholder="X-XXXX-XXXXX-XX-X"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>
              </div>

              {/* คำนำหน้า - ชื่อ (ไทย) - สกุล (ไทย) */}
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">คำนำหน้า</label>
                  <select
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="คุณ">คุณ</option>
                    <option value="นาย">นาย</option>
                    <option value="นาง">นาง</option>
                    <option value="นางสาว">น.ส.</option>
                    <option value="ด.ช.">ด.ช.</option>
                    <option value="ด.ญ.">ด.ญ.</option>
                    <option value="ทพ.">ทพ.</option>
                  </select>
                </div>
                <div className="col-span-4">
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    ชื่อ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="firstNameTh"
                    value={formData.firstNameTh}
                    onChange={handleChange}
                    placeholder="ชื่อภาษาไทย"
                    className="w-full px-2.5 py-1.5 text-xs border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  />
                </div>
                <div className="col-span-5">
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    สกุล <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="lastNameTh"
                    value={formData.lastNameTh}
                    onChange={handleChange}
                    placeholder="นามสกุลภาษาไทย"
                    className="w-full px-2.5 py-1.5 text-xs border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  />
                </div>
              </div>

              {/* Title - ชื่อ(Eng) - สกุล(Eng) */}
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Title</label>
                  <select
                    name="titleEn"
                    value={formData.titleEn}
                    onChange={handleChange}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Khun">Khun</option>
                    <option value="Mr.">Mr.</option>
                    <option value="Mrs.">Mrs.</option>
                    <option value="Miss">Miss</option>
                    <option value="Master">Master</option>
                  </select>
                </div>
                <div className="col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">ชื่อ (Eng)</label>
                  <input
                    type="text"
                    name="firstNameEn"
                    value={formData.firstNameEn}
                    onChange={handleChange}
                    placeholder="First Name"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">สกุล (Eng)</label>
                  <input
                    type="text"
                    name="lastNameEn"
                    value={formData.lastNameEn}
                    onChange={handleChange}
                    placeholder="Last Name"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {/* ชื่อเล่น - เพศ - สัญชาติ */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ชื่อเล่น</label>
                  <input
                    type="text"
                    name="nickname"
                    value={formData.nickname}
                    onChange={handleChange}
                    placeholder="ชื่อเล่น"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">เพศ</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="FEMALE">หญิง</option>
                    <option value="MALE">ชาย</option>
                    <option value="OTHER">ไม่ระบุ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">สัญชาติ</label>
                  <select
                    name="nationality"
                    value={formData.nationality}
                    onChange={handleChange}
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="ไทย (Thai)">ไทย (Thai)</option>
                    <option value="ต่างชาติ (Expat)">ต่างชาติ (Expat)</option>
                    <option value="CLMV">กัมพูชา/ลาว/เมียนมา</option>
                  </select>
                </div>
              </div>

              {/* วันเกิด - DN(เดิม) */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">วันเกิด</label>
                  <input
                    type="date"
                    name="birthDate"
                    value={formData.birthDate}
                    onChange={handleChange}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">DN (เดิม):</label>
                  <input
                    type="text"
                    name="dn"
                    value={formData.dn}
                    onChange={handleChange}
                    placeholder="เว้นว่างเพื่อรันอัตโนมัติ"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* CARD 1.2: ผู้ติดต่อกรณีฉุกเฉิน */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </span>
                <h3 className="text-xs font-extrabold text-slate-800">ผู้ติดต่อกรณีฉุกเฉิน</h3>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ชื่อ-นามสกุล</label>
                  <input
                    type="text"
                    name="emergencyContactName"
                    value={formData.emergencyContactName}
                    onChange={handleChange}
                    placeholder="ระบุชื่อผู้ติดต่อฉุกเฉิน"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ความสัมพันธ์</label>
                  <input
                    type="text"
                    name="emergencyRelation"
                    value={formData.emergencyRelation}
                    onChange={handleChange}
                    placeholder="บิดา/มารดา/คู่สมรส"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">เบอร์โทรศัพท์</label>
                <div className="flex">
                  <select
                    name="emergencyPhoneCountry"
                    value={formData.emergencyPhoneCountry}
                    onChange={handleChange}
                    className="px-2 py-1.5 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl focus:outline-none"
                  >
                    <option value="TH +66">TH +66</option>
                    <option value="US +1">US +1</option>
                    <option value="UK +44">UK +44</option>
                  </select>
                  <input
                    type="tel"
                    name="emergencyContactPhone"
                    value={formData.emergencyContactPhone}
                    onChange={handleChange}
                    placeholder="08X-XXX-XXXX"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-r-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* =====================================================================
              COLUMN 2: ประวัติสุขภาพ, การติดต่อ & สิทธิ์และการรักษา (4 Cols)
          ===================================================================== */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* CARD 2.1: ประวัติสุขภาพ */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <HeartPulse className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800">ประวัติสุขภาพ</h3>
                  <p className="text-[10px] text-slate-400">ทันตแพทย์ตรวจสอบก่อนเริ่มรักษาและจ่ายยา</p>
                </div>
              </div>

              {/* 1. โรคประจำตัว */}
              <div className="p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    โรคประจำตัว <span className="text-rose-500">*</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, hasChronicDisease: true })}
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                          formData.hasChronicDisease
                            ? 'bg-amber-600 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        มี
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, hasChronicDisease: false, chronicDiseases: '' })
                        }
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                          !formData.hasChronicDisease
                            ? 'bg-slate-800 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        ไม่มี
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, hasChronicDisease: true })}
                      className="text-[11px] text-slate-400 hover:text-sky-600 font-semibold"
                    >
                      แก้ไข
                    </button>
                  </div>
                </div>
                {formData.hasChronicDisease && (
                  <input
                    type="text"
                    name="chronicDiseases"
                    value={formData.chronicDiseases}
                    onChange={handleChange}
                    placeholder="ระบุโรคประจำตัว เช่น ความดันโลหิตสูง, เบาหวาน, โรคหัวใจ..."
                    className="w-full px-2.5 py-1.5 text-xs border border-amber-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                )}
              </div>

              {/* 2. ประวัติการใช้ยา */}
              <div className="p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    ประวัติการใช้ยา <span className="text-rose-500">*</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, hasCurrentMedications: true })}
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                          formData.hasCurrentMedications
                            ? 'bg-sky-600 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        มี
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            hasCurrentMedications: false,
                            currentMedications: '',
                          })
                        }
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                          !formData.hasCurrentMedications
                            ? 'bg-slate-800 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        ไม่มี
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, hasCurrentMedications: true })}
                      className="text-[11px] text-slate-400 hover:text-sky-600 font-semibold"
                    >
                      แก้ไข
                    </button>
                  </div>
                </div>
                {formData.hasCurrentMedications && (
                  <input
                    type="text"
                    name="currentMedications"
                    value={formData.currentMedications}
                    onChange={handleChange}
                    placeholder="ระบุยาที่ใช้ประจำ เช่น ยาละลายลิ่มเลือด Aspirin, Warfarin..."
                    className="w-full px-2.5 py-1.5 text-xs border border-sky-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                )}
              </div>

              {/* 3. อาการแพ้ยา / แพ้อาหาร */}
              <div className="p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    อาการแพ้ยา <span className="text-rose-500">*</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, hasDrugAllergy: true })}
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                          formData.hasDrugAllergy
                            ? 'bg-rose-600 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        มี
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, hasDrugAllergy: false, drugAllergies: '' })
                        }
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                          !formData.hasDrugAllergy
                            ? 'bg-slate-800 text-white shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        ไม่มี
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, hasDrugAllergy: true })}
                      className="text-[11px] text-slate-400 hover:text-sky-600 font-semibold"
                    >
                      แก้ไข
                    </button>
                  </div>
                </div>
                {formData.hasDrugAllergy && (
                  <input
                    type="text"
                    name="drugAllergies"
                    value={formData.drugAllergies}
                    onChange={handleChange}
                    placeholder="ระบุชื่อยาและอาการแพ้ เช่น แพ้ Penicillin, Amoxicillin (ผื่นขึ้น/แน่นหน้าอก)"
                    className="w-full px-2.5 py-1.5 text-xs border border-rose-400 bg-rose-50 text-rose-900 font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                )}
              </div>

              {/* 4. ความดันโลหิต & ชีพจร */}
              <div
                className={`p-3 rounded-xl border space-y-2 transition-colors ${
                  isAbnormalVital
                    ? 'border-rose-400 bg-rose-50/90'
                    : (bpSys || bpDia || pulse)
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200/80 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    ความดันโลหิต & ชีพจร
                  </span>
                  {isAbnormalVital ? (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold animate-pulse">
                      ⚠️ ผิดปกติ
                    </span>
                  ) : (bpSys || bpDia || pulse) ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      ✓ ปกติ
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">mmHg / bpm</span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      ความดันตัวบน
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={260}
                      value={bpSys}
                      onChange={(e) => setBpSys(e.target.value)}
                      placeholder="120"
                      className={`w-full px-2 py-1.5 text-xs font-mono font-bold rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                        isHighBp || isLowBp
                          ? 'border-rose-400 text-rose-700 focus:ring-rose-500'
                          : 'border-slate-300 text-slate-800 focus:ring-sky-500'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      ความดันตัวล่าง
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={180}
                      value={bpDia}
                      onChange={(e) => setBpDia(e.target.value)}
                      placeholder="80"
                      className={`w-full px-2 py-1.5 text-xs font-mono font-bold rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                        isHighBp || isLowBp
                          ? 'border-rose-400 text-rose-700 focus:ring-rose-500'
                          : 'border-slate-300 text-slate-800 focus:ring-sky-500'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      ชีพจร (bpm)
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={220}
                      value={pulse}
                      onChange={(e) => setPulse(e.target.value)}
                      placeholder="75"
                      className={`w-full px-2 py-1.5 text-xs font-mono font-bold rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                        isAbnormalPulse
                          ? 'border-rose-400 text-rose-700 focus:ring-rose-500'
                          : 'border-slate-300 text-slate-800 focus:ring-sky-500'
                      }`}
                    />
                  </div>
                </div>

                {isAbnormalVital && (
                  <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 space-y-2">
                    <div className="flex items-start gap-1.5 text-[11px] font-bold">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p>{vitalWarnings.join(' • ')}</p>
                        <p className="text-[10px] font-medium text-rose-800 mt-0.5">
                          หากคนไข้เพิ่งเดินหรือวิ่งมา ให้นั่งพัก 5 นาทีแล้ววัดซ้ำใหม่อีกครั้ง
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {restSecondsLeft === null ? (
                        <button
                          type="button"
                          onClick={() => setRestSecondsLeft(300)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm"
                        >
                          <Clock className="w-3 h-3" />
                          <span>เริ่มจับเวลานั่งพัก 5 นาที</span>
                        </button>
                      ) : restSecondsLeft > 0 ? (
                        <div className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 text-[10px] font-mono font-extrabold flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-rose-600 animate-spin" />
                          <span>
                            นั่งพักเหลือ {String(Math.floor(restSecondsLeft / 60)).padStart(2, '0')}:
                            {String(restSecondsLeft % 60).padStart(2, '0')} นาที
                          </span>
                          <button
                            type="button"
                            onClick={() => setRestSecondsLeft(null)}
                            className="text-slate-400 hover:text-rose-700 ml-1"
                            title="ยกเลิกจับเวลา"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold">
                          ✓ ครบ 5 นาทีแล้ว กรุณากรอกค่าใหม่
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={handleRetakeVital}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 border border-rose-300 text-rose-800 text-[10px] font-bold flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>วัดซ้ำ / กรอกค่าใหม่</span>
                      </button>
                    </div>
                  </div>
                )}

                {bpHistory.length > 0 && (
                  <div className="text-[10px] text-slate-600 bg-white/80 border border-slate-200 rounded-lg px-2.5 py-1.5 space-y-0.5">
                    <span className="font-bold text-slate-700">ประวัติวัดก่อนพัก:</span>
                    {bpHistory.map((h, i) => (
                      <div key={i} className="font-mono text-rose-700">
                        {h}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* CARD 2.2: การติดต่อ */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <PhoneCall className="w-4 h-4" />
                </span>
                <h3 className="text-xs font-extrabold text-slate-800">การติดต่อ</h3>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  เบอร์โทรมือถือ <span className="text-rose-500">*</span>
                </label>
                <div className="flex">
                  <select
                    name="mobileCountry"
                    value={formData.mobileCountry}
                    onChange={handleChange}
                    className="px-2 py-1.5 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-r-0 border-slate-300 rounded-l-xl focus:outline-none"
                  >
                    <option value="TH +66">TH +66</option>
                    <option value="US +1">US +1</option>
                    <option value="UK +44">UK +44</option>
                  </select>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="0891234567"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-r-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">เบอร์โทรบ้าน / สำรอง</label>
                <div className="flex">
                  <select
                    name="homePhoneCountry"
                    value={formData.homePhoneCountry}
                    onChange={handleChange}
                    className="px-2 py-1.5 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl focus:outline-none"
                  >
                    <option value="TH +66">TH +66</option>
                    <option value="US +1">US +1</option>
                  </select>
                  <input
                    type="tel"
                    name="secondaryPhone"
                    value={formData.secondaryPhone}
                    onChange={handleChange}
                    placeholder="02-XXX-XXXX"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-r-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ไลน์ไอดี (LINE ID)</label>
                  <input
                    type="text"
                    name="lineId"
                    value={formData.lineId}
                    onChange={handleChange}
                    placeholder="LINE ID"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">อีเมล (Email)</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="example@mail.com"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* CARD 2.3: สิทธิ์และการรักษา (ครบทุกรายละเอียดสิทธิเบิก, กรมธรรม์, วงเงิน, หมอประจำ) */}
            <div className="bg-white rounded-2xl p-4 border border-teal-200/90 shadow-sm space-y-2.5 flex-1">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-800">สิทธิ์และการรักษา</h3>
                    <p className="text-[10px] text-slate-400">สิทธิการเบิกค่ารักษา วงเงิน และคุณหมอประจำ</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">สิทธิการเบิกค่ารักษา</label>
                  <select
                    name="rights"
                    value={formData.rights}
                    onChange={handleChange}
                    className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {RIGHTS_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">คุณหมอประจำ</label>
                  <select
                    name="attendingDoctorId"
                    value={formData.attendingDoctorId}
                    onChange={handleChange}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">-- ไม่ระบุคุณหมอประจำ --</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName} ({d.nickname})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* รายละเอียดเพิ่มเติมของสิทธิการรักษา (แสดงเฉพาะสิทธิที่ต้องใช้ข้อมูลกรมธรรม์/หน่วยงาน) */}
              {selectedRightConfig.requiresPolicy && (
                <div className="p-2.5 rounded-xl bg-teal-50/50 border border-teal-200/70 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-teal-900 mb-0.5">
                      บริษัทประกัน / หน่วยงานต้นสังกัด
                    </label>
                    <input
                      type="text"
                      name="insuranceProvider"
                      value={formData.insuranceProvider}
                      onChange={handleChange}
                      placeholder={
                        formData.rights.includes('ประกันสังคม')
                          ? 'สำนักงานประกันสังคม'
                          : formData.rights.includes('สปสช')
                          ? 'สปสช. (บัตรทอง)'
                          : 'เช่น AIA, FWD, บจก.คู่สัญญา...'
                      }
                      className="w-full px-2 py-1 text-xs border border-teal-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-teal-900 mb-0.5">
                      เลขที่กรมธรรม์ / เลขบัตรสิทธิ
                    </label>
                    <input
                      type="text"
                      name="policyNumber"
                      value={formData.policyNumber}
                      onChange={handleChange}
                      placeholder="เลขกรมธรรม์ / เลขผู้ประกันตน"
                      className="w-full px-2 py-1 text-xs font-mono border border-teal-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-teal-900 mb-0.5">
                      วงเงินเบิกได้ต่อปี/ครั้ง (บาท)
                    </label>
                    <input
                      type="text"
                      name="rightsCreditLimit"
                      value={formData.rightsCreditLimit}
                      onChange={handleChange}
                      placeholder={selectedRightConfig.defaultLimit || 'ไม่จำกัด / จ่ายตามจริง'}
                      className="w-full px-2 py-1 text-xs font-mono border border-teal-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-teal-900 mb-0.5">
                      สถานพยาบาลหลักตามสิทธิ
                    </label>
                    <input
                      type="text"
                      name="hospitalRightBranch"
                      value={formData.hospitalRightBranch}
                      onChange={handleChange}
                      placeholder="ระบุ รพ.ตามสิทธิ (ถ้ามี)"
                      className="w-full px-2 py-1 text-xs border border-teal-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>

          {/* =====================================================================
              COLUMN 3: ที่อยู่, รู้จักคลินิกจากช่องทางไหน & ข้อมูลเพิ่มเติม (4 Cols)
          ===================================================================== */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* CARD 3.1: ที่อยู่ */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <h3 className="text-xs font-extrabold text-slate-800">ที่อยู่</h3>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ที่อยู่</label>
                <textarea
                  rows={2}
                  name="addressLine"
                  value={formData.addressLine}
                  onChange={handleChange}
                  placeholder="บ้านเลขที่ หมู่บ้าน ซอย ถนน..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ตำบล/แขวง</label>
                  <input
                    type="text"
                    name="subDistrict"
                    value={formData.subDistrict}
                    onChange={handleChange}
                    placeholder="ตำบล/แขวง"
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">อำเภอ/เขต</label>
                  <input
                    type="text"
                    name="district"
                    value={formData.district}
                    onChange={handleChange}
                    placeholder="อำเภอ/เขต"
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">จังหวัด</label>
                  <input
                    type="text"
                    name="province"
                    value={formData.province}
                    onChange={handleChange}
                    placeholder="จังหวัด"
                    className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">รหัสไปรษณีย์</label>
                  <input
                    type="text"
                    name="postalCode"
                    value={formData.postalCode}
                    onChange={handleChange}
                    placeholder="10XXX"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">ประเทศ</label>
                  <input
                    type="text"
                    name="country"
                    value={formData.country}
                    onChange={handleChange}
                    placeholder="ประเทศไทย"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* CARD 3.3: ข้อมูลเพิ่มเติม (เอกสาร • กลุ่มผู้ป่วย • บันทึก) */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-2.5 flex-1">
              <button
                type="button"
                onClick={() => setShowMoreInfo(!showMoreInfo)}
                className="w-full flex items-center justify-between text-left border-b border-slate-100 pb-2"
              >
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-800">ข้อมูลเพิ่มเติม</h3>
                    <p className="text-[10px] text-slate-400">เอกสาร • กลุ่มผู้ป่วย • บันทึก</p>
                  </div>
                </div>
                {showMoreInfo ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showMoreInfo && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      กลุ่มผู้ป่วย (คำนวณส่วนลดอัตโนมัติ)
                    </label>
                    <select
                      name="patientGroup"
                      value={formData.patientGroup}
                      onChange={handleChange}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="คนไข้ทั่วไป (Standard - 0%)">คนไข้ทั่วไป (Standard - 0%)</option>
                      <option value="สมาชิก VIP คลินิก (ลด 10%)">สมาชิก VIP คลินิก (ลด 10%)</option>
                      <option value="นักเรียน / นักศึกษา (ลด 10%)">นักเรียน / นักศึกษา (ลด 10%)</option>
                      <option value="พนักงานบริษัทคู่สัญญา (ลด 5%)">พนักงานบริษัทคู่สัญญา (ลด 5%)</option>
                      <option value="ครอบครัวบุคลากรคลินิก (ลด 20%)">ครอบครัวบุคลากรคลินิก (ลด 20%)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      บันทึกเพิ่มเติม / หมายเหตุคนไข้
                    </label>
                    <textarea
                      rows={2}
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      placeholder="บันทึกข้อมูลสำคัญ เช่น กลัวเข็ม, ต้องการใบรับรองแพทย์เบิกบริษัท..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="mt-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-900">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>ใบยินยอม PDPA (พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPdpaPrintModal(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0"
                      >
                        <Printer className="w-3 h-3" />
                        <span>ดู/พิมพ์ใบยินยอม (A4)</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 text-[11px] text-slate-700">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.pdpaAccepted}
                          onChange={(e) => setFormData({ ...formData, pdpaAccepted: e.target.checked })}
                          className="mt-0.5 rounded text-emerald-600"
                        />
                        <span>
                          <strong className="text-slate-900">ยินยอมเก็บและใช้ข้อมูลสุขภาพเพื่อการตรวจรักษา *</strong>
                          <span className="text-rose-500 font-bold"> (จำเป็น)</span>
                        </span>
                      </label>

                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.pdpaLineConsent}
                          onChange={(e) => setFormData({ ...formData, pdpaLineConsent: e.target.checked })}
                          className="mt-0.5 rounded text-emerald-600"
                        />
                        <span>ยินยอมรับแจ้งเตือนนัดหมาย / ติดตามอาการผ่าน LINE OA และโทรศัพท์</span>
                      </label>

                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.pdpaPhotoConsent}
                          onChange={(e) => setFormData({ ...formData, pdpaPhotoConsent: e.target.checked })}
                          className="mt-0.5 rounded text-emerald-600"
                        />
                        <span>ยินยอมให้บันทึกภาพถ่ายในช่องปากเพื่อวิเคราะห์ผล (ไม่เปิดเผยตัวตน)</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* BOTTOM FOOTER BAR */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="text-rose-500 font-bold">* ต้องกรอก</span>
            <span>•</span>
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            <span>บันทึกข้อมูลพร้อมเชื่อมโยงสิทธิการรักษาเข้ากับระบบออกบิลและเคลมอัตโนมัติ</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => submitPatient(false)}
              disabled={loading}
              className="px-6 py-2 text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 rounded-xl shadow-md shadow-sky-600/20 transition-all disabled:opacity-50"
            >
              {loading ? 'กำลังบันทึกข้อมูล...' : 'สร้างคนไข้ใหม่'}
            </button>
          </div>
        </div>
      </div>

      <PdpaConsentModal
        isOpen={showPdpaPrintModal}
        onClose={() => setShowPdpaPrintModal(false)}
        patient={{
          dn: formData.dn,
          firstName: formData.firstNameTh,
          lastName: formData.lastNameTh,
          nickname: formData.nickname,
          idCardNumber: formData.idCardNumber,
          phone: formData.phone,
        }}
        consentStatus={{
          treatment: formData.pdpaAccepted,
          lineNotify: formData.pdpaLineConsent,
          clinicalPhoto: formData.pdpaPhotoConsent,
        }}
      />
    </div>
  );
}
