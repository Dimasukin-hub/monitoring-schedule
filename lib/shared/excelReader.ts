import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';

export const MAX_EXCEL_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

/**
 * Validate uploaded Excel file presence, size (max 15 MB), and `.xlsx` extension.
 */
export function validateExcelUploadFile(
  file: File | null | undefined,
  maxBytes = MAX_EXCEL_UPLOAD_BYTES
): { ok: true; file: File } | { ok: false; response: NextResponse } {
  if (!file) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'File Excel (.xlsx) wajib diunggah.' },
        { status: 400 }
      ),
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: 'File Excel kosong atau tidak dapat dibaca.' },
        { status: 400 }
      ),
    };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          message: `Ukuran file terlalu besar (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maksimal ${maxMb} MB.`,
        },
        { status: 413 }
      ),
    };
  }

  const lowerName = (file.name || '').toLowerCase();
  if (!lowerName.endsWith('.xlsx')) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          message: 'Format file harus .xlsx (Excel modern). Silakan simpan ulang file sebagai .xlsx lalu unggah kembali.',
        },
        { status: 400 }
      ),
    };
  }

  return { ok: true, file };
}

/**
 * Unwrap an ExcelJS cell value (formulas, richText, hyperlinks, errors) into a plain primitive or Date.
 */
export function unwrapExcelCellValue(raw: ExcelJS.CellValue): any {
  if (raw === null || raw === undefined) return undefined;
  if (raw instanceof Date) return raw;
  if (typeof raw === 'object') {
    const obj = raw as any;
    if ('result' in obj) {
      return unwrapExcelCellValue(obj.result);
    }
    if ('richText' in obj && Array.isArray(obj.richText)) {
      return obj.richText.map((part: any) => String(part?.text ?? '')).join('');
    }
    if ('text' in obj && typeof obj.text === 'string') {
      return obj.text;
    }
    if ('error' in obj) {
      return String(obj.error);
    }
    return undefined;
  }
  return raw;
}

/**
 * Load an Excel `.xlsx` buffer into an ExcelJS Workbook.
 */
export async function loadExcelWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  return wb;
}

/**
 * Read a 0-indexed cell value from an ExcelJS Worksheet (matching SheetJS merged-slave behavior).
 */
export function getWorksheetCellValue(ws: ExcelJS.Worksheet, r0: number, c0: number): any {
  const row = ws.getRow(r0 + 1);
  const cell = row.getCell(c0 + 1);
  if (cell.isMerged && cell.master !== cell) {
    return undefined;
  }
  return unwrapExcelCellValue(cell.value);
}

/**
 * Read a 0-indexed cell formatted/primitive display text (for `cell.w || cell.v` callers).
 */
export function getWorksheetCellText(ws: ExcelJS.Worksheet, r0: number, c0: number): string {
  const val = getWorksheetCellValue(ws, r0, c0);
  if (val === undefined || val === null) return '';
  if (val instanceof Date) {
    const d = String(val.getUTCDate()).padStart(2, '0');
    const m = String(val.getUTCMonth() + 1).padStart(2, '0');
    const y = val.getUTCFullYear();
    return `${d}/${m}/${y}`;
  }
  return String(val);
}

/**
 * Return 0-indexed maximum row and column indices for a worksheet.
 */
export function getWorksheetBounds(ws: ExcelJS.Worksheet): { maxRow0: number; maxCol0: number } {
  const rowCount = ws.rowCount || 0;
  const colCount = ws.columnCount || 0;
  return {
    maxRow0: Math.max(0, rowCount - 1),
    maxCol0: Math.max(0, colCount - 1),
  };
}

/**
 * Convert an ExcelJS Worksheet into a 0-indexed 2D array (`sheet_to_json({ header: 1 })` equivalent).
 */
export function worksheetTo2DArray(ws: ExcelJS.Worksheet): any[][] {
  const rows: any[][] = [];
  const maxRow = ws.rowCount || 0;
  if (maxRow === 0) return rows;

  for (let r = 1; r <= maxRow; r++) {
    const excelRow = ws.getRow(r);
    const cellCount = Math.max(excelRow.cellCount || 0, ws.columnCount || 0);
    const arr: any[] = new Array(cellCount);
    let hasValue = false;
    for (let c = 1; c <= cellCount; c++) {
      const cell = excelRow.getCell(c);
      if (cell.isMerged && cell.master !== cell) {
        arr[c - 1] = undefined;
        continue;
      }
      const val = unwrapExcelCellValue(cell.value);
      arr[c - 1] = val;
      if (val !== undefined && val !== null && val !== '') {
        hasValue = true;
      }
    }
    rows.push(hasValue ? arr : []);
  }
  return rows;
}

/**
 * Convert an ExcelJS Worksheet into an array of row objects keyed by header row 1 (`sheet_to_json` equivalent).
 */
export function worksheetToObjects(
  ws: ExcelJS.Worksheet,
  defval: any = ''
): Array<Record<string, any>> {
  const grid = worksheetTo2DArray(ws);
  if (grid.length < 2) return [];

  const headerRow = grid[0] || [];
  const headers: string[] = [];
  for (let c = 0; c < headerRow.length; c++) {
    const raw = headerRow[c];
    const name = raw !== undefined && raw !== null ? String(raw).trim() : '';
    headers.push(name || `__EMPTY_${c}`);
  }

  const out: Array<Record<string, any>> = [];
  for (let r = 1; r < grid.length; r++) {
    const row = grid[r];
    if (!row || row.length === 0) continue;
    let nonEmpty = false;
    const obj: Record<string, any> = {};
    for (let c = 0; c < headers.length; c++) {
      const val = row[c];
      if (val !== undefined && val !== null && val !== '') {
        obj[headers[c]] = val;
        nonEmpty = true;
      } else {
        obj[headers[c]] = defval;
      }
    }
    if (nonEmpty) out.push(obj);
  }
  return out;
}

/**
 * Convert an Excel serial date number (1900 date system) to UTC calendar components.
 */
export function parseExcelSerialDateCode(serial: number): { y: number; m: number; d: number } {
  const utcDays = Math.floor(serial - 25569);
  const dt = new Date(utcDays * 86400 * 1000);
  return {
    y: dt.getUTCFullYear(),
    m: dt.getUTCMonth() + 1,
    d: dt.getUTCDate(),
  };
}
