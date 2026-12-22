import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/prisma';
import { canEditMenu, isMenuViewOnly, sanitizeAllowedMenus } from '@/lib/shared/menuAccess';
import {
  getAvailableGorongActivities,
  getAvailableGorongPlantStatuses,
  loadGorongPrioritySettings,
  resetGorongPrioritySettings,
  saveGorongPrioritySettings,
} from '@/lib/gorong-gorong/gorongPriorityConfigServer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface MonitorSessionActor {
  name: string;
  role: string;
  allowedMenus: ReturnType<typeof sanitizeAllowedMenus>;
}

/**
 * Verify that the authenticated user's role / menu config grants access to `monitor_gorong_gorong`.
 */
async function verifyMonitorGorongSession(
  request: NextRequest
): Promise<{ authorized: boolean; actor?: MonitorSessionActor; response?: NextResponse }> {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/ggf_session=([^;]+)/);
  if (!match) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, message: 'Sesi login tidak ditemukan. Silakan login kembali.' },
        { status: 401 }
      ),
    };
  }

  try {
    const rawSession = JSON.parse(decodeURIComponent(match[1]));
    if (!rawSession || typeof rawSession !== 'object') {
      return {
        authorized: false,
        response: NextResponse.json({ success: false, message: 'Sesi tidak valid.' }, { status: 401 }),
      };
    }

    let actor: MonitorSessionActor = {
      name: String(rawSession.name || rawSession.email || rawSession.role || 'User'),
      role: String(rawSession.role || ''),
      allowedMenus: sanitizeAllowedMenus(rawSession.allowedMenus),
    };

    if (rawSession.id || rawSession.email) {
      const dbUser = await prisma.user.findFirst({
        where: rawSession.id
          ? { id: Number(rawSession.id) }
          : { email: String(rawSession.email).toLowerCase() },
        select: { name: true, email: true, role: true, allowedMenus: true },
      });
      if (dbUser) {
        actor = {
          name: dbUser.name || dbUser.email,
          role: dbUser.role,
          allowedMenus: sanitizeAllowedMenus(dbUser.allowedMenus),
        };
      }
    }

    if (
      !canEditMenu(actor, 'gorong_gorong', 'monitor_gorong_gorong') ||
      isMenuViewOnly(actor, 'gorong_gorong', 'monitor_gorong_gorong')
    ) {
      return {
        authorized: false,
        response: NextResponse.json(
          { success: false, message: 'Akses ditolak. Akun Anda tidak memiliki izin mengubah Atur Prioritas Monitor Gorong-Gorong.' },
          { status: 403 }
        ),
      };
    }

    return { authorized: true, actor };
  } catch {
    return {
      authorized: false,
      response: NextResponse.json({ success: false, message: 'Sesi tidak valid.' }, { status: 401 }),
    };
  }
}

export async function GET() {
  try {
    const [settings, availableActivities, availableStatuses] = await Promise.all([
      loadGorongPrioritySettings(),
      getAvailableGorongActivities(),
      getAvailableGorongPlantStatuses(),
    ]);
    return NextResponse.json({
      success: true,
      data: settings,
      availableActivities,
      availableStatuses,
    });
  } catch (error: any) {
    console.error('Error in GET /api/gorong-gorong/priority-config:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat konfigurasi prioritas & sort.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await verifyMonitorGorongSession(request);
  if (!auth.authorized) return auth.response!;

  try {
    const body = await request.json();
    const { settings, updatedRows } = await saveGorongPrioritySettings(body, auth.actor?.name);
    return NextResponse.json({
      success: true,
      message: 'Pengaturan prioritas dan sort berhasil disimpan.',
      data: settings,
      updatedRows,
    });
  } catch (error: any) {
    console.error('Error in PUT /api/gorong-gorong/priority-config:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan konfigurasi prioritas & sort.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyMonitorGorongSession(request);
  if (!auth.authorized) return auth.response!;

  try {
    const { settings, updatedRows } = await resetGorongPrioritySettings(auth.actor?.name);
    return NextResponse.json({
      success: true,
      message: 'Pengaturan prioritas dan sort dikembalikan ke default.',
      data: settings,
      updatedRows,
    });
  } catch (error: any) {
    console.error('Error in DELETE /api/gorong-gorong/priority-config:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mereset konfigurasi prioritas & sort.' },
      { status: 500 }
    );
  }
}

