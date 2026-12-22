import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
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
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) {
    return { authorized: false, response: auth.response };
  }

  const actor: MonitorSessionActor = {
    name: auth.user.name || auth.user.email || auth.user.role || 'User',
    role: auth.user.role,
    allowedMenus: auth.user.allowedMenus,
  };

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
}

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;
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

