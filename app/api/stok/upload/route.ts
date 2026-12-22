import { NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/prisma';
import { requireAuthenticatedUser } from '@/lib/shared/auth';
import { loadExcelWorkbook, validateExcelUploadFile, worksheetToObjects } from '@/lib/shared/excelReader';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (!auth.user) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    const fileCheck = validateExcelUploadFile(file);
    if (!fileCheck.ok) return fileCheck.response;

    const arrayBuffer = await fileCheck.file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const workbook = await loadExcelWorkbook(buffer);
    if (!workbook.worksheets || workbook.worksheets.length === 0) {
      return NextResponse.json(
        { success: false, error: 'File Excel tidak memiliki lembar kerja (worksheet)' },
        { status: 400 }
      );
    }

    // Pick first worksheet or one with 'Stok' / 'Data'
    const worksheet =
      workbook.worksheets.find((n) => n.name.toLowerCase().includes('stok') || n.name.toLowerCase().includes('data')) ||
      workbook.worksheets[0];
    const targetSheetName = worksheet.name;

    const rawRows = worksheetToObjects(worksheet, '');

    if (rawRows.length === 0) {
      return NextResponse.json(
        { success: false, error: `Worksheet "${targetSheetName}" tidak memiliki baris data` },
        { status: 400 }
      );
    }

    let updatedCount = 0;
    let createdCount = 0;
    const errors: string[] = [];

    // Helper functions for safe parsing
    const parseNum = (v: any): number | null => {
      if (v === undefined || v === null || v === '' || v === '-') return null;
      const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
      return isNaN(n) ? null : n;
    };

    const parseStr = (v: any): string | null => {
      if (v === undefined || v === null) return null;
      const s = String(v).trim();
      return s === '' || s === '-' || s === '#N/A' ? null : s;
    };

    const cleanStatus = (v: any): string | null => {
      const s = parseStr(v);
      if (!s) return null;
      const cleaned = s.replace(/\d+/g, '').trim();
      return cleaned || s;
    };

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];

      // Find lokasi field flexibly
      const lokasiRaw =
        row['Lokasi'] ||
        row['lokasi'] ||
        row['LOKASI'] ||
        row['Kode Lokasi'] ||
        row['Kode'] ||
        row['Petak'];

      const lokasi = parseStr(lokasiRaw);
      if (!lokasi) {
        continue; // Skip rows without lokasi
      }

      const wilayah =
        parseStr(row['Wilayah'] || row['wilayah'] || row['WILAYAH'] || row['Wil']) || 'UNKNOWN';

      const luasBruto =
        parseNum(row['Luas Bruto (Ha)'] || row['Luas Bruto'] || row['luasBruto'] || row['BRUTO']) || 0;

      const luasNetto =
        parseNum(row['Luas Netto (Ha)'] || row['Luas Netto'] || row['luasNetto'] || row['NETTO']) || 0;

      const status = cleanStatus(row['Status'] || row['status'] || row['STATUS'] || row['STS']);

      const eks = parseStr(row['Eks'] || row['eks'] || row['EKS'] || row['Eks Tanaman']);

      const sejarah = parseStr(row['Sejarah'] || row['sejarah'] || row['SEJARAH']);

      const phBk = parseNum(row['pH BK'] || row['PH BK'] || row['phBk'] || row['PH_BK']);

      const phSn = parseNum(row['pH SN'] || row['PH SN'] || row['phSn'] || row['PH_SN']);

      const aplikasiTerakhir = parseStr(
        row['Aktivitas Terakhir'] || row['aktivitasTerakhir'] || row['Aplikasi Terakhir']
      );

      const catRaw = parseStr(row['Kategori Stok'] || row['kategoriStok'] || row['Category'] || row['category']);
      let category: string | undefined = undefined;
      if (catRaw) {
        const cUp = catRaw.toUpperCase();
        if (cUp.includes('BJK') || cUp.includes('BAJAK')) category = 'BJK';
        else if (cUp.includes('SN') || cUp.includes('SIAP')) category = 'SN';
        else if (cUp.includes('PROSES')) category = 'PROSES';
        else if (cUp.includes('SELESAI')) category = 'SELESAI';
        else if (cUp.includes('BK')) category = 'BK';
      }

      try {
        // Upsert into StokLahanMaster table (khusus menu List Stok Lahan)
        const existing = await prisma.stokLahanMaster.findUnique({
          where: { lokasi },
        });

        if (existing) {
          await prisma.stokLahanMaster.update({
            where: { id: existing.id },
            data: {
              ...(wilayah !== 'UNKNOWN' ? { wilayah } : {}),
              ...(luasBruto > 0 ? { luasBruto } : {}),
              ...(luasNetto > 0 ? { luasNetto } : {}),
              ...(status ? { status } : {}),
              ...(eks ? { eks } : {}),
              ...(sejarah ? { sejarah } : {}),
              ...(phBk !== null ? { phBk } : {}),
              ...(phSn !== null ? { phSn } : {}),
              ...(aplikasiTerakhir ? { aplikasiTerakhir } : {}),
              ...(category ? { category } : {}),
            },
          });
          updatedCount++;
        } else {
          await prisma.stokLahanMaster.create({
            data: {
              lokasi,
              wilayah,
              luasBruto,
              luasNetto,
              status,
              eks,
              sejarah,
              phBk,
              phSn,
              aplikasiTerakhir,
              category: category || 'BK',
            },
          });
          createdCount++;
        }
      } catch (err: any) {
        errors.push(`Baris ${i + 2} (${lokasi}): ${err.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Berhasil memproses Excel: ${updatedCount} lokasi diperbarui, ${createdCount} lokasi baru ditambahkan`,
      updatedCount,
      createdCount,
      totalProcessed: updatedCount + createdCount,
      errors: errors.slice(0, 5),
    });
  } catch (error: any) {
    console.error('Error uploading stok Excel:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
