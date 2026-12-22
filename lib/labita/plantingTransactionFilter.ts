const MONTH_ABBR_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_ABBR_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const PARSE_MONTH_MAP: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6,
  jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10,
  nov: 11, des: 12, dec: 12,
};

/**
 * Extract `{ year, month, day }` (1-indexed month/day, 4-digit year) from a PlantingDetail record,
 * supporting `DD/MM/YY`, `DD/MM/YYYY`, `DD-Mon-YY`, `YYYY-MM-DD`, and `tanggalDate` fallback in WIB.
 */
export function extractPlantingRecordYmd(rec: {
  tanggal?: string | null;
  tanggalDate?: Date | string | null;
}): { year: number; month: number; day: number } | null {
  const raw = rec.tanggal ? String(rec.tanggal).trim() : '';
  if (raw) {
    const slash = raw.split('/');
    if (slash.length === 3) {
      const d = parseInt(slash[0], 10);
      const m = parseInt(slash[1], 10);
      let y = parseInt(slash[2], 10);
      if (y > 0 && y < 100) y += 2000;
      if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 2000) {
        return { year: y, month: m, day: d };
      }
    }

    const dash = raw.split(/[-\s]+/);
    if (dash.length === 3) {
      if (dash[0].length === 4) {
        const y = parseInt(dash[0], 10);
        const m = parseInt(dash[1], 10);
        const d = parseInt(dash[2], 10);
        if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 2000) {
          return { year: y, month: m, day: d };
        }
      } else {
        const d = parseInt(dash[0], 10);
        const mKey = dash[1].toLowerCase().slice(0, 3);
        const m = PARSE_MONTH_MAP[mKey] ?? parseInt(dash[1], 10);
        let y = parseInt(dash[2], 10);
        if (y > 0 && y < 100) y += 2000;
        if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 2000) {
          return { year: y, month: m, day: d };
        }
      }
    }
  }

  if (rec.tanggalDate) {
    const dt = new Date(rec.tanggalDate);
    if (!isNaN(dt.getTime())) {
      const wib = new Date(dt.getTime() + 7 * 60 * 60 * 1000);
      return {
        year: wib.getUTCFullYear(),
        month: wib.getUTCMonth() + 1,
        day: wib.getUTCDate(),
      };
    }
  }

  return null;
}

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

