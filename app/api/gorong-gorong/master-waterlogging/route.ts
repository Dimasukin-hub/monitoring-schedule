import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/prisma';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
import { syncLokasiOrderDatabase } from '@/lib/gorong-gorong/gorongGorongSyncService';
import { verifyAdminSession, parseRecordId } from '@/lib/gorong-gorong/masterDataApiHelper';
import { buildWaterloggingWhere } from '@/lib/gorong-gorong/waterloggingFilter';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const pageSize = parseInt(searchParams.get('pageSize') || '50', 10);
    const where = buildWaterloggingWhere(searchParams);

    const [total, records] = await Promise.all([
      prisma.masterWaterlogging.count({ where }),
      prisma.masterWaterlogging.findMany({
        where,
        orderBy: [{ wilayah: 'asc' }, { lokasi: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
        records,
      },
    });
  } catch (error: any) {
    console.error('Error fetching master waterlogging data:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data master waterlogging', error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminSession(request);
  if (!auth.authorized) return auth.response!;

  try {
    let body: any = null;
    try {
      body = await request.json();
    } catch {}
    const id = parseRecordId(request, body);
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID data tidak valid' }, { status: 400 });
    }

    await prisma.masterWaterlogging.delete({
      where: { id },
    });

    await syncLokasiOrderDatabase().catch(() => {});

    return NextResponse.json({ success: true, message: 'Data master waterlogging berhasil dihapus permanen' });
  } catch (error: any) {
    console.error('Error deleting master waterlogging:', error);
    return NextResponse.json({ success: false, message: error.message || 'Gagal menghapus data' }, { status: 500 });
  }
}
