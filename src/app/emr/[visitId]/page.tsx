'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Stethoscope,
  ShieldAlert,
  ArrowLeft,
  CheckCircle,
  FileCheck,
  PlusCircle,
  Printer,
  CreditCard,
  AlertTriangle,
  Pill,
  HeartPulse,
  Sparkles,
  Zap,
  CheckCircle2,
  X,
  Search,
  Calendar,
} from 'lucide-react';
import { formatThaiDate, formatThaiDateTime, formatCurrency } from '@/lib/utils';
import FdiToothChart from '@/components/FdiToothChart';
import NextVisitModal from '@/components/NextVisitModal';

// 1-Click SOAP Note Templates for Non-Tech Friendly Doctor Experience
const QUICK_EMR_TEMPLATES = [
  {
    label: '✨ ขูดหินปูนทั้งปาก',
    cc: 'มาตรวจสุขภาพฟันและขูดหินปูนประจำปี ไม่มีอาการปวดฟัน',
    pe: 'พบคราบหินปูนและคราบจุลินทรีย์ระดับปานกลางทั่วทั้งปาก เหงือกอักเสบเล็กน้อย',
    dx: 'K05.1 เหงือกอักเสบเรื้อรังและหินปูน (Chronic gingivitis)',
    tx: 'ขูดหินปูนทั้งปากด้วยเครื่อง Ultrasonic Scaler พร้อมขัดฟันด้วยแปรงและผงขัดฟัน',
    advice: 'แปรงฟันให้ถูกวิธีและใช้ไหมขัดฟันทุกวัน หากมีอาการเสียวฟันจะค่อยๆ ดีขึ้นใน 3-5 วัน',
    followUp: 'นัดตรวจสุขภาพช่องปากและขูดหินปูนทุก 6 เดือน',
  },
  {
    label: '钳 ถอนฟัน / ผ่าฟันคุด',
    cc: 'ปวดฟัน / ฟันคุดขึ้นเบียดซี่ข้างเคียง ต้องการถอนออก',
    pe: 'ตรวจพบฟันผุทะลุโพรงประสาทฟัน / ฟันกรามคุด เหงือกโดยรอบบวมแดงเล็กน้อย',
    dx: 'K01.1 ฟันกรามคุด / ฟันผุไม่สามารถบูรณะได้',
    tx: 'ทำความสะอาดช่องปาก ฉีดยาชาเฉพาะที่ (2% Mepivacaine with Adrenaline) ถอนฟัน/ผ่าฟันคุดออกอย่างนุ่มนวล ล้างแผลด้วย NSS เย็บปิดแผลและให้กัดผ้าก๊อซ',
    advice: 'กัดผ้าก๊อซแน่นๆ 1-2 ชม. กลืนน้ำลายตามปกติ ห้ามบ้วนน้ำหรือบ้วนเลือดวันแรก ประคบเย็นด้านนอกแก้ม ทานยาตามแพทย์สั่งให้ครบ',
    followUp: 'นัดตัดไหมและตรวจแผลอีก 7 วัน',
  },
  {
    label: '😁 ปรับเครื่องมือจัดฟัน',
    cc: 'มาปรับเครื่องมือจัดฟันประจำเดือนตามนัด',
    pe: 'เครื่องมือจัดฟันยึดติดแน่นดี สุขอนามัยช่องปากดี ฟันเคลื่อนเข้าแนวตามแผน',
    dx: 'K07.2 ฟันซ้อนเก / อยู่ระหว่างการจัดฟัน (Orthodontic adjustment)',
    tx: 'ถอดลวดทำความสะอาด เปลี่ยนลวดจัดฟันและเปลี่ยนยาง O-ring / Chain ดึงฟันตามแผนการรักษา',
    advice: 'อาจมีอาการตึงหรือระบมฟัน 2-3 วันแรก แนะนำทานอาหารอ่อนๆ และแปรงฟันรอบแบร็กเก็ตให้สะอาด',
    followUp: 'นัดปรับเครื่องมือจัดฟันครั้งถัดไปอีก 1 เดือน',
  },
  {
    label: '🔬 รักษารากฟัน',
    cc: 'ปวดฟันตุบๆ ปวดขึ้นมาเองโดยเฉพาะเวลากลางคืน เคี้ยวอาหารแล้วเจ็บ',
    pe: 'ตรวจพบฟันผุลึกทะลุโพรงประสาทฟัน เคาะเจ็บเล็กน้อย (Tender to percussion)',
    dx: 'K04.0 โพรงประสาทฟันอักเสบ (Irreversible Pulpitis)',
    tx: 'ฉีดยาชาเฉพาะที่ เปิดโพรงประสาทฟัน (Access opening) ขยายและล้างคลองรากฟันด้วย NaOCl ใส่ยาฆ่าเชื้อ Ca(OH)2 ในคลองรากฟัน และอุดชั่วคราวด้วย Cavit',
    advice: 'หลีกเลี่ยงการใช้ฟันซี่ที่รักษารากเคี้ยวของแข็ง เพราะฟันอาจแตกหักได้ หากวัสดุอุดชั่วคราวหลุดให้รีบกลับมาพบแพทย์',
    followUp: 'นัดล้างคลองรากฟันต่อ / อุดคลองรากฟันในอีก 7-14 วัน',
  },
];

// 1-Click Popular Procedures
const QUICK_PROCEDURES = [
  { code: 'D10', name: 'ขูดหินปูนทั้งปากพร้อมขัดฟัน', price: 1200, color: 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100' },
  { code: 'D20', name: 'อุดฟันคอมโพสิต 1 ด้าน', price: 900, color: 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100' },
  { code: 'D21', name: 'อุดฟันคอมโพสิต 2 ด้าน', price: 1400, color: 'bg-teal-50 border-teal-300 text-teal-900 hover:bg-teal-100' },
  { code: 'D30', name: 'ถอนฟันแท้ทั่วไป', price: 1000, color: 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100' },
  { code: 'D31', name: 'ผ่าฟันคุดระดับปานกลาง', price: 3500, color: 'bg-rose-50 border-rose-300 text-rose-900 hover:bg-rose-100' },
  { code: 'D70', name: 'ปรับเครื่องมือจัดฟันรายเดือน', price: 1500, color: 'bg-purple-50 border-purple-300 text-purple-900 hover:bg-purple-100' },
  { code: 'D40', name: 'รักษารากฟันหน้า', price: 4500, color: 'bg-indigo-50 border-indigo-300 text-indigo-900 hover:bg-indigo-100' },
  { code: 'D50', name: 'ครอบฟัน Zirconia', price: 12000, color: 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100' },
];

const STANDARD_DRUG_PRESETS: { name: string; defaultDosage: string }[] = [
  { name: 'Amoxicillin 500mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ทานติดต่อกันจนหมด)' },
  { name: 'Ibuprofen 400mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหารทันที เช้า-กลางวัน-เย็น เมื่อปวดหรือบวม' },
  { name: 'Paracetamol 500mg', defaultDosage: 'รับประทานครั้งละ 1-2 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการปวด' },
  { name: 'Clindamycin 300mg (สำหรับผู้แพ้ Penicillin)', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ทานติดต่อกันจนหมด)' },
  { name: 'Metronidazole 400mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ห้ามดื่มแอลกอฮอล์)' },
  { name: 'Azithromycin 250mg', defaultDosage: 'รับประทานครั้งละ 2 เม็ด วันละ 1 ครั้ง ก่อนอาหารหรือหลังอาหาร 2 ชม.' },
  { name: 'Mefenamic Acid 500mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหารทันที เมื่อมีอาการปวด' },
  { name: 'Dexamethasone 0.5mg', defaultDosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-เย็น (ลดบวม)' },
  { name: 'Chlorhexidine Mouthwash 0.12%', defaultDosage: 'อมบ้วนปาก 15 มล. นาน 30 วินาที วันละ 2 ครั้ง เช้า-ก่อนนอน (หลังแปรงฟัน 30 นาที)' },
];

// 1-Click Prescription Sets
const QUICK_DRUG_SETS = [
  {
    title: '💊 ชุดยาหลังถอนฟัน / ผ่าฟันคุด (ฆ่าเชื้อ + แก้ปวดลดบวม)',
    items: [
      {
        drugName: 'Amoxicillin 500mg',
        quantity: 15,
        dosageInstructions: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ทานติดต่อกันจนหมด)',
      },
      {
        drugName: 'Ibuprofen 400mg',
        quantity: 10,
        dosageInstructions: 'รับประทานครั้งละ 1 เม็ด หลังอาหารทันที เช้า-กลางวัน-เย็น เมื่อปวดหรือบวม',
      },
      {
        drugName: 'Paracetamol 500mg',
        quantity: 10,
        dosageInstructions: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการปวด',
      },
    ],
  },
  {
    title: '💊 ชุดยาแก้ปวดตึงหลังจัดฟัน / อุดฟันลึก',
    items: [
      {
        drugName: 'Paracetamol 500mg',
        quantity: 10,
        dosageInstructions: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการปวดหรือตึงฟัน',
      },
    ],
  },
  {
    title: '💊 ชุดยากลุ่มแพ้ Penicillin (Clindamycin + แก้ปวด)',
    items: [
      {
        drugName: 'Clindamycin 300mg (สำหรับผู้แพ้ Penicillin)',
        quantity: 15,
        dosageInstructions: 'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ดื่มน้ำตามมากๆ ทานจนหมด)',
      },
      {
        drugName: 'Paracetamol 500mg',
        quantity: 10,
        dosageInstructions: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการปวด',
      },
    ],
  },
];

export default function ClinicalExamEmrPage() {
  const params = useParams();
  const router = useRouter();
  const visitId = params.visitId as string;

  const [visit, setVisit] = useState<any | null>(null);
  const [medicalRecord, setMedicalRecord] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Vital Signs State (Pre-Op Safety Check)
  const [bpSystolic, setBpSystolic] = useState<string>('120');
  const [bpDiastolic, setBpDiastolic] = useState<string>('80');
  const [heartRate, setHeartRate] = useState<string>('76');
  const [anesthesiaNote, setAnesthesiaNote] = useState<string>('ไม่ต้องฉีดยาชา');

  // EMR Form fields
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [physicalExam, setPhysicalExam] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentDescription, setTreatmentDescription] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpPlan, setFollowUpPlan] = useState('');
  const [editReason, setEditReason] = useState('');
  const [isEditingSigned, setIsEditingSigned] = useState(false);
  const [emrSaveMessage, setEmrSaveMessage] = useState<string | null>(null);
  const [emrSaveError, setEmrSaveError] = useState<string | null>(null);

  // Procedure Entry
  const [procedureCode, setProcedureCode] = useState('D10');
  const [procedureName, setProcedureName] = useState('ขูดหินปูนทั้งปากพร้อมขัดฟัน');
  const [toothNumber, setToothNumber] = useState('');
  const [unitPrice, setUnitPrice] = useState('1200');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [procLoading, setProcLoading] = useState(false);

  // Prescription Entry
  const [drugName, setDrugName] = useState('Amoxicillin 500mg');
  const [drugQty, setDrugQty] = useState('10');
  const [dosageInstructions, setDosageInstructions] = useState(
    'รับประทานครั้งละ 1 เม็ด หลังอาหาร เช้า-กลางวัน-เย็น (ทานติดต่อกันจนหมด)'
  );
  const [prescLoading, setPrescLoading] = useState(false);
  const [prescError, setPrescError] = useState<string | null>(null);
  const [prescWarning, setPrescWarning] = useState<string | null>(null);
  const [printableLabel, setPrintableLabel] = useState<any | null>(null);
  const [printAllLabelsModal, setPrintAllLabelsModal] = useState(false);

  const [savingEmr, setSavingEmr] = useState(false);
  const [isNextVisitModalOpen, setIsNextVisitModalOpen] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState<string>('');
  const [rightTab, setRightTab] = useState<'TREATMENT' | 'ORTHO' | 'MEDICATION'>('TREATMENT');

  // Ortho Package State
  const [orthoPackages, setOrthoPackages] = useState<any[]>([]);
  const [patientOrthoPackages, setPatientOrthoPackages] = useState<any[]>([]);
  const [selectedOrthoPkgId, setSelectedOrthoPkgId] = useState<string>('');
  const [customOrthoMode, setCustomOrthoMode] = useState<boolean>(false);
  const [customOrthoName, setCustomOrthoName] = useState<string>('');
  const [orthoPrice, setOrthoPrice] = useState<string>('');
  const [orthoDownPayment, setOrthoDownPayment] = useState<string>('5000');
  const [orthoInstallmentCount, setOrthoInstallmentCount] = useState<string>('24');
  const [orthoInstallmentAmount, setOrthoInstallmentAmount] = useState<string>('1500');
  const [chargeDownPaymentToday, setChargeDownPaymentToday] = useState<boolean>(true);
  const [orthoAdjUpper, setOrthoAdjUpper] = useState<string>('');
  const [orthoAdjLower, setOrthoAdjLower] = useState<string>('');
  const [orthoAdjElastic, setOrthoAdjElastic] = useState<string>('');
  const [orthoAdjNotes, setOrthoAdjNotes] = useState<string>('ปรับเครื่องมือจัดฟันประจำเดือน');
  const [orthoChargeInstallment, setOrthoChargeInstallment] = useState<string>('1500');
  const [orthoLoading, setOrthoLoading] = useState<boolean>(false);
  const [orthoMessage, setOrthoMessage] = useState<string | null>(null);
  const [orthoError, setOrthoError] = useState<string | null>(null);
  const [orthoPkgNotes, setOrthoPkgNotes] = useState<string>('');
  const [treatmentTabNote, setTreatmentTabNote] = useState<string>('');
  const [medicationTabNote, setMedicationTabNote] = useState<string>('');
  const [savingTabNote, setSavingTabNote] = useState<boolean>(false);
  const [tabNoteSavedMsg, setTabNoteSavedMsg] = useState<string | null>(null);
  const [drugOptions, setDrugOptions] = useState<{ name: string; defaultDosage?: string }[]>(STANDARD_DRUG_PRESETS);
  const [isDrugDropdownOpen, setIsDrugDropdownOpen] = useState(false);
  const drugDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.role) {
          setCurrentUserRole(data.user.role);
        }
      })
      .catch(() => {});

    fetch('/api/inventory/items?category=MEDICINE', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const invDrugs = (data?.items || []).map((item: any) => ({
          name: item.name,
          defaultDosage: item.notes || undefined,
        }));
        if (invDrugs.length > 0) {
          const merged = [...STANDARD_DRUG_PRESETS];
          for (const d of invDrugs) {
            if (!merged.some((m) => m.name.toLowerCase() === d.name.toLowerCase())) {
              merged.push(d);
            }
          }
          setDrugOptions(merged);
        }
      })
      .catch(() => {});
    fetch('/api/ortho/packages', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.packages) {
          setOrthoPackages(data.packages);
          if (data.packages.length > 0) {
            const first = data.packages[0];
            setSelectedOrthoPkgId(first.id);
            setOrthoPrice(String(first.totalAmount));
            setOrthoDownPayment(String(first.downPayment));
            setOrthoInstallmentCount(String(first.installmentCount));
            setOrthoInstallmentAmount(String(first.installmentAmount));
          }
        }
      })
      .catch(() => {});
  }, []);

  const fetchPatientOrtho = async (patientIdToLoad?: string) => {
    const pid = patientIdToLoad || visit?.patientId;
    if (!pid) return;
    try {
      const res = await fetch(`/api/ortho/patient-packages?patientId=${pid}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.patientPackages) {
        setPatientOrthoPackages(data.patientPackages);
        const activePkg = data.patientPackages.find((p: any) => p.status === 'ACTIVE');
        if (activePkg) {
          const nextInst = activePkg.installments?.find((inst: any) => inst.status === 'PENDING');
          if (nextInst?.plannedAmount) {
            setOrthoChargeInstallment(String(nextInst.plannedAmount));
          }
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (visit?.patientId) {
      fetchPatientOrtho(visit.patientId);
    }
  }, [visit?.patientId]);

  useEffect(() => {
    if (!isDrugDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (drugDropdownRef.current && !drugDropdownRef.current.contains(e.target as Node)) {
        setIsDrugDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isDrugDropdownOpen]);

  const fetchEmrData = async (showLoader: boolean = false) => {
    if (showLoader === true) setLoading(true);
    try {
      const emrRes = await fetch(`/api/visits/${visitId}/emr`);

      if (!emrRes.ok) {
        const err = await emrRes.json();
        setAuthError(err.error || 'คุณไม่มีสิทธิ์เข้าถึงเวชระเบียน');
        return;
      }

      const emrData = await emrRes.json();
      setVisit(emrData.visit);

      if (emrData.medicalRecord) {
        setMedicalRecord(emrData.medicalRecord);
        setChiefComplaint(emrData.medicalRecord.chiefComplaint || '');
        setPhysicalExam(emrData.medicalRecord.physicalExam || '');
        setDiagnosis(emrData.medicalRecord.diagnosis || '');
        setTreatmentDescription(emrData.medicalRecord.treatmentDescription || '');
        setAdvice(emrData.medicalRecord.advice || '');
        setFollowUpPlan(emrData.medicalRecord.followUpPlan || '');
      }
    } catch (e: any) {
      setAuthError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visitId) fetchEmrData(true);
  }, [visitId]);

  const applyQuickTemplate = (tpl: (typeof QUICK_EMR_TEMPLATES)[0]) => {
    const vitalsPrefix = `[ความดันโลหิต: ${bpSystolic}/${bpDiastolic} mmHg | ชีพจร: ${heartRate} bpm | ยาชา: ${anesthesiaNote}] `;
    setChiefComplaint(tpl.cc);
    setPhysicalExam(vitalsPrefix + tpl.pe);
    setDiagnosis(tpl.dx);
    setTreatmentDescription(tpl.tx);
    setAdvice(tpl.advice);
    setFollowUpPlan(tpl.followUp);
  };

  const handleSaveEmr = async (signNow: boolean = false) => {
    setSavingEmr(true);
    try {
      const vitalsTag = `[BP: ${bpSystolic}/${bpDiastolic} mmHg, HR: ${heartRate} bpm, ยาชา: ${anesthesiaNote}]`;
      const finalPe = physicalExam.includes('mmHg')
        ? physicalExam
        : `${vitalsTag} ${physicalExam}`.trim();

      const res = await fetch(`/api/visits/${visitId}/emr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chiefComplaint,
          physicalExam: finalPe,
          diagnosis,
          treatmentDescription,
          advice,
          followUpPlan,
          signNow,
          editReason: medicalRecord?.isSigned ? editReason : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setEditReason('');
      setIsEditingSigned(false);
      setEmrSaveError(null);
      const timeNow = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
      setEmrSaveMessage(
        signNow
          ? `บันทึกและลงนามเวชระเบียนเรียบร้อยแล้ว (เวลา ${timeNow} น.)`
          : `พักบันทึกข้อมูลชั่วคราวเรียบร้อยแล้ว (เวลา ${timeNow} น.)`
      );
      await fetchEmrData();
    } catch (err: any) {
      console.error(err.message || 'Failed to save EMR');
      setEmrSaveError(err.message || 'ไม่สามารถบันทึกเวชระเบียนได้');
    } finally {
      setSavingEmr(false);
    }
  };

  const handleDeleteProcedure = async (itemId: string) => {
    setProcLoading(true);
    try {
      const res = await fetch(`/api/visits/${visitId}/treatment-items?itemId=${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      if (res.ok) {
        fetchEmrData();
      }
    } catch (err) {
      console.error('Delete procedure error:', err);
    } finally {
      setProcLoading(false);
    }
  };

  // Instant 1-Click Procedure Add
  const handleQuickAddProcedure = async (code: string, name: string, price: number) => {
    setProcLoading(true);
    try {
      const res = await fetch(`/api/visits/${visitId}/treatment-items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procedureCode: code,
          procedureName: name,
          toothNumber: toothNumber || null,
          unitPrice: price,
          discountAmount: 0,
          qty: 1,
        }),
      });
      if (res.ok) {
        setToothNumber('');
        fetchEmrData();
      }
    } finally {
      setProcLoading(false);
    }
  };

  const handleAddProcedure = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcLoading(true);
    try {
      const res = await fetch(`/api/visits/${visitId}/treatment-items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procedureCode,
          procedureName,
          toothNumber: toothNumber || null,
          unitPrice: Number(unitPrice),
          discountAmount: Number(discountAmount),
          qty: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setToothNumber('');
      fetchEmrData();
    } catch (err: any) {
      console.error(err.message || 'Failed to add procedure');
    } finally {
      setProcLoading(false);
    }
  };

  // 1-Click Prescription Set Add
  const handleApplyDrugSet = async (items: { drugName: string; quantity: number; dosageInstructions: string }[]) => {
    setPrescLoading(true);
    setPrescError(null);
    setPrescWarning(null);
    try {
      for (const item of items) {
        const res = await fetch(`/api/visits/${visitId}/prescription`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
        const data = await res.json();
        if (!res.ok) {
          setPrescError(data.error || 'ไม่สามารถสั่งยาบางรายการได้');
          break;
        }
        if (data.lowStockWarning) {
          setPrescWarning(data.lowStockWarning);
        }
      }
      fetchEmrData();
    } finally {
      setPrescLoading(false);
    }
  };

  const handleDeletePrescription = async (itemId: string) => {
    setPrescLoading(true);
    setPrescError(null);
    try {
      const res = await fetch(
        `/api/visits/${visitId}/prescription?itemId=${encodeURIComponent(itemId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        fetchEmrData();
      }
    } finally {
      setPrescLoading(false);
    }
  };

  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrescLoading(true);
    setPrescError(null);
    setPrescWarning(null);
    try {
      const res = await fetch(`/api/visits/${visitId}/prescription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drugName,
          quantity: Number(drugQty),
          dosageInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.lowStockWarning) setPrescWarning(data.lowStockWarning);

      fetchEmrData();
    } catch (err: any) {
      setPrescError(err.message || 'Failed to add prescription');
    } finally {
      setPrescLoading(false);
    }
  };

  const handleSaveTabNote = async (label: string, noteText: string, clearFn: () => void) => {
    const trimmed = noteText.trim();
    if (!trimmed) return;
    setSavingTabNote(true);
    setTabNoteSavedMsg(null);
    try {
      const prev = visit?.notes ? `${visit.notes}\n` : '';
      const res = await fetch(`/api/queue/${visitId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: `${prev}[${label}: ${trimmed}]`.trim() }),
      });
      if (res.ok) {
        clearFn();
        setTabNoteSavedMsg(`บันทึก${label}เรียบร้อยแล้ว`);
        await fetchEmrData();
      }
    } catch {
    } finally {
      setSavingTabNote(false);
    }
  };

  // 1-Click Finish Exam & Send to Counter Billing
  const handleCompleteAndSendToBilling = async (nextVisitPayload?: {
    typeId: string;
    typeName: string;
    durationMinutes: number;
    intervalDays: number;
    nextDate: string;
    nextTime: string;
    doctorId: string;
    counterNote: string;
  }) => {
    setSavingEmr(true);
    try {
      const nextFollowUpSummary = nextVisitPayload
        ? `นัดครั้งต่อไป: ${formatThaiDate(nextVisitPayload.nextDate)}${
            nextVisitPayload.nextTime ? ` เวลา ${nextVisitPayload.nextTime} น.` : ''
          } • ${nextVisitPayload.typeName} (${nextVisitPayload.durationMinutes} นาที)${
            nextVisitPayload.counterNote ? ` • โน้ตเคาน์เตอร์: ${nextVisitPayload.counterNote}` : ''
          }`
        : followUpPlan;

      if (nextVisitPayload) {
        setFollowUpPlan(nextFollowUpSummary);
      }

      // 1. Auto-save & sign EMR if not yet signed (or update followUpPlan)
      if (!medicalRecord?.isSigned || nextVisitPayload) {
        const vitalsTag = `[BP: ${bpSystolic}/${bpDiastolic} mmHg, HR: ${heartRate} bpm, ยาชา: ${anesthesiaNote}]`;
        const finalPe = physicalExam.includes('mmHg')
          ? physicalExam
          : `${vitalsTag} ${physicalExam}`.trim();

        await fetch(`/api/visits/${visitId}/emr`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chiefComplaint: chiefComplaint || 'ตรวจและรักษาทางทันตกรรม',
            physicalExam: finalPe,
            diagnosis: diagnosis || 'ตรวจรักษาตามอาการ',
            treatmentDescription: treatmentDescription || 'ให้การรักษาทางทันตกรรมเรียบร้อย',
            advice,
            followUpPlan: nextFollowUpSummary,
            signNow: true,
          }),
        });
      }

      // 1.5 If nextTime is specified, create an actual Appointment record
      if (nextVisitPayload && nextVisitPayload.nextTime) {
        await fetch('/api/appointments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientId: visit.patientId,
            doctorId: nextVisitPayload.doctorId || visit.doctorId,
            roomId: visit.roomId,
            typeId: nextVisitPayload.typeId || undefined,
            typeName: nextVisitPayload.typeName,
            date: nextVisitPayload.nextDate,
            startTime: nextVisitPayload.nextTime,
            durationMinutes: nextVisitPayload.durationMinutes,
            notes: nextVisitPayload.counterNote || undefined,
          }),
        });
      }

      // 2. Create invoice if not exists
      await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitId }),
      });

      // 3. Set visit status to WAITING_PAYMENT (and attach counter note if provided)
      const queueBody: any = { status: 'WAITING_PAYMENT' };
      if (nextVisitPayload) {
        const prevNote = visit?.notes ? `${visit.notes}\n` : '';
        queueBody.notes = `${prevNote}[${nextFollowUpSummary}]`.trim();
      }
      await fetch(`/api/queue/${visitId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queueBody),
      });

      if (currentUserRole === 'DENTIST') {
        router.push('/');
      } else {
        router.push(`/billing?visitId=${visitId}`);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingEmr(false);
    }
  };

  if (authError) {
    return (
      <div className="py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-800">การเข้าถึงถูกจำกัด (เฉพาะคุณหมอและผู้ช่วย)</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">{authError}</p>
        <Link href="/" className="inline-block px-4 py-2 bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl">
          กลับสู่หน้าหลัก
        </Link>
      </div>
    );
  }

  if (loading || !visit) {
    return (
      <div className="py-24 text-center text-slate-400">
        กำลังโหลดหน้าห้องตรวจของคุณหมอ...
      </div>
    );
  }

  const patient = visit.patient;
  const isHighBp = Number(bpSystolic) >= 140 || Number(bpDiastolic) >= 90;

  return (
    <div className="space-y-5">
      {/* Top Banner: Patient Info & 1-Click Finish Button */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Link
              href="/"
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors mt-0.5"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-800 text-xs font-mono font-bold">
                  {patient.dn}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-800 text-xs font-bold">
                  คิวที่ #{visit.queueNumber}
                </span>
                <h1 className="text-xl font-black text-slate-900">
                  {patient.title} {patient.firstNameTh} {patient.lastNameTh}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1">
                <span>
                  แพทย์ผู้ตรวจ: <strong className="text-sky-700">{visit.doctor.nickname} ({visit.doctor.fullName})</strong>
                </span>
                <span>•</span>
                <span>
                  ห้องตรวจ: <strong className="text-teal-700">{visit.room.name}</strong>
                </span>
                <span>•</span>
                <span>สิทธิ: <strong>{patient.rights}</strong></span>
              </div>
            </div>
          </div>

          {/* Complete & Next Visit Buttons */}
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNextVisitModalOpen(true)}
                disabled={savingEmr}
                className="px-4 py-3 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-sky-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Calendar className="w-4 h-4" />
                <span>บันทึก + นัดครั้งถัดไป</span>
              </button>
              <button
                type="button"
                onClick={() => handleCompleteAndSendToBilling()}
                disabled={savingEmr}
                className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>ส่งไปห้องชำระเงิน</span>
              </button>
            </div>
            <span className="text-[11px] text-emerald-700 font-semibold">
              {currentUserRole === 'DENTIST'
                ? '👉 กด "ส่งไปห้องชำระเงิน" หรือ "บันทึก + นัดครั้งถัดไป" เพื่อส่งคิวไปเคาน์เตอร์และกลับหน้าคิวหมอ'
                : '👉 พอกดแล้ว ระบบจะสร้างบิลและส่งคิวไปห้องชำระเงินทันที'}
            </span>
          </div>
        </div>

        {/* CLINICAL SAFETY WARNING: Drug Allergies Banner */}
        {(patient.drugAllergies || patient.chronicDiseases) && (
          <div className="p-4 rounded-xl bg-rose-50 border-2 border-rose-400 flex items-start gap-3 text-xs">
            <ShieldAlert className="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              {patient.drugAllergies && (
                <p className="text-rose-950 font-black text-sm">
                  ⚠️ ระวังแพ้ยา: {patient.drugAllergies}
                </p>
              )}
              {patient.chronicDiseases && (
                <p className="text-amber-900 font-bold text-xs">
                  🩺 โรคประจำตัว: {patient.chronicDiseases}
                </p>
              )}
              {patient.currentMedications && (
                <p className="text-slate-700 font-medium">
                  💊 ยาประจำตัว: {patient.currentMedications}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Pre-Op Vital Signs & Anesthesia Safety Bar (Easy Touch Inputs) */}
        <div
          className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 text-xs transition-colors ${
            isHighBp ? 'bg-rose-50 border-rose-300' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <HeartPulse className={`w-5 h-5 ${isHighBp ? 'text-rose-600 animate-bounce' : 'text-sky-600'}`} />
            <div>
              <span className="font-bold text-slate-800 block">
                สัญญาณชีพก่อนทำฟัน & ยาชา (Pre-Op Vital Signs)
              </span>
              {isHighBp ? (
                <span className="text-rose-700 font-bold">
                  ⚠️ ความดันโลหิตสูงเกิน 140/90 mmHg! โปรดระวังการฉีดยาชาที่มีส่วนผสมของ Adrenaline หรือการถอนฟัน
                </span>
              ) : (
                <span className="text-emerald-700 font-semibold">
                  ✓ ความดันโลหิตอยู่ในเกณฑ์ปลอดภัยพร้อมทำหัตถการ
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-300">
              <span className="text-slate-500 font-semibold">ความดัน (BP):</span>
              <input
                type="number"
                value={bpSystolic}
                onChange={(e) => setBpSystolic(e.target.value)}
                className="w-12 text-center font-mono font-bold text-slate-900 border-b border-slate-300 focus:outline-none"
              />
              <span>/</span>
              <input
                type="number"
                value={bpDiastolic}
                onChange={(e) => setBpDiastolic(e.target.value)}
                className="w-12 text-center font-mono font-bold text-slate-900 border-b border-slate-300 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">mmHg</span>
            </div>

            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-300">
              <span className="text-slate-500 font-semibold">ชีพจร:</span>
              <input
                type="number"
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                className="w-10 text-center font-mono font-bold text-slate-900 border-b border-slate-300 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400">bpm</span>
            </div>

            <select
              value={anesthesiaNote}
              onChange={(e) => setAnesthesiaNote(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
            >
              <option value="ไม่ต้องฉีดยาชา">ยาชา: ไม่ต้องฉีดยาชา</option>
              <option value="Mepivacaine 2% with Adrenaline (1 หลอด)">ยาชา: Mepivacaine 2% + Adrenaline (1 หลอด)</option>
              <option value="Mepivacaine 2% with Adrenaline (2 หลอด)">ยาชา: Mepivacaine 2% + Adrenaline (2 หลอด)</option>
              <option value="Mepivacaine 3% Plain ไม่ผสม Adrenaline (สำหรับคนไข้ความดันสูง)">
                ยาชา: Mepivacaine 3% Plain (ไร้ Adrenaline - ความดันสูง)
              </option>
              <option value="ทายาชาเฉพาะที่ (Topical Gel)">ยาชา: ทายาชาเฉพาะที่ (Topical Gel)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): 1-Click SOAP Note Templates & Tooth Chart */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-sky-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    บันทึกการตรวจรักษา
                  </h3>
                </div>
              </div>
              {medicalRecord?.isSigned ? (
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>ลงนามแล้ว</span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  กำลังบันทึก
                </span>
              )}
            </div>

            {emrSaveMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between gap-2 text-xs text-emerald-900 font-bold">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{emrSaveMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEmrSaveMessage(null)}
                  className="text-emerald-600 hover:text-emerald-800"
                >
                  ✕
                </button>
              </div>
            )}

            {emrSaveError && (
              <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl flex items-center justify-between gap-2 text-xs text-rose-900 font-bold">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{emrSaveError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEmrSaveError(null)}
                  className="text-rose-600 hover:text-rose-800"
                >
                  ✕
                </button>
              </div>
            )}

            {/* If signed previously: show clear green saved status */}
            {medicalRecord?.isSigned && !isEditingSigned && (
              <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-900 font-bold">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  เวชระเบียนนี้ถูกบันทึกและลงนามเรียบร้อยแล้ว
                  {medicalRecord?.updatedAt
                    ? ` (${new Date(medicalRecord.updatedAt).toLocaleTimeString('th-TH', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })} น.)`
                    : ''}
                </span>
              </div>
            )}

            {medicalRecord?.isSigned && isEditingSigned && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl space-y-1.5 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-bold text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>ระบุเหตุผลสั้นๆ สำหรับการแก้ไขเวชระเบียนที่ลงนามแล้ว:</span>
                </div>
                <input
                  type="text"
                  placeholder="เช่น เพิ่มรายละเอียดซี่ฟัน..."
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="w-full px-3 py-1.5 border border-amber-300 rounded-lg bg-white"
                />
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">1. หัตถการที่ทำในวันนี้ (Treatment Done)</label>
                <textarea
                  rows={2}
                  disabled={Boolean(medicalRecord?.isSigned && !isEditingSigned)}
                  value={treatmentDescription}
                  onChange={(e) => setTreatmentDescription(e.target.value)}
                  placeholder="รายละเอียดการรักษา..."
                  className={`w-full px-3 py-2 border border-slate-300 rounded-xl ${
                    medicalRecord?.isSigned && !isEditingSigned ? 'bg-slate-50 text-slate-600' : 'bg-white'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">2. คำแนะนำหลังรักษา</label>
                  <textarea
                    rows={2}
                    disabled={Boolean(medicalRecord?.isSigned && !isEditingSigned)}
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    className={`w-full px-3 py-1.5 border border-slate-300 rounded-xl ${
                      medicalRecord?.isSigned && !isEditingSigned ? 'bg-slate-50 text-slate-600' : 'bg-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">3. แผนการนัดครั้งต่อไป</label>
                  <textarea
                    rows={2}
                    disabled={Boolean(medicalRecord?.isSigned && !isEditingSigned)}
                    value={followUpPlan}
                    onChange={(e) => setFollowUpPlan(e.target.value)}
                    className={`w-full px-3 py-1.5 border border-slate-300 rounded-xl ${
                      medicalRecord?.isSigned && !isEditingSigned ? 'bg-slate-50 text-slate-600' : 'bg-white'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
              {medicalRecord?.isSigned ? (
                !isEditingSigned ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingSigned(true)}
                    className="px-4 py-2 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-xl shadow-xs transition-colors"
                  >
                    ✏️ แก้ไขเวชระเบียน
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingSigned(false);
                        setEditReason('');
                        fetchEmrData();
                      }}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                    >
                      ยกเลิกการแก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEmr(true)}
                      disabled={savingEmr}
                      className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm flex items-center gap-1.5"
                    >
                      <FileCheck className="w-4 h-4" />
                      <span>ยืนยันบันทึกการแก้ไข</span>
                    </button>
                  </>
                )
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleSaveEmr(false)}
                    disabled={savingEmr}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                  >
                    พักบันทึกชั่วคราว
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveEmr(true)}
                    disabled={savingEmr}
                    className="px-5 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-sm flex items-center gap-1.5"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>บันทึกและลงนามเวชระเบียน</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* FDI Tooth Chart Component */}
          <FdiToothChart
            patientId={patient.id}
            toothConditions={patient.toothConditions || []}
            onConditionAdded={fetchEmrData}
          />
        </div>

        {/* Right Column (5 cols): Tabbed Treatment / Ortho Package / Medication */}
        <div className="lg:col-span-5 space-y-5">
          {/* 3-Tab Switcher */}
          <div className="bg-white rounded-2xl p-1.5 shadow-sm border border-slate-200 grid grid-cols-3 gap-1.5 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setRightTab('TREATMENT')}
              className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                rightTab === 'TREATMENT'
                  ? 'bg-gradient-to-r from-sky-600 to-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>การรักษา</span>
              {visit.treatmentItems?.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    rightTab === 'TREATMENT' ? 'bg-white/25 text-white' : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {visit.treatmentItems.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setRightTab('ORTHO')}
              className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                rightTab === 'ORTHO'
                  ? 'bg-gradient-to-r from-sky-600 to-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>แพ็กเกจจัดฟัน</span>
              {patientOrthoPackages.some((p) => p.status === 'ACTIVE') && (
                <span
                  className={`w-2 h-2 rounded-full ${
                    rightTab === 'ORTHO' ? 'bg-amber-300' : 'bg-teal-500'
                  }`}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setRightTab('MEDICATION')}
              className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                rightTab === 'MEDICATION'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>ยา และสินค้า</span>
              {visit.prescriptionItems?.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    rightTab === 'MEDICATION'
                      ? 'bg-white/25 text-white'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {visit.prescriptionItems.length}
                </span>
              )}
            </button>
          </div>

          {/* TAB 1: TREATMENT ITEMS */}
          {rightTab === 'TREATMENT' && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-800">
                1. คิดค่ารักษา / หัตถการ (กดปุ่มเดียวเพิ่มเข้าบิลทันที)
              </h3>
            </div>

            {/* Optional Tooth Number Input before clicking a procedure button */}
            <div className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
              <span className="font-bold text-slate-700">ระบุซี่ฟัน (ถ้ามี):</span>
              <input
                type="text"
                placeholder="เช่น 16, 36, 48"
                value={toothNumber}
                onChange={(e) => setToothNumber(e.target.value)}
                className="w-28 px-2.5 py-1 border border-slate-300 rounded-lg bg-white font-mono font-bold text-center"
              />
              <span className="text-[11px] text-slate-400">แล้วกดปุ่มหัตถการด้านล่างได้เลย</span>
            </div>

            {/* 1-Click Big Procedure Buttons */}
            <div className="grid grid-cols-2 gap-2">
              {QUICK_PROCEDURES.map((proc) => (
                <button
                  key={proc.code}
                  type="button"
                  disabled={procLoading}
                  onClick={() => handleQuickAddProcedure(proc.code, proc.name, proc.price)}
                  className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${proc.color}`}
                >
                  <span className="text-xs font-bold leading-snug">+ {proc.name}</span>
                  <span className="text-[11px] font-mono font-black mt-1">
                    {proc.price.toLocaleString()} บาท
                  </span>
                </button>
              ))}
            </div>

            {/* Custom Price / Discount Expandable Form */}
            <details className="text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-200">
              <summary className="font-semibold text-slate-600 cursor-pointer">
                ⚙️ ปรับราคาเองหรือให้ส่วนลดพิเศษ (คลิกเพื่อเปิด)
              </summary>
              <form onSubmit={handleAddProcedure} className="space-y-2.5 pt-3">
                <input
                  type="text"
                  value={procedureName}
                  onChange={(e) => setProcedureName(e.target.value)}
                  placeholder="ชื่อหัตถการ..."
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500">ราคา (บาท)</label>
                    <input
                      type="number"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className="w-full px-2.5 py-1 border border-slate-300 rounded-lg bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">ส่วนลด (บาท)</label>
                    <input
                      type="number"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className="w-full px-2.5 py-1 border border-slate-300 rounded-lg bg-white font-mono"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={procLoading}
                  className="w-full py-1.5 bg-sky-600 text-white font-bold rounded-lg"
                >
                  + บันทึกรายการที่กำหนดเอง
                </button>
              </form>
            </details>

            {/* Note for Treatment Tab */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700">
                  โน้ต / หมายเหตุการรักษา (ส่งให้เคาน์เตอร์)
                </label>
                {tabNoteSavedMsg && rightTab === 'TREATMENT' && (
                  <span className="text-[10px] font-bold text-emerald-700">{tabNoteSavedMsg}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['ให้ส่วนลดพิเศษ', 'แบ่งจ่ายค่าบริการ', 'นัดติดตามอาการ'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setTreatmentTabNote((prev) =>
                        prev.trim()
                          ? prev.includes(tag)
                            ? prev
                            : `${prev.trim()} • ${tag}`
                          : tag
                      )
                    }
                    className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-sky-50 text-slate-600 hover:text-sky-800 border border-slate-200 text-[10px] font-semibold"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={treatmentTabNote}
                  onChange={(e) => setTreatmentTabNote(e.target.value)}
                  placeholder="บันทึกโน้ตเพิ่มเติมเกี่ยวกับการรักษาหรือค่าใช้จ่าย..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  disabled={savingTabNote || !treatmentTabNote.trim()}
                  onClick={() =>
                    handleSaveTabNote('โน้ตการรักษา', treatmentTabNote, () => setTreatmentTabNote(''))
                  }
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-40 self-end shrink-0"
                >
                  บันทึกโน้ต
                </button>
              </div>
            </div>
          </div>
          )}

          {/* TAB 2: ORTHO PACKAGES (Clinic Signature Design) */}
          {rightTab === 'ORTHO' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    คอร์ส &amp; แพ็กเกจจัดฟัน
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    เลือกแพ็กเกจ ปรับเงื่อนไขเฉพาะบุคคล บันทึกโน้ต และคิดค่างวดเข้าบิลได้ทันที
                  </p>
                </div>
                <div className="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomOrthoMode(false);
                      setOrthoError(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      !customOrthoMode ? 'bg-white text-sky-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    แพ็กเกจคลินิก
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomOrthoMode(true);
                      setOrthoError(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      customOrthoMode ? 'bg-white text-sky-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    เฉพาะบุคคล
                  </button>
                </div>
              </div>

              {orthoError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {orthoError}
                </div>
              )}
              {orthoMessage && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  {orthoMessage}
                </div>
              )}

              {/* Active Ortho Package for this patient */}
              {patientOrthoPackages
                .filter((p) => p.status === 'ACTIVE')
                .map((activePkg) => {
                  const nextInst = activePkg.installments?.find(
                    (inst: any) => inst.status === 'PENDING'
                  );
                  return (
                    <div
                      key={activePkg.id}
                      className="p-4 rounded-2xl bg-gradient-to-br from-sky-50 to-teal-50/70 border border-teal-200 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold">
                            คอร์สจัดฟันปัจจุบัน
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-900 mt-1">
                            {activePkg.packageName}
                          </h4>
                          <p className="text-[11px] text-teal-900">
                            ยอดรวม {formatCurrency(activePkg.totalAmount)} • ชำระแล้ว{' '}
                            {formatCurrency(activePkg.paidAmount)} • คงเหลือ{' '}
                            <strong>{formatCurrency(activePkg.balanceDue)}</strong>
                          </p>
                          {activePkg.notes && (
                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 mt-1.5">
                              📝 โน้ต: {activePkg.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <input
                          type="text"
                          value={orthoAdjUpper}
                          onChange={(e) => setOrthoAdjUpper(e.target.value)}
                          placeholder="ลวดบน (เช่น .016 NiTi)"
                          className="px-2.5 py-1.5 rounded-xl border border-teal-200 bg-white"
                        />
                        <input
                          type="text"
                          value={orthoAdjLower}
                          onChange={(e) => setOrthoAdjLower(e.target.value)}
                          placeholder="ลวดล่าง (เช่น .016 SS)"
                          className="px-2.5 py-1.5 rounded-xl border border-teal-200 bg-white"
                        />
                        <input
                          type="text"
                          value={orthoAdjElastic}
                          onChange={(e) => setOrthoAdjElastic(e.target.value)}
                          placeholder="ยางดึงฟัน / สียาง"
                          className="px-2.5 py-1.5 rounded-xl border border-teal-200 bg-white"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            value={orthoChargeInstallment}
                            onChange={(e) => setOrthoChargeInstallment(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-teal-200 bg-white font-mono font-bold text-right"
                          />
                          <span className="text-[11px] text-teal-900 shrink-0">บาท</span>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={orthoAdjNotes}
                        onChange={(e) => setOrthoAdjNotes(e.target.value)}
                        placeholder="รายละเอียดการปรับเครื่องมือ..."
                        className="w-full px-2.5 py-1.5 rounded-xl border border-teal-200 bg-white text-xs"
                      />

                      <button
                        type="button"
                        disabled={orthoLoading}
                        onClick={async () => {
                          setOrthoLoading(true);
                          setOrthoError(null);
                          setOrthoMessage(null);
                          try {
                            await fetch('/api/ortho/patient-packages', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'ADJUSTMENT_LOG',
                                patientOrthoPackageId: activePkg.id,
                                upperArchWire: orthoAdjUpper,
                                lowerArchWire: orthoAdjLower,
                                elasticNotes: orthoAdjElastic,
                                procedureNotes: orthoAdjNotes,
                              }),
                            });
                            const amt = Number(orthoChargeInstallment) || 0;
                            if (amt > 0) {
                              await handleQuickAddProcedure(
                                'D70',
                                `ปรับเครื่องมือจัดฟัน (${activePkg.packageName}${
                                  nextInst ? ` งวดที่ ${nextInst.installmentNo}` : ''
                                })`,
                                amt
                              );
                            }
                            setOrthoMessage('บันทึกปรับเครื่องมือและเพิ่มค่างวดเข้าบิลวันนี้แล้ว');
                            await fetchPatientOrtho();
                          } catch {
                            setOrthoError('ไม่สามารถบันทึกข้อมูลจัดฟันได้');
                          } finally {
                            setOrthoLoading(false);
                          }
                        }}
                        className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                      >
                        {orthoLoading
                          ? 'กำลังบันทึก...'
                          : '+ บันทึกปรับเครื่องมือ & คิดค่างวดเข้าบิลวันนี้'}
                      </button>
                    </div>
                  );
                })}

              {/* Start New / Custom Ortho Package (Visual Card Style) */}
              <div className="space-y-3">
                {customOrthoMode ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ชื่อแพ็กเกจเฉพาะบุคคล
                    </label>
                    <input
                      type="text"
                      value={customOrthoName}
                      onChange={(e) => setCustomOrthoName(e.target.value)}
                      placeholder="เช่น จัดฟันโลหะเคสพิเศษ (คุณ...)"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <span className="block text-[11px] font-bold text-slate-700">
                      เลือกแพ็กเกจจัดฟัน (คลิกที่การ์ด):
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {orthoPackages.map((p) => {
                        const active = selectedOrthoPkgId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedOrthoPkgId(p.id);
                              setOrthoPrice(String(p.totalAmount));
                              setOrthoDownPayment(String(p.downPayment));
                              setOrthoInstallmentCount(String(p.installmentCount));
                              setOrthoInstallmentAmount(String(p.installmentAmount));
                            }}
                            className={`p-3.5 rounded-2xl border text-left transition-all relative ${
                              active
                                ? 'bg-gradient-to-br from-sky-600 to-teal-600 text-white border-transparent shadow-md ring-2 ring-sky-200'
                                : 'bg-sky-50/40 hover:bg-white text-slate-800 border-slate-200 border-l-4 border-l-teal-500 hover:border-sky-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="text-xs font-extrabold leading-snug">{p.name}</div>
                              {active && (
                                <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[9px] font-bold shrink-0">
                                  เลือกอยู่
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-sm font-mono font-black mt-1.5 ${
                                active ? 'text-white' : 'text-sky-700'
                              }`}
                            >
                              {Number(p.totalAmount).toLocaleString()} ฿
                            </div>
                            <div
                              className={`text-[10px] mt-0.5 ${
                                active ? 'text-sky-100' : 'text-slate-500'
                              }`}
                            >
                              ดาวน์ {Number(p.downPayment).toLocaleString()} ฿ • {p.installmentCount} งวด
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Summary & Editable Pricing Strip */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50/90 to-teal-50/70 border border-sky-200/80 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        ราคาแพ็กเกจ (บาท)
                      </label>
                      <input
                        type="number"
                        value={orthoPrice}
                        onChange={(e) => setOrthoPrice(e.target.value)}
                        placeholder="เช่น 38000"
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        เงินดาวน์ (บาท)
                      </label>
                      <input
                        type="number"
                        value={orthoDownPayment}
                        onChange={(e) => setOrthoDownPayment(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        จำนวนงวด
                      </label>
                      <input
                        type="number"
                        value={orthoInstallmentCount}
                        onChange={(e) => setOrthoInstallmentCount(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        ผ่อนงวดละ (บาท)
                      </label>
                      <input
                        type="number"
                        value={orthoInstallmentAmount}
                        onChange={(e) => setOrthoInstallmentAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-xl bg-white font-mono font-bold"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    * ราคาแพ็กเกจและงวดผ่อนสามารถปรับเปลี่ยนได้ตามแพทย์กำหนด
                  </p>
                </div>

                {/* Note for Ortho Package */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">
                      โน้ต / หมายเหตุแพ็กเกจจัดฟัน
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['ติดเครื่องมือบนก่อน', 'รอเคลียร์ช่องปาก', 'แบ่งจ่ายเงินดาวน์'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setOrthoPkgNotes((prev) =>
                            prev.trim()
                              ? prev.includes(tag)
                                ? prev
                                : `${prev.trim()} • ${tag}`
                              : tag
                          )
                        }
                        className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-sky-50 text-slate-600 hover:text-sky-800 border border-slate-200 text-[10px] font-semibold"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={orthoPkgNotes}
                    onChange={(e) => setOrthoPkgNotes(e.target.value)}
                    placeholder="บันทึกโน้ตเพิ่มเติมสำหรับคอร์สจัดฟัน เช่น เงื่อนไขพิเศษ, แผนถอนฟัน..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chargeDownPaymentToday}
                    onChange={(e) => setChargeDownPaymentToday(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600"
                  />
                  <span>
                    เพิ่มยอดเงินดาวน์ ({Number(orthoDownPayment || 0).toLocaleString()} บาท) เข้าบิลวันนี้ทันที
                  </span>
                </label>

                <button
                  type="button"
                  disabled={orthoLoading}
                  onClick={async () => {
                    if (!customOrthoMode && !selectedOrthoPkgId) {
                      setOrthoError('กรุณาเลือกแพ็กเกจจัดฟันก่อน');
                      return;
                    }
                    if (customOrthoMode && (!customOrthoName.trim() || !orthoPrice)) {
                      setOrthoError('กรุณาระบุชื่อและราคาแพ็กเกจเฉพาะบุคคล');
                      return;
                    }
                    setOrthoLoading(true);
                    setOrthoError(null);
                    setOrthoMessage(null);
                    try {
                      const res = await fetch('/api/ortho/patient-packages', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          patientId: patient.id,
                          packageId: customOrthoMode ? undefined : selectedOrthoPkgId,
                          customName: customOrthoMode ? customOrthoName.trim() : undefined,
                          customTotalAmount: orthoPrice ? Number(orthoPrice) : undefined,
                          customDownPayment: orthoDownPayment ? Number(orthoDownPayment) : 0,
                          customInstallmentCount: orthoInstallmentCount
                            ? Number(orthoInstallmentCount)
                            : 12,
                          customInstallmentAmount: orthoInstallmentAmount
                            ? Number(orthoInstallmentAmount)
                            : undefined,
                          notes: orthoPkgNotes.trim() || undefined,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'ไม่สามารถเริ่มแพ็กเกจได้');

                      const dp = Number(orthoDownPayment || 0);
                      if (chargeDownPaymentToday && dp > 0) {
                        await handleQuickAddProcedure(
                          'D70',
                          `เริ่มแพ็กเกจจัดฟัน: ${data.patientPackage?.packageName || customOrthoName} (เงินดาวน์)`,
                          dp
                        );
                      }

                      setOrthoMessage('เริ่มแพ็กเกจจัดฟันให้คนไข้เรียบร้อยแล้ว');
                      setCustomOrthoMode(false);
                      setCustomOrthoName('');
                      setOrthoPkgNotes('');
                      await fetchPatientOrtho();
                    } catch (err: any) {
                      setOrthoError(err?.message || 'ไม่สามารถเริ่มแพ็กเกจได้');
                    } finally {
                      setOrthoLoading(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 transition-all"
                >
                  {orthoLoading ? 'กำลังเริ่มแพ็กเกจ...' : '✓ เริ่มแพ็กเกจจัดฟัน'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: MEDICATION & PRODUCTS */}
          {rightTab === 'MEDICATION' && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-800">
                  2. สั่งจ่ายยา & พิมพ์สติกเกอร์ซองยา (1-Click ชุดยา)
                </h3>
              </div>
              {visit.prescriptionItems && visit.prescriptionItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPrintAllLabelsModal(true)}
                  className="px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>พิมพ์ฉลากยาทั้งหมด ({visit.prescriptionItems.length})</span>
                </button>
              )}
            </div>

            {prescError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{prescError}</span>
              </div>
            )}
            {prescWarning && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{prescWarning}</span>
              </div>
            )}

            {/* 1-Click Drug Set Buttons */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-emerald-900 block">
                กดเลือกชุดยาสำเร็จรูป (เพิ่มยาครบชุดในคลิกเดียว):
              </span>
              {QUICK_DRUG_SETS.map((set, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={prescLoading}
                  onClick={() => handleApplyDrugSet(set.items)}
                  className="w-full p-2.5 rounded-xl border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-600 hover:text-white text-emerald-950 text-left transition-all text-xs font-bold flex items-center justify-between"
                >
                  <span>{set.title}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-white/80 text-emerald-900 shrink-0">
                    + สั่งชุดนี้
                  </span>
                </button>
              ))}
            </div>

            {/* Single Drug Manual Addition */}
            <details className="text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-200">
              <summary className="font-semibold text-slate-600 cursor-pointer">
                + สั่งยารายตัวเพิ่มเติม (คลิกเพื่อเปิด)
              </summary>
              <form onSubmit={handleAddPrescription} className="space-y-2.5 pt-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 relative" ref={drugDropdownRef}>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={drugName}
                        onFocus={() => setIsDrugDropdownOpen(true)}
                        onChange={(e) => {
                          setDrugName(e.target.value);
                          setIsDrugDropdownOpen(true);
                        }}
                        placeholder="พิมพ์ค้นหายา หรือระบุชื่อยา..."
                        className="w-full pl-8 pr-7 py-1.5 border border-slate-300 rounded-lg bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      {drugName && (
                        <button
                          type="button"
                          aria-label="ล้างชื่อยา"
                          onClick={() => {
                            setDrugName('');
                            setIsDrugDropdownOpen(true);
                          }}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {isDrugDropdownOpen && (
                      <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                        {drugOptions
                          .filter((d) =>
                            d.name.toLowerCase().includes(drugName.trim().toLowerCase())
                          )
                          .map((d) => (
                            <button
                              key={d.name}
                              type="button"
                              onClick={() => {
                                setDrugName(d.name);
                                if (d.defaultDosage) {
                                  setDosageInstructions(d.defaultDosage);
                                }
                                setIsDrugDropdownOpen(false);
                              }}
                              className={`w-full px-3 py-2 text-left text-xs hover:bg-emerald-50 transition-colors flex items-center justify-between gap-2 ${
                                drugName === d.name ? 'bg-emerald-50 font-bold text-emerald-900' : 'text-slate-700'
                              }`}
                            >
                              <span className="truncate">{d.name}</span>
                            </button>
                          ))}
                        {drugOptions.filter((d) =>
                          d.name.toLowerCase().includes(drugName.trim().toLowerCase())
                        ).length === 0 && (
                          <div className="px-3 py-2.5 text-[11px] text-slate-500">
                            ไม่พบในรายการมาตรฐาน (สามารถกดสั่งยาชื่อ &quot;{drugName.trim()}&quot; ได้เลย)
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <input
                      type="number"
                      value={drugQty}
                      onChange={(e) => setDrugQty(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-center font-mono"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={dosageInstructions}
                  onChange={(e) => setDosageInstructions(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="submit"
                  disabled={prescLoading}
                  className="w-full py-1.5 bg-emerald-600 text-white font-bold rounded-lg"
                >
                  + เพิ่มยา
                </button>
              </form>
            </details>

            {/* Prescribed Drugs List */}
            <div className="border-t border-slate-100 pt-2 space-y-2">
              {visit.prescriptionItems && visit.prescriptionItems.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {visit.prescriptionItems.map((pi: any) => (
                    <div key={pi.id} className="py-2 flex items-center justify-between text-xs gap-2">
                      <div>
                        <span className="font-bold text-slate-800">{pi.drugName}</span>{' '}
                        <span className="text-emerald-700 font-bold">({pi.quantity} {pi.unit})</span>
                        <p className="text-[11px] text-slate-500">{pi.dosageInstructions}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPrintableLabel(pi)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-[11px] flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" />
                          <span>ฉลาก</span>
                        </button>
                        <button
                          type="button"
                          disabled={prescLoading}
                          onClick={() => handleDeletePrescription(pi.id)}
                          title="ลบรายการยานี้และคืนสต็อก"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">ยังไม่มีรายการสั่งยาในรอบนี้</p>
              )}
            </div>

            {/* Note for Medication Tab */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700">
                  โน้ต / หมายเหตุการจ่ายยา (ส่งให้เคาน์เตอร์/ห้องยา)
                </label>
                {tabNoteSavedMsg && rightTab === 'MEDICATION' && (
                  <span className="text-[10px] font-bold text-emerald-700">{tabNoteSavedMsg}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['อธิบายวิธีทานยาซ้ำ', 'ระวังแพ้ยา', 'จ่ายยาเพิ่มพิเศษ'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setMedicationTabNote((prev) =>
                        prev.trim()
                          ? prev.includes(tag)
                            ? prev
                            : `${prev.trim()} • ${tag}`
                          : tag
                      )
                    }
                    className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-800 border border-slate-200 text-[10px] font-semibold"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={medicationTabNote}
                  onChange={(e) => setMedicationTabNote(e.target.value)}
                  placeholder="บันทึกโน้ตเพิ่มเติมเกี่ยวกับการจ่ายยาหรือสินค้า..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  disabled={savingTabNote || !medicationTabNote.trim()}
                  onClick={() =>
                    handleSaveTabNote('โน้ตจ่ายยา', medicationTabNote, () => setMedicationTabNote(''))
                  }
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40 self-end shrink-0"
                >
                  บันทึกโน้ต
                </button>
              </div>
            </div>
          </div>
          )}

          {/* Always-visible Daily Billing Summary Across All Tabs */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-gradient-to-r from-sky-900 via-teal-900 to-slate-900 text-white flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold">
                สรุปรายการค่ารักษาวันนี้ ({visit.treatmentItems?.length || 0} รายการ)
              </span>
              <span className="text-sm font-black font-mono text-emerald-300">
                รวม{' '}
                {formatCurrency(
                  (visit.treatmentItems || []).reduce((s: number, i: any) => s + i.netAmount, 0)
                )}
              </span>
            </div>
            <div className="p-4">
              {visit.treatmentItems && visit.treatmentItems.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-1 text-center">
                  ยังไม่มีรายการค่ารักษา/ยาในบิลวันนี้
                </p>
              ) : (
                <div className="divide-y divide-slate-100 bg-slate-50/70 rounded-xl border border-slate-200 px-3">
                  {visit.treatmentItems.map((item: any) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900">
                          {item.procedureName} {item.toothNumber ? `(ซี่ #${item.toothNumber})` : ''}
                        </span>
                        <span className="block text-[10px] text-sky-700 font-mono">
                          ค่ามือหมอ (DF {item.dfRate}%): {formatCurrency(item.dfFinal)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-slate-900">
                          {formatCurrency(item.netAmount)}
                        </span>
                        <button
                          type="button"
                          disabled={procLoading}
                          onClick={() => handleDeleteProcedure(item.id)}
                          title="ลบรายการนี้"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Single Drug Sticker Modal */}
      {printableLabel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-2 no-print">
              <h4 className="text-xs font-bold text-slate-800">สติกเกอร์ติดซองยา (Drug Sticker Label)</h4>
              <button
                type="button"
                onClick={() => setPrintableLabel(null)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ปิด
              </button>
            </div>

            <div className="p-4 rounded-xl border-2 border-slate-800 bg-white space-y-2 text-xs">
              <div className="text-center border-b pb-1">
                <p className="font-bold text-slate-900">คลินิกทันตกรรมหมอมิน หมอพรีม</p>
                <p className="text-[10px] text-slate-500">โทร. 02-123-4567, 089-999-8888</p>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>ชื่อ: <strong>{patient.title} {patient.firstNameTh} {patient.lastNameTh}</strong></span>
                <span className="font-mono">{patient.dn}</span>
              </div>
              <div className="py-1">
                <p className="font-black text-sm text-slate-900">{printableLabel.drugName}</p>
                <p className="text-xs text-slate-800 mt-1 font-semibold">{printableLabel.dosageInstructions}</p>
              </div>
              <div className="border-t pt-1 flex justify-between text-[10px] text-slate-500">
                <span>จำนวน: {printableLabel.quantity} {printableLabel.unit}</span>
                <span>วันที่: {formatThaiDate(new Date())}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>สั่งพิมพ์สติกเกอร์</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Print All Drug Stickers Modal */}
      {printAllLabelsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2 no-print">
              <h4 className="text-sm font-bold text-slate-800">
                พิมพ์สติกเกอร์ซองยาทั้งหมด ({visit.prescriptionItems?.length || 0} ซอง)
              </h4>
              <button
                type="button"
                onClick={() => setPrintAllLabelsModal(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                ปิดหน้าต่าง
              </button>
            </div>

            <div className="space-y-3">
              {visit.prescriptionItems?.map((pi: any) => (
                <div key={pi.id} className="p-4 rounded-xl border-2 border-slate-800 bg-white space-y-1.5 text-xs">
                  <div className="flex justify-between items-center border-b pb-1">
                    <span className="font-bold text-slate-900">คลินิกทันตกรรมหมอมิน หมอพรีม</span>
                    <span className="text-[10px] text-slate-500">วันที่ {formatThaiDate(new Date())}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>ผู้ป่วย: <strong>{patient.title} {patient.firstNameTh} {patient.lastNameTh}</strong></span>
                    <span className="font-mono font-bold">จำนวน: {pi.quantity} {pi.unit}</span>
                  </div>
                  <p className="font-black text-sm text-sky-900 pt-1">{pi.drugName}</p>
                  <p className="text-xs font-semibold text-slate-800">{pi.dosageInstructions}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl flex items-center gap-1.5 shadow-md"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์สติกเกอร์ทั้งหมดทันที</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <NextVisitModal
        isOpen={isNextVisitModalOpen}
        onClose={() => setIsNextVisitModalOpen(false)}
        visit={visit}
        onConfirmAndSendToBilling={handleCompleteAndSendToBilling}
      />
    </div>
  );
}
