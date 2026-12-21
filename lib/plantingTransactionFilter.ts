const MONTH_ABBR_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_ABBR_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Build Prisma OR conditions matching any selected month (`'01'`..`'12'`) across
 * 2-digit/4-digit year date strings (`DD/MM/YY`, `DD/MM/YYYY`, `DD-Mon-YY`, ISO/dots)
 * as well as `tanggalDate` fallback when `tanggal` is empty.
 */
export function buildPlantingMonthOrConditions(monthList: string[]): Record<string, any>[] {
  const orConditions: Record<string, any>[] = [];
  for (const rawMonth of monthList) {
    const num = parseInt(String(rawMonth || '').trim(), 10);
    if (!Number.isFinite(num) || num < 1 || num > 12) continue;

    const mm = String(num).padStart(2, '0');
    const mShort = String(num);
    const abbrEn = MONTH_ABBR_EN[num - 1];
    const abbrId = MONTH_ABBR_ID[num - 1];

    orConditions.push({ tanggal: { contains: `/${mm}/`, mode: 'insensitive' } });
    if (mShort !== mm) {
      orConditions.push({ tanggal: { contains: `/${mShort}/`, mode: 'insensitive' } });
    }
    orConditions.push({ tanggal: { contains: `-${mm}-`, mode: 'insensitive' } });
    orConditions.push({ tanggal: { contains: `.${mm}.`, mode: 'insensitive' } });
    orConditions.push({ tanggal: { contains: `-${abbrEn}-`, mode: 'insensitive' } });
    if (abbrId !== abbrEn) {
      orConditions.push({ tanggal: { contains: `-${abbrId}-`, mode: 'insensitive' } });
    }
    orConditions.push({ tanggal: { contains: ` ${abbrId} `, mode: 'insensitive' } });
    if (abbrEn !== abbrId) {
      orConditions.push({ tanggal: { contains: ` ${abbrEn} `, mode: 'insensitive' } });
    }

    for (const yr of [2025, 2026, 2027]) {
      const startUtc = new Date(Date.UTC(yr, num - 1, 1, 0, 0, 0, 0) - 7 * 60 * 60 * 1000);
      const endUtc = new Date(Date.UTC(yr, num, 1, 0, 0, 0, 0) - 7 * 60 * 60 * 1000);
      orConditions.push({
        AND: [
          { OR: [{ tanggal: null }, { tanggal: '' }] },
          { tanggalDate: { gte: startUtc, lt: endUtc } },
        ],
      });
    }
  }
  return orConditions;
}

