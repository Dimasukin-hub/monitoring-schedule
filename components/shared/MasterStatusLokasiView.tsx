'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/components/shared/AuthProvider';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  XCircle,
  RefreshCw,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  Trash2,
  Pencil,
  Calendar,
} from 'lucide-react';
import DeleteConfirmationModal from '@/components/shared/DeleteConfirmationModal';

const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

type DateFieldKey =
  | 'tglRawat'
  | 'forcingStd'
  | 'forcingProd2026'
  | 'forcing2027'
  | 'fixForcing'
  | 'forcingGabungan';

type NonDateFieldKey =
  | 'strucPlant'
  | 'statusLengkap'
  | 'status'
  | 'ketForcing2027'
  | 'luasBruto'
  | 'luasAktif'
  | 'luasNetto'
  | 'bibit'
  | 'kelas'
  | 'jenis'
  | 'hari'
  | 'bulan'
  | 'umurRawat'
  | 'umurBulan'
  | 'umurFStd'
  | 'umurFProd';

interface MasterStatusEditForm {
  lokasi: string;
  strucPlant: string;
  statusLengkap: string;
  status: string;
  ketForcing2027: string;
  luasBruto: string;
  luasAktif: string;
  luasNetto: string;
  bibit: string;
  kelas: string;
  jenis: string;
  hari: string;
  bulan: string;
  umurRawat: string;
  umurBulan: string;
  umurFStd: string;
  umurFProd: string;
  tglRawat: string;
  forcingStd: string;
  forcingProd2026: string;
  forcing2027: string;
  fixForcing: string;
  forcingGabungan: string;
}

const NON_DATE_EDIT_FIELDS: Array<{ key: NonDateFieldKey; label: string; numeric?: boolean }> = [
  { key: 'strucPlant', label: 'Struc Plant' },
  { key: 'statusLengkap', label: 'Status Lengkap' },
  { key: 'status', label: 'Status' },
  { key: 'ketForcing2027', label: 'Ket 2027' },
  { key: 'luasBruto', label: 'Luas Bruto', numeric: true },
  { key: 'luasAktif', label: 'Luas Aktif', numeric: true },
  { key: 'luasNetto', label: 'Luas Netto', numeric: true },
  { key: 'bibit', label: 'Bibit' },
  { key: 'kelas', label: 'Kelas' },
  { key: 'jenis', label: 'Jenis' },
  { key: 'hari', label: 'Hari', numeric: true },
  { key: 'bulan', label: 'Bulan', numeric: true },
  { key: 'umurRawat', label: 'Umur Rawat', numeric: true },
  { key: 'umurBulan', label: 'Umur Bulan', numeric: true },
  { key: 'umurFStd', label: 'Umur F Std', numeric: true },
  { key: 'umurFProd', label: 'Umur F Prod', numeric: true },
];

const DATE_EDIT_FIELDS: Array<{ key: DateFieldKey; label: string }> = [
  { key: 'tglRawat', label: 'Tgl Rawat' },
  { key: 'forcingStd', label: 'Forcing STD' },
  { key: 'forcingProd2026', label: 'Forcing Prod 26' },
  { key: 'forcing2027', label: 'Forcing 2027' },
  { key: 'fixForcing', label: 'Fix Forcing' },
  { key: 'forcingGabungan', label: 'Forcing Gabungan' },
];

const EMPTY_EDIT_FORM: MasterStatusEditForm = {
  lokasi: '',
  strucPlant: '',
  statusLengkap: '',
  status: '',
  ketForcing2027: '',
  luasBruto: '',
  luasAktif: '',
  luasNetto: '',
  bibit: '',
  kelas: '',
  jenis: '',
  hari: '',
  bulan: '',
  umurRawat: '',
  umurBulan: '',
  umurFStd: '',
  umurFProd: '',
  tglRawat: '',
  forcingStd: '',
  forcingProd2026: '',
  forcing2027: '',
  fixForcing: '',
  forcingGabungan: '',
};

const ALL_STATUS_LIST = [
  'FC', 'BK', 'ST', 'SM', 'SC', 'BB', 'CL', 'BM', 'NY', 'Y1', 'Y2', 'Y3'
];

const WILAYAH_LIST = ['AW01', 'AW02', 'AW03', 'AW04', 'AW05', 'AW06', 'AW07'];

let cachedMasterLokasiList: any[] = [];
let cachedTotalCount = 0;
let cachedTotalPages = 1;

interface MasterStatusLokasiViewProps {
  hideUploadAndTemplate?: boolean;
  portal?: string;
}

export default function MasterStatusLokasiView({
  hideUploadAndTemplate = false,
  portal,
}: MasterStatusLokasiViewProps = {}) {
  const { canEditMenuAccess, isSuperAdmin, isAdminFE } = useAuth();
  const canUploadMasterData = canEditMenuAccess(portal === 'sulam' ? 'sulam' : 'gorong_gorong', 'master_data');
  const isAdmin = canUploadMasterData;
  const canEditRowMasterLokasi = isSuperAdmin || isAdminFE;
  const [dataList, setDataList] = useState<any[]>(cachedMasterLokasiList);
  const [totalCount, setTotalCount] = useState<number>(cachedTotalCount);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [totalPages, setTotalPages] = useState<number>(cachedTotalPages);

  const [selectedWilayah, setSelectedWilayah] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(cachedMasterLokasiList.length === 0);

  // Delete State
  const [itemToDelete, setItemToDelete] = useState<{ id: number; label: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Edit Modal State
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<MasterStatusEditForm>(EMPTY_EDIT_FORM);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [activeDateField, setActiveDateField] = useState<DateFieldKey | null>(null);
  const [calYear, setCalYear] = useState<number>(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getMonth());

  const toInputDateStr = (val: string | null | undefined): string => {
    if (!val || val === '-') return '';
    const d = new Date(val);
    if (isNaN(d.getTime())) return '';
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const formatDateBoxDisplay = (dateStr: string): string => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  const openEditModal = (item: any) => {
    const strVal = (v: unknown) => (v === null || v === undefined ? '' : String(v));
    setEditingItem(item);
    setEditError(null);
    setActiveDateField(null);
    setEditForm({
      lokasi: strVal(item.lokasi),
      strucPlant: strVal(item.strucPlant),
      statusLengkap: strVal(item.statusLengkap),
      status: strVal(item.status),
      ketForcing2027: strVal(item.ketForcing2027),
      luasBruto: strVal(item.luasBruto),
      luasAktif: strVal(item.luasAktif),
      luasNetto: strVal(item.luasNetto),
      bibit: strVal(item.bibit),
      kelas: strVal(item.kelas),
      jenis: strVal(item.jenis),
      hari: strVal(item.hari),
      bulan: strVal(item.bulan),
      umurRawat: strVal(item.umurRawat),
      umurBulan: strVal(item.umurBulan),
      umurFStd: strVal(item.umurFStd),
      umurFProd: strVal(item.umurFProd),
      tglRawat: toInputDateStr(item.tglRawat),
      forcingStd: toInputDateStr(item.forcingStd),
      forcingProd2026: toInputDateStr(item.forcingProd2026),
      forcing2027: toInputDateStr(item.forcing2027),
      fixForcing: toInputDateStr(item.fixForcing),
      forcingGabungan: toInputDateStr(item.forcingGabungan),
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      setIsSavingEdit(true);
      setEditError(null);
      const { lokasi: _lockedLokasi, ...editablePayload } = editForm;
      const res = await fetch('/api/gorong-gorong/master-lokasi', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingItem.id, ...editablePayload }),
      });
      const json = await res.json();
      if (json.success) {
        setEditingItem(null);
        setActiveDateField(null);
        await loadData(page, false);
        window.dispatchEvent(new Event('gorong_gorong_updated'));
        window.dispatchEvent(new CustomEvent('master_data_updated', { detail: { type: 'lokasi' } }));
      } else {
        setEditError(json.message || 'Gagal memperbarui data master status lokasi');
      }
    } catch (err: any) {
      setEditError(err.message || 'Terjadi kesalahan sistem');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/gorong-gorong/master-lokasi?id=${itemToDelete.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        setDataList((prev) => prev.filter((it) => it.id !== itemToDelete.id));
        setTotalCount((prev) => Math.max(0, prev - 1));
        setItemToDelete(null);
        window.dispatchEvent(new Event('gorong_gorong_updated'));
      } else {
        alert(json.message || 'Gagal menghapus data');
      }
    } catch (e: any) {
      alert(e.message || 'Terjadi kesalahan sistem');
    } finally {
      setIsDeleting(false);
    }
  };

  // Custom Dropdown Open States
  const [isWilayahDropdownOpen, setIsWilayahDropdownOpen] = useState<boolean>(false);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState<boolean>(false);

  // Export & Upload Modal States
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [uploadMode, setUploadMode] = useState<'full_replace' | 'partial'>('full_replace');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadResult, setUploadResult] = useState<{ success: boolean; message: string } | null>(null);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.wilayah-dropdown-container')) {
        setIsWilayahDropdownOpen(false);
      }
      if (!target.closest('.status-dropdown-container')) {
        setIsStatusDropdownOpen(false);
      }
      if (!target.closest('.master-lokasi-datepicker-container')) {
        setActiveDateField(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadData = async (targetPage = page, isInitial = false) => {
    if (isInitial) setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(pageSize),
      });
      if (selectedWilayah.length > 0) params.set('wilayah', selectedWilayah.join(','));
      if (selectedStatus.length > 0) params.set('status', selectedStatus.join(','));
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());

      const res = await fetch(`/api/gorong-gorong/master-lokasi?${params.toString()}`);
      const data = await res.json();
      if (data.success && data.data) {
        cachedMasterLokasiList = data.data.records || [];
        cachedTotalCount = data.data.total || 0;
        cachedTotalPages = data.data.totalPages || 1;
        setDataList(cachedMasterLokasiList);
        setTotalCount(cachedTotalCount);
        setTotalPages(cachedTotalPages);
      }
    } catch (e) {
      console.error('Error fetching master status lokasi:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(page, dataList.length === 0);
  }, [page, selectedWilayah, selectedStatus, debouncedSearch]);

  // Real-time synchronization: dengarkan transaksi form input & pembaruan master data
  useEffect(() => {
    const handleSync = () => {
      loadData(page, false);
    };
    window.addEventListener('gorong_gorong_updated', handleSync);
    window.addEventListener('master_data_updated', handleSync);
    return () => {
      window.removeEventListener('gorong_gorong_updated', handleSync);
      window.removeEventListener('master_data_updated', handleSync);
    };
  }, [page, selectedWilayah, selectedStatus, debouncedSearch]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr || dateStr === '-') return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}-${month}-${year}`;
  };

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      const params = new URLSearchParams();
      if (selectedWilayah.length > 0) params.set('wilayah', selectedWilayah.join(','));
      if (selectedStatus.length > 0) params.set('status', selectedStatus.join(','));
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());

      const res = await fetch(`/api/gorong-gorong/master-lokasi/export?${params.toString()}`);
      if (!res.ok) throw new Error('Gagal mengekspor berkas Excel');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Master_Status_Lokasi_PG1_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      alert('Gagal mengekspor Excel: ' + (e.message || 'Terjadi kesalahan'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Pilih berkas Excel terlebih dahulu!');
      return;
    }
    try {
      setIsUploading(true);
      setUploadResult(null);
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('mode', uploadMode);

      const res = await fetch('/api/gorong-gorong/master-lokasi/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        setUploadResult({ success: true, message: data.message });
        setUploadFile(null);
        await loadData(1, false);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gorong_gorong_updated'));
          window.dispatchEvent(new CustomEvent('master_data_updated', { detail: { type: 'lokasi' } }));
        }
      } else {
        setUploadResult({ success: false, message: data.message || 'Gagal mengunggah berkas' });
      }
    } catch (e: any) {
      setUploadResult({ success: false, message: e.message || 'Terjadi kesalahan sistem' });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00873D] shadow-[0_0_8px_#00873D]" />
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Master Data Status Lokasi PG1
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Tabel acuan induk petak lahan PG1 yang memadukan data rawat, luas, kelas & jenis bibit, serta jadwal forcing 2026 dan 2027.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3.5 py-2 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-xs font-bold shadow-2xs">
            Total: {totalCount} Lokasi
          </span>

          {!hideUploadAndTemplate && portal !== 'sulam' && canUploadMasterData && (
            <a
              href="/api/gorong-gorong/master-lokasi/template"
              download="Template_Master_Status_Lokasi.xlsx"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-all shadow-xs"
              title="Unduh format template Excel kosong Master Status Lokasi"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Template Excel</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-all shadow-xs hover:border-emerald-500/50"
            title="Unduh seluruh data master status lokasi ke file Excel"
          >
            {isExporting ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#00873D]" /> : <Download className="w-3.5 h-3.5 text-[#00873D]" />}
            <span>{isExporting ? 'Mengekspor...' : 'Unduh Excel'}</span>
          </button>

          {!hideUploadAndTemplate && portal !== 'sulam' && canUploadMasterData && (
            <button
              type="button"
              onClick={() => {
                setIsUploadModalOpen(true);
                setUploadResult(null);
                setUploadFile(null);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00873D] hover:bg-[#007033] text-white text-xs font-bold cursor-pointer transition-all shadow-xs hover:shadow-emerald-600/20"
              title="Unggah berkas Excel untuk memperbarui master status lokasi"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3 relative z-30">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari Lokasi"
            className="w-full pl-8 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00873D]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              title="Bersihkan pencarian"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Custom Dropdown Filter Wilayah */}
          <div className="relative wilayah-dropdown-container">
            <button
              type="button"
              onClick={() => {
                setIsWilayahDropdownOpen((prev) => !prev);
                setIsStatusDropdownOpen(false);
              }}
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors shadow-2xs"
            >
              <span>
                {selectedWilayah.length === 0
                  ? 'Wilayah'
                  : selectedWilayah.length <= 3
                  ? selectedWilayah.join(', ')
                  : `${selectedWilayah.length} Wilayah`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
                  isWilayahDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isWilayahDropdownOpen && (
              <div className="absolute right-0 sm:left-0 top-full mt-1.5 w-36 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWilayah([]);
                    setPage(1);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedWilayah.length === 0 ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua Wilayah</span>
                  {selectedWilayah.length === 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                </button>
                {WILAYAH_LIST.map((w) => {
                  const isSelected = selectedWilayah.includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setSelectedWilayah((prev) =>
                          prev.includes(w) ? prev.filter((item) => item !== w) : [...prev, w]
                        );
                        setPage(1);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        isSelected ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{w}</span>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Custom Dropdown Filter Status */}
          <div className="relative status-dropdown-container">
            <button
              type="button"
              onClick={() => {
                setIsStatusDropdownOpen((prev) => !prev);
                setIsWilayahDropdownOpen(false);
              }}
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors shadow-2xs"
            >
              <span>
                {selectedStatus.length === 0
                  ? 'Status'
                  : selectedStatus.length <= 2
                  ? selectedStatus.join(', ')
                  : `${selectedStatus.length} Status`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
                  isStatusDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isStatusDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-44 max-h-64 overflow-y-auto py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus([]);
                    setPage(1);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedStatus.length === 0 ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua Status</span>
                  {selectedStatus.length === 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                </button>
                {ALL_STATUS_LIST.map((s) => {
                  const isSelected = selectedStatus.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSelectedStatus((prev) =>
                          prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
                        );
                        setPage(1);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        isSelected ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{s}</span>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabel Master Status Lokasi PG1 (Alignment Tengah & Garis Pembatas Halus) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[620px] scrollbar-thin">
          <table className="w-full text-center border-collapse text-xs whitespace-nowrap">
            <thead className="bg-slate-100/90 dark:bg-slate-800/90 sticky top-0 z-20 backdrop-blur-md text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-3 py-2.5 text-center w-12 border-r border-slate-200/80 dark:border-slate-700/80">No</th>
                <th className="px-3 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Lokasi</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Struc Plant</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Status Lengkap</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Status</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Luas Bruto</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Luas Aktif</th>
                <th className="px-2.5 py-2.5 text-center font-bold text-[#00873D] border-r border-slate-200/80 dark:border-slate-700/80">Luas Netto</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Bibit</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Kelas</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Jenis</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Tgl Rawat</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Hari</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Bulan</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Umur Rawat</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Umur Bulan</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Forcing STD</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Forcing Prod 26</th>
                <th className="px-2.5 py-2.5 text-center font-bold text-blue-600 dark:text-blue-400 border-r border-slate-200/80 dark:border-slate-700/80">Forcing 2027</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Ket 2027</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Fix Forcing</th>
                <th className="px-2.5 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Forcing Gabungan</th>
                <th className="px-2 py-2.5 text-center border-r border-slate-200/80 dark:border-slate-700/80">Umur F Std</th>
                <th className={`px-2 py-2.5 text-center ${isAdmin ? 'border-r border-slate-200/80 dark:border-slate-700/80' : ''}`}>Umur F Prod</th>
                {isAdmin && (
                  <th className="px-3 py-2.5 text-center">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={isAdmin ? 25 : 24} className="px-4 py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00873D]" />
                    <span>Memuat master status lokasi...</span>
                  </td>
                </tr>
              ) : dataList.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 25 : 24} className="px-4 py-12 text-center text-slate-400">
                    Tidak ada data master yang cocok.
                  </td>
                </tr>
              ) : (
                dataList.map((item: any, idx: number) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors border-b border-slate-100 dark:border-slate-800 ${
                      idx % 2 === 1 ? 'bg-slate-50/40 dark:bg-slate-900/40' : ''
                    }`}
                  >
                    <td className="px-3 py-2 text-center font-mono text-slate-400 border-r border-slate-200/70 dark:border-slate-800/70">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-3 py-2 font-bold text-[#00873D] border-r border-slate-200/70 dark:border-slate-800/70">
                      {item.lokasi}
                    </td>
                    <td className="px-2.5 py-2 border-r border-slate-200/70 dark:border-slate-800/70">{item.strucPlant || '-'}</td>
                    <td className="px-2.5 py-2 border-r border-slate-200/70 dark:border-slate-800/70">{item.statusLengkap || '-'}</td>
                    <td className="px-2.5 py-2 font-bold border-r border-slate-200/70 dark:border-slate-800/70">{item.status || '-'}</td>
                    <td className="px-2.5 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.luasBruto?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.luasAktif?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2 font-mono font-bold text-[#00873D] border-r border-slate-200/70 dark:border-slate-800/70">{item.luasNetto?.toFixed(2) || '-'}</td>
                    <td className="px-2.5 py-2 font-mono text-[11px] border-r border-slate-200/70 dark:border-slate-800/70">{item.bibit || '-'}</td>
                    <td className="px-2 py-2 font-bold border-r border-slate-200/70 dark:border-slate-800/70">{item.kelas || '-'}</td>
                    <td className="px-2 py-2 font-bold text-amber-600 border-r border-slate-200/70 dark:border-slate-800/70">{item.jenis || '-'}</td>
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-500 border-r border-slate-200/70 dark:border-slate-800/70">{formatDate(item.tglRawat)}</td>
                    <td className="px-2 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.hari ?? '-'}</td>
                    <td className="px-2 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.bulan ?? '-'}</td>
                    <td className="px-2 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.umurRawat ?? '-'}</td>
                    <td className="px-2 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.umurBulan ?? '-'}</td>
                    <td className="px-2.5 py-2 font-mono text-[11px] border-r border-slate-200/70 dark:border-slate-800/70">{formatDate(item.forcingStd)}</td>
                    <td className="px-2.5 py-2 font-mono text-[11px] border-r border-slate-200/70 dark:border-slate-800/70">{formatDate(item.forcingProd2026)}</td>
                    <td className="px-2.5 py-2 font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400 border-r border-slate-200/70 dark:border-slate-800/70">{formatDate(item.forcing2027)}</td>
                    <td className="px-2.5 py-2 border-r border-slate-200/70 dark:border-slate-800/70">
                      {item.ketForcing2027 ? (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.ketForcing2027 === 'real'
                            ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-600 border border-amber-500/30'
                        }`}>
                          {item.ketForcing2027}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-[11px] border-r border-slate-200/70 dark:border-slate-800/70">{formatDate(item.fixForcing)}</td>
                    <td className="px-2.5 py-2 font-mono text-[11px] border-r border-slate-200/70 dark:border-slate-800/70">{formatDate(item.forcingGabungan)}</td>
                    <td className="px-2 py-2 font-mono border-r border-slate-200/70 dark:border-slate-800/70">{item.umurFStd ?? '-'}</td>
                    <td className={`px-2 py-2 font-mono ${isAdmin ? 'border-r border-slate-200/70 dark:border-slate-800/70' : ''}`}>{item.umurFProd ?? '-'}</td>
                    {isAdmin && (
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {canEditRowMasterLokasi && (
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title={`Edit master status lokasi ${item.lokasi}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-500/10 cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setItemToDelete({ id: item.id, label: item.lokasi || `#${item.id}` })}
                            title={`Hapus master status lokasi ${item.lokasi}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
          <div>
            Halaman {page} dari {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs font-semibold text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs font-semibold text-xs"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Upload Excel */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Upload Excel Master Status Lokasi
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pilih mode upload dan unggah berkas .xlsx
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsUploadModalOpen(false);
                  setUploadResult(null);
                  setUploadFile(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleUploadSubmit} className="p-6 space-y-5">
              {/* Template Helper Box */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span className="text-[11px] font-medium">Belum memiliki format berkas? Gunakan template resmi kosong.</span>
                </div>
                <a
                  href="/api/gorong-gorong/master-lokasi/template"
                  download="Template_Master_Status_Lokasi.xlsx"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-colors shrink-0"
                >
                  <Download className="w-3 h-3" />
                  <span>Unduh Template</span>
                </a>
              </div>

              {/* Mode Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Metode Upload:
                </label>
                <div className="grid grid-cols-1 gap-2.5">
                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      uploadMode === 'full_replace'
                        ? 'bg-red-500/5 border-red-500/40 text-slate-900 dark:text-slate-100'
                        : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="uploadMode"
                      value="full_replace"
                      checked={uploadMode === 'full_replace'}
                      onChange={() => setUploadMode('full_replace')}
                      className="mt-0.5 text-red-600 focus:ring-red-500"
                    />
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1.5 text-red-700 dark:text-red-400">
                        Replace All (Ganti Semua Data)
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Seluruh data Master Status Lokasi di database akan diganti total dengan baris yang ada di berkas Excel ini.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      uploadMode === 'partial'
                        ? 'bg-blue-500/5 border-blue-500/40 text-slate-900 dark:text-slate-100'
                        : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="uploadMode"
                      value="partial"
                      checked={uploadMode === 'partial'}
                      onChange={() => setUploadMode('partial')}
                      className="mt-0.5 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1.5 text-blue-700 dark:text-blue-400">
                        Tambah Data (Data Baru)
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Hanya menambahkan baris data baru dari berkas Excel ke database. Seluruh data lama lainnya di database tetap utuh dan aman.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* File Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Berkas Excel (.xlsx / .xls):
                </label>
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setUploadFile(f);
                  }}
                  className="block w-full text-xs text-slate-500 dark:text-slate-400
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-xl file:border-0
                    file:text-xs file:font-semibold
                    file:bg-emerald-500/10 file:text-emerald-700 dark:file:text-emerald-300
                    hover:file:bg-emerald-500/20 file:cursor-pointer
                    border border-slate-200 dark:border-slate-700 rounded-xl p-1 bg-slate-50/50 dark:bg-slate-800/50"
                />
                {uploadFile && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Terpilih: <b>{uploadFile.name}</b> ({(uploadFile.size / 1024).toFixed(1)} KB)</span>
                  </p>
                )}
              </div>

              {/* Result Notice */}
              {uploadResult && (
                <div
                  className={`p-3.5 rounded-xl text-xs flex items-start gap-2.5 ${
                    uploadResult.success
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                      : 'bg-red-500/10 border border-red-500/30 text-red-800 dark:text-red-200'
                  }`}
                >
                  {uploadResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <div>{uploadResult.message}</div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsUploadModalOpen(false);
                    setUploadResult(null);
                    setUploadFile(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !uploadFile}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00873D] hover:bg-[#007033] text-white text-xs font-bold cursor-pointer transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Mengunggah...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadMode === 'full_replace' ? 'Upload & Replace Semua Data' : 'Upload & Tambah Data'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal Master Status Lokasi (Portal ke document.body agar terpusat di tengah & di atas navbar) */}
      {editingItem && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setActiveDateField(null)}
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-4xl w-full flex flex-col"
          >
            {/* Header Modal (Tengah) */}
            <div className="relative flex items-center justify-center px-4 py-2.5 sm:py-3 rounded-t-2xl border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
              <div className="flex items-center gap-2 text-center">
                <div className="w-7 h-7 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Pencil className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Edit Master Status Lokasi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setActiveDateField(null);
                  setEditError(null);
                }}
                className="absolute right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col">
              <div className="px-4 sm:px-5 py-3 space-y-2">
                {editError && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 text-center">
                    {editError}
                  </div>
                )}

                {/* Kolom Lokasi (Dikunci, Posisi Tengah) */}
                <div className="flex justify-center">
                  <div className="w-full max-w-[200px]">
                    <label className="block text-center text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                      Lokasi
                    </label>
                    <input
                      type="text"
                      value={editForm.lokasi}
                      readOnly
                      disabled
                      className="w-full h-8 px-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 text-xs font-bold text-center text-[#00873D] cursor-not-allowed select-none"
                    />
                  </div>
                </div>

                {/* 16 Kolom Teks & Angka (4 Baris x 4 Kolom Simetris) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                  {NON_DATE_EDIT_FIELDS.map(({ key, label, numeric }) => (
                    <div key={key}>
                      <label className="block text-center text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                        {label}
                      </label>
                      <input
                        type="text"
                        inputMode={numeric ? 'decimal' : 'text'}
                        value={editForm[key]}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, [key]: e.target.value }))}
                        className="w-full h-8 px-3 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-center text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00873D] transition-colors shadow-2xs"
                      />
                    </div>
                  ))}
                </div>

                {/* 6 Kolom Tanggal (2 Baris x 3 Kolom Simetris, Datepicker Drop ke Bawah ala Form Input Gorong-Gorong) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
                  {DATE_EDIT_FIELDS.map(({ key, label }) => {
                    const currentVal = editForm[key];
                    const isOpen = activeDateField === key;
                    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
                    const firstDayIndex = new Date(calYear, calMonth, 1).getDay();
                    const blanks = Array.from({ length: firstDayIndex });
                    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

                    return (
                      <div key={key} className="relative master-lokasi-datepicker-container">
                        <label className="block text-center text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                          {label}
                        </label>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isOpen) {
                              setActiveDateField(null);
                              return;
                            }
                            if (currentVal && /^\d{4}-\d{2}-\d{2}$/.test(currentVal)) {
                              const [y, m] = currentVal.split('-').map(Number);
                              setCalYear(y);
                              setCalMonth(m - 1);
                            } else {
                              const now = new Date();
                              setCalYear(now.getFullYear());
                              setCalMonth(now.getMonth());
                            }
                            setActiveDateField(key);
                          }}
                          className="relative w-full h-8 px-8 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-center cursor-pointer shadow-2xs hover:border-[#00873D] transition-colors"
                        >
                          <span className="text-center font-mono">{formatDateBoxDisplay(currentVal)}</span>
                          <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
                        </div>

                        {isOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-[110] w-60 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
                          >
                            {/* Navigasi Bulan & Tahun */}
                            <div className="flex items-center justify-between mb-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (calMonth === 0) {
                                    setCalMonth(11);
                                    setCalYear((y) => y - 1);
                                  } else {
                                    setCalMonth((m) => m - 1);
                                  }
                                }}
                                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                              </button>
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                {INDONESIAN_MONTHS[calMonth]} {calYear}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (calMonth === 11) {
                                    setCalMonth(0);
                                    setCalYear((y) => y + 1);
                                  } else {
                                    setCalMonth((m) => m + 1);
                                  }
                                }}
                                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                              </button>
                            </div>

                            {/* Grid Hari */}
                            <div className="space-y-1">
                              <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-bold text-slate-400">
                                {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((n) => (
                                  <div key={n} className="py-0.5">{n}</div>
                                ))}
                              </div>
                              <div className="grid grid-cols-7 gap-0.5">
                                {blanks.map((_, i) => (
                                  <div key={`blank-${i}`} className="py-1" />
                                ))}
                                {days.map((d) => {
                                  const target = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                                  const selected = currentVal === target;
                                  return (
                                    <button
                                      key={d}
                                      type="button"
                                      onClick={() => {
                                        setEditForm((prev) => ({ ...prev, [key]: target }));
                                        setActiveDateField(null);
                                      }}
                                      className={`py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                                        selected
                                          ? 'bg-[#00873D] text-white shadow-xs'
                                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                      }`}
                                    >
                                      {d}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Tombol Pintas Kosongkan & Hari Ini */}
                            <div className="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditForm((prev) => ({ ...prev, [key]: '' }));
                                  setActiveDateField(null);
                                }}
                                className="text-[11px] font-bold text-red-500 hover:text-red-600 hover:underline cursor-pointer"
                              >
                                Kosongkan
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const now = new Date();
                                  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                                  setCalYear(now.getFullYear());
                                  setCalMonth(now.getMonth());
                                  setEditForm((prev) => ({ ...prev, [key]: localToday }));
                                  setActiveDateField(null);
                                }}
                                className="text-[11px] font-bold text-[#00873D] hover:underline cursor-pointer"
                              >
                                Hari Ini
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Modal (Tengah) */}
              <div className="flex items-center justify-center gap-3 px-4 py-2.5 sm:py-3 rounded-b-2xl border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setActiveDateField(null);
                    setEditError(null);
                  }}
                  className="min-w-[110px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="min-w-[120px] flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-[#00873D] hover:bg-[#007033] text-white text-xs font-bold cursor-pointer transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingEdit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={Boolean(itemToDelete)}
        itemLabel={itemToDelete?.label}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />
    </div>
  );
}

