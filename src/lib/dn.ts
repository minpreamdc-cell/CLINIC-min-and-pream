import { prisma } from '@/lib/prisma';

/**
 * Generates the next patient code (DN) using DN- + 2-digit Buddhist Era year + 4-digit sequence.
 * Example for B.E. 2569 (2026): DN-690001, DN-690002, ...
 */
export async function generateNextPatientDn(): Promise<string> {
  const bangkokYearStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
  }).format(new Date());
  const ceYear = Number(bangkokYearStr) || new Date().getFullYear();
  const beYear2 = String(ceYear + 543).slice(-2); // e.g. "69" for 2569

  const existingThisYear = await prisma.patient.findMany({
    where: {
      OR: [
        { dn: { startsWith: `DN-${beYear2}` } },
        { dn: { startsWith: beYear2 } },
      ],
    },
    select: { dn: true },
  });

  let maxSeq = 0;
  const pattern = new RegExp(`^(?:DN-)?${beYear2}(\\d{4})$`, 'i');
  for (const row of existingThisYear) {
    const match = (row.dn || '').trim().match(pattern);
    if (match) {
      const seq = Number(match[1]);
      if (seq > maxSeq) maxSeq = seq;
    }
  }

  const nextSeq = maxSeq + 1;
  const generatedDn = `DN-${beYear2}${String(nextSeq).padStart(4, '0')}`;

  await prisma.clinicSetting
    .update({
      where: { id: 'default' },
      data: { nextDnNumber: nextSeq + 1 },
    })
    .catch(() => {});

  return generatedDn;
}
