/**
 * Perhitungan terpusat Prioritas pengiriman gorong-gorong (1, 2, 3, 4, atau '-').
 * Prioritas 5 telah dihapus; lokasi yang berstatus Close atau berada di luar Kelompok 1 & 2 bernilai '-'.
 *
 * Kelompok 1 (Prioritas 1 jika drop <= 50%, Prioritas 4 jika drop > 50%):
 *   - Status tanaman FC atau ST
 *   - Tahapan tanah Rotary FH2 (Rotary Finishing 2), Ridger, Jalan & Saluran, Siap Tanam, Proses Tanam, Selesai Tanam
 *
 * Kelompok 2 (Prioritas 2 jika drop <= 50%, Prioritas 3 jika drop > 50%):
 *   - Tahapan tanah MB 5 BTR s/d Finishing Rotary / Rotary FH1
 *     (MB 5 BTR, MB 2.5, MPH, NARDI, HR EKS MB, Bajak Awal, Subsoiler, SS1, SS2, Finishing Harrow, Finishing Rotary, Rotary FH1)
 */

export type GorongPrioritas = '1' | '2' | '3' | '4' | '-';

export interface ComputeGorongPrioritasInput {
  statusAll?: string | null;
  statusTanaman?: string | null;
  aktBk?: string | null;
  totalOrder?: number | null;
  totalDrop?: number | null;
}

const GROUP_1_ACT_TOKENS = [
  'rotary fh2',
  'rotary_fh2',
  'rotary finishing 2',
  'finishing rotary 2',
  'rotary 2',
  'fh2',
  '20.rotary',
  '20. rotary',
  'ridger',
  '21.ridger',
  '21. ridger',
  'jalan & saluran',
  'jalan & sal',
  'jalan saluran',
  'jalan_sal',
  'jln&sal',
  'jln & sal',
  'exmini',
  '22.jalan',
  '22. jalan',
  'siap tanam',
  'siap tnm',
  'siap_tanam',
  '22.siap',
  '22. siap',
  'proses tanam',
  'proses tnm',
  'mulai tanam',
  'mulai tnm',
  'proses_tnm',
  '23.proses',
  '23. proses',
  'selesai tanam',
  'selesai tnm',
  'sls tanam',
  'sls tnm',
  'sls_tanam',
  '24.sls',
  '24. sls',
  '24.selesai',
  '24. selesai',
];

const GROUP_2_ACT_TOKENS = [
  'mb 5 btr',
  'mb5 btr',
  'mb5_btr',
  'mb 2.5',
  'mb2.5',
  'mb25',
  'mph',
  'nardi',
  'hr eks mb',
  'hr_eks_mb',
  'bajak awal',
  'bajak_awal',
  'howard',
  '11.bajak',
  '11. bajak',
  'subsoiler',
  'ss1',
  'ss2',
  '17.subsoiler',
  '17. subsoiler',
  'finishing harrow',
  'finishing_harrow',
  '18.finishing harrow',
  '18. finishing harrow',
  '18.finishing_harrow',
  'finishing rotary',
  'finishing_rotary',
  'rotary fh1',
  'rotary_fh1',
  'rotary finishing 1',
  'finishing rotary 1',
  'fh1',
  '19.finishing rotary',
  '19. finishing rotary',
  '19.finishing_rotary',
];

export function isGroup1GorongStage(
  statusTanaman?: string | null,
  aktBk?: string | null
): boolean {
  const st = String(statusTanaman || '').trim().toUpperCase();
  if (st === 'FC' || st.endsWith('FC') || st === 'ST' || st.endsWith('ST')) {
    return true;
  }

  const akt = String(aktBk || '').trim().toLowerCase();
  if (!akt || akt === '-') return false;
  return GROUP_1_ACT_TOKENS.some((tok) => akt.includes(tok));
}

export function isGroup2GorongStage(aktBk?: string | null): boolean {
  const akt = String(aktBk || '').trim().toLowerCase();
  if (!akt || akt === '-') return false;
  return GROUP_2_ACT_TOKENS.some((tok) => akt.includes(tok));
}

export function computeGorongPrioritas({
  statusAll,
  statusTanaman,
  aktBk,
  totalOrder,
  totalDrop,
}: ComputeGorongPrioritasInput): GorongPrioritas {
  if (String(statusAll || '').trim().toLowerCase() === 'close') {
    return '-';
  }

  const ord = Number(totalOrder ?? 0);
  const drp = Number(totalDrop ?? 0);
  const pctDrop = ord > 0 ? (drp / ord) * 100 : drp > 0 ? 100 : 0;
  const isDropAbove50 = pctDrop > 50;

  if (isGroup1GorongStage(statusTanaman, aktBk)) {
    return isDropAbove50 ? '4' : '1';
  }

  if (isGroup2GorongStage(aktBk)) {
    return isDropAbove50 ? '3' : '2';
  }

  return '-';
}

