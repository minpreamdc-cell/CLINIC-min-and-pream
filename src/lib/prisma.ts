import { PrismaClient } from '@prisma/client';
import { PrismaD1 } from '@prisma/adapter-d1';
import { env as cfEnv } from 'cloudflare:workers';

const CLOUDFLARE_D1_GATEWAY_URL =
  process.env.CLOUDFLARE_BACKUP_WORKER_URL ||
  'https://min-and-pream-cloud-backup.minpream-dental.workers.dev';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Model name mapping to exact SQLite/D1 table names
const MODEL_TO_TABLE: Record<string, string> = {
  Branch: 'Branch',
  User: 'User',
  Doctor: 'Doctor',
  Room: 'Room',
  DoctorSchedule: 'DoctorSchedule',
  BlockedSlot: 'BlockedSlot',
  ClinicSetting: 'ClinicSetting',
  Patient: 'Patient',
  AppointmentType: 'AppointmentType',
  Appointment: 'Appointment',
  Visit: 'Visit',
  MedicalRecord: 'MedicalRecord',
  ToothCondition: 'ToothCondition',
  TreatmentPlan: 'TreatmentPlan',
  PrescriptionItem: 'PrescriptionItem',
  TreatmentItem: 'TreatmentItem',
  Invoice: 'Invoice',
  Payment: 'Payment',
  Receipt: 'Receipt',
  Deposit: 'Deposit',
  DoctorFeePayment: 'DoctorFeePayment',
  InsuranceClaim: 'InsuranceClaim',
  OrthoPackage: 'OrthoPackage',
  PatientOrthoPackage: 'PatientOrthoPackage',
  OrthoInstallment: 'OrthoInstallment',
  OrthoAdjustmentLog: 'OrthoAdjustmentLog',
  LabOrder: 'LabOrder',
  InventoryItem: 'InventoryItem',
  InventoryStock: 'InventoryStock',
  InventoryMovement: 'InventoryMovement',
  ProcedureStockLink: 'ProcedureStockLink',
  DailyClose: 'DailyClose',
  PatientDocument: 'PatientDocument',
  ProcedureCatalog: 'ProcedureCatalog',
  DiagnosisCatalog: 'DiagnosisCatalog',
  AuditLog: 'AuditLog',
};

async function syncRowToCloudflareD1(tableName: string, row: any) {
  try {
    if (!row || typeof row !== 'object') return;
    const keys = Object.keys(row).filter(
      (k) => row[k] !== undefined && typeof row[k] !== 'object' || row[k] instanceof Date || row[k] === null
    );
    if (keys.length === 0) return;

    const columns = keys.map((k) => `"${k}"`).join(', ');
    const placeholders = keys.map(() => '?').join(', ');
    const values = keys.map((k) => {
      const val = row[k];
      if (val instanceof Date) return val.toISOString();
      if (typeof val === 'boolean') return val ? 1 : 0;
      return val;
    });

    const sql = `INSERT OR REPLACE INTO "${tableName}" (${columns}) VALUES (${placeholders})`;
    await fetch(`${CLOUDFLARE_D1_GATEWAY_URL}/d1/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params: values }),
    });
  } catch {
    // Non-blocking background cloud sync
  }
}

async function deleteRowFromCloudflareD1(tableName: string, id: string) {
  try {
    await fetch(`${CLOUDFLARE_D1_GATEWAY_URL}/d1/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sql: `DELETE FROM "${tableName}" WHERE "id" = ?`,
        params: [id],
      }),
    });
  } catch {}
}

function createNodePrismaClient() {
  const client = new PrismaClient({
    log: ['error', 'warn'],
  });

  // Enable SQLite WAL mode & busy timeout for safe concurrent multi-device (LAN) access
  client.$executeRawUnsafe('PRAGMA journal_mode = WAL;').catch(() => {});
  client.$executeRawUnsafe('PRAGMA busy_timeout = 5000;').catch(() => {});

  // Real-time Write-Through Middleware to Cloudflare D1 (min-and-pream-clinic-db)
  client.$use(async (params, next) => {
    const result = await next(params);
    const tableName = params.model ? MODEL_TO_TABLE[params.model] : undefined;

    if (tableName && result) {
      if (
        params.action === 'create' ||
        params.action === 'update' ||
        params.action === 'upsert'
      ) {
        syncRowToCloudflareD1(tableName, result);
      } else if (params.action === 'delete' && result?.id) {
        deleteRowFromCloudflareD1(tableName, result.id);
      }
    }
    return result;
  });

  return client;
}

function getPrismaClient(): PrismaClient {
  if (cfEnv?.DB) {
    return new PrismaClient({
      adapter: new PrismaD1(cfEnv.DB),
      log: ['error', 'warn'],
    });
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createNodePrismaClient();
  }
  return globalForPrisma.prisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient() as any;
    if (prop === '$transaction' && cfEnv?.DB) {
      return async (arg: any, options?: any) => {
        if (typeof arg === 'function') {
          return await arg(client);
        }
        return await client.$transaction(arg, options);
      };
    }
    const val = client[prop];
    return typeof val === 'function' ? val.bind(client) : val;
  },
});
