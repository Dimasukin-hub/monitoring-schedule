import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
import { canEditMenu, PortalKey } from '@/lib/shared/menuAccess';

/**
 * Verifikasi hak akses edit Master Data (wajib login, lalu cek izin Edit Master Data).
 */
export async function verifyAdminSession(
  request: NextRequest,
  portal: PortalKey = 'gorong_gorong'
): Promise<{
  authorized: boolean;
  response?: NextResponse;
}> {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) {
    return { authorized: false, response: auth.response };
  }

  if (canEditMenu(auth.user, portal, 'master_data')) {
    return { authorized: true };
  }

  return {
    authorized: false,
    response: NextResponse.json(
      {
        success: false,
        message: 'Akses ditolak. Akun Anda tidak memiliki izin Edit pada menu Master Data.',
      },
      { status: 403 }
    ),
  };
}

/**
 * Verifikasi ketat khusus role Super Admin atau Admin FE (bukan custom edit role lain).
 */
export async function verifySuperAdminOrAdminSession(request: NextRequest): Promise<{
  authorized: boolean;
  response?: NextResponse;
}> {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) {
    return { authorized: false, response: auth.response };
  }

  const role = String(auth.user.role || '').trim().toLowerCase();
  if (role === 'super_admin' || role === 'admin') {
    return { authorized: true };
  }

  return {
    authorized: false,
    response: NextResponse.json(
      {
        success: false,
        message: 'Akses ditolak. Fitur edit Master Status Lokasi hanya untuk Super Admin dan Admin FE.',
      },
      { status: 403 }
    ),
  };
}

/**
 * Ekstrak ID numerik dari query ?id= atau JSON body { id }.
 */
export function parseRecordId(request: NextRequest, body?: any): number | null {
  const { searchParams } = new URL(request.url);
  const queryId = searchParams.get('id');
  if (queryId) {
    const parsed = parseInt(queryId, 10);
    return !isNaN(parsed) && parsed > 0 ? parsed : null;
  }
  if (body && body.id !== undefined && body.id !== null) {
    const parsed = parseInt(String(body.id), 10);
    return !isNaN(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function getWibTodayUtcMidnight(now = new Date()): Date {
  const wibNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), wibNow.getUTCDate()));
}

/**
 * Compute dynamic age in months using `(Today WIB - targetDate) / 30.4`.
 */
export function computeMonthsFromTodayWib(
  targetDate: Date | string | null | undefined,
  now = new Date()
): number | null {
  if (!targetDate) return null;
  const d = typeof targetDate === 'string' ? new Date(targetDate) : targetDate;
  if (isNaN(d.getTime())) return null;
  const targetUtcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const todayUtcMidnight = getWibTodayUtcMidnight(now).getTime();
  const diffDays = (todayUtcMidnight - targetUtcMidnight) / MS_PER_DAY;
  const rounded = Math.round(diffDays / 30.4);
  return rounded === 0 ? 0 : rounded;
}

/**
 * Return MAX(forcingStd, forcingProd2026) as a valid Date, or the non-null date if only one is set.
 */
export function resolveMaxForcingDate(
  forcingStd?: Date | string | null,
  forcingProd2026?: Date | string | null
): Date | null {
  const toValidDate = (v: Date | string | null | undefined): Date | null => {
    if (!v) return null;
    const d = typeof v === 'string' ? new Date(v) : v;
    return isNaN(d.getTime()) ? null : d;
  };
  const dStd = toValidDate(forcingStd);
  const dProd = toValidDate(forcingProd2026);
  if (dStd && dProd) {
    return dStd.getTime() >= dProd.getTime() ? dStd : dProd;
  }
  return dStd ?? dProd ?? null;
}

/**
 * Apply dynamic `Today - tglRawat` (`umurRawat`) and `Today - MAX(forcingStd, forcingProd2026)` (`umurFProd`)
 * on a MasterStatusLokasi record.
 */
export function applyDynamicMasterStatusLokasiAges<
  T extends {
    tglRawat?: Date | string | null;
    forcingStd?: Date | string | null;
    forcingProd2026?: Date | string | null;
    umurRawat?: number | null;
    umurFProd?: number | null;
  }
>(record: T, now = new Date()): T {
  const dynamicUmurRawat = computeMonthsFromTodayWib(record.tglRawat, now);
  const maxForcingDate = resolveMaxForcingDate(record.forcingStd, record.forcingProd2026);
  const dynamicUmurFProd = computeMonthsFromTodayWib(maxForcingDate, now);
  return {
    ...record,
    umurRawat: dynamicUmurRawat !== null ? dynamicUmurRawat : (record.umurRawat ?? null),
    umurFProd: dynamicUmurFProd !== null ? dynamicUmurFProd : (record.umurFProd ?? null),
  };
}
