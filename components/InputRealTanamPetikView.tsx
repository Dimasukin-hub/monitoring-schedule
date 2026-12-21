'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  XCircle,
  X,
  Check,
  Loader2,
  Plus,
  Trash2,
  Undo2,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import TableDatePicker from '@/components/TableDatePicker';
import AddPlantingTransactionModal from '@/components/AddPlantingTransactionModal';
import { useAuth } from '@/components/AuthProvider';

interface TransactionItem {
  id: number;
  tanggal: string | null;
  lokasi: string;
  luasNetto: number | null;
  aktivitas: string | null;
  standar: number | null;
  besar: number | null;
  sedang: number | null;
  kecil: number | null;
  extraKecil: number | null;
  total: number;
  jenisBibit: string | null;
  wilayah: string | null;
  awalTanam: string | null;
  selesaiTanam: string | null;
  akumTanam: number | null;
  persenTanam: number | null;
  petikKe: string | null;
  sourceFile: string | null;
  sourceSheet: string | null;
}

const MONTH_LIST = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

const WILAYAH_LIST = [
  'Barat',
  'Timur',
  'W01',
  'W02',
  'W03',
  'W04',
  'W05',
  'W06',
  'W07',
];

const AKTIVITAS_LIST = ['Tanam Bibit', 'Petik Bibit'];
const JENIS_BIBIT_LIST = ['Crown', 'Sucker'];

interface InputRealTanamPetikViewProps {
  isAdmin?: boolean;
  onDataChanged?: () => void;
}

export default function InputRealTanamPetikView({
  isAdmin: propIsAdmin,
  onDataChanged,
}: InputRealTanamPetikViewProps = {}) {
  const { canEditMenuAccess } = useAuth();
  const authIsAdmin = canEditMenuAccess('labita', 'planting');
  const isAdmin = propIsAdmin !== undefined ? propIsAdmin : authIsAdmin;

  const [data, setData] = useState<TransactionItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isAddTxModalOpen, setIsAddTxModalOpen] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Upload Excel Modal States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [uploadMode, setUploadMode] = useState<'full_replace' | 'append'>('full_replace');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadMessage, setUploadMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const uploadFileInputRef = useRef<HTMLInputElement | null>(null);

  // Search state
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  // Multi-Dropdown Filter States
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [selectedWilayahs, setSelectedWilayahs] = useState<string[]>([]);
  const [selectedAktivitas, setSelectedAktivitas] = useState<string[]>([]);
  const [selectedJenisBibit, setSelectedJenisBibit] = useState<string[]>([]);

  // Open Popover state
  const [openDropdown, setOpenDropdown] = useState<'bulan' | 'wilayah' | 'aktivitas' | 'jenis' | null>(null);
  const bulanRef = useRef<HTMLDivElement>(null);
  const wilayahRef = useRef<HTMLDivElement>(null);
  const aktivitasRef = useRef<HTMLDivElement>(null);
  const jenisRef = useRef<HTMLDivElement>(null);

  // Sorting & Pagination States
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(50);
  const [isLimitOpen, setIsLimitOpen] = useState<boolean>(false);
  const limitRef = useRef<HTMLDivElement>(null);
  const [sortField, setSortField] = useState<string>('tanggalDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Close limit dropdown on outside click
  useEffect(() => {
    if (!isLimitOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (limitRef.current && !limitRef.current.contains(e.target as Node)) {
        setIsLimitOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isLimitOpen]);

  // Inline Editing States
  const [editingCell, setEditingCell] = useState<{ id: number; field: string } | null>(null);
  const [editValue, setEditValue] = useState<any>('');
  const [savingCell, setSavingCell] = useState<{ id: number; field: string } | null>(null);
  const [savedSuccessCell, setSavedSuccessCell] = useState<{ id: number; field: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Hover pop up on No column
  const [hoveredNoId, setHoveredNoId] = useState<number | null>(null);
  const noHoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Undo history stack per-item (Ctrl+Z feature)
  const undoHistoryRef = useRef<Record<number, TransactionItem[]>>({});
  const initialDataRef = useRef<Record<number, TransactionItem>>({});
  const recentEditedIdsRef = useRef<number[]>([]);
  const [, setUndoVersion] = useState(0);

  // Modal hapus transaksi
  const [txToDelete, setTxToDelete] = useState<{ id: number; lokasi: string; aktivitas: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const handleNoMouseEnter = (id: number) => {
    if (noHoverTimeoutRef.current) {
      clearTimeout(noHoverTimeoutRef.current);
      noHoverTimeoutRef.current = null;
    }
    setHoveredNoId(id);
  };

  const handleNoMouseLeave = () => {
    if (noHoverTimeoutRef.current) {
      clearTimeout(noHoverTimeoutRef.current);
    }
    noHoverTimeoutRef.current = setTimeout(() => {
      setHoveredNoId(null);
    }, 300);
  };

  // Auto-focus input when cell editing starts
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingCell]);

  // Close dropdown on click outside anywhere
  useEffect(() => {
    if (!openDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        (openDropdown === 'bulan' && bulanRef.current && !bulanRef.current.contains(target)) ||
        (openDropdown === 'wilayah' && wilayahRef.current && !wilayahRef.current.contains(target)) ||
        (openDropdown === 'aktivitas' && aktivitasRef.current && !aktivitasRef.current.contains(target)) ||
        (openDropdown === 'jenis' && jenisRef.current && !jenisRef.current.contains(target))
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openDropdown]);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  // Fetch transactions from API
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortField,
        sortOrder,
      });

      if (debouncedSearch) params.set('search', debouncedSearch);
      if (selectedMonths.length > 0) params.set('month', selectedMonths.join(','));
      if (selectedWilayahs.length > 0) params.set('wilayah', selectedWilayahs.join(','));
      if (selectedAktivitas.length > 0) params.set('aktivitas', selectedAktivitas.join(','));
      if (selectedJenisBibit.length > 0) params.set('jenisBibit', selectedJenisBibit.join(','));

      const res = await fetch(`/api/planting/transactions?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setData(json.data || []);
        setTotal(json.total || 0);
        setTotalPages(json.totalPages || 1);

        if (json.data && Array.isArray(json.data)) {
          json.data.forEach((row: TransactionItem) => {
            if (!initialDataRef.current[row.id]) {
              initialDataRef.current[row.id] = JSON.parse(JSON.stringify(row));
            }
          });
        }
      } else {
        setError(json.error || 'Gagal memuat data transaksi');
      }
    } catch (err: any) {
      console.error('Error fetching transactions:', err);
      setError('Terjadi kesalahan saat memuat data transaksi.');
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    debouncedSearch,
    selectedMonths,
    selectedWilayahs,
    selectedAktivitas,
    selectedJenisBibit,
    sortField,
    sortOrder,
  ]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Start cell editing
  const startEdit = (item: TransactionItem, field: string) => {
    if (!isAdmin) return;
    if (field === 'lokasi') return; // Lokasi is read-only
    setEditingCell({ id: item.id, field });
    const rawVal = item[field as keyof TransactionItem];
    setEditValue(rawVal ?? '');
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue('');
  };

  const pushUndoSnapshot = (id: number) => {
    const current = data.find((row) => row.id === id);
    if (!current) return;
    if (!undoHistoryRef.current[id]) {
      undoHistoryRef.current[id] = [];
    }
    undoHistoryRef.current[id].push(JSON.parse(JSON.stringify(current)));
    if (undoHistoryRef.current[id].length > 20) {
      undoHistoryRef.current[id].shift();
    }
    recentEditedIdsRef.current.push(id);
    setUndoVersion((v) => v + 1);
  };

  const isModifiedFromOriginal = (id: number) => {
    const current = data.find((row) => row.id === id);
    const initial = initialDataRef.current[id];
    if (!current || !initial) return false;
    return (
      current.tanggal !== initial.tanggal ||
      current.luasNetto !== initial.luasNetto ||
      current.aktivitas !== initial.aktivitas ||
      current.standar !== initial.standar ||
      current.besar !== initial.besar ||
      current.sedang !== initial.sedang ||
      current.kecil !== initial.kecil ||
      current.extraKecil !== initial.extraKecil ||
      current.total !== initial.total ||
      current.jenisBibit !== initial.jenisBibit ||
      current.wilayah !== initial.wilayah ||
      current.awalTanam !== initial.awalTanam ||
      current.selesaiTanam !== initial.selesaiTanam ||
      current.akumTanam !== initial.akumTanam ||
      current.persenTanam !== initial.persenTanam ||
      current.petikKe !== initial.petikKe
    );
  };

  // Tombol Panah Kembali: Langsung mengembalikan ke data paling awal / data aslinya
  const handleResetToOriginal = async (id: number) => {
    const initialSnapshot = initialDataRef.current[id];
    if (!initialSnapshot) return;

    setData((prev) => prev.map((row) => (row.id === id ? { ...initialSnapshot } : row)));
    undoHistoryRef.current[id] = [];
    setUndoVersion((v) => v + 1);

    try {
      const payload: any = {
        transactionId: initialSnapshot.id,
        tanggal: initialSnapshot.tanggal,
        luasNetto: initialSnapshot.luasNetto,
        aktivitas: initialSnapshot.aktivitas,
        standar: initialSnapshot.standar,
        besar: initialSnapshot.besar,
        sedang: initialSnapshot.sedang,
        kecil: initialSnapshot.kecil,
        extraKecil: initialSnapshot.extraKecil,
        total: initialSnapshot.total,
        jenisBibit: initialSnapshot.jenisBibit,
        wilayah: initialSnapshot.wilayah,
        awalTanam: initialSnapshot.awalTanam,
        selesaiTanam: initialSnapshot.selesaiTanam,
        akumTanam: initialSnapshot.akumTanam,
        persenTanam: initialSnapshot.persenTanam,
        petikKe: initialSnapshot.petikKe,
      };

      const res = await fetch('/api/planting/detail', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && json.updatedTransaction) {
        setData((prev) =>
          prev.map((row) => (row.id === id ? { ...row, ...json.updatedTransaction } : row))
        );
      }
      onDataChanged?.();
    } catch (err: any) {
      console.error('Error resetting transaction to original:', err);
      alert(`Gagal mengembalikan ke data asli: ${err.message}`);
      fetchData();
    }
  };

  // Ctrl + Z: Mundur selangkah demi selangkah ke perubahan sebelumnya
  const handleUndoStep = async (id: number) => {
    const history = undoHistoryRef.current[id];
    let snapshotToRestore = null;
    if (history && history.length > 0) {
      snapshotToRestore = history.pop();
    } else if (initialDataRef.current[id]) {
      snapshotToRestore = initialDataRef.current[id];
    }
    if (!snapshotToRestore) return;

    setData((prev) => prev.map((row) => (row.id === id ? { ...snapshotToRestore } : row)));
    setUndoVersion((v) => v + 1);

    try {
      const payload: any = {
        transactionId: snapshotToRestore.id,
        tanggal: snapshotToRestore.tanggal,
        luasNetto: snapshotToRestore.luasNetto,
        aktivitas: snapshotToRestore.aktivitas,
        standar: snapshotToRestore.standar,
        besar: snapshotToRestore.besar,
        sedang: snapshotToRestore.sedang,
        kecil: snapshotToRestore.kecil,
        extraKecil: snapshotToRestore.extraKecil,
        total: snapshotToRestore.total,
        jenisBibit: snapshotToRestore.jenisBibit,
        wilayah: snapshotToRestore.wilayah,
        awalTanam: snapshotToRestore.awalTanam,
        selesaiTanam: snapshotToRestore.selesaiTanam,
        akumTanam: snapshotToRestore.akumTanam,
        persenTanam: snapshotToRestore.persenTanam,
        petikKe: snapshotToRestore.petikKe,
      };

      const res = await fetch('/api/planting/detail', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && json.updatedTransaction) {
        setData((prev) =>
          prev.map((row) => (row.id === id ? { ...row, ...json.updatedTransaction } : row))
        );
      }
      onDataChanged?.();
    } catch (err: any) {
      console.error('Error undoing transaction item:', err);
      fetchData();
    }
  };

  // Global Ctrl + Z shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        const lastId = recentEditedIdsRef.current.pop();
        if (lastId !== undefined) {
          handleUndoStep(lastId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [data]);

  const handleDeleteTransaction = async () => {
    if (!txToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/planting/detail?id=${txToDelete.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        setData((prev) => prev.filter((r) => r.id !== txToDelete.id));
        setTotal((prev) => Math.max(0, prev - 1));
        setTxToDelete(null);
        onDataChanged?.();
      } else {
        alert(json.error || 'Gagal menghapus transaksi');
      }
    } catch (err: any) {
      console.error('Error deleting transaction:', err);
      alert(`Gagal menghapus transaksi: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  // Save cell edit to database
  const handleSaveEdit = async (item: TransactionItem, field: string, val: any) => {
    if (!isAdmin) return;
    setEditingCell(null);
    const existingVal = item[field as keyof TransactionItem];
    if (existingVal == val) return;

    pushUndoSnapshot(item.id);

    setSavingCell({ id: item.id, field });
    try {
      const payload: any = { transactionId: item.id };
      if (
        ['total', 'luasNetto', 'standar', 'besar', 'sedang', 'kecil', 'extraKecil', 'akumTanam', 'persenTanam'].includes(
          field
        )
      ) {
        payload[field] = val === '' || val === null || isNaN(Number(val)) ? 0 : Number(val);
      } else {
        payload[field] = val ? String(val).trim() : null;
      }

      const res = await fetch('/api/planting/detail', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (json.success) {
        setSavedSuccessCell({ id: item.id, field });
        setTimeout(() => setSavedSuccessCell(null), 1500);

        // Optimistically update local state
        setData((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, [field]: payload[field] } : row))
        );

        // Beritahu sistem bahwa data telah berubah agar summary & grafik ikut dihitung ulang secara real-time
        onDataChanged?.();
      } else {
        alert(json.error || 'Gagal menyimpan perubahan.');
      }
    } catch (err) {
      console.error('Error saving inline edit:', err);
      alert('Terjadi kesalahan saat menyimpan perubahan.');
    } finally {
      setSavingCell(null);
    }
  };

  // Render stacked ChevronUp and ChevronDown sort arrows (persis tabel Real Tanam Nanas)
  const renderSortArrows = (field: string) => {
    const isFieldActive = sortField === field;
    return (
      <span className="inline-flex flex-col ml-1 shrink-0 select-none">
        <span
          role="button"
          tabIndex={0}
          title="Urutkan Naik"
          onClick={(e) => {
            e.stopPropagation();
            setSortField(field);
            setSortOrder('asc');
            setPage(1);
          }}
          className="p-0 cursor-pointer"
        >
          <ChevronUp
            className={`w-3 h-3 -mb-1 transition-colors ${
              isFieldActive && sortOrder === 'asc'
                ? 'text-emerald-600 dark:text-emerald-400 font-extrabold stroke-[3]'
                : 'text-slate-300 dark:text-slate-600 hover:text-emerald-500'
            }`}
          />
        </span>
        <span
          role="button"
          tabIndex={0}
          title="Urutkan Turun"
          onClick={(e) => {
            e.stopPropagation();
            setSortField(field);
            setSortOrder('desc');
            setPage(1);
          }}
          className="p-0 cursor-pointer"
        >
          <ChevronDown
            className={`w-3 h-3 transition-colors ${
              isFieldActive && sortOrder === 'desc'
                ? 'text-emerald-600 dark:text-emerald-400 font-extrabold stroke-[3]'
                : 'text-slate-300 dark:text-slate-600 hover:text-emerald-500'
            }`}
          />
        </span>
      </span>
    );
  };

  // Export to Excel function (using ExcelJS backend endpoint with styling)
  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      const params = new URLSearchParams({
        sortField,
        sortOrder,
      });

      if (debouncedSearch) params.set('search', debouncedSearch);
      if (selectedMonths.length > 0) params.set('month', selectedMonths.join(','));
      if (selectedWilayahs.length > 0) params.set('wilayah', selectedWilayahs.join(','));
      if (selectedAktivitas.length > 0) params.set('aktivitas', selectedAktivitas.join(','));
      if (selectedJenisBibit.length > 0) params.set('jenisBibit', selectedJenisBibit.join(','));

      const res = await fetch(`/api/planting/transactions/export?${params.toString()}`);
      if (!res.ok) throw new Error('Gagal mengunduh file Excel.');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = `Input_Real_Tanam_Petik_Nanas_${dateStr}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Export error:', err);
      alert('Terjadi kesalahan saat export data ke Excel.');
    } finally {
      setIsExporting(false);
    }
  };

  // Upload Excel (Replace All / Tambah Data)
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;

    try {
      setIsUploading(true);
      setUploadMessage(null);
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('mode', uploadMode);

      const res = await fetch('/api/planting/transactions/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();

      if (res.ok && json.success) {
        setUploadMessage({ type: 'success', text: json.message || 'Data berhasil diunggah.' });
        setUploadFile(null);
        if (uploadFileInputRef.current) uploadFileInputRef.current.value = '';
        await fetchData();
        onDataChanged?.();
        setTimeout(() => {
          setIsUploadModalOpen(false);
          setUploadMessage(null);
        }, 1500);
      } else {
        setUploadMessage({ type: 'error', text: json.error || 'Gagal mengunggah file Excel.' });
      }
    } catch (err: any) {
      setUploadMessage({ type: 'error', text: err?.message || 'Terjadi kesalahan saat mengunggah file.' });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter & Toolbar Card (relative z-40 ensures popover stays above table) */}
      <div className="relative z-40 bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-all duration-300">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Sisi Kiri: Judul Sub Menu */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 tracking-tight">
              Tabel Input Real Tanam & Petik Nanas
            </h2>
          </div>

          {/* Sisi Kanan: Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <a
                  href="/api/planting/transactions/template"
                  download
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all duration-150 cursor-pointer"
                  title="Unduh template Excel kosong sesuai urutan kolom tabel"
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Template Excel</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setUploadMessage(null);
                    setIsUploadModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 transition-all duration-150 cursor-pointer"
                  title="Unggah data Excel (Replace All atau Tambah Data)"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Excel</span>
                </button>
              </>
            )}

            <button
              onClick={handleExportExcel}
              disabled={isExporting || total === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer"
              title="Unduh seluruh data sesuai filter saat ini ke file Excel"
            >
              <Download className={`w-4 h-4 ${isExporting ? 'animate-bounce' : ''}`} />
              <span>{isExporting ? 'Mengekspor...' : 'Export Excel'}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* 1. Search Bar (Placeholder 'Cari Lokasi' tanpa titik, muncul XCircle silang lingkaran saat ada teks) */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari Lokasi"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-9 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5 rounded-full transition-colors"
                title="Hapus pencarian"
              >
                <XCircle className="w-4 h-4 fill-slate-300 dark:fill-slate-600 text-white dark:text-slate-900 hover:opacity-80 transition-opacity" />
              </button>
            )}
          </div>

          {/* Filter Multi-Dropdowns Menyamping Rapi */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 2. Filter Multi-Dropdown: Bulan */}
            <div ref={bulanRef} className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'bulan' ? null : 'bulan')}
                className={`h-9 px-3.5 inline-flex items-center justify-between gap-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer min-w-[100px] ${
                  selectedMonths.length > 0
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>Bulan</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedMonths.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                      openDropdown === 'bulan' ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDropdown === 'bulan' && (
                <div className="absolute left-0 mt-2 z-50 w-[300px] sm:w-[360px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMonths(MONTH_LIST.map((m) => m.value));
                        setPage(1);
                      }}
                      className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Pilih Semua
                    </button>
                    {selectedMonths.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMonths([]);
                          setPage(1);
                        }}
                        className="font-semibold text-rose-500 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {/* Pilihan Menyamping Grid 3 Kolom */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {MONTH_LIST.map((m) => {
                      const isChecked = selectedMonths.includes(m.value);
                      return (
                        <label
                          key={m.value}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer select-none transition-all ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-300 font-semibold shadow-xs'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedMonths([...selectedMonths, m.value]);
                              } else {
                                setSelectedMonths(selectedMonths.filter((v) => v !== m.value));
                              }
                              setPage(1);
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 shrink-0"
                          />
                          <span className="truncate">{m.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Filter Multi-Dropdown: Wilayah */}
            <div ref={wilayahRef} className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'wilayah' ? null : 'wilayah')}
                className={`h-9 px-3.5 inline-flex items-center justify-between gap-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer min-w-[105px] ${
                  selectedWilayahs.length > 0
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>Wilayah</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedWilayahs.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                      openDropdown === 'wilayah' ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDropdown === 'wilayah' && (
                <div className="absolute left-0 sm:left-0 mt-2 z-50 w-[280px] sm:w-[310px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWilayahs([...WILAYAH_LIST]);
                        setPage(1);
                      }}
                      className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Pilih Semua
                    </button>
                    {selectedWilayahs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWilayahs([]);
                          setPage(1);
                        }}
                        className="font-semibold text-rose-500 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {/* Pilihan Menyamping Grid 3 Kolom */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {WILAYAH_LIST.map((w) => {
                      const isChecked = selectedWilayahs.includes(w);
                      return (
                        <label
                          key={w}
                          className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs font-medium cursor-pointer select-none transition-all ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-300 font-semibold shadow-xs'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedWilayahs([...selectedWilayahs, w]);
                              } else {
                                setSelectedWilayahs(selectedWilayahs.filter((v) => v !== w));
                              }
                              setPage(1);
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 shrink-0"
                          />
                          <span className="truncate">{w}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 4. Filter Multi-Dropdown: Aktivitas */}
            <div ref={aktivitasRef} className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'aktivitas' ? null : 'aktivitas')}
                className={`h-9 px-3.5 inline-flex items-center justify-between gap-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer min-w-[110px] ${
                  selectedAktivitas.length > 0
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>Aktivitas</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedAktivitas.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                      openDropdown === 'aktivitas' ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDropdown === 'aktivitas' && (
                <div className="absolute right-0 sm:right-0 mt-2 z-50 w-[270px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAktivitas([...AKTIVITAS_LIST]);
                        setPage(1);
                      }}
                      className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Pilih Semua
                    </button>
                    {selectedAktivitas.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAktivitas([]);
                          setPage(1);
                        }}
                        className="font-semibold text-rose-500 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {/* Pilihan Menyamping Grid 2 Kolom */}
                  <div className="grid grid-cols-2 gap-2 whitespace-nowrap">
                    {AKTIVITAS_LIST.map((akt) => {
                      const isChecked = selectedAktivitas.includes(akt);
                      return (
                        <label
                          key={akt}
                          className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer select-none transition-all ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-300 font-semibold shadow-xs'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedAktivitas([...selectedAktivitas, akt]);
                              } else {
                                setSelectedAktivitas(selectedAktivitas.filter((v) => v !== akt));
                              }
                              setPage(1);
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 shrink-0"
                          />
                          <span>{akt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 5. Filter Multi-Dropdown: Jenis Bibit */}
            <div ref={jenisRef} className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'jenis' ? null : 'jenis')}
                className={`h-9 px-3.5 inline-flex items-center justify-between gap-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer min-w-[115px] ${
                  selectedJenisBibit.length > 0
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>Jenis Bibit</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedJenisBibit.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                      openDropdown === 'jenis' ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {openDropdown === 'jenis' && (
                <div className="absolute right-0 mt-2 z-50 w-[240px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedJenisBibit([...JENIS_BIBIT_LIST]);
                        setPage(1);
                      }}
                      className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Pilih Semua
                    </button>
                    {selectedJenisBibit.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedJenisBibit([]);
                          setPage(1);
                        }}
                        className="font-semibold text-rose-500 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {/* Pilihan Menyamping Grid 2 Kolom */}
                  <div className="grid grid-cols-2 gap-2 whitespace-nowrap">
                    {JENIS_BIBIT_LIST.map((jb) => {
                      const isChecked = selectedJenisBibit.includes(jb);
                      return (
                        <label
                          key={jb}
                          className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer select-none transition-all ${
                            isChecked
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-300 font-semibold shadow-xs'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedJenisBibit([...selectedJenisBibit, jb]);
                              } else {
                                setSelectedJenisBibit(selectedJenisBibit.filter((v) => v !== jb));
                              }
                              setPage(1);
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 shrink-0"
                          />
                          <span>{jb}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Active Filters Display & Reset Bar */}
        {(selectedMonths.length > 0 ||
          selectedWilayahs.length > 0 ||
          selectedAktivitas.length > 0 ||
          selectedJenisBibit.length > 0) && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 leading-none">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                <span>Data Difilter:</span>
                <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                  ({selectedMonths.length + selectedWilayahs.length + selectedAktivitas.length + selectedJenisBibit.length} filter aktif)
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedMonths([]);
                  setSelectedWilayahs([]);
                  setSelectedAktivitas([]);
                  setSelectedJenisBibit([]);
                  setPage(1);
                }}
                className="text-xs font-semibold text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 underline underline-offset-2 cursor-pointer transition-colors leading-none inline-flex items-center"
                title="Hapus semua filter"
              >
                Reset
              </button>
            </div>

            <div className="flex items-center flex-wrap gap-1.5">
              {/* Bulan badges */}
              {selectedMonths.map((m) => {
                const label = MONTH_LIST.find((item) => item.value === m)?.label || m;
                return (
                  <span
                    key={`m-${m}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 shadow-2xs transition-all hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                  >
                    <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400">Bulan:</span>
                    <span className="font-semibold">{label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMonths((prev) => prev.filter((item) => item !== m));
                        setPage(1);
                      }}
                      className="p-0.5 rounded-full hover:bg-rose-500 hover:text-white text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                      title={`Hapus filter Bulan ${label}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                );
              })}

              {/* Wilayah badges */}
              {selectedWilayahs.map((w) => (
                <span
                  key={`w-${w}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-blue-50 dark:bg-blue-950/60 border border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-300 shadow-2xs transition-all hover:bg-blue-100 dark:hover:bg-blue-900/60"
                >
                  <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400">Wilayah:</span>
                  <span className="font-semibold">{w}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWilayahs((prev) => prev.filter((item) => item !== w));
                      setPage(1);
                    }}
                    className="p-0.5 rounded-full hover:bg-rose-500 hover:text-white text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                    title={`Hapus filter Wilayah ${w}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}

              {/* Aktivitas badges */}
              {selectedAktivitas.map((akt) => (
                <span
                  key={`akt-${akt}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-purple-50 dark:bg-purple-950/60 border border-purple-300 dark:border-purple-800 text-purple-800 dark:text-purple-300 shadow-2xs transition-all hover:bg-purple-100 dark:hover:bg-purple-900/60"
                >
                  <span className="text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400">Aktivitas:</span>
                  <span className="font-semibold">{akt}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAktivitas((prev) => prev.filter((item) => item !== akt));
                      setPage(1);
                    }}
                    className="p-0.5 rounded-full hover:bg-rose-500 hover:text-white text-purple-700 dark:text-purple-300 transition-colors cursor-pointer"
                    title={`Hapus filter Aktivitas ${akt}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}

              {/* Jenis Bibit badges */}
              {selectedJenisBibit.map((jb) => (
                <span
                  key={`jb-${jb}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 shadow-2xs transition-all hover:bg-amber-100 dark:hover:bg-amber-900/60"
                >
                  <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400">Jenis:</span>
                  <span className="font-semibold">{jb}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedJenisBibit((prev) => prev.filter((item) => item !== jb));
                      setPage(1);
                    }}
                    className="p-0.5 rounded-full hover:bg-rose-500 hover:text-white text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                    title={`Hapus filter Jenis Bibit ${jb}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Table Container (Freeze Panes Vertikal & Horizontal Dari NO sampai AKTIVITAS) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-800 shadow-sm overflow-hidden transition-all duration-300">
        {/* Header Baris di Atas Tabel */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">
              Tabel Input Real Tanam &amp; Petik Nanas
            </span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsAddTxModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs transition-all shadow-sm shadow-emerald-600/20 cursor-pointer"
              title="Tambah Data Transaksi Baru"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
          <table className="w-full text-center border-separate border-spacing-0 text-xs">
            {/* Header Sticky Top-0 z-30 (Solid Opaque Background pada thead & setiap th) */}
            <thead className="sticky top-0 z-30 shadow-xs">
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold uppercase tracking-tight select-none whitespace-nowrap text-[10.5px]">
                {/* 1. NO (Sticky top-0 left-0 z-40) */}
                <th
                  onClick={() => setSortField('id')}
                  className="py-2.5 px-1.5 text-center w-[50px] min-w-[50px] max-w-[50px] sticky top-0 left-0 z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-0.5">
                    <span>NO</span>
                    {renderSortArrows('id')}
                  </div>
                </th>

                {/* 2. TANGGAL (Sticky top-0 left-[50px] z-40) */}
                <th
                  onClick={() => setSortField('tanggalDate')}
                  className="py-2.5 px-2 text-center w-[125px] min-w-[125px] max-w-[125px] sticky top-0 left-[50px] z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>TANGGAL</span>
                    {renderSortArrows('tanggalDate')}
                  </div>
                </th>

                {/* 3. LOKASI (Sticky top-0 left-[175px] z-40, Width 115px) */}
                <th
                  onClick={() => setSortField('lokasi')}
                  className="py-2.5 px-2 text-center w-[115px] min-w-[115px] max-w-[115px] sticky top-0 left-[175px] z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>LOKASI</span>
                    {renderSortArrows('lokasi')}
                  </div>
                </th>

                {/* 4. LUAS NETTO (HA) (Sticky top-0 left-[290px] z-40, Width 130px) */}
                <th
                  onClick={() => setSortField('luasNetto')}
                  className="py-2.5 px-2 text-center w-[130px] min-w-[130px] max-w-[130px] sticky top-0 left-[290px] z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>LUAS NETTO (HA)</span>
                    {renderSortArrows('luasNetto')}
                  </div>
                </th>

                {/* 5. AKTIVITAS (Sticky top-0 left-[420px] z-40, Width 130px with right border divider & shadow) */}
                <th
                  onClick={() => setSortField('aktivitas')}
                  className="py-2.5 px-2 text-center w-[130px] min-w-[130px] max-w-[130px] sticky top-0 left-[420px] z-40 bg-slate-100 dark:bg-slate-800 border-r-[1.5px] border-b border-slate-300 dark:border-slate-700 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_4px_-1px_rgba(0,0,0,0.5)] cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>AKTIVITAS</span>
                    {renderSortArrows('aktivitas')}
                  </div>
                </th>

                {/* 6. STANDAR (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('standar')}
                  className="py-2.5 px-2 text-center w-[90px] min-w-[90px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>STANDAR</span>
                    {renderSortArrows('standar')}
                  </div>
                </th>

                {/* 7. BESAR (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('besar')}
                  className="py-2.5 px-2 text-center w-[90px] min-w-[90px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>BESAR</span>
                    {renderSortArrows('besar')}
                  </div>
                </th>

                {/* 8. SEDANG (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('sedang')}
                  className="py-2.5 px-2 text-center w-[90px] min-w-[90px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>SEDANG</span>
                    {renderSortArrows('sedang')}
                  </div>
                </th>

                {/* 9. KECIL (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('kecil')}
                  className="py-2.5 px-2 text-center w-[90px] min-w-[90px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>KECIL</span>
                    {renderSortArrows('kecil')}
                  </div>
                </th>

                {/* 10. EXTRA KECIL (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('extraKecil')}
                  className="py-2.5 px-2 text-center w-[110px] min-w-[110px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>EXTRA KECIL</span>
                    {renderSortArrows('extraKecil')}
                  </div>
                </th>

                {/* 11. TOTAL (HA) (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('total')}
                  className="py-2.5 px-2 text-center w-[105px] min-w-[105px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 text-slate-800 dark:text-slate-100 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>TOTAL (HA)</span>
                    {renderSortArrows('total')}
                  </div>
                </th>

                {/* 12. JENIS BIBIT (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('jenisBibit')}
                  className="py-2.5 px-2 text-center w-[115px] min-w-[115px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>JENIS BIBIT</span>
                    {renderSortArrows('jenisBibit')}
                  </div>
                </th>

                {/* 13. WILAYAH (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('wilayah')}
                  className="py-2.5 px-2 text-center w-[95px] min-w-[95px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>WILAYAH</span>
                    {renderSortArrows('wilayah')}
                  </div>
                </th>

                {/* 14. AWAL TANAM (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('awalTanam')}
                  className="py-2.5 px-2 text-center w-[125px] min-w-[125px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>AWAL TANAM</span>
                    {renderSortArrows('awalTanam')}
                  </div>
                </th>

                {/* 15. SELESAI TANAM (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('selesaiTanam')}
                  className="py-2.5 px-2 text-center w-[130px] min-w-[130px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>SELESAI TANAM</span>
                    {renderSortArrows('selesaiTanam')}
                  </div>
                </th>

                {/* 16. AKUM TANAM (HA) (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('akumTanam')}
                  className="py-2.5 px-2 text-center w-[140px] min-w-[140px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>AKUM TANAM (HA)</span>
                    {renderSortArrows('akumTanam')}
                  </div>
                </th>

                {/* 17. % TANAM (Sticky top-0 z-30) */}
                <th
                  onClick={() => setSortField('persenTanam')}
                  className="py-2.5 px-2 text-center w-[95px] min-w-[95px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>% TANAM</span>
                    {renderSortArrows('persenTanam')}
                  </div>
                </th>

                {/* 18. PETIK KE- (Sticky top-0 z-30, dengan border-r) */}
                <th
                  onClick={() => setSortField('petikKe')}
                  className="py-2.5 px-2 text-center w-[95px] min-w-[95px] sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 cursor-pointer hover:text-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>PETIK KE-</span>
                    {renderSortArrows('petikKe')}
                  </div>
                </th>
              </tr>
            </thead>

            {/* Body */}
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={18} className="py-20 text-center border-r border-b border-slate-300 dark:border-slate-700">
                    <div className="inline-flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                      <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-medium">Memuat data transaksi...</span>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={18} className="py-16 text-center text-rose-500 text-xs border-r border-b border-slate-300 dark:border-slate-700">
                    <p className="font-semibold">{error}</p>
                    <button
                      onClick={fetchData}
                      className="mt-2 px-3 py-1 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-xs font-medium cursor-pointer"
                    >
                      Coba Lagi
                    </button>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={18} className="py-16 text-center text-slate-400 dark:text-slate-500 text-xs border-r border-b border-slate-300 dark:border-slate-700">
                    <p className="font-medium text-slate-600 dark:text-slate-300">
                      Tidak ada data transaksi yang cocok dengan filter.
                    </p>
                  </td>
                </tr>
              ) : (
                data.map((item, idx) => {
                  const rowNumber = (page - 1) * limit + idx + 1;
                  const isEditing = (field: string) =>
                    editingCell?.id === item.id && editingCell?.field === field;
                  const isSaving = (field: string) =>
                    savingCell?.id === item.id && savingCell?.field === field;
                  const isSavedSuccess = (field: string) =>
                    savedSuccessCell?.id === item.id && savedSuccessCell?.field === field;

                  const cellClass = (field: string, extra = '') => {
                    let base = `${extra} transition-colors `;
                    if (isSavedSuccess(field)) {
                      base += 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 ';
                    } else if (isSaving(field)) {
                      base += 'bg-amber-100 dark:bg-amber-950 text-amber-700 ';
                    }
                    return base;
                  };

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap group"
                    >
                      {/* 1. NO (Sticky left-0, 100% Solid Background) with Floating Action Popup on Hover */}
                      <td
                        className={`py-2 px-1.5 text-center font-mono text-[11px] text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200 sticky left-0 w-[50px] min-w-[50px] max-w-[50px] bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 overflow-visible relative transition-colors ${
                          hoveredNoId === item.id ? 'z-40' : 'z-20'
                        }`}
                        onMouseEnter={() => isAdmin && handleNoMouseEnter(item.id)}
                        onMouseLeave={handleNoMouseLeave}
                      >
                        <div className="relative flex items-center justify-center w-full h-full min-h-[20px]">
                          <span className="select-none font-medium">
                            {rowNumber}
                          </span>

                          {/* Floating Action Popup on Hover (Undo / Ctrl+Z & Hapus) */}
                          {isAdmin && hoveredNoId === item.id && (
                            <div
                              className="absolute left-[36px] top-1/2 -translate-y-1/2 z-50 flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl rounded-lg px-1.5 py-1 select-none animate-in fade-in zoom-in-95 duration-150 before:content-[''] before:absolute before:-left-3 before:top-0 before:w-3 before:h-full cursor-default"
                              onMouseEnter={() => handleNoMouseEnter(item.id)}
                              onMouseLeave={handleNoMouseLeave}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* Tombol Panah Kembali: Langsung mengembalikan ke data paling awal / data aslinya */}
                              <button
                                type="button"
                                onClick={() => handleResetToOriginal(item.id)}
                                disabled={!isModifiedFromOriginal(item.id)}
                                title={
                                  isModifiedFromOriginal(item.id)
                                    ? 'Kembalikan ke data asli / awal'
                                    : 'Data masih asli (belum ada perubahan)'
                                }
                                className={`p-1 rounded-md transition-all ${
                                  isModifiedFromOriginal(item.id)
                                    ? 'text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer hover:scale-110 active:scale-95'
                                    : 'text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-40'
                                }`}
                              >
                                <Undo2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Separator */}
                              <div className="w-[1px] h-3.5 bg-slate-200 dark:bg-slate-700" />

                              {/* Tombol Tempat Sampah (Hapus) */}
                              <button
                                type="button"
                                onClick={() => setTxToDelete({ id: item.id, lokasi: item.lokasi, aktivitas: item.aktivitas || 'Transaksi' })}
                                title={`Hapus transaksi ${item.lokasi}`}
                                className="p-1 rounded-md text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer hover:scale-110 active:scale-95 transition-all"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 2. TANGGAL (Sticky left-[50px], Editable via TableDatePicker) */}
                      <td className={`py-1.5 px-2 text-center font-mono text-[11px] sticky left-[50px] z-20 w-[125px] min-w-[125px] max-w-[125px] bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 ${cellClass('tanggal')}`}>
                        <div className="flex items-center justify-center">
                          <TableDatePicker
                            value={item.tanggal}
                            align="center"
                            onChange={(newDate) => handleSaveEdit(item, 'tanggal', newDate)}
                          />
                        </div>
                      </td>

                      {/* 3. LOKASI (Sticky left-[175px], Read-only, Width 115px) */}
                      <td className="py-2 px-2 text-center font-bold text-slate-800 dark:text-slate-100 font-mono text-[11px] tracking-tight sticky left-[175px] z-20 w-[115px] min-w-[115px] max-w-[115px] bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700">
                        {item.lokasi}
                      </td>

                      {/* 4. LUAS NETTO (HA) (Sticky left-[290px], Inline editable, Width 130px) */}
                      <td
                        onClick={() => startEdit(item, 'luasNetto')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer sticky left-[290px] z-20 w-[130px] min-w-[130px] max-w-[130px] bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r border-b border-slate-300 dark:border-slate-700 ${cellClass('luasNetto', 'hover:bg-emerald-50 dark:hover:bg-emerald-950')}`}
                        title="Klik untuk mengedit Luas Netto"
                      >
                        {isEditing('luasNetto') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'luasNetto', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'luasNetto', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-20 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        ) : (
                          <span>{item.luasNetto !== null ? item.luasNetto.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 5. AKTIVITAS (Sticky left-[420px], Dropdown Inline Editable, Divider Shadow) */}
                      <td
                        className={`py-1.5 px-2 text-center text-[11px] font-medium sticky left-[420px] z-20 w-[130px] min-w-[130px] max-w-[130px] bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 border-r-[1.5px] border-b border-slate-300 dark:border-slate-700 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_4px_-1px_rgba(0,0,0,0.5)] ${cellClass('aktivitas')}`}
                      >
                        {isEditing('aktivitas') ? (
                          <select
                            autoFocus
                            value={item.aktivitas || 'Tanam Bibit'}
                            onBlur={() => setEditingCell(null)}
                            onChange={(e) => handleSaveEdit(item, 'aktivitas', e.target.value)}
                            className="w-full py-1 px-1.5 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-800 border border-emerald-500 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs"
                          >
                            {AKTIVITAS_LIST.map((akt) => (
                              <option key={akt} value={akt}>
                                {akt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            onClick={() => startEdit(item, 'aktivitas')}
                            className="cursor-pointer py-1 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-block font-semibold text-slate-700 dark:text-slate-200"
                            title="Klik untuk memilih aktivitas"
                          >
                            {item.aktivitas || '-'}
                          </span>
                        )}
                      </td>

                      {/* 6. STANDAR (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'standar')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[90px] min-w-[90px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('standar', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Standar"
                      >
                        {isEditing('standar') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'standar', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'standar', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.standar ? item.standar.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 7. BESAR (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'besar')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[90px] min-w-[90px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('besar', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Besar"
                      >
                        {isEditing('besar') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'besar', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'besar', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.besar ? item.besar.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 8. SEDANG (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'sedang')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[90px] min-w-[90px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('sedang', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Sedang"
                      >
                        {isEditing('sedang') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'sedang', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'sedang', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.sedang ? item.sedang.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 9. KECIL (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'kecil')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[90px] min-w-[90px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('kecil', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Kecil"
                      >
                        {isEditing('kecil') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'kecil', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'kecil', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.kecil ? item.kecil.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 10. EXTRA KECIL (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'extraKecil')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[110px] min-w-[110px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('extraKecil', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Extra Kecil"
                      >
                        {isEditing('extraKecil') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'extraKecil', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'extraKecil', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.extraKecil ? item.extraKecil.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 11. TOTAL (HA) (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'total')}
                        className={`py-2 px-2 text-center font-mono font-bold text-[11px] cursor-pointer w-[105px] min-w-[105px] bg-emerald-50/70 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-r border-b border-slate-300 dark:border-slate-700 ${cellClass('total', 'hover:bg-emerald-100 dark:hover:bg-emerald-950')}`}
                        title="Klik untuk mengedit Total Ha"
                      >
                        {isEditing('total') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'total', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'total', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.total ? item.total.toFixed(2) : '0.00'}</span>
                        )}
                      </td>

                      {/* 12. JENIS BIBIT (Dropdown Inline Editable: No arrow initially, select shown on click) */}
                      <td className={`py-1.5 px-2 text-center text-[11px] font-medium w-[115px] min-w-[115px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('jenisBibit')}`}>
                        {isEditing('jenisBibit') ? (
                          <select
                            autoFocus
                            value={item.jenisBibit || 'Crown'}
                            onBlur={() => setEditingCell(null)}
                            onChange={(e) => handleSaveEdit(item, 'jenisBibit', e.target.value)}
                            className="py-1 px-2 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-800 border border-emerald-500 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs"
                          >
                            {JENIS_BIBIT_LIST.map((jb) => (
                              <option key={jb} value={jb}>
                                {jb}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            onClick={() => startEdit(item, 'jenisBibit')}
                            className="cursor-pointer py-1 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-block font-semibold text-slate-700 dark:text-slate-200"
                            title="Klik untuk memilih jenis bibit"
                          >
                            {item.jenisBibit || '-'}
                          </span>
                        )}
                      </td>

                      {/* 13. WILAYAH (Dropdown Inline Editable: No arrow initially, select shown on click) */}
                      <td className={`py-1.5 px-2 text-center text-[11px] font-medium w-[95px] min-w-[95px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('wilayah')}`}>
                        {isEditing('wilayah') ? (
                          <select
                            autoFocus
                            value={item.wilayah || 'W01'}
                            onBlur={() => setEditingCell(null)}
                            onChange={(e) => handleSaveEdit(item, 'wilayah', e.target.value)}
                            className="py-1 px-2 text-[11px] font-semibold rounded-lg bg-white dark:bg-slate-800 border border-emerald-500 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs"
                          >
                            {WILAYAH_LIST.map((w) => (
                              <option key={w} value={w}>
                                {w}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            onClick={() => startEdit(item, 'wilayah')}
                            className="cursor-pointer py-1 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-block font-semibold text-slate-700 dark:text-slate-200"
                            title="Klik untuk memilih wilayah"
                          >
                            {item.wilayah || '-'}
                          </span>
                        )}
                      </td>

                      {/* 14. AWAL TANAM (Editable via TableDatePicker) */}
                      <td className={`py-1.5 px-2 text-center font-mono text-[11px] w-[125px] min-w-[125px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('awalTanam')}`}>
                        <div className="flex items-center justify-center">
                          <TableDatePicker
                            value={item.awalTanam}
                            align="center"
                            onChange={(newDate) => handleSaveEdit(item, 'awalTanam', newDate)}
                          />
                        </div>
                      </td>

                      {/* 15. SELESAI TANAM (Editable via TableDatePicker) */}
                      <td className={`py-1.5 px-2 text-center font-mono text-[11px] w-[130px] min-w-[130px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('selesaiTanam')}`}>
                        <div className="flex items-center justify-center">
                          <TableDatePicker
                            value={item.selesaiTanam}
                            align="center"
                            onChange={(newDate) => handleSaveEdit(item, 'selesaiTanam', newDate)}
                          />
                        </div>
                      </td>

                      {/* 16. AKUM TANAM (HA) (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'akumTanam')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[140px] min-w-[140px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('akumTanam', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Akum Tanam"
                      >
                        {isEditing('akumTanam') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'akumTanam', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'akumTanam', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.akumTanam ? item.akumTanam.toFixed(2) : '-'}</span>
                        )}
                      </td>

                      {/* 17. % TANAM (Inline editable) */}
                      <td
                        onClick={() => startEdit(item, 'persenTanam')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[95px] min-w-[95px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('persenTanam', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit % Tanam"
                      >
                        {isEditing('persenTanam') ? (
                          <input
                            ref={inputRef}
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'persenTanam', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'persenTanam', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>
                            {item.persenTanam !== null && item.persenTanam > 0
                              ? `${(item.persenTanam * 100).toFixed(1)}%`
                              : '-'}
                          </span>
                        )}
                      </td>

                      {/* 18. PETIK KE- (Inline editable, dengan border-r) */}
                      <td
                        onClick={() => startEdit(item, 'petikKe')}
                        className={`py-2 px-2 text-center font-mono text-[11px] cursor-pointer w-[95px] min-w-[95px] border-r border-b border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 ${cellClass('petikKe', 'hover:bg-emerald-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-300')}`}
                        title="Klik untuk mengedit Petik Ke"
                      >
                        {isEditing('petikKe') ? (
                          <input
                            ref={inputRef}
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => handleSaveEdit(item, 'petikKe', editValue)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(item, 'petikKe', editValue);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            className="w-16 text-center px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-emerald-500 rounded font-mono focus:outline-none"
                          />
                        ) : (
                          <span>{item.petikKe || '-'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination Bar (Persis Tabel Data Lahan: Prev & Next Saja) */}
        <div className="py-3 px-4 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          {/* Sisi Kiri: Tampilkan per halaman & Halaman X dari Y */}
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <span>Tampilkan per halaman:</span>
              <div className="relative inline-flex items-center" ref={limitRef}>
                <button
                  type="button"
                  onClick={() => setIsLimitOpen(!isLimitOpen)}
                  className="inline-flex items-center justify-between gap-2 pl-2.5 pr-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-colors shadow-2xs"
                  title="Pilih jumlah data per halaman"
                >
                  <span>{limit}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
                      isLimitOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : 'rotate-0'
                    }`}
                  />
                </button>
                {isLimitOpen && (
                  <div className="absolute bottom-full mb-1 left-0 z-50 min-w-[68px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 text-xs animate-in fade-in zoom-in-95 duration-100">
                    {[25, 50, 100, 200, 500].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setLimit(opt);
                          setPage(1);
                          setIsLimitOpen(false);
                        }}
                        className={`w-full text-center py-1 font-semibold hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                          limit === opt ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 font-bold' : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <span className="text-slate-300 dark:text-slate-700">|</span>

            <span>
              Halaman <strong className="text-slate-800 dark:text-slate-100">{total > 0 ? page : 0}</strong> dari{' '}
              <strong className="text-slate-800 dark:text-slate-100">{totalPages}</strong>
            </span>
          </div>

          {/* Sisi Kanan: Kontrol Navigasi Prev & Next Saja (Persis Tabel Data Lahan) */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-slate-900 text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shadow-xs font-medium transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-slate-900 text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shadow-xs font-medium transition-colors"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Upload Excel (Replace All / Tambah Data) */}
      {isAdmin && isUploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => !isUploading && setIsUploadModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>Upload Excel Input Real Tanam &amp; Petik</span>
              </h3>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => setIsUploadModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadMessage && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                  uploadMessage.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                }`}
              >
                {uploadMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{uploadMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Metode Unggah
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUploadMode('full_replace')}
                    className={`py-2 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer ${
                      uploadMode === 'full_replace'
                        ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Replace All
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode('append')}
                    className={`py-2 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer ${
                      uploadMode === 'append'
                        ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Tambah Data
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {uploadMode === 'full_replace'
                    ? 'Mengganti seluruh isi tabel Input Real Tanam & Petik Nanas di database dengan data baru dari file Excel.'
                    : 'Menambahkan baris baru dari Excel tanpa mengubah data yang sudah ada di tabel.'}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Pilih Berkas Excel (.xlsx, .xls)
                </label>
                <input
                  ref={uploadFileInputRef}
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !uploadFile}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Mengunggah...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Mulai Unggah</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Transaksi Harian */}
      <AddPlantingTransactionModal
        isOpen={isAddTxModalOpen}
        onClose={() => setIsAddTxModalOpen(false)}
        onSuccess={() => {
          fetchData();
          onDataChanged?.();
        }}
      />

      {/* Modal Konfirmasi Hapus Transaksi - Khusus Admin */}
      {isAdmin && txToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl scale-100 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-center text-slate-900 dark:text-white mb-2">
              Hapus Data Transaksi?
            </h3>
            <p className="text-sm text-center text-slate-500 dark:text-slate-400 mb-6">
              Apakah Anda yakin ingin menghapus data transaksi{' '}
              <strong className="text-rose-600 dark:text-rose-400 font-mono text-sm">
                {txToDelete.aktivitas} (Lokasi: {txToDelete.lokasi})
              </strong>
              ? Data master planting dan stok lahan akan dihitung ulang secara otomatis.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setTxToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteTransaction}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus Data</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
