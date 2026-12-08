/**
 * Perhitungan terpusat Prioritas pengiriman gorong-gorong (1, 2, 3, 4, atau '-').
 * Prioritas 5 telah dihapus; lokasi yang berstatus Close atau berada di luar Kelompok 1 & 2 bernilai '-'.
 *
 * Kelompok 1 (Prioritas 1 jika drop <= 50%, Prioritas 4 jika drop > 50%):
 *   - Status tanaman FC atau ST
 *   - Tahapan tanah Rotary FH2 (Rotary Finishing 2), Ridger, Jalan & Saluran, Siap Tanam, Proses Tanam, Selesai Tanam
 *
 * Kelompok 2 (Prioritas 2 jika drop <= 50%, Prioritas 3 jika drop > 50%):
 *   - Tahapan tanah MB 5 BTR s/d Finishing Rotary / Rotary FH1
 *     (MB 5 BTR, MB 2.5, MPH, NARDI, HR EKS MB, Bajak Awal, Subsoiler, SS1, SS2, Finishing Harrow, Finishing Rotary, Rotary FH1)
 */

export type GorongPrioritas = '1' | '2' | '3' | '4' | '-';

export interface ComputeGorongPrioritasInput {
  statusAll?: string | null;
  statusTanaman?: string | null;
  aktBk?: string | null;
  totalOrder?: number | null;
  totalDrop?: number | null;
  statusD40?: string | null;
  statusD60?: string | null;
  statusD80?: string | null;
  statusD100?: string | null;
}

const GROUP_1_ACT_TOKENS = [
  'rotary fh2',
  'rotary_fh2',
  'rotary finishing 2',
  'finishing rotary 2',
  'rotary 2',
  'fh2',
  '20.rotary',
  '20. rotary',
  'ridger',
  '21.ridger',
  '21. ridger',
  'jalan & saluran',
  'jalan & sal',
  'jalan saluran',
  'jalan_sal',
  'jln&sal',
  'jln & sal',
  'exmini',
  '22.jalan',
  '22. jalan',
  'siap tanam',
  'siap tnm',
  'siap_tanam',
  '22.siap',
  '22. siap',
  'proses tanam',
  'proses tnm',
  'mulai tanam',
  'mulai tnm',
  'proses_tnm',
  '23.proses',
  '23. proses',
  'selesai tanam',
  'selesai tnm',
  'sls tanam',
  'sls tnm',
  'sls_tanam',
  '24.sls',
  '24. sls',
  '24.selesai',
  '24. selesai',
];

const GROUP_2_ACT_TOKENS = [
  'mb 5 btr',
  'mb5 btr',
  'mb5_btr',
  'mb 2.5',
  'mb2.5',
  'mb25',
  'mph',
  'nardi',
  'hr eks mb',
  'hr_eks_mb',
  'bajak awal',
  'bajak_awal',
  'howard',
  '11.bajak',
  '11. bajak',
  'subsoiler',
  'ss1',
  'ss2',
  '17.subsoiler',
  '17. subsoiler',
  'finishing harrow',
  'finishing_harrow',
  '18.finishing harrow',
  '18. finishing harrow',
  '18.finishing_harrow',
  'finishing rotary',
  'finishing_rotary',
  'rotary fh1',
  'rotary_fh1',
  'rotary finishing 1',
  'finishing rotary 1',
  'fh1',
  '19.finishing rotary',
  '19. finishing rotary',
  '19.finishing_rotary',
];

export function isGroup1GorongStage(
  statusTanaman?: string | null,
  aktBk?: string | null
): boolean {
  const st = String(statusTanaman || '').trim().toUpperCase();
  if (st === 'FC' || st.endsWith('FC') || st === 'ST' || st.endsWith('ST')) {
    return true;
  }

  const akt = String(aktBk || '').trim().toLowerCase();
  if (!akt || akt === '-') return false;
  return GROUP_1_ACT_TOKENS.some((tok) => akt.includes(tok));
}

export function isGroup2GorongStage(aktBk?: string | null): boolean {
  const akt = String(aktBk || '').trim().toLowerCase();
  if (!akt || akt === '-') return false;
  return GROUP_2_ACT_TOKENS.some((tok) => akt.includes(tok));
}

export function computeGorongPrioritas({
  statusAll,
  statusTanaman,
  aktBk,
  totalOrder,
  totalDrop,
}: ComputeGorongPrioritasInput): GorongPrioritas {
  if (String(statusAll || '').trim().toLowerCase() === 'close') {
    return '-';
  }

  const ord = Number(totalOrder ?? 0);
  const drp = Number(totalDrop ?? 0);
  const pctDrop = ord > 0 ? (drp / ord) * 100 : drp > 0 ? 100 : 0;
  const isDropAbove50 = pctDrop > 50;

  if (isGroup1GorongStage(statusTanaman, aktBk)) {
    return isDropAbove50 ? '4' : '1';
  }

  if (isGroup2GorongStage(aktBk)) {
    return isDropAbove50 ? '3' : '2';
  }

  return '-';
}

// =============================================================================
// Dynamic UI Priority & Sort Configuration Helpers (Defaults match rules above)
// =============================================================================

export type GorongDropCondition = 'all' | 'lte_50' | 'gt_50';
export type GorongOpenDiameterKey = '40' | '60' | '80' | '100';
export type GorongSortCategoryKey = 'aktBk' | 'umurBulan' | 'tanggalOrder' | 'dsmBk' | 'dsmSt';
export type GorongSortDirection = 'asc' | 'desc';

export const GORONG_OPEN_DIAMETER_OPTIONS: Array<{ key: GorongOpenDiameterKey; label: string }> = [
  { key: '40', label: 'Ø40 Open' },
  { key: '60', label: 'Ø60 Open' },
  { key: '80', label: 'Ø80 Open' },
  { key: '100', label: 'Ø100 Open' },
];

const ALL_GORONG_OPEN_DIAMETERS: GorongOpenDiameterKey[] = ['40', '60', '80', '100'];

export interface GorongPriorityRuleEntry {
  priority: '1' | '2' | '3' | '4';
  activities: string[];
  dropCondition: GorongDropCondition;
  openDiameters?: GorongOpenDiameterKey[];
}

export interface GorongSortCategoryRule {
  key: GorongSortCategoryKey;
  label: string;
  enabled: boolean;
  direction: GorongSortDirection;
}

export interface GorongPrioritySettings {
  isCustomized: boolean;
  priorities: GorongPriorityRuleEntry[];
  sortCategories: GorongSortCategoryRule[];
}

export const GORONG_ACTIVITY_CHECKLIST_OPTIONS: string[] = [
  '01. Chopper',
  '02. Chopper Lu',
  '03. RH1',
  '04. Cutting Banana',
  '05. Aplikasi Dolomit',
  '06. DP1',
  '07. DP Cross',
  '08. DP2',
  '09. Belerang',
  '10. Kompos',
  '11. Bajak Awal',
  '17. Subsoiler',
  '18. Finishing Harrow',
  '19. Finishing Rotary',
  '20. Rotary FH2',
  '21. Ridger',
  '22. Jalan & Saluran',
  '22. Siap Tanam',
  '23. Proses Tanam',
  '24. Selesai Tanam',
];

const CANONICAL_ACTIVITY_MATCHERS: Array<{ canonical: string; tokens: string[] }> = [
  { canonical: '24. Selesai Tanam', tokens: ['selesai tanam', 'selesai tnm', 'sls tanam', 'sls tnm', 'sls_tanam', '24.sls', '24. sls', '24.selesai', '24. selesai'] },
  { canonical: '23. Proses Tanam', tokens: ['proses tanam', 'proses tnm', 'mulai tanam', 'mulai tnm', 'proses_tnm', '23.proses', '23. proses'] },
  { canonical: '22. Siap Tanam', tokens: ['siap tanam', 'siap tnm', 'siap_tanam', '22.siap', '22. siap'] },
  { canonical: '22. Jalan & Saluran', tokens: ['jalan & saluran', 'jalan & sal', 'jalan saluran', 'jalan_sal', 'jln&sal', 'jln & sal', 'exmini', '22.jalan', '22. jalan'] },
  { canonical: '21. Ridger', tokens: ['ridger', '21.ridger', '21. ridger'] },
  { canonical: '20. Rotary FH2', tokens: ['rotary fh2', 'rotary_fh2', 'rotary finishing 2', 'finishing rotary 2', 'rotary 2', 'fh2', '20.rotary', '20. rotary'] },
  { canonical: '19. Finishing Rotary', tokens: ['finishing rotary', 'finishing_rotary', 'rotary fh1', 'rotary_fh1', 'rotary finishing 1', 'finishing rotary 1', 'fh1', '19.finishing rotary', '19. finishing rotary', '19.finishing_rotary'] },
  { canonical: '18. Finishing Harrow', tokens: ['finishing harrow', 'finishing_harrow', 'harrow', '18.finishing harrow', '18. finishing harrow', '18.finishing_harrow'] },
  { canonical: '17. Subsoiler', tokens: ['subsoiler', 'ss1', 'ss2', '17.subsoiler', '17. subsoiler'] },
  { canonical: '11. Bajak Awal', tokens: ['bajak awal', 'bajak_awal', 'bajak', 'mb 5 btr', 'mb5 btr', 'mb5_btr', 'mb 2.5', 'mb2.5', 'mb25', 'mph', 'nardi', 'hr eks mb', 'hr_eks_mb', 'howard', '11.bajak', '11. bajak'] },
  { canonical: '10. Kompos', tokens: ['kompos', '10.kompos', '10. kompos'] },
  { canonical: '09. Belerang', tokens: ['belerang', '09.belerang', '09. belerang'] },
  { canonical: '08. DP2', tokens: ['dp2', '08.dp2', '08. dp2'] },
  { canonical: '07. DP Cross', tokens: ['dp cross', 'cross', '07.dp cross', '07. dp cross'] },
  { canonical: '06. DP1', tokens: ['dp1', '06.dp1', '06. dp1'] },
  { canonical: '05. Aplikasi Dolomit', tokens: ['dolomit', 'aplikasi dolomit', '05.aplikasi dolomit', '05. aplikasi dolomit'] },
  { canonical: '04. Cutting Banana', tokens: ['cutting banana', 'banana', '04.cutting banana', '04. cutting banana'] },
  { canonical: '03. RH1', tokens: ['rh1', '03.rh1', '03. rh1'] },
  { canonical: '02. Chopper Lu', tokens: ['chopper lu', '02.chopper lu', '02. chopper lu'] },
  { canonical: '01. Chopper', tokens: ['chopper', '01.chopper', '01. chopper'] },
];

export const DEFAULT_SORT_CATEGORIES: GorongSortCategoryRule[] = [
  { key: 'aktBk', label: 'Aktivitas BK', enabled: true, direction: 'desc' },
  { key: 'umurBulan', label: 'Umur Bln', enabled: true, direction: 'desc' },
  { key: 'dsmBk', label: 'DSM BK', enabled: true, direction: 'desc' },
  { key: 'dsmSt', label: 'DSM ST', enabled: true, direction: 'desc' },
  { key: 'tanggalOrder', label: 'Tanggal Order', enabled: false, direction: 'asc' },
];

const GROUP_1_DEFAULT_ACTIVITIES = [
  '20. Rotary FH2',
  '21. Ridger',
  '22. Jalan & Saluran',
  '22. Siap Tanam',
  '23. Proses Tanam',
  '24. Selesai Tanam',
];

const GROUP_2_DEFAULT_ACTIVITIES = [
  '11. Bajak Awal',
  '17. Subsoiler',
  '18. Finishing Harrow',
  '19. Finishing Rotary',
];

export function getDefaultGorongPrioritySettings(): GorongPrioritySettings {
  return {
    isCustomized: false,
    priorities: [
      {
        priority: '1',
        activities: [...GROUP_1_DEFAULT_ACTIVITIES],
        dropCondition: 'lte_50',
        openDiameters: [...ALL_GORONG_OPEN_DIAMETERS],
      },
      {
        priority: '2',
        activities: [...GROUP_2_DEFAULT_ACTIVITIES],
        dropCondition: 'lte_50',
        openDiameters: [...ALL_GORONG_OPEN_DIAMETERS],
      },
      {
        priority: '3',
        activities: [...GROUP_2_DEFAULT_ACTIVITIES],
        dropCondition: 'gt_50',
        openDiameters: [...ALL_GORONG_OPEN_DIAMETERS],
      },
      {
        priority: '4',
        activities: [...GROUP_1_DEFAULT_ACTIVITIES],
        dropCondition: 'gt_50',
        openDiameters: [...ALL_GORONG_OPEN_DIAMETERS],
      },
    ],
    sortCategories: DEFAULT_SORT_CATEGORIES.map((s) => ({ ...s })),
  };
}

/**
 * Normalize raw `Akt. BK` text into one of the standard canonical activity labels when recognized.
 */
export function normalizeGorongActivityName(aktBk?: string | null): string {
  const clean = String(aktBk || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean === '-') return '';
  const lower = clean.toLowerCase();
  for (const item of CANONICAL_ACTIVITY_MATCHERS) {
    if (lower === item.canonical.toLowerCase() || item.tokens.some((t) => lower.includes(t))) {
      return item.canonical;
    }
  }
  return clean;
}

/**
 * Sanitize and validate incoming UI priority & sort rules against allowed schemas and keys.
 */
export function sanitizeGorongPrioritySettings(raw: unknown): GorongPrioritySettings {
  const defaults = getDefaultGorongPrioritySettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const validPrios: Array<'1' | '2' | '3' | '4'> = ['1', '2', '3', '4'];
  const rawPriorities = Array.isArray(obj.priorities) ? obj.priorities : [];
  const priorities: GorongPriorityRuleEntry[] = validPrios.map((prio, idx) => {
    const found = rawPriorities.find((p: any) => p && String(p.priority) === prio) as Record<string, unknown> | undefined;
    if (!found) return defaults.priorities[idx];
    const activities = Array.isArray(found.activities)
      ? Array.from(
          new Set(
            found.activities
              .filter((a): a is string => typeof a === 'string')
              .map((a) => a.trim())
              .filter(Boolean)
          )
        )
      : defaults.priorities[idx].activities;
    const dropCond: GorongDropCondition =
      found.dropCondition === 'all' || found.dropCondition === 'lte_50' || found.dropCondition === 'gt_50'
        ? found.dropCondition
        : defaults.priorities[idx].dropCondition;
    const validDiaSet = new Set<GorongOpenDiameterKey>(ALL_GORONG_OPEN_DIAMETERS);
    const openDiameters: GorongOpenDiameterKey[] = Array.isArray(found.openDiameters)
      ? Array.from(
          new Set(
            found.openDiameters
              .map((d) => String(d).replace(/^d/i, '').trim() as GorongOpenDiameterKey)
              .filter((d) => validDiaSet.has(d))
          )
        )
      : [...ALL_GORONG_OPEN_DIAMETERS];
    return { priority: prio, activities, dropCondition: dropCond, openDiameters };
  });

  const labelMap: Record<GorongSortCategoryKey, string> = {
    aktBk: 'Aktivitas BK',
    umurBulan: 'Umur Bln',
    dsmBk: 'DSM BK',
    dsmSt: 'DSM ST',
    tanggalOrder: 'Tanggal Order',
  };
  const validKeys = new Set<GorongSortCategoryKey>(['aktBk', 'umurBulan', 'dsmBk', 'dsmSt', 'tanggalOrder']);
  const rawSort = Array.isArray(obj.sortCategories) ? obj.sortCategories : [];
  const seenKeys = new Set<GorongSortCategoryKey>();
  const sortCategories: GorongSortCategoryRule[] = [];

  for (const entry of rawSort) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const key = rec.key as GorongSortCategoryKey;
    if (!validKeys.has(key) || seenKeys.has(key)) continue;
    seenKeys.add(key);
    sortCategories.push({
      key,
      label: labelMap[key],
      enabled: Boolean(rec.enabled),
      direction: rec.direction === 'asc' || rec.direction === 'desc' ? rec.direction : 'desc',
    });
  }
  for (const def of defaults.sortCategories) {
    if (!seenKeys.has(def.key)) sortCategories.push({ ...def });
  }

  return {
    isCustomized: Boolean(obj.isCustomized),
    priorities,
    sortCategories,
  };
}

function matchesDropCondition(pctDrop: number, condition: GorongDropCondition): boolean {
  if (condition === 'all') return true;
  if (condition === 'gt_50') return pctDrop > 50;
  return pctDrop <= 50;
}

function matchesOpenDiameters(
  input: ComputeGorongPrioritasInput,
  openDiameters?: GorongOpenDiameterKey[]
): boolean {
  const hasAnyStatusInfo =
    input.statusD40 !== undefined ||
    input.statusD60 !== undefined ||
    input.statusD80 !== undefined ||
    input.statusD100 !== undefined;
  if (!hasAnyStatusInfo) return true;

  const selected = openDiameters === undefined ? ALL_GORONG_OPEN_DIAMETERS : openDiameters;
  if (selected.length === 0) return false;

  const diaStatusMap: Record<GorongOpenDiameterKey, string> = {
    '40': String(input.statusD40 || '').trim().toLowerCase(),
    '60': String(input.statusD60 || '').trim().toLowerCase(),
    '80': String(input.statusD80 || '').trim().toLowerCase(),
    '100': String(input.statusD100 || '').trim().toLowerCase(),
  };

  return selected.some((dk) => diaStatusMap[dk] === 'open');
}

/**
 * Compute Gorong-Gorong priority using optional UI-configured rules while keeping the default
 * `computeGorongPrioritas` intact when uncustomized.
 */
export function computeGorongPrioritasWithSettings(
  input: ComputeGorongPrioritasInput,
  settings?: GorongPrioritySettings | null
): GorongPrioritas {
  if (String(input.statusAll || '').trim().toLowerCase() === 'close') {
    return '-';
  }
  if (!settings || !settings.isCustomized) {
    return computeGorongPrioritas(input);
  }

  const ord = Number(input.totalOrder ?? 0);
  const drp = Number(input.totalDrop ?? 0);
  const pctDrop = ord > 0 ? (drp / ord) * 100 : drp > 0 ? 100 : 0;

  const rawAkt = String(input.aktBk || '').replace(/\s+/g, ' ').trim();
  const canonicalAkt = normalizeGorongActivityName(rawAkt);

  if (rawAkt && rawAkt !== '-') {
    for (const rule of settings.priorities) {
      if (!matchesDropCondition(pctDrop, rule.dropCondition)) continue;
      if (!matchesOpenDiameters(input, rule.openDiameters)) continue;
      const isMatch = rule.activities.some((act) => {
        const cleanRuleAct = act.trim();
        if (!cleanRuleAct) return false;
        if (cleanRuleAct.toLowerCase() === rawAkt.toLowerCase()) return true;
        if (canonicalAkt && cleanRuleAct.toLowerCase() === canonicalAkt.toLowerCase()) return true;
        const ruleCanonical = normalizeGorongActivityName(cleanRuleAct);
        return Boolean(canonicalAkt && ruleCanonical && canonicalAkt.toLowerCase() === ruleCanonical.toLowerCase());
      });
      if (isMatch) {
        return rule.priority;
      }
    }
  }

  // Fallback for FC/ST status plots when no explicit activity rule claimed them (preserving default behavior)
  const st = String(input.statusTanaman || '').trim().toUpperCase();
  if (st === 'FC' || st.endsWith('FC') || st === 'ST' || st.endsWith('ST')) {
    const fallbackPrio = computeGorongPrioritas(input);
    const matchingRule = settings.priorities.find((r) => r.priority === fallbackPrio);
    if (!matchingRule || matchesOpenDiameters(input, matchingRule.openDiameters)) {
      return fallbackPrio;
    }
  }

  return '-';
}

function parseAktBkNumber(str: string | null | undefined): number {
  if (!str) return -1;
  const m = String(str).match(/^(\d+)/);
  return m ? parseInt(m[1], 10) : -1;
}

function parseDateSortKey(val: string | null | undefined, direction: GorongSortDirection): string {
  if (!val || val === '-') return direction === 'asc' ? '99999999' : '00000000';
  if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
    const [d, m, y] = val.split('-');
    return `${y}${m}${d}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return val.replace(/-/g, '');
  }
  const dt = new Date(val);
  return isNaN(dt.getTime()) ? String(val) : dt.toISOString().slice(0, 10).replace(/-/g, '');
}

/**
 * Default Multi-Tier queue comparator respecting UI-configured category checklist & directions.
 */
export function compareGorongDefaultQueue(
  a: any,
  b: any,
  settings?: GorongPrioritySettings | null
): number {
  const isCloseA = String(a?.statusAll || '').trim().toLowerCase() === 'close';
  const isCloseB = String(b?.statusAll || '').trim().toLowerCase() === 'close';
  if (isCloseA !== isCloseB) return isCloseA ? 1 : -1;

  const prioOrder: Record<string, number> = { '1': 1, '2': 2, '3': 3, '4': 4, '-': 5, '': 6 };
  const pA = prioOrder[a?.prioritas] ?? 99;
  const pB = prioOrder[b?.prioritas] ?? 99;
  if (pA !== pB) return pA - pB;

  const sortRules =
    settings && settings.sortCategories.length > 0
      ? settings.sortCategories
      : DEFAULT_SORT_CATEGORIES;

  for (const rule of sortRules) {
    if (!rule.enabled) continue;
    const mult = rule.direction === 'asc' ? 1 : -1;

    if (rule.key === 'aktBk') {
      const nA = parseAktBkNumber(a?.aktBk);
      const nB = parseAktBkNumber(b?.aktBk);
      if (nA !== nB) return (nA - nB) * mult;
    } else if (rule.key === 'umurBulan') {
      const uA = Number(a?.umurBulan ?? 0);
      const uB = Number(b?.umurBulan ?? 0);
      if (uA !== uB) return (uA - uB) * mult;
    } else if (rule.key === 'tanggalOrder') {
      const tA = parseDateSortKey(a?.tanggalOrder, rule.direction);
      const tB = parseDateSortKey(b?.tanggalOrder, rule.direction);
      const cmp = tA.localeCompare(tB);
      if (cmp !== 0) return cmp * mult;
    } else if (rule.key === 'dsmBk') {
      const cmp = String(a?.dsmBk || '').localeCompare(String(b?.dsmBk || ''));
      if (cmp !== 0) return cmp * mult;
    } else if (rule.key === 'dsmSt') {
      const cmp = String(a?.dsmSt || '').localeCompare(String(b?.dsmSt || ''));
      if (cmp !== 0) return cmp * mult;
    }
  }

  const stCmp = String(a?.status || '').localeCompare(String(b?.status || ''));
  if (stCmp !== 0) return stCmp;

  return String(a?.lokasi || '').localeCompare(String(b?.lokasi || ''));
}

