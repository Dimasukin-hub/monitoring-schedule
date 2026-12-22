import { NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
import ExcelJS from 'exceljs';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    const templateHeaders = [
      [
        'Tanggal',
        'Lokasi',
        'Luas Netto (Ha)',
        'Aktivitas',
        'Standar',
        'Besar',
        'Sedang',
        'Kecil',
        'Total Ha',
        'Total Btg',
        'Jenis Bibit',
        'Wilayah',
        'Awal Tanam',
        'Selesai Tanam',
        'Akum Tanam',
        '% Tanam',
        'Petik Ke-',
      ],
      // Contoh Baris 1: Tanam Bibit
      [
        '14/10/2026',
        '013F',
        7.64,
        'Tanam Bibit',
        '',
        '',
        '',
        0.53,
        0.53,
        '',
        'Crown',
        'W01',
        '07/10/2026',
        '',
        7.64,
        1.0,
        '',
      ],
      // Contoh Baris 2: Petik Bibit
      [
        '19/10/2026',
        '073A1',
        6.38,
        'Petik Bibit',
        '',
        0.05,
        0.29,
        '',
        0.34,
        24650,
        'Sucker',
        'W07',
        '22/04/2022',
        '',
        0,
        0,
        2,
      ],
    ];

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Input Real Tanam&Petik Nanas');
    for (const row of templateHeaders) {
      ws.addRow(row);
    }

    const colWidths = [14, 12, 16, 16, 10, 10, 10, 10, 12, 12, 14, 12, 14, 14, 14, 12, 12];
    ws.columns = colWidths.map((w) => ({ width: w }));

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Template_Upload_Real_Tanam.xlsx"',
      },
    });
  } catch (err: any) {
    console.error('Error generating template:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
