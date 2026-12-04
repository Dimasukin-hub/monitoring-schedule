import { NextRequest, NextResponse } from 'next/server';
import { canEditMenu, PortalKey, sanitizeAllowedMenus } from '@/lib/menuAccess';

/**
 * Verifikasi hak akses edit Master Data (default Admin / Super Admin, atau custom menu level 'edit').
 */
export function verifyAdminSession(
  request: NextRequest,
  portal: PortalKey = 'gorong_gorong'
): {
  authorized: boolean;
  response?: NextResponse;
} {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/ggf_session=([^;]+)/);
  if (match) {
    try {
      const session = JSON.parse(decodeURIComponent(match[1]));
      if (session) {
        const normalizedSession = {
          ...session,
          allowedMenus: sanitizeAllowedMenus(session.allowedMenus),
        };
        if (canEditMenu(normalizedSession, portal, 'master_data')) {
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
    } catch {
      // Abaikan parse error
    }
  }

  const roleHeader = request.headers.get('x-user-role')?.trim().toLowerCase();
  if (roleHeader === 'admin' || roleHeader === 'super_admin') {
    return { authorized: true };
  }

  return {
    authorized: false,
    response: NextResponse.json(
      {
        success: false,
        message: 'Akses ditolak. Fitur ini hanya tersedia untuk akun dengan izin Edit Master Data.',
      },
      { status: 403 }
    ),
  };
}

/**
 * Verifikasi ketat khusus role Super Admin atau Admin FE (bukan custom edit role lain).
 */
export function verifySuperAdminOrAdminSession(request: NextRequest): {
  authorized: boolean;
  response?: NextResponse;
} {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/ggf_session=([^;]+)/);
  if (match) {
    try {
      const session = JSON.parse(decodeURIComponent(match[1]));
      const role = String(session?.role || '').trim().toLowerCase();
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
    } catch {
      // Abaikan parse error
    }
  }

  const roleHeader = request.headers.get('x-user-role')?.trim().toLowerCase();
  if (roleHeader === 'admin' || roleHeader === 'super_admin') {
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
