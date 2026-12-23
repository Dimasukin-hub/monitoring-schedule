import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/shared/prisma';

const SAFE_JSON_KEY_RE = /^[a-zA-Z0-9_]+$/;

/**
 * Find Land IDs whose `aplikasiDetails` JSON text matches any of the provided patterns using parameterized SQL.
 */
export async function findLandIdsWithAplikasiTextPatterns(patterns: string[]): Promise<number[]> {
  const clean = patterns.map((p) => String(p || '').trim()).filter(Boolean);
  if (clean.length === 0) return [];

  const conditions = clean.map((p) => Prisma.sql`"aplikasiDetails"::text LIKE ${'%' + p + '%'}`);
  const rows = await prisma.$queryRaw<Array<{ id: number }>>(
    Prisma.sql`SELECT id FROM labita."Land" WHERE ${Prisma.join(conditions, ' OR ')}`
  );
  return rows.map((r) => r.id);
}

/**
 * Find Land IDs where any specified `aplikasiDetails` JSON field matches any pattern, or is non-empty when `patterns` is empty.
 */
export async function findLandIdsWithAplikasiFields(
  fields: string[],
  patterns: string[]
): Promise<number[]> {
  const safeFields = fields.filter((f) => SAFE_JSON_KEY_RE.test(f));
  if (safeFields.length === 0) return [];

  const cleanPatterns = patterns.map((p) => String(p || '').trim()).filter(Boolean);

  if (cleanPatterns.length > 0) {
    const conditions = safeFields.flatMap((f) =>
      cleanPatterns.map((p) => Prisma.sql`"aplikasiDetails"->>${f} LIKE ${'%' + p + '%'}`)
    );
    const rows = await prisma.$queryRaw<Array<{ id: number }>>(
      Prisma.sql`SELECT id FROM labita."Land" WHERE ${Prisma.join(conditions, ' OR ')}`
    );
    return rows.map((r) => r.id);
  }

  const conditions = safeFields.map(
    (f) =>
      Prisma.sql`("aplikasiDetails"->>${f} IS NOT NULL AND "aplikasiDetails"->>${f} != '' AND "aplikasiDetails"->>${f} != '-')`
  );
  const rows = await prisma.$queryRaw<Array<{ id: number }>>(
    Prisma.sql`SELECT id FROM labita."Land" WHERE ${Prisma.join(conditions, ' OR ')}`
  );
  return rows.map((r) => r.id);
}
