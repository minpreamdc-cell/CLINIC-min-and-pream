import os from 'os';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const interfaces = os.networkInterfaces();
  const addresses: { name: string; address: string; url: string }[] = [];
  const port = process.env.PORT || '3000';

  for (const [name, nets] of Object.entries(interfaces)) {
    if (!nets) continue;
    for (const net of nets) {
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push({
          name,
          address: net.address,
          url: `http://${net.address}:${port}`,
        });
      }
    }
  }

  return NextResponse.json({
    hostname: os.hostname(),
    port,
    addresses,
  });
}
