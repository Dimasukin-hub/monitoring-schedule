import { prisma } from '@/lib/shared/prisma';
import {
  computeGorongPrioritasWithSettings,
  getDefaultGorongPrioritySettings,
  GORONG_ACTIVITY_CHECKLIST_OPTIONS,
  GORONG_PLANT_STATUS_OPTIONS,
  GorongPrioritySettings,
  normalizeGorongActivityName,
  sanitizeGorongPrioritySettings,
} from '@/lib/gorong-gorong/gorongGorongPriority';

const DEFAULT_CONFIG_KEY = 'default';

async function readConfigRowJson(): Promise<string | null> {
  const delegate = (prisma as any).gorongPriorityConfig;
  if (delegate && typeof delegate.findUnique === 'function') {
    const row = await delegate.findUnique({ where: { configKey: DEFAULT_CONFIG_KEY } });
    return row?.rulesJson ?? null;
  }
  const rows = (await prisma.$queryRawUnsafe(
    'SELECT "rulesJson" FROM gorong_gorong."GorongPriorityConfig" WHERE "configKey" = $1 LIMIT 1',
    DEFAULT_CONFIG_KEY
  )) as Array<{ rulesJson?: string }>;
  return rows[0]?.rulesJson ?? null;
}

async function writeConfigRowJson(rulesJson: string, updatedBy?: string | null): Promise<void> {
  const delegate = (prisma as any).gorongPriorityConfig;
  if (delegate && typeof delegate.upsert === 'function') {
    await delegate.upsert({
      where: { configKey: DEFAULT_CONFIG_KEY },
      create: {
        configKey: DEFAULT_CONFIG_KEY,
        rulesJson,
        updatedBy: updatedBy || null,
      },
      update: {
        rulesJson,
        updatedBy: updatedBy || null,
      },
    });
    return;
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO gorong_gorong."GorongPriorityConfig" ("configKey", "rulesJson", "updatedBy", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, NOW(), NOW())
     ON CONFLICT ("configKey")
     DO UPDATE SET "rulesJson" = EXCLUDED."rulesJson", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = NOW()`,
    DEFAULT_CONFIG_KEY,
    rulesJson,
    updatedBy || null
  );
}

/**
 * Load persisted UI Priority & Sort configuration from PostgreSQL (falling back to default rules).
 */
export async function loadGorongPrioritySettings(): Promise<GorongPrioritySettings> {
  try {
    const rulesJson = await readConfigRowJson();
    if (!rulesJson) {
      return getDefaultGorongPrioritySettings();
    }
    const parsed = JSON.parse(rulesJson);
    return sanitizeGorongPrioritySettings(parsed);
  } catch (err) {
    console.warn('[loadGorongPrioritySettings] Fallback to default settings:', err);
    return getDefaultGorongPrioritySettings();
  }
}

/**
 * Return standard checklist activity options merged with any distinct Akt. BK values in LokasiOrderGorongGorong.
 */
export async function getAvailableGorongActivities(): Promise<string[]> {
  const resultSet = new Set<string>(GORONG_ACTIVITY_CHECKLIST_OPTIONS);
  try {
    const rows = await prisma.lokasiOrderGorongGorong.findMany({
      select: { aktBk: true },
      distinct: ['aktBk'],
    });
    for (const r of rows) {
      const normalized = normalizeGorongActivityName(r.aktBk);
      if (normalized) resultSet.add(normalized);
    }
  } catch {
    // Ignore read failure; standard checklist remains available
  }
  return Array.from(resultSet).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
}

/**
 * Return standard plant status options merged with distinct Open plant statuses from the database.
 */
export async function getAvailableGorongPlantStatuses(): Promise<string[]> {
  const resultSet = new Set<string>(GORONG_PLANT_STATUS_OPTIONS);
  try {
    const [lokRows, masterRows] = await Promise.all([
      prisma.lokasiOrderGorongGorong.findMany({
        where: { NOT: { statusAll: { equals: 'Close', mode: 'insensitive' } } },
        select: { statusTanaman: true },
        distinct: ['statusTanaman'],
      }),
      prisma.masterStatusLokasi.findMany({
        select: { status: true },
        distinct: ['status'],
      }),
    ]);
    for (const r of lokRows) {
      const clean = String(r.statusTanaman || '').trim().toUpperCase();
      if (clean && clean !== '-') resultSet.add(clean);
    }
    for (const m of masterRows) {
      const clean = String(m.status || '').trim().toUpperCase();
      if (clean && clean !== '-') resultSet.add(clean);
    }
  } catch {
    // Ignore read failure; standard checklist remains available
  }
  return Array.from(resultSet).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
}

/**
 * Recalculate `prioritas` on `LokasiOrderGorongGorong` rows to stay aligned with active UI config.
 */
async function recalculateLokasiOrderPriorities(settings: GorongPrioritySettings): Promise<number> {
  const rows = await prisma.lokasiOrderGorongGorong.findMany({
    select: {
      id: true,
      statusAll: true,
      statusTanaman: true,
      aktBk: true,
      prioritas: true,
      orderD40: true,
      orderD60: true,
      orderD80: true,
      orderD100: true,
      dropD40: true,
      dropD60: true,
      dropD80: true,
      dropD100: true,
    },
  });

  const updates: Array<{ id: number; prioritas: string }> = [];
  for (const r of rows) {
    const totalOrder =
      (r.orderD40 || 0) + (r.orderD60 || 0) + (r.orderD80 || 0) + (r.orderD100 || 0);
    const totalDrop =
      (r.dropD40 || 0) + (r.dropD60 || 0) + (r.dropD80 || 0) + (r.dropD100 || 0);

    const nextPrioritas = computeGorongPrioritasWithSettings(
      {
        statusAll: r.statusAll,
        statusTanaman: r.statusTanaman,
        aktBk: r.aktBk,
        totalOrder,
        totalDrop,
      },
      settings
    );

    if ((r.prioritas || '-') !== nextPrioritas) {
      updates.push({ id: r.id, prioritas: nextPrioritas });
    }
  }

  for (let i = 0; i < updates.length; i += 100) {
    const batch = updates.slice(i, i + 100);
    await prisma.$transaction(
      batch.map((u) =>
        prisma.lokasiOrderGorongGorong.update({
          where: { id: u.id },
          data: { prioritas: u.prioritas },
        })
      )
    );
  }

  return updates.length;
}

/**
 * Save customized Priority & Sort settings from the Web UI and apply to `LokasiOrderGorongGorong`.
 */
export async function saveGorongPrioritySettings(
  rawInput: unknown,
  updatedBy?: string | null
): Promise<{ settings: GorongPrioritySettings; updatedRows: number }> {
  const cleaned = sanitizeGorongPrioritySettings(rawInput);
  const settings: GorongPrioritySettings = { ...cleaned, isCustomized: true };

  await writeConfigRowJson(JSON.stringify(settings), updatedBy);

  const updatedRows = await recalculateLokasiOrderPriorities(settings);
  return { settings, updatedRows };
}

/**
 * Reset Priority & Sort settings back to default system rules.
 */
export async function resetGorongPrioritySettings(
  updatedBy?: string | null
): Promise<{ settings: GorongPrioritySettings; updatedRows: number }> {
  const defaults = getDefaultGorongPrioritySettings();

  await writeConfigRowJson(JSON.stringify(defaults), updatedBy);

  const updatedRows = await recalculateLokasiOrderPriorities(defaults);
  return { settings: defaults, updatedRows };
}
