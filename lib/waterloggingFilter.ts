const DB_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildMonthYearRangeCondition(
  fieldBulan: 'bulanDsmBk' | 'bulanDsmSt',
  fieldTahun: 'tahunDsmBk' | 'tahunDsmSt',
  rangeParam: string | null
) {
  if (!rangeParam || !rangeParam.includes(':')) return null;
  const [startPart, endPart] = rangeParam.split(':').map((p) => p.trim());
  const parseYm = (s: string) => {
    const m = s.match(/^(\d{4})-(\d{1,2})$/);
    if (!m) return null;
    const y = parseInt(m[1], 10);
    const mon = parseInt(m[2], 10);
    if (!Number.isFinite(y) || !Number.isFinite(mon) || mon < 1 || mon > 12) return null;
    return { year: y, monthIdx: mon - 1 };
  };

  const a = parseYm(startPart);
  const b = parseYm(endPart);
  if (!a || !b) return null;

  const keyA = a.year * 12 + a.monthIdx;
  const keyB = b.year * 12 + b.monthIdx;
  const low = Math.min(keyA, keyB);
  const high = Math.min(low + 240, Math.max(keyA, keyB));

  const byYear = new Map<number, string[]>();
  for (let k = low; k <= high; k++) {
    const y = Math.floor(k / 12);
    const mIdx = k % 12;
    const mName = DB_MONTH_NAMES[mIdx];
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(mName);
  }

  const yearOrConditions = Array.from(byYear.entries()).map(([y, months]) => ({
    AND: [
      { [fieldTahun]: y },
      { OR: months.map((m) => ({ [fieldBulan]: { equals: m, mode: 'insensitive' as const } })) },
    ],
  }));

  if (yearOrConditions.length === 0) return null;
  return yearOrConditions.length === 1 ? yearOrConditions[0] : { OR: yearOrConditions };
}

/**
 * Build Prisma `where` clause for `MasterWaterlogging` GET & Export endpoints.
 */
export function buildWaterloggingWhere(searchParams: URLSearchParams) {
  const search = searchParams.get('search')?.trim().toUpperCase();
  const wilayah = searchParams.get('wilayah');
  const dsmBkRange = searchParams.get('dsmBkRange');
  const dsmStRange = searchParams.get('dsmStRange');

  const andConditions: any[] = [];
  if (search) {
    andConditions.push({
      OR: [
        { lokasi: { contains: search, mode: 'insensitive' } },
        { dsmbkPlot: { contains: search, mode: 'insensitive' } },
        { dsmPlot: { contains: search, mode: 'insensitive' } },
      ],
    });
  }
  if (wilayah && wilayah !== 'ALL') {
    const wList = wilayah.split(',').map((w) => w.trim()).filter(Boolean);
    if (wList.length === 1) {
      andConditions.push({ wilayah: { contains: wList[0], mode: 'insensitive' } });
    } else if (wList.length > 1) {
      andConditions.push({
        OR: wList.map((w) => ({ wilayah: { contains: w, mode: 'insensitive' } })),
      });
    }
  }

  const bkCond = buildMonthYearRangeCondition('bulanDsmBk', 'tahunDsmBk', dsmBkRange);
  if (bkCond) andConditions.push(bkCond);

  const stCond = buildMonthYearRangeCondition('bulanDsmSt', 'tahunDsmSt', dsmStRange);
  if (stCond) andConditions.push(stCond);

  return andConditions.length > 0 ? { AND: andConditions } : {};
}

