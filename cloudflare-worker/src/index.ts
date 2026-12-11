interface Env {
  DB: D1Database;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

async function ensureSnapshotTable(db: D1Database) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS "CloudBackupSnapshot" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "backupLabel" TEXT NOT NULL,
        "createdBy" TEXT NOT NULL,
        "patientCount" INTEGER NOT NULL DEFAULT 0,
        "visitCount" INTEGER NOT NULL DEFAULT 0,
        "payloadJson" TEXT NOT NULL,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`
    )
    .run();
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/' || path === '/health') {
        return jsonResponse({
          ok: true,
          service: 'Min & Preem Dental Clinic — Cloudflare D1 Gateway',
          database: 'min-and-pream-clinic-db',
          timestamp: new Date().toISOString(),
        });
      }

      if (path === '/snapshots' && request.method === 'GET') {
        await ensureSnapshotTable(env.DB);
        const { results } = await env.DB.prepare(
          `SELECT id, backupLabel, createdBy, patientCount, visitCount, createdAt
           FROM "CloudBackupSnapshot"
           ORDER BY createdAt DESC
           LIMIT 20`
        ).all();
        return jsonResponse({ snapshots: results || [] });
      }

      if (path.startsWith('/snapshots/') && request.method === 'GET') {
        await ensureSnapshotTable(env.DB);
        const id = decodeURIComponent(path.replace('/snapshots/', ''));
        const snapshot = await env.DB.prepare(
          `SELECT * FROM "CloudBackupSnapshot" WHERE id = ?`
        )
          .bind(id)
          .first();

        if (!snapshot) {
          return jsonResponse({ error: 'Snapshot not found' }, 404);
        }
        return jsonResponse({ snapshot });
      }

      if (path === '/backup' && request.method === 'POST') {
        await ensureSnapshotTable(env.DB);
        const payload: any = await request.json();
        const id = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const patientCount = Array.isArray(payload?.data?.patients)
          ? payload.data.patients.length
          : 0;
        const visitCount = Array.isArray(payload?.data?.visits)
          ? payload.data.visits.length
          : 0;

        await env.DB.prepare(
          `INSERT INTO "CloudBackupSnapshot" (id, backupLabel, createdBy, patientCount, visitCount, payloadJson)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(
            id,
            String(payload?.backupLabel || 'สำรองข้อมูลคลินิก'),
            String(payload?.createdBy || 'ระบบอัตโนมัติ'),
            patientCount,
            visitCount,
            JSON.stringify(payload)
          )
          .run();

        return jsonResponse({
          success: true,
          id,
          patientCount,
          visitCount,
        });
      }

      if (path === '/d1/query' && request.method === 'POST') {
        const body: any = await request.json();
        const sql = String(body?.sql || '');
        const params = Array.isArray(body?.params) ? body.params : [];

        if (!sql) {
          return jsonResponse({ error: 'Missing sql' }, 400);
        }

        const stmt = env.DB.prepare(sql).bind(...params);
        const res = await stmt.run();
        return jsonResponse({ success: true, meta: res.meta });
      }

      return jsonResponse({ error: 'Not found' }, 404);
    } catch (err: any) {
      console.error('Worker error:', err);
      return jsonResponse({ error: err?.message || 'Internal error' }, 500);
    }
  },
};
