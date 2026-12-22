import { NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/prisma';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
import { computeAktivitasTerakhir, computeRencanaBeroBongkar } from '@/lib/labita/landActivityUtils';
import { calculateCascadeRencanaDates, calculateLandPlanSchedule } from '@/lib/labita/planScheduleCascade';
import { recalculateAndPersistStageStocks, syncStokLahanMasterForLand, parseDateVal } from '@/lib/labita/stageStockCalculator';
import lands2026BaselinesJson from '@/lib/labita/lands2026Baselines.json';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    const { id } = await params;
    const landId = parseInt(id, 10);

    let land;
    if (!isNaN(landId)) {
      land = await prisma.land.findUnique({
        where: { id: landId },
        include: {
          activities: {
            orderBy: { stepOrder: 'asc' },
          },
        },
      });
    }

    if (!land) {
      // Try finding by lokasi string (e.g. /api/lands/049C1)
      land = await prisma.land.findFirst({
        where: { lokasi: id },
        include: {
          activities: {
            orderBy: { stepOrder: 'asc' },
          },
        },
      });
    }

    if (!land) {
      return NextResponse.json({ success: false, error: 'Land not found' }, { status: 404 });
    }

    const completedCount = land.activities.filter((a) => a.status === 'COMPLETED').length;
    const totalActivities = land.activities.length;
    const preparationProgress = totalActivities > 0 ? Math.round((completedCount / totalActivities) * 100) : 0;

    const actDict: Record<string, { rencana: string | null; real: string | null; status: string }> = {};
    land.activities.forEach((act) => {
      actDict[act.code] = {
        rencana: act.rencanaDate,
        real: act.realisasiDate,
        status: act.status,
      };
    });

    const app = (typeof land.aplikasiDetails === 'object' && land.aplikasiDetails !== null)
      ? (land.aplikasiDetails as any)
      : {};
    const emptyAct = { rencana: null, real: null, status: 'PENDING' };
    const rencanaBero = app.rencanaBero !== undefined && app.rencanaBero !== null && app.rencanaBero !== ''
      ? Number(app.rencanaBero)
      : null;

    const schedule = calculateLandPlanSchedule({
      rencanaChopper: actDict['01.CHOPPER']?.rencana || app.chopper || null,
      rencanaBero,
      realChopper: actDict['01.CHOPPER']?.real || app.realChopper || null,
      realMb5Btr: app.realBajakAwalMb5Btr || actDict['11.BAJAK_AWAL']?.real || land.realBajak || null,
      realSs1: app.realSubsoilerSs1 || actDict['17.SUBSOILER']?.real || null,
      realRotaryFh1: app.realFinishingRotaryFh1 || actDict['19.FINISHING_ROTARY']?.real || null,
      realJalanSal: app.realJalanSal || actDict['22.JALAN_SAL']?.real || null,
      existingRencanaJalanSal: actDict['22.JALAN_SAL']?.rencana || app.jalanSal || null,
      existingRencanaRidger: actDict['21.RIDGER']?.rencana || app.ridger || null,
      existingRencanaRotaryFh1: actDict['19.FINISHING_ROTARY']?.rencana || app.finishingRotaryFh1 || null,
      existingRencanaDolomit: actDict['05.DOLOMIT']?.rencana || app.dolomit || null,
      existingRencanaMb5Btr: actDict['11.BAJAK_AWAL']?.rencana || app.rencAwalMb5Btr || app.bajakAwalMb5Btr || land.rencBajak || null,
      existingRencanaSs1: actDict['17.SUBSOILER']?.rencana || app.subsoilerSs1 || null,
    });

    const beroBongkar = computeRencanaBeroBongkar(land);
    const effectiveBeroBongkar = schedule.rencanaBeroBongkar !== null ? schedule.rencanaBeroBongkar : beroBongkar.hari;

    const jalanSalReal = app.realJalanSal || actDict['22.JALAN_SAL']?.real || null;
    const siapTanam = actDict['22.SIAP_TANAM']?.real || app.realSiapTanam || null;
    const prosesTanam = actDict['23.PROSES_TNM']?.real || land.realMulaiTanam || null;
    const selesaiTanam = actDict['24.SLS_TANAM']?.real || land.realSelesaiTanam || null;

    return NextResponse.json({
      success: true,
      data: {
        ...land,
        status: land.status ? land.status.replace(/\d+/g, '').trim() : null,
        statusProduksi: land.statusProduksi ? land.statusProduksi.replace(/\d+/g, '').trim() : null,
        preparationProgress,
        completedActivitiesCount: completedCount,
        totalActivitiesCount: totalActivities,
        rencanaBero,
        rencanaBeroBongkar: effectiveBeroBongkar,
        kondisiBeroBongkar: beroBongkar.kondisi,
        keteranganBeroBongkar: beroBongkar.keterangan,
        tglAwalBkrBero: beroBongkar.tglAwalBkr,
        tglSiapTanamBero: beroBongkar.tglSiapTanam,
        hasBeroWarning: schedule.hasBeroWarning,
        beroWarningMessage: schedule.beroWarningMessage,
        chopper: actDict['01.CHOPPER'] ? { rencana: actDict['01.CHOPPER'].rencana, real: actDict['01.CHOPPER'].real, status: actDict['01.CHOPPER'].status } : emptyAct,
        chopperLu: actDict['02.CHOPPER_LU'] ? { rencana: actDict['02.CHOPPER_LU'].rencana ?? app.chopperLu ?? null, real: actDict['02.CHOPPER_LU'].real, status: actDict['02.CHOPPER_LU'].status } : emptyAct,
        rh1: actDict['03.RH1'] ? { rencana: actDict['03.RH1'].rencana ?? app.rh1 ?? null, real: actDict['03.RH1'].real, status: actDict['03.RH1'].status } : emptyAct,
        cuttingBanana: actDict['04.CUTTING_BANANA'] ? { rencana: actDict['04.CUTTING_BANANA'].rencana ?? app.cuttingBanana ?? null, real: actDict['04.CUTTING_BANANA'].real, status: actDict['04.CUTTING_BANANA'].status } : emptyAct,
        dolomit: actDict['05.DOLOMIT'] ? { rencana: actDict['05.DOLOMIT'].rencana ?? app.dolomit ?? null, real: actDict['05.DOLOMIT'].real, status: actDict['05.DOLOMIT'].status } : emptyAct,
        ridger: {
          rencana: actDict['21.RIDGER']?.rencana ?? app.ridger ?? null,
          real: actDict['21.RIDGER']?.real || app.realRidger || null,
          status: actDict['21.RIDGER']?.status || 'PENDING',
        },
        jalanSal: {
          rencana: actDict['22.JALAN_SAL']?.rencana ?? app.jalanSal ?? null,
          real: jalanSalReal,
          status: actDict['22.JALAN_SAL']?.status || 'PENDING',
        },
        siapTanam,
        prosesTanam,
        selesaiTanam,
      },
    });
  } catch (error: any) {
    console.error('Error fetching land detail:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    const { id } = await params;
    const landId = parseInt(id, 10);
    const body = await request.json();

    // Verify target land exists
    let existingLand: any;
    if (!isNaN(landId)) {
      existingLand = await prisma.land.findUnique({ where: { id: landId } });
    }
    if (!existingLand) {
      existingLand = await prisma.land.findFirst({ where: { lokasi: id } });
    }

    if (!existingLand) {
      return NextResponse.json({ success: false, error: 'Lahan tidak ditemukan' }, { status: 404 });
    }

    const currentId = existingLand.id;

    // Prepare update data for Land model
    const updateData: any = {};

    if (body.wilayah !== undefined) updateData.wilayah = String(body.wilayah).trim();
    if (body.lokasi !== undefined) updateData.lokasi = String(body.lokasi).trim();
    if (body.luasBruto !== undefined) updateData.luasBruto = Number(body.luasBruto) || 0;
    if (body.luasNetto !== undefined) updateData.luasNetto = Number(body.luasNetto) || 0;
    if (body.status !== undefined) updateData.status = body.status ? String(body.status).trim() : null;
    if (body.eks !== undefined) updateData.eks = body.eks ? String(body.eks).trim() : null;
    if (body.sejarah !== undefined) updateData.sejarah = body.sejarah ? String(body.sejarah).trim() : null;
    if (body.phBk !== undefined) updateData.phBk = body.phBk !== null && body.phBk !== '' ? Number(body.phBk) : null;
    if (body.phSn !== undefined) updateData.phSn = body.phSn !== null && body.phSn !== '' ? Number(body.phSn) : null;
    if (body.bulanSn !== undefined) updateData.bulanSn = body.bulanSn ? String(body.bulanSn).trim() : null;

    if (body.jenisBibit !== undefined) updateData.jenisBibit = body.jenisBibit ? String(body.jenisBibit).trim() : null;
    if (body.kelasBibit !== undefined) updateData.kelasBibit = body.kelasBibit ? String(body.kelasBibit).trim() : null;
    if (body.bulanTanam !== undefined) updateData.bulanTanam = body.bulanTanam ? String(body.bulanTanam).trim() : null;
    if (body.rencMulaiTanam !== undefined) updateData.rencMulaiTanam = body.rencMulaiTanam ? String(body.rencMulaiTanam).trim() : null;
    if (body.rencSelesaiTanam !== undefined) updateData.rencSelesaiTanam = body.rencSelesaiTanam ? String(body.rencSelesaiTanam).trim() : null;
    if (body.realMulaiTanam !== undefined) updateData.realMulaiTanam = body.realMulaiTanam ? String(body.realMulaiTanam).trim() : null;
    if (body.realSelesaiTanam !== undefined) updateData.realSelesaiTanam = body.realSelesaiTanam ? String(body.realSelesaiTanam).trim() : null;
    if (body.hariWaktu !== undefined) updateData.hariWaktu = body.hariWaktu !== null && body.hariWaktu !== '' ? parseInt(body.hariWaktu, 10) : null;
    if (body.progressTanam !== undefined) updateData.progressTanam = Number(body.progressTanam) || 0;

    if (body.statusProduksi !== undefined) updateData.statusProduksi = body.statusProduksi ? String(body.statusProduksi).trim() : null;
    if (body.bulanPanen !== undefined) updateData.bulanPanen = body.bulanPanen ? String(body.bulanPanen).trim() : null;
    if (body.stdPanen !== undefined) updateData.stdPanen = body.stdPanen ? String(body.stdPanen).trim() : null;
    if (body.deviasiMonth !== undefined) updateData.deviasiMonth = body.deviasiMonth !== null && body.deviasiMonth !== '' ? parseInt(body.deviasiMonth, 10) : null;
    if (body.aplikasiTerakhir !== undefined) updateData.aplikasiTerakhir = body.aplikasiTerakhir ? String(body.aplikasiTerakhir).trim() : null;
    if (body.statusAplikasi !== undefined) updateData.statusAplikasi = body.statusAplikasi ? String(body.statusAplikasi).trim() : null;

    // Prepare existing aplikasiDetails
    const landDetails = (existingLand as any)?.aplikasiDetails;
    const existingDetails = (typeof landDetails === 'object' && landDetails !== null) ? { ...landDetails } : {};
    const existingReal = (typeof existingDetails.realisasiAplikasi === 'object' && existingDetails.realisasiAplikasi !== null)
      ? { ...existingDetails.realisasiAplikasi }
      : {};

    // Activity to aplikasiDetails and Land direct columns mapping
    const ACTIVITY_SYNC_MAP: Record<string, { detailsRealKey: string; detailsRencKey?: string; landRealCol?: string; landRencCol?: string }> = {
      '01.CHOPPER': { detailsRealKey: 'realChopper', detailsRencKey: 'chopper', landRealCol: 'realBkr', landRencCol: 'rencBkr' },
      '02.CHOPPER_LU': { detailsRealKey: 'realChopperLu', detailsRencKey: 'chopperLu' },
      '03.RH1': { detailsRealKey: 'realRh1', detailsRencKey: 'rh1' },
      '04.CUTTING_BANANA': { detailsRealKey: 'realCuttingBanana', detailsRencKey: 'cuttingBanana' },
      '05.DOLOMIT': { detailsRealKey: 'realDolomit', detailsRencKey: 'dolomit' },
      '06.DP1': { detailsRealKey: 'realDp1', detailsRencKey: 'dp1' },
      '07.DP_CROSS': { detailsRealKey: 'realDpCross', detailsRencKey: 'dpCross' },
      '08.DP2': { detailsRealKey: 'realDp2', detailsRencKey: 'dp2' },
      '09.BELERANG': { detailsRealKey: 'realBelerang', detailsRencKey: 'belerang' },
      '10.KOMPOS': { detailsRealKey: 'realKompos', detailsRencKey: 'kompos' },
      '11.BAJAK_AWAL': { detailsRealKey: 'realBajak', detailsRencKey: 'bajakAwal', landRealCol: 'realBajak', landRencCol: 'rencBajak' },
      '17.SUBSOILER': { detailsRealKey: 'realSubsoilerSs1', detailsRencKey: 'subsoiler' },
      '18.FINISHING_HARROW': { detailsRealKey: 'realFhHarrow', detailsRencKey: 'finishingHarrow' },
      '19.FINISHING_ROTARY': { detailsRealKey: 'realFinishingRotaryFh1', detailsRencKey: 'finishingRotary' },
      '20.ROTARY_FH2': { detailsRealKey: 'realRotaryFh2', detailsRencKey: 'rotaryFh2' },
      '21.RIDGER': { detailsRealKey: 'realRidger', detailsRencKey: 'ridger' },
      '22.JALAN_SAL': { detailsRealKey: 'realJalanSal', detailsRencKey: 'jalanSal' },
      '22.SIAP_TANAM': { detailsRealKey: 'realSiapTanam', detailsRencKey: 'siapTanam' },
      '23.PROSES_TNM': { detailsRealKey: 'realMulaiTanam', detailsRencKey: 'rencMulaiTanam', landRealCol: 'realMulaiTanam', landRencCol: 'rencMulaiTanam' },
      '24.SLS_TANAM': { detailsRealKey: 'realSelesaiTanam', detailsRencKey: 'rencSelesaiTanam', landRealCol: 'realSelesaiTanam', landRencCol: 'rencSelesaiTanam' },
    };

    const DETAILS_REAL_TO_CODE: Record<string, string> = {};
    const DETAILS_RENC_TO_CODE: Record<string, string> = {};
    for (const [code, info] of Object.entries(ACTIVITY_SYNC_MAP)) {
      DETAILS_REAL_TO_CODE[info.detailsRealKey] = code;
      if (info.detailsRencKey) {
        DETAILS_RENC_TO_CODE[info.detailsRencKey] = code;
      }
    }
    // Additional aliases in aplikasiDetails
    DETAILS_REAL_TO_CODE['realBajakAwalMb5Btr'] = '11.BAJAK_AWAL';
    DETAILS_REAL_TO_CODE['realBajakAwalMb25'] = '11.BAJAK_AWAL';
    DETAILS_REAL_TO_CODE['realBajakAwalHoward'] = '11.BAJAK_AWAL';
    DETAILS_REAL_TO_CODE['realBajakAwalNardi'] = '11.BAJAK_AWAL';
    DETAILS_REAL_TO_CODE['realHrEksMb'] = '11.BAJAK_AWAL';
    DETAILS_REAL_TO_CODE['realSubsoilerSs2'] = '17.SUBSOILER';
    DETAILS_REAL_TO_CODE['realFinishingFhkRent'] = '19.FINISHING_ROTARY';

    DETAILS_RENC_TO_CODE['rencAwalMb5Btr'] = '11.BAJAK_AWAL';
    DETAILS_RENC_TO_CODE['bajakAwalMb5Btr'] = '11.BAJAK_AWAL';
    DETAILS_RENC_TO_CODE['subsoilerSs1'] = '17.SUBSOILER';
    DETAILS_RENC_TO_CODE['finishingRotaryFh1'] = '19.FINISHING_ROTARY';

    let mergedDetails: any = { ...existingDetails };
    if (body.aplikasiDetails !== undefined && typeof body.aplikasiDetails === 'object' && body.aplikasiDetails !== null) {
      const incomingReal = (typeof body.aplikasiDetails.realisasiAplikasi === 'object' && body.aplikasiDetails.realisasiAplikasi !== null)
        ? { ...existingReal, ...body.aplikasiDetails.realisasiAplikasi }
        : existingReal;
      mergedDetails = {
        ...mergedDetails,
        ...body.aplikasiDetails,
        realisasiAplikasi: incomingReal,
      };

      // Sync aliases direct into mergedDetails root if sent flat
      for (const [k, v] of Object.entries(body.aplikasiDetails)) {
        if (k !== 'realisasiAplikasi') {
          mergedDetails[k] = v;
        }
      }
    }

    // Track explicitly cleared dates in the request
    const explicitlyClearedRencanaCodes = new Set<string>();
    const explicitlyClearedRealCodes = new Set<string>();

    if (Array.isArray(body.activities)) {
      for (const act of body.activities) {
        if (!act.code) continue;
        if (act.rencanaDate === null || act.rencanaDate === '' || act.rencanaDate === '-') {
          explicitlyClearedRencanaCodes.add(act.code);
        }
        if (act.realisasiDate === null || act.realisasiDate === '' || act.realisasiDate === '-') {
          explicitlyClearedRealCodes.add(act.code);
        }
      }
    }

    if (body.aplikasiDetails !== undefined && typeof body.aplikasiDetails === 'object' && body.aplikasiDetails !== null) {
      for (const [key, val] of Object.entries(body.aplikasiDetails)) {
        const isValEmpty = val === null || val === '' || val === '-';
        if (isValEmpty) {
          const rencCode = DETAILS_RENC_TO_CODE[key];
          if (rencCode) explicitlyClearedRencanaCodes.add(rencCode);
          const realCode = DETAILS_REAL_TO_CODE[key];
          if (realCode) explicitlyClearedRealCodes.add(realCode);
        }
      }
    }

    // Auto-cascade planned dates when Rencana Chopper is updated or cleared
    let chopperRencDate: string | null = null;
    let isChopperRencExplicitlyProvided = false;
    if (Array.isArray(body.activities)) {
      const chAct = body.activities.find((a: any) => a.code === '01.CHOPPER' && a.rencanaDate !== undefined);
      if (chAct) {
        isChopperRencExplicitlyProvided = true;
        chopperRencDate = chAct.rencanaDate && chAct.rencanaDate !== '-' && chAct.rencanaDate !== '0' ? String(chAct.rencanaDate).trim() : null;
      }
    }
    if (!isChopperRencExplicitlyProvided && body.rencBkr !== undefined) {
      isChopperRencExplicitlyProvided = true;
      chopperRencDate = body.rencBkr && body.rencBkr !== '-' && body.rencBkr !== '0' ? String(body.rencBkr).trim() : null;
    }
    if (!isChopperRencExplicitlyProvided && body.aplikasiDetails?.chopper !== undefined) {
      isChopperRencExplicitlyProvided = true;
      const chVal = body.aplikasiDetails.chopper;
      chopperRencDate = chVal && chVal !== '-' && chVal !== '0' ? String(chVal).trim() : null;
    }

    if (isChopperRencExplicitlyProvided) {
      if (chopperRencDate) {
        mergedDetails.chopper = chopperRencDate;
        updateData.rencBkr = chopperRencDate;
      } else {
        // Chopper Rencana explicitly cleared!
        mergedDetails.chopper = null;
        updateData.rencBkr = null;

        const hasRealChopper = mergedDetails.realChopper && mergedDetails.realChopper !== '-' && mergedDetails.realChopper !== '0';
        if (!hasRealChopper) {
          mergedDetails.dolomit = null;
          mergedDetails.rencAwalMb5Btr = null;
          mergedDetails.bajakAwalMb5Btr = null;
          mergedDetails.subsoilerSs1 = null;
          updateData.rencBajak = null;
        }
        mergedDetails.chopperLu = null;
        mergedDetails.rh1 = null;
        mergedDetails.jalanSal = null;
        mergedDetails.ridger = null;
        mergedDetails.finishingRotaryFh1 = null;

        const clearCodes = [
          '02.CHOPPER_LU',
          '03.RH1',
          '19.FINISHING_ROTARY',
          '21.RIDGER',
          '22.JALAN_SAL',
          ...(!hasRealChopper ? ['05.DOLOMIT', '11.BAJAK_AWAL', '17.SUBSOILER'] : []),
        ];

        if (!Array.isArray(body.activities)) {
          body.activities = [];
        }

        for (const code of clearCodes) {
          explicitlyClearedRencanaCodes.add(code);
          const existingInBody = body.activities.find((a: any) => a.code === code);
          if (existingInBody) {
            existingInBody.rencanaDate = null;
          } else {
            body.activities.push({
              code,
              rencanaDate: null,
            });
          }
        }
      }
    }

    // 1. If body.activities is provided, first sync to mergedDetails and direct Land columns
    if (Array.isArray(body.activities)) {
      for (const act of body.activities) {
        if (!act.code) continue;
        const syncInfo = ACTIVITY_SYNC_MAP[act.code];
        if (syncInfo) {
          if (act.realisasiDate !== undefined) {
            const cleanReal = act.realisasiDate && act.realisasiDate !== '-' && act.realisasiDate !== '0' ? String(act.realisasiDate).trim() : null;
            mergedDetails[syncInfo.detailsRealKey] = cleanReal;
            if (syncInfo.landRealCol) {
              updateData[syncInfo.landRealCol] = cleanReal;
            }
          }
          if (act.rencanaDate !== undefined) {
            const cleanRenc = act.rencanaDate && act.rencanaDate !== '-' && act.rencanaDate !== '0' ? String(act.rencanaDate).trim() : null;
            if (syncInfo.detailsRencKey) {
              mergedDetails[syncInfo.detailsRencKey] = cleanRenc;
            }
            if (syncInfo.landRencCol) {
              updateData[syncInfo.landRencCol] = cleanRenc;
            }
          }
        }
      }
    }

    // Sync direct Land columns to mergedDetails
    if (body.realMulaiTanam !== undefined) {
      mergedDetails.realMulaiTanam = body.realMulaiTanam ? String(body.realMulaiTanam).trim() : null;
    }
    if (body.realSelesaiTanam !== undefined) {
      mergedDetails.realSelesaiTanam = body.realSelesaiTanam ? String(body.realSelesaiTanam).trim() : null;
    }

    if (body.rencanaBero !== undefined) {
      mergedDetails.rencanaBero = body.rencanaBero !== null && body.rencanaBero !== '' && !isNaN(Number(body.rencanaBero))
        ? Number(body.rencanaBero)
        : null;
    }

    // Dynamic schedule cascade calculation based on SOP Excel Simulasi Rencana Lahan
    const effectiveRencBero = mergedDetails.rencanaBero !== undefined && mergedDetails.rencanaBero !== null && mergedDetails.rencanaBero !== ''
      ? Number(mergedDetails.rencanaBero)
      : null;

    const preSchedule = calculateLandPlanSchedule({
      rencanaChopper: mergedDetails.chopper || null,
      rencanaBero: effectiveRencBero,
      realChopper: mergedDetails.realChopper || null,
      realMb5Btr: mergedDetails.realBajakAwalMb5Btr || mergedDetails.realBajak || existingLand?.realBajak || existingLand?.activities?.find((a: any) => a.code === '11.BAJAK_AWAL')?.realisasiDate || null,
      realSs1: mergedDetails.realSubsoilerSs1 || mergedDetails.realSs1 || existingLand?.activities?.find((a: any) => a.code === '17.SUBSOILER')?.realisasiDate || null,
      realRotaryFh1: mergedDetails.realFinishingRotaryFh1 || mergedDetails.realRotaryFh1 || existingLand?.activities?.find((a: any) => a.code === '19.FINISHING_ROTARY')?.realisasiDate || null,
      realJalanSal: mergedDetails.realJalanSal || existingLand?.activities?.find((a: any) => a.code === '22.JALAN_SAL')?.realisasiDate || null,
      existingRencanaJalanSal: explicitlyClearedRencanaCodes.has('22.JALAN_SAL') ? null : (mergedDetails.jalanSal || null),
      existingRencanaRidger: explicitlyClearedRencanaCodes.has('21.RIDGER') ? null : (mergedDetails.ridger || null),
      existingRencanaRotaryFh1: explicitlyClearedRencanaCodes.has('19.FINISHING_ROTARY') ? null : (mergedDetails.finishingRotaryFh1 || null),
      existingRencanaDolomit: explicitlyClearedRencanaCodes.has('05.DOLOMIT') ? null : (mergedDetails.dolomit || null),
      existingRencanaMb5Btr: explicitlyClearedRencanaCodes.has('11.BAJAK_AWAL') ? null : (mergedDetails.rencAwalMb5Btr || mergedDetails.bajakAwalMb5Btr || null),
      existingRencanaSs1: explicitlyClearedRencanaCodes.has('17.SUBSOILER') ? null : (mergedDetails.subsoilerSs1 || null),
    });

    if (!explicitlyClearedRencanaCodes.has('22.JALAN_SAL')) {
      if (preSchedule.rencanaJalanSal) mergedDetails.jalanSal = preSchedule.rencanaJalanSal;
      else if (!mergedDetails.chopper && !mergedDetails.realChopper) mergedDetails.jalanSal = null;
    }
    if (!explicitlyClearedRencanaCodes.has('05.DOLOMIT')) {
      if (preSchedule.rencanaDolomit) mergedDetails.dolomit = preSchedule.rencanaDolomit;
      else if (!mergedDetails.chopper && !mergedDetails.realChopper) mergedDetails.dolomit = null;
    }
    if (!explicitlyClearedRencanaCodes.has('11.BAJAK_AWAL')) {
      if (preSchedule.rencanaMb5Btr) {
        mergedDetails.rencAwalMb5Btr = preSchedule.rencanaMb5Btr;
        mergedDetails.bajakAwalMb5Btr = preSchedule.rencanaMb5Btr;
        updateData.rencBajak = preSchedule.rencanaMb5Btr;
      } else if (!mergedDetails.chopper && !mergedDetails.realChopper) {
        mergedDetails.rencAwalMb5Btr = null;
        mergedDetails.bajakAwalMb5Btr = null;
        updateData.rencBajak = null;
      }
    }
    if (!explicitlyClearedRencanaCodes.has('17.SUBSOILER')) {
      if (preSchedule.rencanaSs1) mergedDetails.subsoilerSs1 = preSchedule.rencanaSs1;
      else if (!mergedDetails.chopper && !mergedDetails.realChopper && !mergedDetails.realBajakAwalMb5Btr) mergedDetails.subsoilerSs1 = null;
    }
    if (!explicitlyClearedRencanaCodes.has('21.RIDGER')) {
      if (preSchedule.rencanaRidger) mergedDetails.ridger = preSchedule.rencanaRidger;
      else if (!mergedDetails.chopper && !mergedDetails.realChopper) mergedDetails.ridger = null;
    }
    if (!explicitlyClearedRencanaCodes.has('19.FINISHING_ROTARY')) {
      if (preSchedule.rencanaRotaryFh1) mergedDetails.finishingRotaryFh1 = preSchedule.rencanaRotaryFh1;
      else if (!mergedDetails.chopper && !mergedDetails.realChopper) mergedDetails.finishingRotaryFh1 = null;
    }
    if (!explicitlyClearedRencanaCodes.has('02.CHOPPER_LU')) {
      if (preSchedule.rencanaChopperLu) mergedDetails.chopperLu = preSchedule.rencanaChopperLu;
      else if (!mergedDetails.chopper) mergedDetails.chopperLu = null;
    }
    if (!explicitlyClearedRencanaCodes.has('03.RH1')) {
      if (preSchedule.rencanaRh1) mergedDetails.rh1 = preSchedule.rencanaRh1;
      else if (!mergedDetails.chopper) mergedDetails.rh1 = null;
    }

    // Sync dynamic dates to body.activities as well so they are updated in LandActivity table
    const dynamicCascadeActMap: Record<string, string | null> = {
      '02.CHOPPER_LU': preSchedule.rencanaChopperLu,
      '03.RH1': preSchedule.rencanaRh1,
      '05.DOLOMIT': preSchedule.rencanaDolomit,
      '11.BAJAK_AWAL': preSchedule.rencanaMb5Btr,
      '17.SUBSOILER': preSchedule.rencanaSs1,
      '19.FINISHING_ROTARY': preSchedule.rencanaRotaryFh1,
      '21.RIDGER': preSchedule.rencanaRidger,
      '22.JALAN_SAL': preSchedule.rencanaJalanSal,
    };

    if (!Array.isArray(body.activities)) {
      body.activities = [];
    }

    for (const [code, rencDate] of Object.entries(dynamicCascadeActMap)) {
      if (explicitlyClearedRencanaCodes.has(code)) continue;
      if (!rencDate) continue;
      const existingInBody = body.activities.find((a: any) => a.code === code);
      if (existingInBody) {
        existingInBody.rencanaDate = rencDate;
      } else {
        body.activities.push({
          code,
          rencanaDate: rencDate,
        });
      }
    }

    // 2. Sync direct Land columns from mergedDetails if not explicitly provided
    if (body.realBajak !== undefined) {
      updateData.realBajak = body.realBajak ? String(body.realBajak).trim() : null;
    } else {
      const effectiveRealBajak =
        mergedDetails.realBajak ||
        mergedDetails.realBajakAwalMb5Btr ||
        mergedDetails.realBajakAwalMb25 ||
        mergedDetails.realBajakAwalHoward ||
        mergedDetails.realBajakAwalNardi ||
        mergedDetails.realHrEksMb ||
        null;
      if (effectiveRealBajak !== undefined && effectiveRealBajak !== existingLand.realBajak) {
        updateData.realBajak = effectiveRealBajak && effectiveRealBajak !== '-' && effectiveRealBajak !== '0'
          ? String(effectiveRealBajak).trim()
          : null;
      }
    }

    if (body.realBkr !== undefined) {
      updateData.realBkr = body.realBkr ? String(body.realBkr).trim() : null;
    } else {
      const effectiveRealBkr = mergedDetails.realChopper || mergedDetails.realRh1 || null;
      if (effectiveRealBkr !== undefined && effectiveRealBkr !== existingLand.realBkr) {
        updateData.realBkr = effectiveRealBkr && effectiveRealBkr !== '-' && effectiveRealBkr !== '0'
          ? String(effectiveRealBkr).trim()
          : null;
      }
    }

    if (body.bulanSn !== undefined) {
      updateData.bulanSn = body.bulanSn ? String(body.bulanSn).trim() : null;
    } else {
      // Recognize both Siap Tanam and Jalan & Sal as entering Siap Tanam (SN) stage
      const effectiveSn =
        (mergedDetails.realSiapTanam && mergedDetails.realSiapTanam !== '-' && mergedDetails.realSiapTanam !== '0')
          ? mergedDetails.realSiapTanam
          : (mergedDetails.realJalanSal && mergedDetails.realJalanSal !== '-' && mergedDetails.realJalanSal !== '0')
          ? mergedDetails.realJalanSal
          : (mergedDetails.siapTanam && mergedDetails.siapTanam !== '-' && mergedDetails.siapTanam !== '0')
          ? mergedDetails.siapTanam
          : (mergedDetails.jalanSal && mergedDetails.jalanSal !== '-' && mergedDetails.jalanSal !== '0')
          ? mergedDetails.jalanSal
          : null;

      if (effectiveSn) {
        const snDateParts = String(effectiveSn).trim().split('/');
        if (snDateParts.length === 3) {
          const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
          const mIdx = parseInt(snDateParts[1], 10) - 1;
          const yr = snDateParts[2].slice(-2);
          if (mIdx >= 0 && mIdx < 12) {
            updateData.bulanSn = `${MONTH_NAMES[mIdx]}-${yr}`;
          }
        }
      } else {
        const base = (lands2026BaselinesJson as Record<string, any>)[existingLand.lokasi];
        const defaultBulanSn = base?.baseBulanSn || base?.bulanSn || existingLand.bulanTanam;
        if (defaultBulanSn) {
          const dBase = parseDateVal(defaultBulanSn);
          if (dBase) {
            const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            updateData.bulanSn = `${MONTH_NAMES[dBase.getMonth()]}-${String(dBase.getFullYear()).slice(-2)}`;
          } else {
            updateData.bulanSn = String(defaultBulanSn).trim();
          }
        }
      }
    }

    // Dynamic Progress Tanam calculation
    const currentRealSelesai = updateData.realSelesaiTanam !== undefined ? updateData.realSelesaiTanam : existingLand.realSelesaiTanam;
    const currentRealMulai = updateData.realMulaiTanam !== undefined ? updateData.realMulaiTanam : existingLand.realMulaiTanam;
    if (body.progressTanam !== undefined) {
      updateData.progressTanam = Number(body.progressTanam) || 0;
    } else if (currentRealSelesai && currentRealSelesai !== '-' && currentRealSelesai !== '0') {
      updateData.progressTanam = 100;
    } else if (currentRealMulai && currentRealMulai !== '-' && currentRealMulai !== '0') {
      updateData.progressTanam = 50;
    }

    updateData.aplikasiDetails = mergedDetails;

    // Update Land
    await prisma.land.update({
      where: { id: currentId },
      data: updateData,
    });

    // Update LandActivity records from body.activities
    if (Array.isArray(body.activities)) {
      for (const act of body.activities) {
        if (!act.code) continue;

        const existingAct = await prisma.landActivity.findFirst({
          where: { landId: currentId, code: act.code },
        });

        const targetRencana = act.rencanaDate !== undefined ? (act.rencanaDate || null) : (existingAct?.rencanaDate || null);
        const targetReal = act.realisasiDate !== undefined ? (act.realisasiDate || null) : (existingAct?.realisasiDate || null);

        let actStatus = act.status;
        if (!actStatus) {
          if (targetReal && targetReal !== '-' && targetReal !== '0') {
            actStatus = 'COMPLETED';
          } else if (targetRencana && targetRencana !== '-' && targetRencana !== '0') {
            actStatus = 'IN_PROGRESS';
          } else {
            actStatus = 'PENDING';
          }
        }

        if (existingAct) {
          await prisma.landActivity.update({
            where: { id: existingAct.id },
            data: {
              rencanaDate: act.rencanaDate !== undefined ? (act.rencanaDate || null) : existingAct.rencanaDate,
              realisasiDate: act.realisasiDate !== undefined ? (act.realisasiDate || null) : existingAct.realisasiDate,
              status: actStatus,
            },
          });
        } else {
          await prisma.landActivity.create({
            data: {
              landId: currentId,
              code: act.code,
              name: act.name || act.code,
              stepOrder: act.stepOrder || 99,
              rencanaDate: act.rencanaDate || null,
              realisasiDate: act.realisasiDate || null,
              status: actStatus,
            },
          });
        }
      }
    }

    // Sync any updated fields in aplikasiDetails to LandActivity as well
    if (body.aplikasiDetails !== undefined && typeof body.aplikasiDetails === 'object' && body.aplikasiDetails !== null) {
      for (const [key, val] of Object.entries(body.aplikasiDetails)) {
        const isValEmpty = val === null || val === '' || val === '-' || val === '0';
        const cleanVal = isValEmpty ? null : String(val).trim();

        // 1. Check if key is a Real date
        const realCode = DETAILS_REAL_TO_CODE[key];
        if (realCode) {
          const existingAct = await prisma.landActivity.findFirst({
            where: { landId: currentId, code: realCode },
          });
          if (existingAct) {
            const effectiveRenc = existingAct.rencanaDate;
            await prisma.landActivity.update({
              where: { id: existingAct.id },
              data: {
                realisasiDate: cleanVal,
                status: cleanVal ? 'COMPLETED' : (effectiveRenc ? 'IN_PROGRESS' : 'PENDING'),
              },
            });
          }
        }

        // 2. Check if key is a Rencana date
        const rencCode = DETAILS_RENC_TO_CODE[key];
        if (rencCode) {
          const existingAct = await prisma.landActivity.findFirst({
            where: { landId: currentId, code: rencCode },
          });
          if (existingAct) {
            const effectiveReal = existingAct.realisasiDate;
            await prisma.landActivity.update({
              where: { id: existingAct.id },
              data: {
                rencanaDate: cleanVal,
                status: effectiveReal ? 'COMPLETED' : (cleanVal ? 'IN_PROGRESS' : 'PENDING'),
              },
            });
          }
        }
      }
    }

    // Fetch the fresh updated record with activities
    let freshLand = await prisma.land.findUnique({
      where: { id: currentId },
      include: {
        activities: {
          orderBy: { stepOrder: 'asc' },
        },
      },
    });

    if (!freshLand) {
      return NextResponse.json({ success: false, error: 'Lahan tidak ditemukan' }, { status: 404 });
    }

    // Automatically recalculate and persist dynamic Aktivitas Terakhir (Bab 17 PRD)
    const newAktivitasTerakhir = computeAktivitasTerakhir(freshLand);
    if (freshLand.aplikasiTerakhir !== newAktivitasTerakhir) {
      freshLand = await prisma.land.update({
        where: { id: currentId },
        data: {
          aplikasiTerakhir: newAktivitasTerakhir,
        },
        include: {
          activities: {
            orderBy: { stepOrder: 'asc' },
          },
        },
      });
    }

    // Automatically recalculate StageStockSummary (Stok Bongkar, Stok Bajak, Stok SN)
    // and sync StokLahanMaster category & details for real-time dashboard updates
    try {
      await recalculateAndPersistStageStocks(2026);
      await syncStokLahanMasterForLand(currentId);
    } catch (calcErr) {
      console.error('Error recalculating stage stocks:', calcErr);
    }

    const actDict: Record<string, any> = {};
    for (const a of freshLand.activities) {
      actDict[a.code] = a;
    }

    const app = (typeof freshLand.aplikasiDetails === 'object' && freshLand.aplikasiDetails !== null)
      ? freshLand.aplikasiDetails as any
      : {};

    const emptyAct = { rencana: null, real: null, status: 'PENDING' };
    const rencanaBero = app.rencanaBero !== undefined && app.rencanaBero !== null && app.rencanaBero !== ''
      ? Number(app.rencanaBero)
      : null;

    const schedule = calculateLandPlanSchedule({
      rencanaChopper: actDict['01.CHOPPER']?.rencanaDate || app.chopper || freshLand.rencBkr || null,
      rencanaBero,
      realChopper: actDict['01.CHOPPER']?.realisasiDate || app.realChopper || freshLand.realBkr || null,
      realMb5Btr: app.realBajakAwalMb5Btr || app.realBajak || actDict['11.BAJAK_AWAL']?.realisasiDate || freshLand.realBajak || null,
      realSs1: app.realSubsoilerSs1 || app.realSs1 || actDict['17.SUBSOILER']?.realisasiDate || null,
      realRotaryFh1: app.realFinishingRotaryFh1 || app.realRotaryFh1 || actDict['19.FINISHING_ROTARY']?.realisasiDate || null,
      realJalanSal: app.realJalanSal || actDict['22.JALAN_SAL']?.realisasiDate || null,
      existingRencanaJalanSal: actDict['22.JALAN_SAL']?.rencanaDate || app.jalanSal || null,
      existingRencanaRidger: actDict['21.RIDGER']?.rencanaDate || app.ridger || null,
      existingRencanaRotaryFh1: actDict['19.FINISHING_ROTARY']?.rencanaDate || app.finishingRotaryFh1 || null,
      existingRencanaDolomit: actDict['05.DOLOMIT']?.rencanaDate || app.dolomit || null,
      existingRencanaMb5Btr: actDict['11.BAJAK_AWAL']?.rencanaDate || app.rencAwalMb5Btr || app.bajakAwalMb5Btr || freshLand.rencBajak || null,
      existingRencanaSs1: actDict['17.SUBSOILER']?.rencanaDate || app.subsoilerSs1 || null,
    });

    const beroBongkar = computeRencanaBeroBongkar(freshLand);
    const effectiveBeroBongkar = schedule.rencanaBeroBongkar !== null ? schedule.rencanaBeroBongkar : beroBongkar.hari;

    return NextResponse.json({
      success: true,
      message: 'Data lahan berhasil diperbarui',
      data: {
        ...freshLand,
        aktivitasTerakhir: newAktivitasTerakhir,
        rencanaBero,
        rencanaBeroBongkar: effectiveBeroBongkar,
        kondisiBeroBongkar: beroBongkar.kondisi,
        keteranganBeroBongkar: beroBongkar.keterangan,
        tglAwalBkrBero: beroBongkar.tglAwalBkr,
        tglSiapTanamBero: beroBongkar.tglSiapTanam,
        hasBeroWarning: schedule.hasBeroWarning,
        beroWarningMessage: schedule.beroWarningMessage,
        chopper: actDict['01.CHOPPER'] ? { rencana: actDict['01.CHOPPER'].rencanaDate, real: actDict['01.CHOPPER'].realisasiDate, status: actDict['01.CHOPPER'].status } : emptyAct,
        chopperLu: actDict['02.CHOPPER_LU'] ? { rencana: actDict['02.CHOPPER_LU'].rencanaDate, real: actDict['02.CHOPPER_LU'].realisasiDate, status: actDict['02.CHOPPER_LU'].status } : emptyAct,
        rh1: actDict['03.RH1'] ? { rencana: actDict['03.RH1'].rencanaDate, real: actDict['03.RH1'].realisasiDate, status: actDict['03.RH1'].status } : emptyAct,
        cuttingBanana: actDict['04.CUTTING_BANANA'] ? { rencana: actDict['04.CUTTING_BANANA'].rencanaDate, real: actDict['04.CUTTING_BANANA'].realisasiDate, status: actDict['04.CUTTING_BANANA'].status } : emptyAct,
        dolomit: actDict['05.DOLOMIT'] ? { rencana: actDict['05.DOLOMIT'].rencanaDate, real: actDict['05.DOLOMIT'].realisasiDate, status: actDict['05.DOLOMIT'].status } : emptyAct,
        dp1: actDict['06.DP1'] ? { rencana: actDict['06.DP1'].rencanaDate, real: actDict['06.DP1'].realisasiDate, status: actDict['06.DP1'].status } : emptyAct,
        dpCross: actDict['07.DP_CROSS'] ? { rencana: actDict['07.DP_CROSS'].rencanaDate, real: actDict['07.DP_CROSS'].realisasiDate, status: actDict['07.DP_CROSS'].status } : emptyAct,
        dp2: actDict['08.DP2'] ? { rencana: actDict['08.DP2'].rencanaDate, real: actDict['08.DP2'].realisasiDate, status: actDict['08.DP2'].status } : emptyAct,
        belerang: actDict['09.BELERANG'] ? { rencana: actDict['09.BELERANG'].rencanaDate, real: actDict['09.BELERANG'].realisasiDate, status: actDict['09.BELERANG'].status } : emptyAct,
        kompos: actDict['10.KOMPOS'] ? { rencana: actDict['10.KOMPOS'].rencanaDate, real: actDict['10.KOMPOS'].realisasiDate, status: actDict['10.KOMPOS'].status } : emptyAct,
        bajakAwal: actDict['11.BAJAK_AWAL'] ? { rencana: actDict['11.BAJAK_AWAL'].rencanaDate, real: actDict['11.BAJAK_AWAL'].realisasiDate, status: actDict['11.BAJAK_AWAL'].status } : emptyAct,
        subsoiler: actDict['17.SUBSOILER'] ? { rencana: actDict['17.SUBSOILER'].rencanaDate, real: actDict['17.SUBSOILER'].realisasiDate, status: actDict['17.SUBSOILER'].status } : emptyAct,
        finishingHarrow: actDict['18.FINISHING_HARROW'] ? { rencana: actDict['18.FINISHING_HARROW'].rencanaDate, real: actDict['18.FINISHING_HARROW'].realisasiDate, status: actDict['18.FINISHING_HARROW'].status } : emptyAct,
        finishingRotary: actDict['19.FINISHING_ROTARY'] ? { rencana: actDict['19.FINISHING_ROTARY'].rencanaDate, real: actDict['19.FINISHING_ROTARY'].realisasiDate, status: actDict['19.FINISHING_ROTARY'].status } : emptyAct,
        finishingRotaryFh1: actDict['19.FINISHING_ROTARY']?.rencanaDate ?? (app.finishingRotaryFh1 ?? null),
        rotaryFh2: actDict['20.ROTARY_FH2'] ? { rencana: actDict['20.ROTARY_FH2'].rencanaDate, real: actDict['20.ROTARY_FH2'].realisasiDate, status: actDict['20.ROTARY_FH2'].status } : emptyAct,
        ridger: {
          rencana: actDict['21.RIDGER']?.rencanaDate ?? (app.ridger ?? null),
          real: actDict['21.RIDGER']?.realisasiDate ?? (app.realRidger ?? null),
          status: actDict['21.RIDGER']?.status || 'PENDING',
        },
        jalanSal: {
          rencana: actDict['22.JALAN_SAL']?.rencanaDate ?? (app.jalanSal ?? null),
          real: actDict['22.JALAN_SAL']?.realisasiDate ?? (app.realJalanSal ?? null),
          status: actDict['22.JALAN_SAL']?.status || 'PENDING',
        },
        siapTanam: actDict['22.SIAP_TANAM']?.realisasiDate || app.realSiapTanam || null,
        prosesTanam: actDict['23.PROSES_TNM']?.realisasiDate || freshLand.realMulaiTanam || null,
        selesaiTanam: actDict['24.SLS_TANAM']?.realisasiDate || freshLand.realSelesaiTanam || null,
      },
    });
  } catch (error: any) {
    console.error('Error updating land:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    const { id } = await params;
    const landId = parseInt(id, 10);

    let targetLand: any;
    if (!isNaN(landId)) {
      targetLand = await prisma.land.findUnique({ where: { id: landId } });
    }
    if (!targetLand) {
      targetLand = await prisma.land.findFirst({ where: { lokasi: id } });
    }

    if (!targetLand) {
      return NextResponse.json({ success: false, error: 'Data lahan tidak ditemukan' }, { status: 404 });
    }

    const currentId = targetLand.id;
    const targetLokasi = targetLand.lokasi;

    // Delete cascading relations safely
    await prisma.landActivity.deleteMany({ where: { landId: currentId } });
    await prisma.landStageStock.deleteMany({ where: { landId: currentId } });

    // Delete the land record
    await prisma.land.delete({ where: { id: currentId } });

    // Check if there are other lands with this lokasi; if none, clean up StokLahanMaster
    const remainingWithSameLokasi = await prisma.land.count({
      where: { lokasi: targetLokasi },
    });
    if (remainingWithSameLokasi === 0) {
      await prisma.stokLahanMaster.deleteMany({
        where: { lokasi: targetLokasi },
      });
    }

    // Automatically recalculate StageStockSummary
    try {
      await recalculateAndPersistStageStocks(2026);
    } catch (calcErr) {
      console.error('Error recalculating stage stocks after delete:', calcErr);
    }

    return NextResponse.json({
      success: true,
      message: `Data lahan ${targetLokasi} berhasil dihapus`,
    });
  } catch (error: any) {
    console.error('Error deleting land:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
