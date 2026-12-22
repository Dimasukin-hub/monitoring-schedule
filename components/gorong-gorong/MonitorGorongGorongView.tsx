'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '@/components/shared/AuthProvider';
import { useTheme } from '@/components/shared/ThemeProvider';
import {
  TrendingUp,
  Package,
  CheckCircle2,
  Check,
  Clock,
  Layers,
  Search,
  Filter,
  Download,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  BarChart3,
  ListFilter,
  Eye,
  XCircle,
  MapPin,
  Calendar,
  Plus,
  UploadCloud,
  FileSpreadsheet,
  X,
  PieChart as LucidePieChart,
  SlidersHorizontal,
  RotateCcw,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import {
  compareGorongDefaultQueue,
  getDefaultGorongPrioritySettings,
  GORONG_ACTIVITY_CHECKLIST_OPTIONS,
  GORONG_PLANT_STATUS_OPTIONS,
  GorongDropCondition,
  GorongPrioritySettings,
  GorongSortCategoryKey,
  GorongSortDirection,
} from '@/lib/gorong-gorong/gorongGorongPriority';
import { canEditMenu, isMenuViewOnly } from '@/lib/shared/menuAccess';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import MasterLokasiDetailDrawer from '@/components/gorong-gorong/MasterLokasiDetailDrawer';

const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_NAMES_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Custom Tooltip Pop-up Grafik Urut Sesuai Permintaan:
// 1. Order, 2. Drop, 3. Terpasang (SAP), 4. % Kedatangan, 5. % Pasang
const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0]?.payload || {};
  return (
    <div className="bg-[#0f172a] text-white p-3.5 rounded-2xl border border-white/15 shadow-2xl text-xs space-y-1.5 min-w-[190px] z-50">
      <div className="font-black text-sm text-slate-100 pb-1.5 border-b border-slate-700/80 tracking-tight">
        {label}
      </div>
      <div className="flex items-center justify-between gap-4 font-bold text-[#F58220]">
        <span>Order :</span>
        <span className="font-mono">{Number(data.order || 0).toLocaleString('id-ID')} pcs</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-bold text-[#00873D] dark:text-emerald-400">
        <span>Drop (Kedatangan) :</span>
        <span className="font-mono">{Number(data.drop || 0).toLocaleString('id-ID')} pcs</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-bold text-[#009EE2]">
        <span>Terpasang (SAP) :</span>
        <span className="font-mono">{Number(data.totalPasang || 0).toLocaleString('id-ID')} pcs</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-bold text-[#8B5CF6]">
        <span>% Kedatangan :</span>
        <span className="font-mono">{data.pctKedatangan != null && data.pctKedatangan !== '-' ? `${data.pctKedatangan}%` : '-'}</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-bold text-[#0D9488]">
        <span>% Pasang :</span>
        <span className="font-mono">{data.pctPasang != null && data.pctPasang !== '-' ? `${data.pctPasang}%` : '-'}</span>
      </div>
    </div>
  );
};

// Custom Tooltip Pop-up Donut Chart Luas FC Open (100% Solid Non-Tembus Pandang, persentase + luas)
const CustomDonutTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0];
  const item = data?.payload || {};
  const label = item.label || item.name || `Umur ${item.umurBulan ?? '-'} Bln`;
  const luas = Number(item.luas ?? data.value ?? 0);
  const persentase = item.persentase != null ? Number(item.persentase) : 0;
  const color = item.color || data.fill || '#10B981';

  return (
    <div className="bg-[#0f172a] text-white p-2.5 rounded-xl border border-slate-700 shadow-2xl text-xs space-y-1.5 min-w-[135px] z-50 pointer-events-none">
      <div className="flex items-center gap-2 font-bold pb-1 border-b border-slate-700/80">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <span className="text-sm font-black text-slate-100">{label}</span>
      </div>
      <div className="flex items-center justify-between gap-3 pt-0.5 font-bold">
        <span className="text-slate-400 font-medium">Persentase:</span>
        <span className="font-mono text-emerald-400 font-black text-sm">{persentase.toFixed(2)}%</span>
      </div>
      <div className="flex items-center justify-between gap-3 font-bold">
        <span className="text-slate-400 font-medium">Luas FC:</span>
        <span className="font-mono text-slate-200 font-bold">{luas.toFixed(2)} Ha</span>
      </div>
    </div>
  );
};

// Custom Tooltip Pop-up Donut Chart Harian (Menampilkan simbol Ø dan pcs)
const DailyDonutTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload || {};
  const diameter = item.diameter || '40';
  const val = Number(item.value ?? 0);

  return (
    <div className="bg-slate-900 text-white px-2.5 py-1.5 rounded-xl shadow-xl border border-slate-700 text-center pointer-events-none z-50">
      <div className="text-[11px] font-black tracking-wide text-slate-200">
        Ø{diameter}
      </div>
      <div className="text-xs font-extrabold text-white mt-0.5">
        {val.toLocaleString('id-ID')} pcs
      </div>
    </div>
  );
};

// In-memory module cache agar navigasi antar menu 0 ms instan tanpa loading dari awal lagi
let cachedSummaryData: any = null;
let cachedMonitoringData: any = null;

export default function MonitorGorongGorongView() {
  const { user, isAdmin, canEditOpenCloseStatus } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const canManagePriorityConfig = Boolean(
    user &&
      canEditMenu(user, 'gorong_gorong', 'monitor_gorong_gorong') &&
      !isMenuViewOnly(user, 'gorong_gorong', 'monitor_gorong_gorong')
  );
  const [priorityConfig, setPriorityConfig] = useState<GorongPrioritySettings>(() =>
    getDefaultGorongPrioritySettings()
  );
  const [availableConfigActivities, setAvailableConfigActivities] = useState<string[]>(
    GORONG_ACTIVITY_CHECKLIST_OPTIONS
  );
  const [availableConfigPlantStatuses, setAvailableConfigPlantStatuses] = useState<string[]>(
    GORONG_PLANT_STATUS_OPTIONS
  );
  const [isPriorityModalOpen, setIsPriorityModalOpen] = useState(false);
  const [draftPriorityConfig, setDraftPriorityConfig] = useState<GorongPrioritySettings>(() =>
    getDefaultGorongPrioritySettings()
  );
  const [activePriorityTab, setActivePriorityTab] = useState<'1' | '2' | '3' | '4'>('1');
  const [isSavingPriorityConfig, setIsSavingPriorityConfig] = useState(false);
  const [priorityConfigFeedback, setPriorityConfigFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [activeTableTab, setActiveTableTab] = useState<'order' | 'belum_order'>('order');
  const [selectedWilayah, setSelectedWilayah] = useState<string[]>([]);
  const [selectedStatusOpenClose, setSelectedStatusOpenClose] = useState<string[]>([]);
  const [selectedStatusTanaman, setSelectedStatusTanaman] = useState<string[]>([]);
  const [selectedTanggalOrder, setSelectedTanggalOrder] = useState<string[]>([]);
  const [selectedYears, setSelectedYears] = useState<string[]>(['2026']);
  const [selectedPrioritas, setSelectedPrioritas] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSearchLocations, setSelectedSearchLocations] = useState<string[]>([]);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [masterLocationsList, setMasterLocationsList] = useState<string[]>([]);
  const [selectedDiameterFilter, setSelectedDiameterFilter] = useState<number | 'ALL'>(40);
  const [chartViewMode, setChartViewMode] = useState<'monthly' | 'wilayah'>('monthly');

  // Filter Baru: Status Diameter (Semua, Open, Cek, Close)
  const [selectedStatusDiameter, setSelectedStatusDiameter] = useState<string>('');
  const [isStatusDiameterDropdownOpen, setIsStatusDiameterDropdownOpen] = useState<boolean>(false);

  // Filter Baru: Akt. BK
  const [selectedAktBk, setSelectedAktBk] = useState<string[]>([]);
  const [isAktBkDropdownOpen, setIsAktBkDropdownOpen] = useState<boolean>(false);

  // Filter Baru: DSM BK
  const [selectedDsmBk, setSelectedDsmBk] = useState<string[]>([]);
  const [isDsmBkDropdownOpen, setIsDsmBkDropdownOpen] = useState<boolean>(false);

  // Filter Baru: DSM ST
  const [selectedDsmSt, setSelectedDsmSt] = useState<string[]>([]);
  const [isDsmStDropdownOpen, setIsDsmStDropdownOpen] = useState<boolean>(false);

  // Filter Baru: Month Range Picker untuk Tanggal Order
  const [orderMonthRange, setOrderMonthRange] = useState<{ startMonth: number; endMonth: number; year: number } | null>(null);
  const [pickerYear, setPickerYear] = useState<number>(2026);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState<boolean>(false);

  // Switcher Panel Samping: Donut FC Open (Ha) vs List Wilayah
  const [rightPanelMode, setRightPanelMode] = useState<'donut' | 'wilayah'>('donut');

  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({
    order: false,
    drop: false,
    totalPasang: false,
    pctKedatangan: false,
    pctPasang: false,
  });

  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Series visibility untuk Grafik Batang Realisasi Hari Ini
  const [hiddenDailySeries, setHiddenDailySeries] = useState<Record<string, boolean>>({
    drop: false,
    pasangManual: false,
  });
  const toggleDailySeries = (key: string) => {
    setHiddenDailySeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Hover states untuk Pop-up Donut Chart Hari Ini (menghilangkan angka tengah saat tooltip aktif)
  const [isHoveringDropDonut, setIsHoveringDropDonut] = useState<boolean>(false);
  const [isHoveringPasangDonut, setIsHoveringPasangDonut] = useState<boolean>(false);

  // Custom Dropdown Open States
  const [isWilayahDropdownOpen, setIsWilayahDropdownOpen] = useState<boolean>(false);
  const [isStatusOpenCloseDropdownOpen, setIsStatusOpenCloseDropdownOpen] = useState<boolean>(false);
  const [isStatusTanamanDropdownOpen, setIsStatusTanamanDropdownOpen] = useState<boolean>(false);
  const [isTanggalOrderDropdownOpen, setIsTanggalOrderDropdownOpen] = useState<boolean>(false);
  const [isPrioritasDropdownOpen, setIsPrioritasDropdownOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const [summaryData, setSummaryData] = useState<any>(cachedSummaryData);
  const [monitoringData, setMonitoringData] = useState<any>(cachedMonitoringData);

  // Refs & Sync untuk Freeze Panes Header Tabel saat Scrollbar Luar Halaman Digeser
  const orderTableRef = useRef<HTMLTableElement>(null);
  const orderTheadRef = useRef<HTMLTableSectionElement>(null);
  const belumTableRef = useRef<HTMLTableElement>(null);
  const belumTheadRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    let rafId = 0;
    const updateTheadStickyOffset = (
      tableEl: HTMLTableElement | null,
      theadEl: HTMLTableSectionElement | null
    ) => {
      if (!tableEl || !theadEl) return;
      const navHeader = document.querySelector('header');
      const navBottom = navHeader ? Math.max(0, navHeader.getBoundingClientRect().bottom) : 0;
      const tableRect = tableEl.getBoundingClientRect();
      const theadHeight = theadEl.getBoundingClientRect().height || 68;
      const maxOffset = Math.max(0, tableRect.height - theadHeight);
      const rawOffset = navBottom - tableRect.top;
      const offset = Math.min(Math.max(0, rawOffset), maxOffset);
      theadEl.style.transform = offset > 0.5 ? `translate3d(0, ${offset}px, 0)` : '';
    };

    const syncAllTables = () => {
      rafId = 0;
      updateTheadStickyOffset(orderTableRef.current, orderTheadRef.current);
      updateTheadStickyOffset(belumTableRef.current, belumTheadRef.current);
    };

    const handleScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncAllTables);
      }
    };

    syncAllTables();
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [activeTableTab, monitoringData, searchQuery, selectedSearchLocations, selectedWilayah, selectedStatusOpenClose, selectedStatusTanaman, selectedTanggalOrder, selectedPrioritas, selectedAktBk, selectedDsmBk, selectedDsmSt, orderMonthRange]);
  const [isLoading, setIsLoading] = useState<boolean>(!cachedMonitoringData);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Click outside listener untuk menutup dropdown filter & search dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.wilayah-filter-container')) {
        setIsWilayahDropdownOpen(false);
      }
      if (!target.closest('.status-openclose-filter-container')) {
        setIsStatusOpenCloseDropdownOpen(false);
      }
      if (!target.closest('.status-diameter-filter-container')) {
        setIsStatusDiameterDropdownOpen(false);
      }
      if (!target.closest('.status-tanaman-filter-container')) {
        setIsStatusTanamanDropdownOpen(false);
      }
      if (!target.closest('.tanggal-order-filter-container') && !target.closest('.monthpicker-container')) {
        setIsTanggalOrderDropdownOpen(false);
        setIsMonthPickerOpen(false);
      }
      if (!target.closest('.prioritas-filter-container')) {
        setIsPrioritasDropdownOpen(false);
      }
      if (!target.closest('.aktbk-filter-container')) {
        setIsAktBkDropdownOpen(false);
      }
      if (!target.closest('.dsmbk-filter-container')) {
        setIsDsmBkDropdownOpen(false);
      }
      if (!target.closest('.dsmst-filter-container')) {
        setIsDsmStDropdownOpen(false);
      }
      if (!target.closest('.multisearch-container')) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // State untuk Realisasi Harian (Drop & Pasang Manual)
  const [dailyRealisasiData, setDailyRealisasiData] = useState<{
    transactions: any[];
    dropSummary: any;
    pasangSummary: any;
    wilayahBarData: any[];
  }>({
    transactions: [],
    dropSummary: { d40: 0, d60: 0, d80: 0, d100: 0, total: 0, chartData: [] },
    pasangSummary: { d40: 0, d60: 0, d80: 0, d100: 0, total: 0, chartData: [] },
    wilayahBarData: [],
  });

  const loadDataRef = useRef<(silent?: boolean) => Promise<void> | void>(() => {});

  const fetchDailyRealisasi = async () => {
    try {
      const res = await fetch('/api/gorong-gorong/realisasi-harian', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && json.data) {
        setDailyRealisasiData(json.data);
      }
    } catch (err) {
      console.error('Error fetching realisasi harian:', err);
    }
  };

  // Auto-refresh saat ada transaksi baru disimpan di Form Order atau pembaruan master data
  useEffect(() => {
    fetchDailyRealisasi();
    const handleUpdate = () => {
      loadDataRef.current(true);
      fetchDailyRealisasi();
    };
    window.addEventListener('gorong_gorong_updated', handleUpdate);
    window.addEventListener('master_data_updated', handleUpdate);
    return () => {
      window.removeEventListener('gorong_gorong_updated', handleUpdate);
      window.removeEventListener('master_data_updated', handleUpdate);
    };
  }, []);

  // Ambil kumpulan master lokasi lengkap agar daftar saran autocomplete tidak terpotong saat filter tabel aktif
  useEffect(() => {
    fetch('/api/gorong-gorong/master-lokasi?all=true')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          const locs: string[] = res.data.map((item: any) => String(item.lokasi || '').trim()).filter(Boolean);
          setMasterLocationsList(Array.from(new Set<string>(locs)).sort());
        }
      })
      .catch((err) => console.error('Error fetching master locations list:', err));

    fetch('/api/gorong-gorong/priority-config')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setPriorityConfig(res.data);
          setDraftPriorityConfig(res.data);
        }
        if (res.success && Array.isArray(res.availableActivities) && res.availableActivities.length > 0) {
          setAvailableConfigActivities(res.availableActivities);
        }
        if (res.success && Array.isArray(res.availableStatuses) && res.availableStatuses.length > 0) {
          setAvailableConfigPlantStatuses(res.availableStatuses);
        }
      })
      .catch((err) => console.error('Error fetching priority config:', err));
  }, []);

  // Load Data dari API
  const loadData = async (silent = false) => {
    if (!silent && !cachedMonitoringData) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const params = new URLSearchParams();
      if (selectedWilayah.length > 0) params.set('wilayah', selectedWilayah.join(','));
      if (selectedStatusOpenClose.length > 0) params.set('status', selectedStatusOpenClose.join(','));
      if (selectedYears.length > 0) {
        params.set('tahun', selectedYears.join(','));
        params.set('year', selectedYears.join(','));
      } else {
        params.set('tahun', 'ALL');
        params.set('year', 'ALL');
      }
      if (selectedPrioritas.length > 0) params.set('prioritas', selectedPrioritas.join(','));
      if (selectedDiameterFilter && selectedDiameterFilter !== 'ALL') params.set('diameter', String(selectedDiameterFilter));
      
      const allSearch = [...selectedSearchLocations, ...(searchQuery.trim() ? [searchQuery.trim()] : [])].join(',');
      if (allSearch) params.set('search', allSearch);

      const [summaryRes, monitoringRes] = await Promise.all([
        fetch(`/api/gorong-gorong/summary?${params.toString()}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch(`/api/gorong-gorong/monitoring`, { cache: 'no-store' }).then((r) => r.json()),
      ]);

      if (summaryRes.success) {
        cachedSummaryData = summaryRes.data;
        setSummaryData(summaryRes.data);
      }
      if (monitoringRes.success) {
        cachedMonitoringData = monitoringRes.data;
        setMonitoringData(monitoringRes.data);
        if (monitoringRes.data?.priorityConfig) {
          setPriorityConfig(monitoringRes.data.priorityConfig);
        }
      }
    } catch (err) {
      console.error('Error fetching gorong-gorong data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  loadDataRef.current = loadData;

  useEffect(() => {
    loadData();
  }, [selectedWilayah, selectedStatusOpenClose, selectedYears, selectedPrioritas, selectedDiameterFilter, selectedSearchLocations]);

  const listLokasiOrder = monitoringData?.listLokasiOrder || [];
  const listLokasiBelumOrder = monitoringData?.listLokasiBelumOrder || [];

  // Detail Modal / Drawer Master Data Status Lokasi
  const [selectedDetailLokasi, setSelectedDetailLokasi] = useState<string | null>(null);
  const selectedOrderRow = useMemo(() => {
    if (!selectedDetailLokasi) return null;
    return listLokasiOrder.find((item: any) => item.lokasi === selectedDetailLokasi) || null;
  }, [selectedDetailLokasi, listLokasiOrder]);

  // Sorting state untuk Tabel List Lokasi Order
  const [sortBy, setSortBy] = useState<string>('default');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Filter ala Excel per sub-kolom Diameter 40, 60, 80, 100
  const [diameterColumnFilters, setDiameterColumnFilters] = useState<Record<string, string[]>>({});
  const [openExcelFilter, setOpenExcelFilter] = useState<{
    field: string;
    label: string;
    top: number;
    left: number;
  } | null>(null);
  const [excelFilterSearch, setExcelFilterSearch] = useState('');
  const [excelFilterDraft, setExcelFilterDraft] = useState<string[]>([]);

  useEffect(() => {
    if (!openExcelFilter) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest('.excel-col-filter-popover') &&
        !target.closest('.excel-col-filter-trigger')
      ) {
        setOpenExcelFilter(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenExcelFilter(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openExcelFilter]);

  const getDiameterCellFilterValue = (item: any, field: string): string => {
    if (field === 'ratioPerHa') {
      return item?.ratioPerHa !== null && item?.ratioPerHa !== undefined && Number(item.ratioPerHa) > 0
        ? String(Math.round(Number(item.ratioPerHa)))
        : '-';
    }
    const parts = field.split('_');
    const diaKey = parts[0];
    const col = parts.slice(1).join('_');
    const d = item?.[diaKey];
    switch (col) {
      case 'order':
        return d?.order !== null && d?.order !== undefined ? String(d.order) : '-';
      case 'drop':
        return d?.drop !== null && d?.drop !== undefined ? String(d.drop) : '-';
      case 'tglDrop':
        return d?.tglTerakhirDrop || '-';
      case 'pindah':
        return d?.pindah !== null && d?.pindah !== undefined && d.pindah !== 0
          ? d.pindah > 0
            ? `+${d.pindah}`
            : String(d.pindah)
          : '-';
      case 'sisa':
        return d?.sisaKebutuhan !== null && d?.sisaKebutuhan !== undefined ? String(d.sisaKebutuhan) : '-';
      case 'pctDtg':
        if (d?.pctKedatangan === 'Belum') return 'Belum';
        if (
          d?.pctKedatangan === '-' ||
          d?.pctKedatangan === '' ||
          d?.pctKedatangan === undefined ||
          d?.pctKedatangan === null
        ) {
          return '-';
        }
        return `${d.pctKedatangan}%`;
      case 'pasangManual':
        return d?.pasangManual !== null && d?.pasangManual !== undefined ? String(d.pasangManual) : '-';
      case 'pasangSap':
        return d?.pasangSap !== null && d?.pasangSap !== undefined ? String(d.pasangSap) : '-';
      case 'saldo':
        return d?.saldo !== null && d?.saldo !== undefined ? String(d.saldo) : '-';
      case 'pctPasang':
        if (d?.pctPasang === 'Check') return 'Check';
        if (
          d?.pctPasang === '-' ||
          d?.pctPasang === '' ||
          d?.pctPasang === undefined ||
          d?.pctPasang === null
        ) {
          return '-';
        }
        return `${d.pctPasang}%`;
      case 'status':
        return d?.status === 'Close' ? 'Close' : d?.status === 'Cek' ? 'Cek' : 'Open';
      default:
        return '-';
    }
  };

  const getSortedUniqueDiameterValues = (field: string): string[] => {
    const unique = Array.from(
      new Set<string>(listLokasiOrder.map((row: any) => getDiameterCellFilterValue(row, field)))
    );
    return unique.sort((a, b) => {
      if (a === '-' && b !== '-') return 1;
      if (b === '-' && a !== '-') return -1;
      const na = Number(a.replace(/%$/, ''));
      const nb = Number(b.replace(/%$/, ''));
      if (!isNaN(na) && !isNaN(nb) && a !== '' && b !== '') return na - nb;
      return a.localeCompare(b, 'id');
    });
  };

  const openExcelFilterOptions = useMemo(() => {
    if (!openExcelFilter) return [];
    return getSortedUniqueDiameterValues(openExcelFilter.field);
  }, [openExcelFilter, listLokasiOrder]);

  const filteredExcelModalOptions = useMemo(() => {
    const q = excelFilterSearch.trim().toLowerCase();
    if (!q) return openExcelFilterOptions;
    return openExcelFilterOptions.filter((v) => v.toLowerCase().includes(q));
  }, [openExcelFilterOptions, excelFilterSearch]);

  const renderColumnFilterButton = (field: string, label: string) => {
    const isActive = Boolean(diameterColumnFilters[field]?.length);
    const isOpen = openExcelFilter?.field === field;
    return (
      <button
        type="button"
        title={`Filter ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) {
            setOpenExcelFilter(null);
            return;
          }
          const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
          const allVals = getSortedUniqueDiameterValues(field);
          const current = diameterColumnFilters[field];
          setExcelFilterDraft(current && current.length > 0 ? current : allVals);
          setExcelFilterSearch('');
          const left =
            typeof window !== 'undefined'
              ? Math.min(window.innerWidth - 268, Math.max(12, rect.left - 88))
              : rect.left;
          const top =
            typeof window !== 'undefined'
              ? Math.min(window.innerHeight - 360, rect.bottom + 4)
              : rect.bottom + 4;
          setOpenExcelFilter({ field, label, top, left });
        }}
        className={`excel-col-filter-trigger inline-flex items-center justify-center ml-0.5 p-0.5 rounded transition-colors cursor-pointer shrink-0 ${
          isActive
            ? 'bg-[#00873D] text-white shadow-2xs'
            : isOpen
            ? 'bg-emerald-100 text-[#00873D] dark:bg-emerald-900/50 dark:text-emerald-300'
            : 'text-slate-400 hover:text-[#00873D] hover:bg-slate-200/70 dark:hover:bg-slate-700/70'
        }`}
      >
        <Filter className="w-2.5 h-2.5" />
      </button>
    );
  };

  const handleSort = (field: string, direction?: 'asc' | 'desc') => {
    if (direction) {
      setSortBy(field);
      setSortOrder(direction);
    } else if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      // Atur default arah sort:
      // Akt. BK, DSM BK, DSM ST -> desc
      // Prioritas, Status, Tgl Order -> asc
      if (['aktBk', 'dsmBk', 'dsmSt'].includes(field)) {
        setSortOrder('desc');
      } else {
        setSortOrder('asc');
      }
    }
  };

  // Helper Header Sort Icon (Panah Chevron Up & Down seperti di Tabel Data Lahan)
  const renderSortArrows = (field: string) => {
    const isFieldActive = sortBy === field;
    return (
      <span className="inline-flex flex-col ml-1 shrink-0 align-middle">
        <span
          role="button"
          tabIndex={0}
          title={field === 'tanggalOrder' ? 'Oldest ke Newest (Naik)' : field === 'prioritas' ? 'Prioritas 1-4 (Naik)' : 'Urutkan Naik (A-Z / Kecil-Besar)'}
          onClick={(e) => {
            e.stopPropagation();
            handleSort(field, 'asc');
          }}
          className="p-0 cursor-pointer leading-none"
        >
          <ChevronUp
            className={`w-2.5 h-2.5 -mb-0.5 transition-colors ${
              isFieldActive && sortOrder === 'asc'
                ? 'text-[#00873D] dark:text-emerald-400 font-extrabold stroke-[3]'
                : 'text-slate-300 dark:text-slate-600 hover:text-emerald-500'
            }`}
          />
        </span>
        <span
          role="button"
          tabIndex={0}
          title={field === 'tanggalOrder' ? 'Newest ke Oldest (Turun)' : field === 'prioritas' ? 'Prioritas 4-1 (Turun)' : 'Urutkan Turun (Z-A / Besar-Kecil)'}
          onClick={(e) => {
            e.stopPropagation();
            handleSort(field, 'desc');
          }}
          className="p-0 cursor-pointer leading-none"
        >
          <ChevronDown
            className={`w-2.5 h-2.5 transition-colors ${
              isFieldActive && sortOrder === 'desc'
                ? 'text-[#00873D] dark:text-emerald-400 font-extrabold stroke-[3]'
                : 'text-slate-300 dark:text-slate-600 hover:text-emerald-500'
            }`}
          />
        </span>
      </span>
    );
  };

  // Sorting state untuk Tabel List Lokasi Belum Order
  const [belumSortBy, setBelumSortBy] = useState<string>('default');
  const [belumSortOrder, setBelumSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleBelumSort = (field: string, direction?: 'asc' | 'desc') => {
    if (direction) {
      setBelumSortBy(field);
      setBelumSortOrder(direction);
    } else if (belumSortBy === field) {
      setBelumSortOrder(belumSortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setBelumSortBy(field);
      if (['aktBk'].includes(field)) {
        setBelumSortOrder('desc');
      } else {
        setBelumSortOrder('asc');
      }
    }
  };

  const renderBelumSortArrows = (field: string) => {
    const isFieldActive = belumSortBy === field;
    return (
      <span className="inline-flex flex-col ml-1 shrink-0 align-middle">
        <span
          role="button"
          tabIndex={0}
          title="Urutkan Naik (A-Z / Kecil-Besar)"
          onClick={(e) => {
            e.stopPropagation();
            handleBelumSort(field, 'asc');
          }}
          className="p-0 cursor-pointer leading-none"
        >
          <ChevronUp
            className={`w-2.5 h-2.5 -mb-0.5 transition-colors ${
              isFieldActive && belumSortOrder === 'asc'
                ? 'text-[#F58220] font-extrabold stroke-[3]'
                : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
            }`}
          />
        </span>
        <span
          role="button"
          tabIndex={0}
          title="Urutkan Turun (Z-A / Besar-Kecil)"
          onClick={(e) => {
            e.stopPropagation();
            handleBelumSort(field, 'desc');
          }}
          className="p-0 cursor-pointer leading-none"
        >
          <ChevronDown
            className={`w-2.5 h-2.5 transition-colors ${
              isFieldActive && belumSortOrder === 'desc'
                ? 'text-[#F58220] font-extrabold stroke-[3]'
                : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
            }`}
          />
        </span>
      </span>
    );
  };

  // Kumpulan seluruh nama lokasi yang tersedia untuk auto-suggest
  const allAvailableLocations = useMemo(() => {
    if (masterLocationsList.length > 0) {
      return masterLocationsList;
    }
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      if (item.lokasi && typeof item.lokasi === 'string') set.add(item.lokasi.trim());
    }
    for (const item of listLokasiBelumOrder) {
      if (item.lokasi && typeof item.lokasi === 'string') set.add(item.lokasi.trim());
    }
    return Array.from(set).sort();
  }, [masterLocationsList, listLokasiOrder, listLokasiBelumOrder]);

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.toUpperCase().trim();
    if (!q) {
      return allAvailableLocations.filter((loc) => !selectedSearchLocations.includes(loc)).slice(0, 30);
    }
    return allAvailableLocations
      .filter((loc) => loc.toUpperCase().includes(q) && !selectedSearchLocations.includes(loc))
      .slice(0, 30);
  }, [allAvailableLocations, searchQuery, selectedSearchLocations]);

  // Kumpulan tahun yang tersedia secara dinamis dari data List Lokasi Order
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      if (item.tahun && typeof item.tahun === 'string') {
        set.add(item.tahun.trim());
      } else if (item.tanggalOrder && item.tanggalOrder !== '-') {
        set.add(item.tanggalOrder.slice(0, 4));
      }
    }
    if (set.size === 0) set.add('2026');
    return Array.from(set).sort().reverse();
  }, [listLokasiOrder]);

  // Kumpulan Status Tanaman yang tersedia secara dinamis (NSBK, NSFC, FC, ST, dll)
  const availableStatusTanamanOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      if (item.status && item.status !== '-') {
        set.add(item.status.trim().toUpperCase());
      }
    }
    return Array.from(set).sort();
  }, [listLokasiOrder]);

  // Kumpulan Tanggal Order yang tersedia secara dinamis
  const availableTanggalOrderOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      if (item.tanggalOrder && item.tanggalOrder !== '-') {
        set.add(item.tanggalOrder.trim());
      }
    }
    return Array.from(set).sort();
  }, [listLokasiOrder]);

  // Kumpulan Akt. BK yang tersedia secara dinamis
  const availableAktBkOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      if (item.aktBk && item.aktBk !== '-') {
        set.add(item.aktBk.trim());
      }
    }
    return Array.from(set).sort();
  }, [listLokasiOrder]);

  // Kumpulan DSM BK yang tersedia secara dinamis (Dide-duplikasi & Huruf Standar Kapital)
  const availableDsmBkOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      const val = String(item.dsmBk || '').trim().toUpperCase();
      if (val && val !== '-') {
        set.add(val);
      }
    }
    return Array.from(set).sort();
  }, [listLokasiOrder]);

  // Kumpulan DSM ST yang tersedia secara dinamis (Dide-duplikasi & Huruf Standar Kapital)
  const availableDsmStOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of listLokasiOrder) {
      const val = String(item.dsmSt || '').trim().toUpperCase();
      if (val && val !== '-') {
        set.add(val);
      }
    }
    return Array.from(set).sort();
  }, [listLokasiOrder]);

  // Grafik Donat Luas FC Open (Ha) Berdasarkan Kelompok Umur Bulan:
  // Menampilkan total luas lahan dengan status tanaman FC yang status per diameternya masih Open (termasuk status '-' non-close).
  // Reaktif mengikuti pilihan diameter dan tahun.
  const donutFcOpenData = useMemo(() => {
    const umurLuasMap: Record<number, number> = {};
    let totalLuasOpenFc = 0;

    const checkIsOpen = (diaObj: any) => {
      if (!diaObj) return false;
      const s = String(diaObj.status || '').toLowerCase().trim();
      return s === 'open' || s === '-' || (s !== 'close' && s !== 'cek');
    };

    for (const item of listLokasiOrder) {
      if (String(item.statusAll || '').toLowerCase() === 'close') continue;

      const itemYr = String(item.tahun || '').trim() || (item.tanggalOrder && item.tanggalOrder !== '-' ? (item.tanggalOrder.match(/(\d{4})/)?.[1] || '2026') : '2026');
      if (selectedYears.length > 0 && !selectedYears.includes(itemYr)) continue;

      const st = String(item.status || '').trim().toUpperCase();
      if (!st.includes('FC')) continue;

      let isOpenDiameter = false;
      if (selectedDiameterFilter === 'ALL') {
        const d40Open = checkIsOpen(item.d40);
        const d60Open = checkIsOpen(item.d60) && ((item.d60?.order || 0) > 0 || (item.d60?.drop || 0) > 0);
        const d80Open = checkIsOpen(item.d80) && ((item.d80?.order || 0) > 0 || (item.d80?.drop || 0) > 0);
        const d100Open = checkIsOpen(item.d100) && ((item.d100?.order || 0) > 0 || (item.d100?.drop || 0) > 0);
        isOpenDiameter = d40Open || d60Open || d80Open || d100Open;
      } else {
        const diaKey = `d${selectedDiameterFilter}`;
        const diaObj = item[diaKey];
        if (String(selectedDiameterFilter) === '40') {
          isOpenDiameter = checkIsOpen(diaObj);
        } else {
          isOpenDiameter = checkIsOpen(diaObj) && ((diaObj?.order || 0) > 0 || (diaObj?.drop || 0) > 0);
        }
      }

      if (isOpenDiameter) {
        const luas = Number(item.luas ?? 0);
        totalLuasOpenFc += luas;
        const u = Number(item.umurBulan ?? 0);
        umurLuasMap[u] = (umurLuasMap[u] || 0) + luas;
      }
    }

    const COLORS = isDark
      ? [
          '#10B981', '#009EE2', '#F58220', '#8B5CF6', '#EC4899',
          '#06B6D4', '#EAB308', '#6366F1', '#14B8A6', '#F43F5E',
        ]
      : [
          '#059669', '#0284C7', '#EA580C', '#7C3AED', '#DB2777',
          '#0891B2', '#CA8A04', '#4F46E5', '#0D9488', '#E11D48',
        ];

    const chartData = Object.entries(umurLuasMap)
      .map(([uStr, luas], idx) => {
        const uNum = Number(uStr);
        const persentase = totalLuasOpenFc > 0 ? (luas / totalLuasOpenFc) * 100 : 0;
        return {
          umurBulan: uNum,
          name: `${uNum} Bln`,
          label: `Umur ${uNum} Bln`,
          luas: Number(luas.toFixed(2)),
          persentase: Number(persentase.toFixed(2)),
          color: COLORS[idx % COLORS.length],
        };
      })
      .filter((d) => d.luas > 0)
      .sort((a, b) => a.umurBulan - b.umurBulan);

    return {
      totalLuas: Number(totalLuasOpenFc.toFixed(2)),
      chartData,
    };
  }, [listLokasiOrder, selectedYears, selectedDiameterFilter]);

  // Helper ekstrak angka terdepan dari string Akt. BK (misal "24. Selesai Tanam" -> 24)
  const getAktBkNum = (str: string | null | undefined): number => {
    if (!str) return -1;
    const m = String(str).match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : -1;
  };

  // Filter client-side untuk pencarian cepat & multi-tier sorting
  const filteredOrderList = useMemo(() => {
    let list = listLokasiOrder;
    const hasSearchLocations = selectedSearchLocations.length > 0;
    const q = searchQuery.toUpperCase().trim();

    // Filter berdasarkan wilayah yang dipilih
    if (selectedWilayah.length > 0) {
      list = list.filter((item: any) => {
        const itemWil = String(item.wilayah || '').trim().toUpperCase();
        return selectedWilayah.some((w) => itemWil.includes(w.toUpperCase()));
      });
    }

    // Filter berdasarkan pilihan tahun di header atas (2025 / 2026 / 2027)
    if (selectedYears.length > 0) {
      list = list.filter((item: any) => {
        const itemYr = String(
          item.tahun || (item.tanggalOrder && item.tanggalOrder !== '-' ? (item.tanggalOrder.match(/(\d{4})/)?.[1] || '2026') : '2026')
        );
        return selectedYears.includes(itemYr);
      });
    }

    // Filter berdasarkan prioritas yang dipilih
    if (selectedPrioritas.length > 0) {
      list = list.filter((item: any) => {
        const itemPrio = String(item.prioritas || '').trim();
        return selectedPrioritas.includes(itemPrio);
      });
    }

    // Filter berdasarkan status Open / Close (HANYA berfokus pada statusAll)
    if (selectedStatusOpenClose.length > 0) {
      list = list.filter((item: any) => {
        const sAll = String(item.statusAll || 'Open').trim().toLowerCase();
        const isLocClosed = sAll === 'close';
        const isLocOpen = sAll === 'open' || !isLocClosed;

        const matchOpen = selectedStatusOpenClose.some((sel) => sel.toLowerCase() === 'open') && isLocOpen;
        const matchClose = selectedStatusOpenClose.some((sel) => sel.toLowerCase() === 'close') && isLocClosed;
        return matchOpen || matchClose;
      });
    }

    // Filter baru: Status Diameter (Open, Cek, Close) berfokus pada status per diameter
    if (selectedStatusDiameter) {
      const targetStatus = selectedStatusDiameter.trim().toLowerCase();
      list = list.filter((item: any) => {
        if (targetStatus === 'open' && String(item.statusAll || '').toLowerCase() === 'close') {
          return false;
        }

        const checkDiaStatus = (diaObj: any) => {
          if (!diaObj) return false;
          const s = String(diaObj.status || '').toLowerCase().trim();
          if (targetStatus === 'open') {
            return s === 'open' || s === '-' || (s !== 'close' && s !== 'cek');
          } else if (targetStatus === 'close') {
            return s === 'close';
          } else if (targetStatus === 'cek') {
            return s === 'cek';
          }
          return s === targetStatus;
        };

        if (selectedDiameterFilter === 'ALL') {
          return (
            checkDiaStatus(item.d40) ||
            checkDiaStatus(item.d60) ||
            checkDiaStatus(item.d80) ||
            checkDiaStatus(item.d100)
          );
        } else {
          const diaKey = `d${selectedDiameterFilter}`;
          return checkDiaStatus(item[diaKey]);
        }
      });
    }

    // Filter berdasarkan status tanaman yang dipilih (NSBK, NSFC, FC, ST, dll)
    if (selectedStatusTanaman.length > 0) {
      list = list.filter((item: any) => {
        const itemStatus = String(item.status || '').trim().toUpperCase();
        return selectedStatusTanaman.some((st) => itemStatus.includes(st.toUpperCase()));
      });
    }

    // Filter baru: Tanggal Order Month Range (Januari 2026 – Mei 2026)
    if (orderMonthRange) {
      list = list.filter((item: any) => {
        if (!item.tanggalOrder || item.tanggalOrder === '-') return false;
        try {
          let y: number, m: number;
          if (/^\d{2}-\d{2}-\d{4}$/.test(item.tanggalOrder)) {
            const parts = item.tanggalOrder.split('-');
            y = parseInt(parts[2], 10);
            m = parseInt(parts[1], 10) - 1;
          } else {
            const d = new Date(item.tanggalOrder);
            if (isNaN(d.getTime())) return false;
            y = d.getFullYear();
            m = d.getMonth();
          }
          if (y !== orderMonthRange.year) return false;
          const minM = Math.min(orderMonthRange.startMonth, orderMonthRange.endMonth);
          const maxM = Math.max(orderMonthRange.startMonth, orderMonthRange.endMonth);
          return m >= minM && m <= maxM;
        } catch {
          return false;
        }
      });
    } else if (selectedTanggalOrder.length > 0) {
      // Fallback filter tanggal individual
      list = list.filter((item: any) => {
        const itemDate = String(item.tanggalOrder || '').trim();
        return selectedTanggalOrder.includes(itemDate);
      });
    }

    // Filter baru: Akt. BK
    if (selectedAktBk.length > 0) {
      list = list.filter((item: any) => {
        const a = String(item.aktBk || '').trim();
        return selectedAktBk.includes(a);
      });
    }

    // Filter baru: DSM BK (case-insensitive)
    if (selectedDsmBk.length > 0) {
      const selBkUpper = selectedDsmBk.map((s) => s.trim().toUpperCase());
      list = list.filter((item: any) => {
        const d = String(item.dsmBk || '').trim().toUpperCase();
        return selBkUpper.includes(d);
      });
    }

    // Filter baru: DSM ST (case-insensitive)
    if (selectedDsmSt.length > 0) {
      const selStUpper = selectedDsmSt.map((s) => s.trim().toUpperCase());
      list = list.filter((item: any) => {
        const d = String(item.dsmSt || '').trim().toUpperCase();
        return selStUpper.includes(d);
      });
    }

    if (hasSearchLocations || q) {
      list = list.filter((item: any) => {
        const itemLok = (item.lokasi || '').toUpperCase();
        const itemWil = (item.wilayah || '').toUpperCase();

        const matchSelected = hasSearchLocations
          ? selectedSearchLocations.some(
              (sel) => itemLok.includes(sel.toUpperCase()) || itemWil.includes(sel.toUpperCase())
            )
          : false;

        const matchQuery = q ? (itemLok.includes(q) || itemWil.includes(q)) : false;

        if (hasSearchLocations && q) {
          return matchSelected || matchQuery;
        }
        return hasSearchLocations ? matchSelected : matchQuery;
      });
    }

    const activeColFilters = Object.entries(diameterColumnFilters).filter(
      ([, vals]) => Array.isArray(vals) && vals.length > 0
    );
    if (activeColFilters.length > 0) {
      list = list.filter((item: any) =>
        activeColFilters.every(([colField, allowed]) =>
          allowed.includes(getDiameterCellFilterValue(item, colField))
        )
      );
    }

    const prioOrder: Record<string, number> = { '1': 1, '2': 2, '3': 3, '4': 4, '-': 5, '': 6 };

    const sorted = [...list].sort((a: any, b: any) => {
      // Sort kolom kustom jika user mengklik header spesifik
      if (sortBy === 'prioritas') {
        const pA = prioOrder[a.prioritas] ?? 99;
        const pB = prioOrder[b.prioritas] ?? 99;
        if (pA !== pB) return sortOrder === 'asc' ? pA - pB : pB - pA;
      } else if (sortBy === 'status') {
        const sA = a.status || '';
        const sB = b.status || '';
        const cmp = sA.localeCompare(sB);
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'aktBk') {
        const numAktA = getAktBkNum(a.aktBk);
        const numAktB = getAktBkNum(b.aktBk);
        if (numAktA !== numAktB) return sortOrder === 'asc' ? numAktA - numAktB : numAktB - numAktA;
        const aA = a.aktBk || '';
        const aB = b.aktBk || '';
        const cmp = aA.localeCompare(aB);
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'dsmBk') {
        const dBkA = a.dsmBk || '';
        const dBkB = b.dsmBk || '';
        const cmp = dBkA.localeCompare(dBkB);
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'dsmSt') {
        const dStA = a.dsmSt || '';
        const dStB = b.dsmSt || '';
        const cmp = dStA.localeCompare(dStB);
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'tanggalOrder') {
        const toSortKey = (val: string | null | undefined): string => {
          if (!val || val === '-') return sortOrder === 'asc' ? '99999999' : '00000000';
          if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
            const [d, m, y] = val.split('-');
            return `${y}${m}${d}`;
          }
          if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
            return val.replace(/-/g, '');
          }
          const dt = new Date(val);
          return isNaN(dt.getTime()) ? val : dt.toISOString().slice(0, 10).replace(/-/g, '');
        };
        const tA = toSortKey(a.tanggalOrder);
        const tB = toSortKey(b.tanggalOrder);
        const cmp = tA.localeCompare(tB);
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'lokasi') {
        const cmp = a.lokasi.localeCompare(b.lokasi);
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'wilayah') {
        const cmp = (a.wilayah || '').localeCompare(b.wilayah || '');
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'luas') {
        const lA = Number(a.luasNetto ?? a.luas ?? 0);
        const lB = Number(b.luasNetto ?? b.luas ?? 0);
        if (lA !== lB) return sortOrder === 'asc' ? lA - lB : lB - lA;
      } else if (sortBy === 'umurBulan') {
        const uA = Number(a.umurBulan ?? 0);
        const uB = Number(b.umurBulan ?? 0);
        if (uA !== uB) return sortOrder === 'asc' ? uA - uB : uB - uA;
      } else if (sortBy === 'statusAll') {
        const cmp = (a.statusAll || '').localeCompare(b.statusAll || '');
        if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
      } else if (sortBy === 'ratioPerHa') {
        const rA = Number(a.ratioPerHa ?? 0);
        const rB = Number(b.ratioPerHa ?? 0);
        if (rA !== rB) return sortOrder === 'asc' ? rA - rB : rB - rA;
      } else if (
        sortBy.startsWith('d40_') ||
        sortBy.startsWith('d60_') ||
        sortBy.startsWith('d80_') ||
        sortBy.startsWith('d100_')
      ) {
        const parts = sortBy.split('_');
        const diaKey = parts[0];
        const col = parts.slice(1).join('_');
        const objA = a[diaKey] || {};
        const objB = b[diaKey] || {};

        if (col === 'order') {
          const vA = Number(objA.order ?? 0);
          const vB = Number(objB.order ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'drop') {
          const vA = Number(objA.drop ?? 0);
          const vB = Number(objB.drop ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'pindah') {
          const vA = Number(objA.pindah ?? 0);
          const vB = Number(objB.pindah ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'tglDrop') {
          const toDateKey = (val: string | null | undefined): string => {
            if (!val || val === '-') return sortOrder === 'asc' ? '99999999' : '00000000';
            if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
              const [d, m, y] = val.split('-');
              return `${y}${m}${d}`;
            }
            if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
              return val.replace(/-/g, '');
            }
            const dt = new Date(val);
            return isNaN(dt.getTime()) ? val : dt.toISOString().slice(0, 10).replace(/-/g, '');
          };
          const vA = toDateKey(objA.tglTerakhirDrop);
          const vB = toDateKey(objB.tglTerakhirDrop);
          const cmp = vA.localeCompare(vB);
          if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
        } else if (col === 'sisa') {
          const vA = Number(objA.sisaKebutuhan ?? 0);
          const vB = Number(objB.sisaKebutuhan ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'pctDtg') {
          const vA = Number(objA.pctKedatangan ?? 0);
          const vB = Number(objB.pctKedatangan ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'pasangManual') {
          const vA = Number(objA.pasangManual ?? 0);
          const vB = Number(objB.pasangManual ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'pasangSap') {
          const vA = Number(objA.pasangSap ?? 0);
          const vB = Number(objB.pasangSap ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'saldo') {
          const vA = Number(objA.saldo ?? 0);
          const vB = Number(objB.saldo ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'pctPasang') {
          const vA = Number(objA.pctPasang ?? 0);
          const vB = Number(objB.pctPasang ?? 0);
          if (vA !== vB) return sortOrder === 'asc' ? vA - vB : vB - vA;
        } else if (col === 'status') {
          const vA = objA.status || '';
          const vB = objB.status || '';
          const cmp = vA.localeCompare(vB);
          if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
        }
      }

      // Default Locked Multi-Tier Sort Hierarchy mengikuti konfigurasi Prioritas & Sort dari UI Web
      return compareGorongDefaultQueue(a, b, priorityConfig);
    });

    return sorted;
  }, [
    listLokasiOrder,
    selectedSearchLocations,
    searchQuery,
    sortBy,
    sortOrder,
    priorityConfig,
    selectedYears,
    selectedPrioritas,
    selectedStatusOpenClose,
    selectedStatusDiameter,
    selectedStatusTanaman,
    selectedTanggalOrder,
    orderMonthRange,
    selectedAktBk,
    selectedDsmBk,
    selectedDsmSt,
    selectedWilayah,
    selectedDiameterFilter,
    diameterColumnFilters,
  ]);

  // 5 KPI Cards: Sesuai aturan arsitektur data:
  // Card 1 (Total Order): MasterDataOrderGorongGorong khusus Tahun 2026
  // Card 2 (Total Terpasang): MasterSapGorongGorong qty khusus Tahun 2026
  // Card 3 (Saldo di Lokasi): Status OPEN per Diameter pada SEMUA TAHUN (Tahun 2025 dan 2026)
  // Card 4 (% Kedatangan): Status OPEN per Diameter (Murni Drop Fisik / Order)
  // Card 5 (% Pemasangan): Status OPEN per Diameter (Pasang Max / Drop)
  const kpi = useMemo(() => {
    const hasSearch = searchQuery.trim().length > 0 || selectedSearchLocations.length > 0;
    const hasActiveFilter = hasSearch ||
      selectedWilayah.length > 0 ||
      selectedPrioritas.length > 0 ||
      selectedStatusOpenClose.length > 0 ||
      selectedStatusTanaman.length > 0 ||
      selectedTanggalOrder.length > 0;

    let order = summaryData?.kpi?.orderYearly ?? 0;
    let terpasangSap = summaryData?.kpi?.terpasangYearly ?? 0;
    let saldo = 0;
    let openOrder = 0;
    let openDrop = 0;
    let openPasang = 0;

    const diaKeys = selectedDiameterFilter && selectedDiameterFilter !== 'ALL'
      ? [`d${selectedDiameterFilter}`]
      : ['d40', 'd60', 'd80', 'd100'];

    // 1. Saldo di Lokasi Status OPEN (Tahun aktif atau Semua Tahun: 2025, 2026, 2027)
    for (const item of listLokasiOrder) {
      const itemYear = String(
        item.tahun || (item.tanggalOrder && item.tanggalOrder !== '-' ? (item.tanggalOrder.match(/(\d{4})/)?.[1] || '2026') : '2026')
      );
      const isSupportedAllYear = itemYear === '2025' || itemYear === '2026' || itemYear === '2027' || Number(itemYear) >= 2025;
      const matchesSaldoYear = selectedYears.length > 0 ? selectedYears.includes(itemYear) : isSupportedAllYear;
      if (!matchesSaldoYear) continue;

      const stAll = (item.statusAll || '').trim().toLowerCase();
      if (stAll === 'close') continue;

      for (const k of diaKeys) {
        const d = item[k];
        if (!d) continue;

        const st = (d.status || '-').trim().toLowerCase();
        const isOpen = st === 'open' || st === '-';
        if (!isOpen) continue;

        const drp = Number(d.drop) || 0;
        const psap = Number(d.pasangSap) || 0;
        const pman = Number(d.pasangManual) || 0;
        const pmax = Math.max(pman, psap);
        const sld = Number(d.saldo) !== undefined && Number(d.saldo) !== null && !isNaN(Number(d.saldo))
          ? Number(d.saldo)
          : (drp - pmax);
        saldo += sld;

        if (!hasActiveFilter) {
          openOrder += (Number(d.order) || 0);
          openDrop += drp;
          openPasang += pmax;
        }
      }
    }

    // 2. Jika ada filter wilayah/lokasi aktif, hitung % Kedatangan & % Pemasangan dari filteredOrderList
    if (hasActiveFilter) {
      for (const item of filteredOrderList) {
        for (const k of diaKeys) {
          const d = item[k];
          if (!d) continue;

          const ord = Number(d.order) || 0;
          const drp = Number(d.drop) || 0;
          const psap = Number(d.pasangSap) || 0;
          const pman = Number(d.pasangManual) || 0;

          const st = (d.status || '-').trim().toLowerCase();
          const isOpen = st === 'open' || st === '-';
          if (isOpen) {
            openOrder += ord;
            openDrop += drp;
            openPasang += Math.max(pman, psap); // Terpasang Maksimal
          }
        }
      }
    }

    const pctKedatangan = openOrder > 0 ? (openDrop / openOrder) * 100 : 0;
    const pctPemasangan = openDrop > 0 ? (openPasang / openDrop) * 100 : 0;

    return {
      orderYearly: summaryData?.kpi?.orderYearly ?? order,
      terpasangYearly: summaryData?.kpi?.terpasangYearly ?? terpasangSap,
      saldoCurrent: listLokasiOrder.length > 0 ? saldo : (summaryData?.kpi?.saldoCurrent ?? saldo),
      pctKedatangan: listLokasiOrder.length > 0 ? parseFloat(pctKedatangan.toFixed(1)) : (summaryData?.kpi?.pctKedatangan ?? parseFloat(pctKedatangan.toFixed(1))),
      pctPemasangan: listLokasiOrder.length > 0 ? parseFloat(pctPemasangan.toFixed(1)) : (summaryData?.kpi?.pctPemasangan ?? parseFloat(pctPemasangan.toFixed(1))),
      totalOrderAll: summaryData?.kpi?.totalOrderAll || order,
      totalDropAll: summaryData?.kpi?.totalDropAll || 0,
      totalTerpasangAll: summaryData?.kpi?.totalTerpasangAll || terpasangSap,
    };
  }, [summaryData, listLokasiOrder, filteredOrderList, selectedDiameterFilter, selectedYears, searchQuery, selectedSearchLocations, selectedWilayah, selectedPrioritas, selectedStatusOpenClose, selectedStatusTanaman, selectedTanggalOrder]);

  // Ringkasan per Wilayah: Langsung terhubung dan mengikuti Tabel List Lokasi Order
  const sortedWilayahBreakdown = useMemo(() => {
    const validWilayahList = ['AW01', 'AW02', 'AW03', 'AW04', 'AW05', 'AW06', 'AW07'];
    const map = new Map<string, {
      wilayah: string;
      order: number;
      drop: number;
      pasang: number;
      totalPasang: number;
      saldo: number;
      openOrder: number;
      openDrop: number;
      openPasang: number;
    }>();

    // Inisialisasi hanya 7 wilayah kebun resmi AW01 s/d AW07 (menghilangkan 'Timur' dan '-')
    for (const wil of validWilayahList) {
      map.set(wil, {
        wilayah: wil,
        order: 0,
        drop: 0,
        pasang: 0,
        totalPasang: 0,
        saldo: 0,
        openOrder: 0,
        openDrop: 0,
        openPasang: 0,
      });
    }

    const diaKeys = selectedDiameterFilter && selectedDiameterFilter !== 'ALL'
      ? [`d${selectedDiameterFilter}`]
      : ['d40', 'd60', 'd80', 'd100'];

    for (const item of listLokasiOrder) {
      const itemYear = String(
        item.tahun || (item.tanggalOrder && item.tanggalOrder !== '-' ? (item.tanggalOrder.match(/(\d{4})/)?.[1] || '2026') : '2026')
      );
      const isSupportedAllYear = itemYear === '2025' || itemYear === '2026' || itemYear === '2027' || Number(itemYear) >= 2025;
      const matchesYear = selectedYears.length > 0 ? selectedYears.includes(itemYear) : isSupportedAllYear;
      if (!matchesYear) continue;

      const wil = String(item.wilayah || '').trim().toUpperCase();
      // Hanya petak dengan wilayah resmi AW01 s/d AW07 yang dihitung ke ringkasan wilayah
      if (!map.has(wil)) continue;

      const isFilterClose = selectedStatusOpenClose.includes('Close') && !selectedStatusOpenClose.includes('Open');
      const stAll = (item.statusAll || '').trim().toLowerCase();
      const isPetakClosed = item.isClosedExcel === true || stAll === 'close';

      // Kunci ketat: jika tampilan normal/Open -> abaikan petak yang sudah Close
      // Jika user sengaja memfilter status Close -> hanya hitung petak yang Close
      if (isFilterClose) {
        if (!isPetakClosed) continue;
      } else {
        if (isPetakClosed) continue;
      }

      const entry = map.get(wil)!;
      for (const k of diaKeys) {
        const d = item[k];
        if (!d) continue;

        // Status per masing-masing diameter: default Open ('-' atau 'open'), atau Close saat filter Close aktif
        const st = (d.status || '-').trim().toLowerCase();
        const matchesStatus = isFilterClose ? (st === 'close') : (st === 'open' || st === '-');
        if (!matchesStatus) continue;

        const ord = Number(d.order) || 0;
        const drp = Number(d.drop) || 0;
        const psap = Number(d.pasangSap) || 0;
        const pman = Number(d.pasangManual) || 0;
        const pmax = Math.max(pman, psap);
        const sld = Number(d.saldo) !== undefined && Number(d.saldo) !== null ? Number(d.saldo) : (drp - pmax);

        entry.order += ord;
        entry.drop += drp;
        entry.pasang += pmax; // Nilai Terpasang Maksimal
        entry.totalPasang += pmax; // Nilai Terpasang Maksimal
        entry.saldo += sld;
        entry.openOrder += ord;
        entry.openDrop += drp;
        entry.openPasang += pmax; // Terpasang Maksimal untuk perhitungan % Pasang
      }
    }

    const result = Array.from(map.values()).map((w) => {
      const pctK = w.openOrder > 0 ? (w.openDrop / w.openOrder) * 100 : 0;
      const pctP = w.openDrop > 0 ? (w.openPasang / w.openDrop) * 100 : 0;
      return {
        wilayah: w.wilayah,
        order: w.order,
        drop: w.drop,
        pasang: w.pasang, // Terpasang Max
        totalPasang: w.totalPasang, // Terpasang Max
        saldo: w.saldo,
        pctKedatangan: parseFloat(pctK.toFixed(1)),
        pctPasang: parseFloat(pctP.toFixed(1)),
      };
    });

    // Urutkan dari persentase kedatangan terendah ke tertinggi (garis hijau kedatangan)
    return result.sort((a, b) => {
      if (a.pctKedatangan !== b.pctKedatangan) {
        return a.pctKedatangan - b.pctKedatangan;
      }
      return a.wilayah.localeCompare(b.wilayah);
    });
  }, [listLokasiOrder, selectedDiameterFilter, selectedStatusOpenClose, selectedYears]);

  // Data Grafik Tren Bulanan: Diambil langsung dari summaryData.monthlyData (terhubung langsung dengan tabel MasterDataDropGorongGorong, MasterDataOrderGorongGorong, dan MasterSapGorongGorong)
  const monthlyChartData = useMemo(() => {
    if (summaryData?.monthlyData && summaryData.monthlyData.length === 12) {
      return summaryData.monthlyData;
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return months.map((m, idx) => ({
      month: m,
      monthIndex: idx + 1,
      order: 0,
      drop: 0,
      pasangManual: 0,
      pasangSap: 0,
      totalPasang: 0,
      saldo: 0,
      pctKedatangan: 0,
      pctPasang: 0,
    }));
  }, [summaryData?.monthlyData]);

  const filteredBelumOrderList = useMemo(() => {
    let list = listLokasiBelumOrder;
    const hasSearchLocations = selectedSearchLocations.length > 0;
    const q = searchQuery.toUpperCase().trim();

    // Filter berdasarkan wilayah yang dipilih
    if (selectedWilayah.length > 0) {
      list = list.filter((item: any) => {
        const itemWil = String(item.wilayah || '').trim().toUpperCase();
        return selectedWilayah.some((w) => itemWil.includes(w.toUpperCase()));
      });
    }

    if (hasSearchLocations || q) {
      list = list.filter((item: any) => {
        const itemLok = (item.lokasi || '').toUpperCase();
        const itemWil = (item.wilayah || '').toUpperCase();

        const matchSelected = hasSearchLocations
          ? selectedSearchLocations.some(
              (sel) => itemLok.includes(sel.toUpperCase()) || itemWil.includes(sel.toUpperCase())
            )
          : false;

        const matchQuery = q ? (itemLok.includes(q) || itemWil.includes(q)) : false;

        if (hasSearchLocations && q) {
          return matchSelected || matchQuery;
        }
        return hasSearchLocations ? matchSelected : matchQuery;
      });
    }

    const sorted = [...list].sort((a: any, b: any) => {
      if (belumSortBy === 'wilayah') {
        const cmp = (a.wilayah || '').localeCompare(b.wilayah || '');
        if (cmp !== 0) return belumSortOrder === 'asc' ? cmp : -cmp;
      } else if (belumSortBy === 'lokasi') {
        const cmp = (a.lokasi || '').localeCompare(b.lokasi || '');
        if (cmp !== 0) return belumSortOrder === 'asc' ? cmp : -cmp;
      } else if (belumSortBy === 'luasNetto') {
        const lA = Number(a.luasNetto ?? 0);
        const lB = Number(b.luasNetto ?? 0);
        if (lA !== lB) return belumSortOrder === 'asc' ? lA - lB : lB - lA;
      } else if (belumSortBy === 'status') {
        const cmp = (a.status || '').localeCompare(b.status || '');
        if (cmp !== 0) return belumSortOrder === 'asc' ? cmp : -cmp;
      } else if (belumSortBy === 'aktBk') {
        const stepA = typeof a.stepOrder === 'number' ? a.stepOrder : 99;
        const stepB = typeof b.stepOrder === 'number' ? b.stepOrder : 99;
        if (stepA !== stepB) return belumSortOrder === 'asc' ? stepA - stepB : stepB - stepA;
        const cmp = (a.aktBk || '').localeCompare(b.aktBk || '');
        if (cmp !== 0) return belumSortOrder === 'asc' ? cmp : -cmp;
      }

      // Default sorting: Wilayah asc, lalu Lokasi asc
      const wCmp = (a.wilayah || '').localeCompare(b.wilayah || '');
      if (wCmp !== 0) return wCmp;
      return (a.lokasi || '').localeCompare(b.lokasi || '');
    });

    return sorted;
  }, [listLokasiBelumOrder, selectedSearchLocations, searchQuery, belumSortBy, belumSortOrder, selectedWilayah]);

  // Ringkasan untuk 4 Card List Lokasi Belum Order (Wilayah, Lokasi, Luas Ha, Status)
  const belumOrderSummary = useMemo(() => {
    const wilSet = new Set<string>();
    let totalLuas = 0;

    for (const item of filteredBelumOrderList) {
      if (item.wilayah && item.wilayah !== '-') wilSet.add(item.wilayah);
      totalLuas += Number(item.luasNetto || 0);
    }

    return {
      totalWilayah: wilSet.size,
      totalLokasi: filteredBelumOrderList.length,
      totalLuas: totalLuas.toFixed(2),
    };
  }, [filteredBelumOrderList]);

  // Helper badge prioritas (Hanya angka prioritas: 1 - 5, tanpa 'P' dan tanpa '()')
  const renderPriorityBadge = (prio: string) => {
    switch (prio) {
      case '1':
        return (
          <span
            title="Prioritas 1: Rotary FH2 / Ridger / Jalan & Saluran s/d Selesai Tanam, FC, ST (Drop <= 50%)"
            className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shadow-2xs"
          >
            1
          </span>
        );
      case '2':
        return (
          <span
            title="Prioritas 2: MB 5 BTR s/d Finishing Rotary / Rotary FH1 (Drop <= 50%)"
            className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-black bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-2xs"
          >
            2
          </span>
        );
      case '3':
        return (
          <span
            title="Prioritas 3: MB 5 BTR s/d Finishing Rotary / Rotary FH1 (Drop > 50%)"
            className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-black bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border border-yellow-500/30 shadow-2xs"
          >
            3
          </span>
        );
      case '4':
        return (
          <span
            title="Prioritas 4: Rotary FH2 / Ridger / Jalan & Saluran s/d Selesai Tanam, FC, ST (Drop > 50%)"
            className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 shadow-2xs"
          >
            4
          </span>
        );
      case '':
      case '-':
        return <span className="text-slate-400 dark:text-slate-600 font-medium">-</span>;
      default:
        return <span className="text-slate-500 font-bold">{prio}</span>;
    }
  };

  // Handler update status diameter interaktif (Open / Cek / Close)
  const handleUpdateDiameterStatus = async (lokasi: string, diameter: number, newStatus: string) => {
    if (!canEditOpenCloseStatus) return;
    const normalized = (newStatus === 'Open' || newStatus === '-') ? '-' : newStatus;
    const diaKey = `d${diameter}`;

    // 1. Optimistic update local state in monitoringData
    setMonitoringData((prev: any) => {
      if (!prev || !prev.listLokasiOrder) return prev;
      const updatedList = prev.listLokasiOrder.map((item: any) => {
        if (item.lokasi === lokasi) {
          const updatedDia = { ...(item[diaKey] || {}), status: normalized };
          return { ...item, [diaKey]: updatedDia };
        }
        return item;
      });
      return { ...prev, listLokasiOrder: updatedList };
    });

    // 2. Kirim update ke backend database permanen
    try {
      const res = await fetch('/api/gorong-gorong/monitoring', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': user?.role || '',
          'x-user-username': user?.email || '',
        },
        body: JSON.stringify({ lokasi, diameter, status: normalized }),
      });
      const data = await res.json();
      if (!data.success) {
        console.error('Failed to update diameter status:', data.message);
      }
    } catch (err) {
      console.error('Error updating diameter status:', err);
    }
  };

  // Export Excel (.xlsx) dengan header biru muda, rapi, dan filter aktif
  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams();
      params.set('tab', activeTableTab);
      if (selectedWilayah.length > 0) params.set('wilayah', selectedWilayah.join(','));
      if (selectedStatusOpenClose.length > 0) params.set('status', selectedStatusOpenClose.join(','));
      if (selectedStatusTanaman.length > 0) params.set('statusTanaman', selectedStatusTanaman.join(','));
      if (selectedPrioritas.length > 0) params.set('prioritas', selectedPrioritas.join(','));
      if (selectedDiameterFilter && selectedDiameterFilter !== 'ALL') params.set('diameter', String(selectedDiameterFilter));
      
      const allSearch = [...selectedSearchLocations, ...(searchQuery.trim() ? [searchQuery.trim()] : [])].join(',');
      if (allSearch) params.set('search', allSearch);

      const res = await fetch(`/api/gorong-gorong/export?${params.toString()}`);
      if (!res.ok) throw new Error('Gagal mengunduh berkas Excel');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = activeTableTab === 'order'
        ? `Monitoring_Gorong_Gorong_List_Order_${dateStr}.xlsx`
        : `Monitoring_Gorong_Gorong_Belum_Order_${dateStr}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Error exporting Excel:', err);
      alert(err.message || 'Gagal mengekspor file Excel');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full max-w-full overflow-x-clip animate-in fade-in duration-300 pb-28 sm:pb-12">
      {/* 1. HEADER SECTION & FILTER BAR */}
      <div className="relative z-30 flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00873D] shadow-[0_0_8px_#00873D] shrink-0" />
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight break-words">
              Monitoring Saldo &amp; Kebutuhan Gorong-Gorong PG1
            </h2>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium leading-relaxed break-words">
            Pemantauan real-time rekapitulasi order, kedatangan (drop), realisasi pasang (manual &amp; SAP), serta saldo fisik di lapangan per lokasi.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center flex-wrap gap-2 shrink-0 py-0.5">
          {/* Tombol Page Diameter (Semua Diameter, Ø40, Ø60, Ø80, Ø100) */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs shrink-0">
            <button
              type="button"
              onClick={() => setSelectedDiameterFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedDiameterFilter === 'ALL'
                  ? 'bg-[#00873D] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Semua
            </button>
            {[40, 60, 80, 100].map((dia) => (
              <button
                key={dia}
                type="button"
                onClick={() => setSelectedDiameterFilter(dia)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedDiameterFilter === dia
                    ? 'bg-[#00873D] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Ø{dia}
              </button>
            ))}
          </div>

          {/* Tombol Filter Tahun (Semua Tahun, 2025, 2026, 2027) */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs shrink-0">
            <button
              type="button"
              onClick={() => setSelectedYears([])}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedYears.length === 0
                  ? 'bg-[#00873D] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Semua Tahun
            </button>
            {['2025', '2026', '2027'].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYears([yr])}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedYears.length === 1 && selectedYears[0] === yr
                    ? 'bg-[#00873D] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {/* Filter Wilayah (Multi-select popup) */}
          <div className={`relative wilayah-filter-container shrink-0 ${isWilayahDropdownOpen ? 'z-50' : 'z-20'}`}>
            <button
              type="button"
              onClick={() => {
                setIsWilayahDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsTanggalOrderDropdownOpen(false);
                setIsPrioritasDropdownOpen(false);
              }}
              title={selectedWilayah.length === 0 ? 'Semua Wilayah' : selectedWilayah[0]}
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors shadow-2xs whitespace-nowrap"
            >
              <span className="truncate max-w-[120px]">
                {selectedWilayah.length === 0 ? 'Semua Wilayah' : selectedWilayah[0]}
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
                    setIsWilayahDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedWilayah.length === 0 ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua Wilayah</span>
                  {selectedWilayah.length === 0 && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                </button>
                {['AW01', 'AW02', 'AW03', 'AW04', 'AW05', 'AW06', 'AW07'].map((w) => {
                  const isSelected = selectedWilayah.includes(w);
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setSelectedWilayah((prev) => (prev.includes(w) ? [] : [w]));
                        setIsWilayahDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        isSelected ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{w}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Action Button: Export Excel */}
          <div className="inline-flex items-center gap-2 shrink-0 flex-nowrap">
            <button
              onClick={handleExportExcel}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00873D] hover:bg-[#006e31] text-white text-xs font-bold transition-all shadow-xs hover:shadow-sm cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
              title="Export data tabel ke file Excel (.xlsx) dengan format rapi dan filter aktif"
            >
              <Download className={`w-3.5 h-3.5 ${isExporting ? 'animate-bounce' : ''}`} />
              <span>{isExporting ? 'Mengekspor...' : 'Export Excel'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. BARIS 5 KARTU KPI SUMMARIZED (YEARLY & CURRENT) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 w-full">
        {/* Card 1: Jumlah Order (Yearly) */}
        <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 shadow-xs backdrop-blur-sm group hover:border-emerald-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
              Total Order
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpi.orderYearly.toLocaleString('id-ID')}
              <span className="text-xs font-semibold text-slate-500 ml-1.5">pcs</span>
            </div>
            <p className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />{' '}
              {selectedYears.length === 1 ? `Transaksi Tahun ${selectedYears[0]}` : 'Transaksi Semua Tahun'}
            </p>
          </div>
        </div>

        {/* Card 2: Jumlah Terpasang (Yearly) */}
        <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-blue-500/10 via-blue-500/5 to-transparent border border-blue-500/20 shadow-xs backdrop-blur-sm group hover:border-blue-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
              Total Terpasang
            </span>
            <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpi.terpasangYearly.toLocaleString('id-ID')}
              <span className="text-xs font-semibold text-slate-500 ml-1.5">pcs</span>
            </div>
            <p className="text-[10.5px] text-blue-600 dark:text-blue-400 font-medium mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />{' '}
              {selectedYears.length === 1 ? `Realisasi Tahun ${selectedYears[0]}` : 'Realisasi Semua Tahun'}
            </p>
          </div>
        </div>

        {/* Card 3: Saldo di Lokasi (Current) */}
        <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 shadow-xs backdrop-blur-sm group hover:border-amber-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
              Saldo di Lokasi
            </span>
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpi.saldoCurrent.toLocaleString('id-ID')}
              <span className="text-xs font-semibold text-slate-500 ml-1.5">pcs</span>
            </div>
            <p className="text-[10.5px] text-amber-600 dark:text-amber-400 font-medium mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Status Open di semua tahun
            </p>
          </div>
        </div>

        {/* Card 4: % Kedatangan */}
        <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-purple-500/10 via-purple-500/5 to-transparent border border-purple-500/20 shadow-xs backdrop-blur-sm group hover:border-purple-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-purple-800 dark:text-purple-300 uppercase tracking-wider">
              % Kedatangan
            </span>
            <div className="p-2 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpi.pctKedatangan}%
            </div>
            <p className="text-[10.5px] text-purple-600 dark:text-purple-400 font-medium mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> Rasio Drop vs Order (Status Open)
            </p>
          </div>
        </div>

        {/* Card 5: % Pemasangan */}
        <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-teal-500/10 via-teal-500/5 to-transparent border border-teal-500/20 shadow-xs backdrop-blur-sm group hover:border-teal-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider">
              % Pemasangan
            </span>
            <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpi.pctPemasangan}%
            </div>
            <p className="text-[10.5px] text-teal-600 dark:text-teal-400 font-medium mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" /> Rasio Pasang vs Drop (Status Open)
            </p>
          </div>
        </div>
      </div>

      {/* 3. PANEL GRAFIK KOMPARASI & TREN TERPADU (DONUT FC OPEN, TREN BULANAN/WILAYAH, & LIST WILAYAH) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* PANEL KIRI: Grafik Donat Proporsi Luas FC Open (Ha) Berdasarkan Kelompok Umur Bulan (Ukuran Proporsional Penuh) */}
        <div className="lg:col-span-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 w-full mb-1">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate" title="Distribusi Lokasi FC Proses Pasang">
              Distribusi Lokasi FC Proses Pasang
            </h4>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-2xs shrink-0">
              {selectedDiameterFilter === 'ALL' ? 'Semua Ø' : `Ø${selectedDiameterFilter}`} • {selectedYears.length === 1 ? selectedYears[0] : 'Semua Tahun'}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center flex-1 py-1">
            {donutFcOpenData.chartData.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs font-semibold">
                Tidak ada lahan FC berstatus Open untuk Ø{selectedDiameterFilter} ({selectedYears.length === 1 ? selectedYears[0] : 'Semua Tahun'}).
              </div>
            ) : (
              <div className="w-full flex flex-col items-center justify-center py-2">
                <div className="relative w-[230px] h-[230px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutFcOpenData.chartData}
                        dataKey="luas"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={65}
                        outerRadius={102}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {donutFcOpenData.chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={<CustomDonutTooltip />}
                        wrapperStyle={{ zIndex: 9999, outline: 'none' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                      {donutFcOpenData.totalLuas}
                    </span>
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mt-0.5">
                      Ha Open FC
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* PANEL TENGAH: Grafik Tren Bulanan & Per Wilayah (Chart Utama di Tengah) */}
        <div className="lg:col-span-6 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                {chartViewMode === 'monthly' ? (
                  <>
                    <BarChart3 className="w-4 h-4 text-[#00873D]" />
                    <span>Tren Bulanan: Order vs Kedatangan (Drop) vs Terpasang</span>
                  </>
                ) : (
                  <>
                    <TrendingUp className="w-4 h-4 text-[#009EE2]" />
                    <span>Pemenuhan per Wilayah: AW01 s/d AW07</span>
                  </>
                )}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {chartViewMode === 'monthly'
                  ? 'Pergerakan volume fisik (Order, Drop, Pasang) serta laju % Kedatangan & % Pasang per bulan'
                  : 'Komparasi volume fisik (Order, Drop, Pasang) serta laju % Kedatangan & % Pasang per wilayah kebun'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {/* Tab Switcher: Tren Bulanan vs Per Wilayah (AW01 - AW07) */}
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setChartViewMode('monthly')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    chartViewMode === 'monthly'
                      ? 'bg-[#00873D] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Tren Bulanan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChartViewMode('wilayah')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    chartViewMode === 'wilayah'
                      ? 'bg-[#00873D] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Per Wilayah (AW01 - AW07)</span>
                </button>
              </div>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={(chartViewMode === 'monthly' ? monthlyChartData : sortedWilayahBreakdown) as any[]}
                margin={{ top: 10, right: 15, left: -15, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#334155' : '#cbd5e1'}
                  opacity={isDark ? 0.35 : 0.8}
                />
                <XAxis
                  dataKey={chartViewMode === 'monthly' ? 'month' : 'wilayah'}
                  tick={{ fontSize: 11, fontWeight: 700, fill: isDark ? '#cbd5e1' : '#1e293b' }}
                  axisLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  tickLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fontWeight: 600, fill: isDark ? '#cbd5e1' : '#1e293b' }}
                  axisLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  tickLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  tickFormatter={(val: number) => (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val))}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  unit="%"
                  tick={{ fontSize: 11, fontWeight: 700, fill: isDark ? '#a78bfa' : '#6d28d9' }}
                  stroke={isDark ? '#8B5CF6' : '#6D28D9'}
                  axisLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  tickLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  domain={[0, (dataMax: number) => Math.max(100, Math.ceil(dataMax * 1.15))]}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend
                  content={() => (
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-[11px] font-semibold select-none">
                      {[
                        { key: 'order', label: 'Order', color: isDark ? '#F58220' : '#EA580C', isLine: false },
                        { key: 'drop', label: 'Drop (Kedatangan)', color: isDark ? '#10B981' : '#00873D', isLine: false },
                        {
                          key: 'totalPasang',
                          label: chartViewMode === 'monthly' ? 'Terpasang (SAP)' : 'Terpasang (Max)',
                          color: isDark ? '#009EE2' : '#0284C7',
                          isLine: false,
                        },
                        { key: 'pctKedatangan', label: '% Kedatangan', color: isDark ? '#8B5CF6' : '#6D28D9', isLine: true },
                        { key: 'pctPasang', label: '% Pasang', color: isDark ? '#14B8A6' : '#0F766E', isLine: true },
                      ].map((it) => {
                        const isHidden = !!hiddenSeries[it.key];
                        return (
                          <span
                            key={it.key}
                            onClick={() => toggleSeries(it.key)}
                            className={`inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
                              isHidden
                                ? 'opacity-35 text-slate-400 dark:text-slate-500'
                                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                            title={`Klik untuk ${isHidden ? 'menampilkan' : 'menyembunyikan'} ${it.label}`}
                          >
                            {it.isLine ? (
                              <span
                                className="w-3.5 h-0.5 rounded-full shrink-0"
                                style={{ backgroundColor: isHidden ? '#94a3b8' : it.color }}
                              />
                            ) : (
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: isHidden ? '#94a3b8' : it.color }}
                              />
                            )}
                            <span>{it.label}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                />
                <Bar yAxisId="left" dataKey="order" name="Order" fill={isDark ? '#F58220' : '#EA580C'} radius={[4, 4, 0, 0]} maxBarSize={32} hide={hiddenSeries['order']} />
                <Bar yAxisId="left" dataKey="drop" name="Drop (Kedatangan)" fill={isDark ? '#10B981' : '#00873D'} radius={[4, 4, 0, 0]} maxBarSize={32} hide={hiddenSeries['drop']} />
                <Bar
                  yAxisId="left"
                  dataKey="totalPasang"
                  name={chartViewMode === 'monthly' ? 'Terpasang (SAP)' : 'Terpasang (Max)'}
                  fill={isDark ? '#009EE2' : '#0284C7'}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                  hide={hiddenSeries['totalPasang']}
                />
                <Line
                  yAxisId="right"
                  type="linear"
                  dataKey="pctKedatangan"
                  name="% Kedatangan"
                  stroke={isDark ? '#8B5CF6' : '#6D28D9'}
                  strokeWidth={isDark ? 2.5 : 3}
                  dot={{ r: 4, fill: isDark ? '#8B5CF6' : '#6D28D9', strokeWidth: 1.5, stroke: isDark ? '#0f172a' : '#ffffff' }}
                  activeDot={{ r: 6 }}
                  hide={hiddenSeries['pctKedatangan']}
                />
                <Line
                  yAxisId="right"
                  type="linear"
                  dataKey="pctPasang"
                  name="% Pasang"
                  stroke={isDark ? '#14B8A6' : '#0F766E'}
                  strokeWidth={isDark ? 2.5 : 3}
                  dot={{ r: 4, fill: isDark ? '#14B8A6' : '#0F766E', strokeWidth: 1.5, stroke: isDark ? '#0f172a' : '#ffffff' }}
                  activeDot={{ r: 6 }}
                  hide={hiddenSeries['pctPasang']}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* PANEL KANAN: Card Ringkasan per Wilayah / List Wilayah (AW01 - AW07) */}
        <div className="lg:col-span-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#009EE2]" />
                <span>Ringkasan per Wilayah</span>
              </h3>
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                AW01 s/d AW07
              </span>
            </div>
            <p className="text-[10.5px] text-slate-500 mb-2 leading-tight">
              Persentase kedatangan dan pemasangan per wilayah kebun
            </p>
          </div>

          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1 custom-scrollbar">
            {sortedWilayahBreakdown.map((w: any) => (
              <div
                key={w.wilayah}
                onClick={() => {
                  setSelectedWilayah((prev) => (prev.includes(w.wilayah) ? [] : [w.wilayah]));
                }}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  selectedWilayah.includes(w.wilayah)
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00873D]'
                    : 'bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200/60 dark:border-slate-700/60'
                }`}
                title={`Klik untuk filter tabel ke ${w.wilayah}`}
              >
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-800 dark:text-slate-200 font-extrabold">{w.wilayah}</span>
                    {selectedWilayah.includes(w.wilayah) && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />
                    )}
                  </div>
                  <span className="text-slate-500 font-mono text-[10.5px]">
                    {w.pasang} / {w.drop} pcs
                  </span>
                </div>
                {/* Progress bar ganda: Drop vs Pasang */}
                <div className="space-y-1">
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#00873D] rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, w.pctKedatangan)}%` }}
                      title={`% Kedatangan: ${w.pctKedatangan}%`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>
                      Kedatangan: <b className="text-emerald-600 dark:text-emerald-400">{w.pctKedatangan}%</b>
                    </span>
                    <span>
                      Terpasang: <b className="text-blue-600 dark:text-blue-400">{w.pctPasang}%</b>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3.5 PANEL REALISASI HARI INI: 2 DONUT (30%), GRAFIK BATANG AW01-AW07 (40%), & TABEL TRANSAKSI (30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-4 items-stretch">
        {/* KOLOM KIRI (30% -> col-span-3): 2 GRAFIK DONAT (DROP & PASANG MANUAL HARI INI) */}
        <div className="lg:col-span-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 mb-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              <span>Proporsi Drop & Pasang Hari Ini</span>
            </h4>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
              Hari Ini
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 flex-1 items-center">
            {/* Donut 1: Drop */}
            <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-blue-500/5 border border-blue-500/10 h-full">
              <span className="text-[11px] font-black text-blue-600 dark:text-blue-400 mb-1">
                Drop
              </span>
              <div className="relative w-[110px] h-[110px]">
                {dailyRealisasiData.dropSummary?.total > 0 && (
                  <div
                    className={`absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-200 z-0 ${
                      isHoveringDropDonut ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {dailyRealisasiData.dropSummary.total}
                    </span>
                    <span className="text-[8px] font-bold text-slate-400 uppercase">pcs</span>
                  </div>
                )}
                {dailyRealisasiData.dropSummary?.chartData?.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 text-center font-medium">
                    Belum ada data
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%" className="relative z-10">
                    <PieChart
                      onMouseEnter={() => setIsHoveringDropDonut(true)}
                      onMouseLeave={() => setIsHoveringDropDonut(false)}
                    >
                      <Pie
                        data={dailyRealisasiData.dropSummary.chartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={28}
                        outerRadius={45}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {dailyRealisasiData.dropSummary.chartData.map((entry: any, index: number) => (
                          <Cell key={`drop-cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<DailyDonutTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400 mt-1">
                Total: <span className="font-extrabold text-blue-600 dark:text-blue-400">{dailyRealisasiData.dropSummary?.total || 0} pcs</span>
              </div>
            </div>

            {/* Donut 2: Pasang Manual */}
            <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-emerald-500/5 border border-emerald-500/10 h-full">
              <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 mb-1">
                Pasang Manual
              </span>
              <div className="relative w-[110px] h-[110px]">
                {dailyRealisasiData.pasangSummary?.total > 0 && (
                  <div
                    className={`absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-200 z-0 ${
                      isHoveringPasangDonut ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {dailyRealisasiData.pasangSummary.total}
                    </span>
                    <span className="text-[8px] font-bold text-slate-400 uppercase">pcs</span>
                  </div>
                )}
                {dailyRealisasiData.pasangSummary?.chartData?.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 text-center font-medium">
                    Belum ada data
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%" className="relative z-10">
                    <PieChart
                      onMouseEnter={() => setIsHoveringPasangDonut(true)}
                      onMouseLeave={() => setIsHoveringPasangDonut(false)}
                    >
                      <Pie
                        data={dailyRealisasiData.pasangSummary.chartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={28}
                        outerRadius={45}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {dailyRealisasiData.pasangSummary.chartData.map((entry: any, index: number) => (
                          <Cell key={`pasang-cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<DailyDonutTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400 mt-1">
                Total: <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{dailyRealisasiData.pasangSummary?.total || 0} pcs</span>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM TENGAH (40% -> col-span-4): GRAFIK BATANG REALISASI HARI INI */}
        <div className="lg:col-span-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 mb-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00873D]" />
              <span>Realisasi Hari Ini</span>
            </h4>
            <div className="flex items-center gap-3 text-[10px] font-bold select-none">
              {[
                { key: 'drop', label: 'Drop', color: isDark ? '#3B82F6' : '#2563EB' },
                { key: 'pasangManual', label: 'Pasang Manual', color: isDark ? '#10B981' : '#059669' },
              ].map((it) => {
                const isHidden = !!hiddenDailySeries[it.key];
                return (
                  <span
                    key={it.key}
                    onClick={() => toggleDailySeries(it.key)}
                    className={`inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
                      isHidden
                        ? 'opacity-35 text-slate-400 dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title={`Klik untuk ${isHidden ? 'menampilkan' : 'menyembunyikan'} ${it.label}`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: isHidden ? '#94a3b8' : it.color }}
                    />
                    <span>{it.label}</span>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="w-full h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyRealisasiData.wilayahBarData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#334155' : '#cbd5e1'}
                  opacity={isDark ? 0.25 : 0.8}
                  vertical={false}
                />
                <XAxis
                  dataKey="wilayah"
                  tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#1e293b', fontWeight: 700 }}
                  axisLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  tickLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#1e293b', fontWeight: 600 }}
                  axisLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                  tickLine={{ stroke: isDark ? '#475569' : '#94a3b8' }}
                />
                <Tooltip
                  formatter={(val: any, name: any) => [
                    `${Number(val).toLocaleString('id-ID')} pcs`,
                    name === 'drop' ? 'Drop' : 'Pasang Manual',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: 'bold',
                  }}
                />
                <Bar dataKey="drop" name="drop" fill={isDark ? '#3B82F6' : '#2563EB'} radius={[4, 4, 0, 0]} maxBarSize={18} hide={hiddenDailySeries['drop']} />
                <Bar dataKey="pasangManual" name="pasangManual" fill={isDark ? '#10B981' : '#059669'} radius={[4, 4, 0, 0]} maxBarSize={18} hide={hiddenDailySeries['pasangManual']} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* KOLOM KANAN (30% -> col-span-3): LIST REAL TRANSAKSI GORONG-GORONG HARI INI */}
        <div className="lg:col-span-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 mb-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate" title="List Real Transaksi Gorong-gorong Hari Ini">
              List Real Transaksi Gorong-gorong Hari Ini
            </h4>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
              {dailyRealisasiData.transactions.length} Data
            </span>
          </div>

          <div className="w-full flex-1 h-[180px] max-h-[180px] overflow-y-auto overflow-x-auto scrollbar-thin border border-slate-200/80 dark:border-slate-800 rounded-xl flex flex-col">
            <table className={`w-full text-[10px] border-collapse ${dailyRealisasiData.transactions.length > 0 && dailyRealisasiData.transactions.length <= 4 ? 'h-full flex-1' : ''}`}>
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold sticky top-0 z-10">
                  <th className="py-1 px-1 text-center">No</th>
                  <th className="py-1 px-1 text-center">Jenis</th>
                  <th className="py-1 px-1 text-center">Lokasi</th>
                  <th className="py-1 px-1 text-center">Wilayah</th>
                  <th className="py-1 px-0.5 text-center text-emerald-600">Ø40</th>
                  <th className="py-1 px-0.5 text-center text-blue-600">Ø60</th>
                  <th className="py-1 px-0.5 text-center text-amber-600">Ø80</th>
                  <th className="py-1 px-0.5 text-center text-purple-600">Ø100</th>
                  <th className="py-1 px-1 text-center">Penginput</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dailyRealisasiData.transactions.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                      Belum ada transaksi hari ini
                    </td>
                  </tr>
                ) : (
                  dailyRealisasiData.transactions.map((trx, idx) => (
                    <tr key={`daily-trx-${trx.id || idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-1 px-1 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-1 px-1 text-center font-bold">
                        {(() => {
                          const isDrop = trx.jenisTransaksi === 'DROP';
                          const isPindah = isDrop && Boolean(trx.lokasiAsal && String(trx.lokasiAsal).trim() !== '' && String(trx.lokasiAsal).trim() !== '-');
                          return (
                            <span
                              className={`inline-block px-1 py-0.2 rounded text-[9px] whitespace-nowrap ${
                                isDrop
                                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              }`}
                              title={isPindah ? `Pindah dari ${trx.lokasiAsal} ke ${trx.lokasi}` : undefined}
                            >
                              {isPindah ? 'Drop (Pindah Lokasi)' : isDrop ? 'Drop' : 'Pasang'}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-1 px-1 text-center font-bold text-slate-800 dark:text-slate-200">{trx.lokasi}</td>
                      <td className="py-1 px-1 text-center text-slate-600 dark:text-slate-400">{trx.wilayah || '-'}</td>
                      <td className="py-1 px-0.5 text-center font-mono font-bold text-emerald-600">{trx.qtyD40 || 0}</td>
                      <td className="py-1 px-0.5 text-center font-mono font-bold text-blue-600">{trx.qtyD60 || 0}</td>
                      <td className="py-1 px-0.5 text-center font-mono font-bold text-amber-600">{trx.qtyD80 || 0}</td>
                      <td className="py-1 px-0.5 text-center font-mono font-bold text-purple-600">{trx.qtyD100 || 0}</td>
                      <td className="py-1 px-1 text-center text-slate-600 dark:text-slate-400 truncate max-w-[70px]" title={trx.createdBy || '-'}>
                        {trx.createdBy || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. TAB PEMILIH TABEL DATA & FILTER KONTROL */}
      <div className="relative z-40 flex flex-col gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        {/* Baris 1: Tab Switcher (50%-50% di Mobile) & Multi-Search Box (Full-width di Mobile) */}
        <div className={`relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full pr-0.5 ${isSearchDropdownOpen ? 'z-50' : 'z-20'}`}>
          {/* Tab Button 1 & 2: Grid 2 Kolom Sejajar 50%-50% di Mobile */}
          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center shrink-0">
            {/* Tab Button 1: List Lokasi Order */}
            <button
              type="button"
              onClick={() => setActiveTableTab('order')}
              className={`flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer w-full sm:w-auto ${
                activeTableTab === 'order'
                  ? 'bg-[#00873D] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="truncate">List Lokasi Order</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20 shrink-0">
                {filteredOrderList.length}
              </span>
            </button>

            {/* Tab Button 2: List Lokasi Belum Order */}
            <button
              type="button"
              onClick={() => setActiveTableTab('belum_order')}
              className={`flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer w-full sm:w-auto ${
                activeTableTab === 'belum_order'
                  ? 'bg-[#F58220] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="truncate">List Belum Order</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/20 shrink-0">
                {filteredBelumOrderList.length}
              </span>
            </button>
          </div>

          {/* Multi-Search Box Cepat & Tombol Atur Prioritas & Sort */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            {canManagePriorityConfig && activeTableTab === 'order' && (
              <button
                type="button"
                onClick={() => {
                  setDraftPriorityConfig(JSON.parse(JSON.stringify(priorityConfig)));
                  setActivePriorityTab('1');
                  setPriorityConfigFeedback(null);
                  setIsPriorityModalOpen(true);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-2xs ${
                  priorityConfig.isCustomized
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-[#00873D] dark:text-emerald-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                title="Atur aktivitas, batas drop, dan urutan sort prioritas"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#00873D] dark:text-emerald-400 shrink-0" />
                <span>Atur Prioritas &amp; Sort</span>
              </button>
            )}

            <div className={`relative w-full sm:w-80 multisearch-container ${isSearchDropdownOpen ? 'z-50' : 'z-10'}`}>
            <div
              onClick={() => {
                setIsSearchDropdownOpen(true);
                searchInputRef.current?.focus();
              }}
              className="w-full min-h-[38px] px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-1.5 cursor-text focus-within:ring-2 focus-within:ring-[#00873D] focus-within:border-transparent transition-all shadow-2xs"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              
              {/* Tag chips lokasi yang dipilih */}
              {selectedSearchLocations.map((loc) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-[#00873D] dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-xs font-bold shadow-2xs"
                >
                  <span>{loc}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSearchLocations((prev) => prev.filter((item) => item !== loc));
                    }}
                    className="text-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-200 cursor-pointer p-0.5 transition-colors"
                    title={`Hapus filter ${loc}`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}

              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSearchDropdownOpen(true);
                }}
                onFocus={() => setIsSearchDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    e.preventDefault();
                    const val = searchQuery.trim();
                    if (!selectedSearchLocations.includes(val)) {
                      setSelectedSearchLocations((prev) => [...prev, val]);
                    }
                    setSearchQuery('');
                    setIsSearchDropdownOpen(true);
                  } else if (e.key === 'Backspace' && !searchQuery && selectedSearchLocations.length > 0) {
                    setSelectedSearchLocations((prev) => prev.slice(0, -1));
                  }
                }}
                placeholder="Cari Lokasi"
                className="flex-1 min-w-[100px] bg-transparent text-xs text-slate-800 dark:text-slate-200 outline-none placeholder:text-slate-400 py-1"
              />

              {(selectedSearchLocations.length > 0 || searchQuery) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSearchLocations([]);
                    setSearchQuery('');
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5 shrink-0"
                  title="Hapus semua pencarian"
                >
                  <XCircle className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Dropdown saran autocomplete lokasi */}
            {isSearchDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50">
                <div className="max-h-56 overflow-y-auto py-1.5 divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Saran Lokasi ({searchSuggestions.length})
                  </div>
                  {searchSuggestions.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-400 text-center">
                      Lokasi tidak ditemukan
                    </div>
                  ) : (
                    searchSuggestions.map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => {
                          if (!selectedSearchLocations.includes(loc)) {
                            setSelectedSearchLocations((prev) => [...prev, loc]);
                          }
                          setSearchQuery('');
                          setIsSearchDropdownOpen(false);
                          setTimeout(() => searchInputRef.current?.focus(), 50);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 hover:text-[#00873D] transition-colors flex items-center justify-between"
                      >
                        <span>{loc}</span>
                        <Plus className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        </div>

        {/* Baris 2: Kotak-kotak Filter Rapi Sejajar Simetris (Grid 2 Kolom di Mobile, Flex Wrap di Desktop) */}
        <div className="relative z-30 grid grid-cols-2 gap-2 w-full sm:flex sm:flex-wrap sm:items-center">
          {/* 1. Filter Status All (Hanya fokus pada statusAll: Open atau Close) */}
          <div className={`relative w-full sm:w-auto status-openclose-filter-container ${isStatusOpenCloseDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsStatusOpenCloseDropdownOpen((prev) => !prev);
                setIsStatusDiameterDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsTanggalOrderDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className="w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[110px]"
            >
              <span className="truncate max-w-[100px] sm:max-w-none">
                {selectedStatusOpenClose.length === 0
                  ? 'Status All'
                  : selectedStatusOpenClose[0]}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isStatusOpenCloseDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isStatusOpenCloseDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-36 max-w-[calc(100vw-2rem)] py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatusOpenClose([]);
                    setIsStatusOpenCloseDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between whitespace-nowrap gap-2 ${
                    selectedStatusOpenClose.length === 0
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="whitespace-nowrap">Semua Status All</span>
                  {selectedStatusOpenClose.length === 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D] shrink-0" />}
                </button>
                {['Open', 'Close'].map((st) => {
                  const isSelected = selectedStatusOpenClose.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setSelectedStatusOpenClose((prev) => (prev.includes(st) ? [] : [st]));
                        setIsStatusOpenCloseDropdownOpen(false);
                      }}
                      className={`w-full px-3.5 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        isSelected
                          ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{st}</span>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Filter Status Diameter (Open, Cek, Close) */}
          <div className={`relative w-full sm:w-auto status-diameter-filter-container ${isStatusDiameterDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsStatusDiameterDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsTanggalOrderDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className={`w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[125px] ${
                selectedStatusDiameter
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00873D] text-[#00873D] font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <span className="truncate max-w-[100px] sm:max-w-none">{selectedStatusDiameter ? `Status Ø: ${selectedStatusDiameter}` : 'Status Diameter'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isStatusDiameterDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isStatusDiameterDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-44 max-w-[calc(100vw-2rem)] py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatusDiameter('');
                    setIsStatusDiameterDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    !selectedStatusDiameter
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua Status Ø</span>
                  {!selectedStatusDiameter && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                </button>
                {['Open', 'Cek', 'Close'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStatusDiameter(selectedStatusDiameter === st ? '' : st);
                      setIsStatusDiameterDropdownOpen(false);
                    }}
                    className={`w-full px-3.5 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                      selectedStatusDiameter === st
                        ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{st}</span>
                    {selectedStatusDiameter === st && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3. Filter Status Tanaman (NSBK, NSFC, FC, ST, dll) */}
          <div className={`relative w-full sm:w-auto status-tanaman-filter-container ${isStatusTanamanDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsStatusTanamanDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusDiameterDropdownOpen(false);
                setIsTanggalOrderDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className="w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[150px]"
            >
              <span className="truncate max-w-[100px] sm:max-w-none">
                {selectedStatusTanaman.length === 0
                  ? 'Status Tanaman'
                  : selectedStatusTanaman[0]}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isStatusTanamanDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isStatusTanamanDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-60 max-w-[calc(100vw-2rem)] max-h-60 overflow-y-auto py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatusTanaman([]);
                    setIsStatusTanamanDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between whitespace-nowrap gap-2 ${
                    selectedStatusTanaman.length === 0
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="whitespace-nowrap">Semua Status Tanaman</span>
                  {selectedStatusTanaman.length === 0 && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                </button>
                {availableStatusTanamanOptions.map((st) => {
                  const isSelected = selectedStatusTanaman.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setSelectedStatusTanaman((prev) => (prev.includes(st) ? [] : [st]));
                        setIsStatusTanamanDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        isSelected
                          ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{st}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Filter Tanggal Order: Month Range Picker */}
          <div className={`relative w-full sm:w-auto monthpicker-container ${isMonthPickerOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsMonthPickerOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusDiameterDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className={`w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[160px] ${
                orderMonthRange
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00873D] text-[#00873D] font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate max-w-[85px] sm:max-w-none">
                  {orderMonthRange
                    ? `${MONTH_NAMES_SHORT[orderMonthRange.startMonth]} – ${MONTH_NAMES_SHORT[orderMonthRange.endMonth]} ${orderMonthRange.year}`
                    : 'Rentang Bulan'}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isMonthPickerOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isMonthPickerOpen && (
              <div className="absolute left-0 sm:left-auto right-0 sm:right-auto top-full mt-1.5 w-72 max-w-[calc(100vw-2rem)] p-3.5 rounded-2xl bg-[#1e2330] text-white border border-slate-700/80 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-100">
                {/* Header: Year Nav */}
                <div className="flex items-center justify-between px-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y - 1)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4 -rotate-90" />
                  </button>
                  <span className="text-sm font-bold tracking-tight text-white">{pickerYear}</span>
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => y + 1)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4 -rotate-90" />
                  </button>
                </div>

                {/* Grid 12 Bulan (3 kolom x 4 baris) */}
                <div className="grid grid-cols-3 gap-1.5 my-2">
                  {MONTH_NAMES_SHORT.map((mName, mIdx) => {
                    const isSelectedYear = orderMonthRange && orderMonthRange.year === pickerYear;
                    const s = isSelectedYear ? Math.min(orderMonthRange.startMonth, orderMonthRange.endMonth) : -1;
                    const e = isSelectedYear ? Math.max(orderMonthRange.startMonth, orderMonthRange.endMonth) : -1;
                    const isStart = isSelectedYear && mIdx === s;
                    const isEnd = isSelectedYear && mIdx === e;
                    const inRange = isSelectedYear && mIdx >= s && mIdx <= e;

                    let btnClass = 'text-slate-300 hover:bg-slate-800/80 hover:text-white';
                    if (isStart || isEnd) {
                      btnClass = 'bg-[#00873D] text-white font-black shadow-xs';
                    } else if (inRange) {
                      btnClass = 'bg-[#00873D]/30 text-emerald-300 font-bold';
                    }

                    return (
                      <button
                        key={mName}
                        type="button"
                        onClick={() => {
                          if (!orderMonthRange || (orderMonthRange.startMonth !== orderMonthRange.endMonth)) {
                            setOrderMonthRange({ startMonth: mIdx, endMonth: mIdx, year: pickerYear });
                          } else {
                            const first = orderMonthRange.startMonth;
                            setOrderMonthRange({
                              startMonth: Math.min(first, mIdx),
                              endMonth: Math.max(first, mIdx),
                              year: pickerYear,
                            });
                          }
                        }}
                        className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${btnClass}`}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>

                {/* Footer Controls */}
                <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderMonthRange(null);
                      setIsMonthPickerOpen(false);
                    }}
                    className="text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                  >
                    Reset Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMonthPickerOpen(false)}
                    className="px-3 py-1 rounded-lg bg-[#00873D] hover:bg-[#007033] text-white font-bold cursor-pointer"
                  >
                    Terapkan
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5. Filter Prioritas */}
          <div className={`relative w-full sm:w-auto prioritas-filter-container ${isPrioritasDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsPrioritasDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusDiameterDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsTanggalOrderDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className="w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[100px]"
            >
              <span className="truncate max-w-[100px] sm:max-w-none">
                {selectedPrioritas.length === 0
                  ? 'Prioritas'
                  : `Prioritas ${selectedPrioritas[0]}`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isPrioritasDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isPrioritasDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-36 max-w-[calc(100vw-2rem)] py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPrioritas([]);
                    setIsPrioritasDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedPrioritas.length === 0
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua Prioritas</span>
                  {selectedPrioritas.length === 0 && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                </button>
                {['1', '2', '3', '4'].map((prio) => {
                  const isSelected = selectedPrioritas.includes(prio);
                  return (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => {
                        setSelectedPrioritas((prev) => (prev.includes(prio) ? [] : [prio]));
                        setIsPrioritasDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        isSelected
                          ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>Prioritas {prio}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6. Filter Akt. BK */}
          <div className={`relative w-full sm:w-auto aktbk-filter-container ${isAktBkDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsAktBkDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusDiameterDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className={`w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[105px] ${
                selectedAktBk.length > 0
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00873D] text-[#00873D] font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <span className="truncate max-w-[100px] sm:max-w-none">
                {selectedAktBk.length === 0
                  ? 'Akt. BK'
                  : selectedAktBk.length === 1
                  ? selectedAktBk[0]
                  : `${selectedAktBk.length} Akt. BK`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isAktBkDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isAktBkDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-60 max-w-[calc(100vw-2rem)] max-h-60 overflow-y-auto py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAktBk([]);
                    setIsAktBkDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedAktBk.length === 0
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua Akt. BK</span>
                  {selectedAktBk.length === 0 && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                </button>
                {availableAktBkOptions.map((akt) => {
                  const checked = selectedAktBk.includes(akt);
                  return (
                    <button
                      key={akt}
                      type="button"
                      onClick={() => {
                        setSelectedAktBk((prev) =>
                          prev.includes(akt) ? prev.filter((item) => item !== akt) : [...prev, akt]
                        );
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                        checked
                          ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate">{akt}</span>
                      {checked && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 7. Filter DSM BK */}
          <div className={`relative w-full sm:w-auto dsmbk-filter-container ${isDsmBkDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsDsmBkDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusDiameterDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmStDropdownOpen(false);
              }}
              className={`w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[100px] ${
                selectedDsmBk.length > 0
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00873D] text-[#00873D] font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <span className="truncate max-w-[100px] sm:max-w-none">{selectedDsmBk.length === 0 ? 'DSM BK' : selectedDsmBk[0]}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isDsmBkDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isDsmBkDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-44 max-w-[calc(100vw-2rem)] max-h-60 overflow-y-auto py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDsmBk([]);
                    setIsDsmBkDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedDsmBk.length === 0
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua DSM BK</span>
                  {selectedDsmBk.length === 0 && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                </button>
                {availableDsmBkOptions.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDsmBk((prev) => (prev.includes(d) ? [] : [d]));
                      setIsDsmBkDropdownOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                      selectedDsmBk.includes(d)
                        ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{d}</span>
                    {selectedDsmBk.includes(d) && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 8. Filter DSM ST */}
          <div className={`relative w-full sm:w-auto dsmst-filter-container ${isDsmStDropdownOpen ? 'z-50' : 'z-10'}`}>
            <button
              type="button"
              onClick={() => {
                setIsDsmStDropdownOpen((prev) => !prev);
                setIsStatusOpenCloseDropdownOpen(false);
                setIsStatusDiameterDropdownOpen(false);
                setIsStatusTanamanDropdownOpen(false);
                setIsMonthPickerOpen(false);
                setIsPrioritasDropdownOpen(false);
                setIsWilayahDropdownOpen(false);
                setIsAktBkDropdownOpen(false);
                setIsDsmBkDropdownOpen(false);
              }}
              className={`w-full sm:w-auto h-9 flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors shadow-2xs whitespace-nowrap min-w-0 sm:min-w-[100px] ${
                selectedDsmSt.length > 0
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00873D] text-[#00873D] font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <span className="truncate max-w-[100px] sm:max-w-none">{selectedDsmSt.length === 0 ? 'DSM ST' : selectedDsmSt[0]}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${
                  isDsmStDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {isDsmStDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-44 max-w-[calc(100vw-2rem)] max-h-60 overflow-y-auto py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDsmSt([]);
                    setIsDsmStDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                    selectedDsmSt.length === 0
                      ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>Semua DSM ST</span>
                  {selectedDsmSt.length === 0 && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                </button>
                {availableDsmStOptions.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDsmSt((prev) => (prev.includes(d) ? [] : [d]));
                      setIsDsmStDropdownOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between ${
                      selectedDsmSt.includes(d)
                        ? 'text-[#00873D] font-bold bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{d}</span>
                    {selectedDsmSt.includes(d) && <Check className="w-3.5 h-3.5 text-[#00873D] shrink-0 stroke-[2.5]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {Object.keys(diameterColumnFilters).length > 0 && (
            <button
              type="button"
              onClick={() => setDiameterColumnFilters({})}
              className="h-9 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/50 text-[#00873D] dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap"
              title="Hapus semua filter kolom Diameter 40/60/80/100"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Reset Filter Diameter ({Object.keys(diameterColumnFilters).length})</span>
            </button>
          )}
        </div>
      </div>

      {/* 5. KONTEN TABEL */}
      {activeTableTab === 'order' ? (
        /* TABEL 1: LIST LOKASI ORDER LENGKAP DENGAN 4 DIAMETER */
        <div className="relative z-10 isolate rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-x-clip w-full max-w-full">
          <div className="overflow-x-auto scrollbar-thin border border-slate-200 dark:border-slate-800 w-full max-w-full">
            <table ref={orderTableRef} className="w-full text-center border-separate border-spacing-0 text-[11px] whitespace-nowrap">
              {/* Header 2 Tingkat (Freeze saat Scrollbar Halaman Luar ke Bawah + Scroll Horizontal) */}
              <thead ref={orderTheadRef} className="relative z-40 text-slate-700 dark:text-slate-200 font-bold shadow-[0_2px_6px_-1px_rgba(0,0,0,0.08)]">
                {/* Baris Header Atas */}
                <tr className="h-[34px]">
                  {/* Kolom 1-11 Ter-Freeze dari No sampai Prioritas (Responsif Mobile & Desktop) */}
                  <th
                    rowSpan={2}
                    className="sticky top-0 left-0 z-50 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[45px] min-w-[45px] max-w-[45px] text-center px-1 py-2 font-bold"
                  >
                    No
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('lokasi')}
                    className="sticky top-0 left-[45px] z-50 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.10)] lg:shadow-none w-[85px] min-w-[85px] max-w-[85px] px-2 py-2 font-bold cursor-pointer select-none text-center"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Lokasi</span>
                      {renderSortArrows('lokasi')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('wilayah')}
                    className="sticky top-0 left-auto lg:left-[130px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[55px] min-w-[55px] max-w-[55px] px-1 py-2 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Wil</span>
                      {renderSortArrows('wilayah')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('luas')}
                    className="sticky top-0 left-auto lg:left-[185px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[60px] min-w-[60px] max-w-[60px] px-1 py-2 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Luas</span>
                      {renderSortArrows('luas')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('status')}
                    className="sticky top-0 left-auto lg:left-[245px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[75px] min-w-[75px] max-w-[75px] px-1 py-2 cursor-pointer select-none text-center font-bold"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Status</span>
                      {renderSortArrows('status')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('umurBulan')}
                    className="sticky top-0 left-auto lg:left-[320px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[65px] min-w-[65px] max-w-[65px] px-1 py-2 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Umur Bln</span>
                      {renderSortArrows('umurBulan')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('tanggalOrder')}
                    title="Urutkan Tanggal Order (Oldest ke Newest / Sebaliknya)"
                    className="sticky top-0 left-auto lg:left-[385px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[85px] min-w-[85px] max-w-[85px] px-1 py-2 cursor-pointer select-none text-center font-bold"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Tgl Order</span>
                      {renderSortArrows('tanggalOrder')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('aktBk')}
                    className="sticky top-0 left-auto lg:left-[470px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[155px] min-w-[155px] max-w-[155px] px-2 py-2 cursor-pointer select-none text-center font-bold"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Akt. BK</span>
                      {renderSortArrows('aktBk')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('dsmBk')}
                    className="sticky top-0 left-auto lg:left-[625px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[70px] min-w-[70px] max-w-[70px] px-1 py-2 cursor-pointer select-none text-center font-bold"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>DSM BK</span>
                      {renderSortArrows('dsmBk')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('dsmSt')}
                    className="sticky top-0 left-auto lg:left-[695px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 w-[70px] min-w-[70px] max-w-[70px] px-1 py-2 cursor-pointer select-none text-center font-bold"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>DSM ST</span>
                      {renderSortArrows('dsmSt')}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('prioritas')}
                    title="Urutkan Prioritas 1-4"
                    className="sticky top-0 left-auto lg:left-[765px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 border-r-2 border-b border-slate-300 dark:border-slate-700 shadow-none lg:shadow-[2px_0_4px_-1px_rgba(0,0,0,0.12)] w-[70px] min-w-[70px] max-w-[70px] px-1 py-2 cursor-pointer select-none text-center font-bold"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Prioritas</span>
                      {renderSortArrows('prioritas')}
                    </div>
                  </th>

                  {/* Kolom Bebas Scroll ke Samping */}
                  <th
                    rowSpan={2}
                    onClick={() => handleSort('statusAll')}
                    className="sticky top-0 z-30 bg-slate-100 dark:bg-slate-800 border-r-2 border-b border-slate-300 dark:border-slate-700 px-2.5 py-2 text-center font-bold w-[75px] min-w-[75px] cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Status All</span>
                      {renderSortArrows('statusAll')}
                    </div>
                  </th>

                  {/* 4 Grup Diameter Header (100% Solid Warna Pekat) */}
                  <th colSpan={12} className="sticky top-0 z-30 px-3 py-2 text-center border-r-2 border-b border-slate-300 dark:border-slate-700 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold">
                    DIAMETER 40 CM (Ø40)
                  </th>
                  <th colSpan={10} className="sticky top-0 z-30 px-3 py-2 text-center border-r-2 border-b border-slate-300 dark:border-slate-700 bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold">
                    DIAMETER 60 CM (Ø60)
                  </th>
                  <th colSpan={10} className="sticky top-0 z-30 px-3 py-2 text-center border-r-2 border-b border-slate-300 dark:border-slate-700 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold">
                    DIAMETER 80 CM (Ø80)
                  </th>
                  <th colSpan={10} className="sticky top-0 z-30 px-3 py-2 text-center border-b border-slate-200 dark:border-slate-700 bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 font-bold">
                    DIAMETER 100 CM (Ø100)
                  </th>
                </tr>

                {/* Baris Header Bawah: Sub-Diameter */}
                <tr className="h-[34px] text-[10.5px]">
                  {/* DIAMETER 40: 12 Kolom */}
                  <th onClick={() => handleSort('ratioPerHa')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Ratio / Ha</span>{renderSortArrows('ratioPerHa')}{renderColumnFilterButton('ratioPerHa', 'Ø40 Ratio / Ha')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_order')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Jml. Order</span>{renderSortArrows('d40_order')}{renderColumnFilterButton('d40_order', 'Ø40 Jml. Order')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_drop')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Drop</span>{renderSortArrows('d40_drop')}{renderColumnFilterButton('d40_drop', 'Ø40 Drop')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_tglDrop')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2.5 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Tanggal Terakhir Drop</span>{renderSortArrows('d40_tglDrop')}{renderColumnFilterButton('d40_tglDrop', 'Ø40 Tanggal Terakhir Drop')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_pindah')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold text-violet-600 dark:text-violet-400 cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Pindah Lokasi</span>{renderSortArrows('d40_pindah')}{renderColumnFilterButton('d40_pindah', 'Ø40 Pindah Lokasi')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_sisa')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold text-rose-600 dark:text-rose-400 cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Sisa Kebutuhan</span>{renderSortArrows('d40_sisa')}{renderColumnFilterButton('d40_sisa', 'Ø40 Sisa Kebutuhan')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_pctDtg')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>% Kedatangan</span>{renderSortArrows('d40_pctDtg')}{renderColumnFilterButton('d40_pctDtg', 'Ø40 % Kedatangan')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_pasangManual')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Pasang Manual</span>{renderSortArrows('d40_pasangManual')}{renderColumnFilterButton('d40_pasangManual', 'Ø40 Pasang Manual')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_pasangSap')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Pasang SAP</span>{renderSortArrows('d40_pasangSap')}{renderColumnFilterButton('d40_pasangSap', 'Ø40 Pasang SAP')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_saldo')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2.5 py-2 text-center font-bold text-amber-600 dark:text-amber-400 cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Saldo</span>{renderSortArrows('d40_saldo')}{renderColumnFilterButton('d40_saldo', 'Ø40 Saldo')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_pctPasang')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>%Pasang</span>{renderSortArrows('d40_pctPasang')}{renderColumnFilterButton('d40_pctPasang', 'Ø40 %Pasang')}</div>
                  </th>
                  <th onClick={() => handleSort('d40_status')} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r-2 border-b border-slate-300 dark:border-slate-700 px-2.5 py-2 text-center font-bold cursor-pointer select-none">
                    <div className="inline-flex items-center justify-center gap-0.5"><span>Status</span>{renderSortArrows('d40_status')}{renderColumnFilterButton('d40_status', 'Ø40 Status')}</div>
                  </th>

                  {/* DIAMETER 60, 80, 100: Masing-masing 10 Kolom */}
                  {[60, 80, 100].map((dia) => (
                    <React.Fragment key={dia}>
                      <th onClick={() => handleSort(`d${dia}_order`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Jml. Order</span>{renderSortArrows(`d${dia}_order`)}{renderColumnFilterButton(`d${dia}_order`, `Ø${dia} Jml. Order`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_drop`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Drop</span>{renderSortArrows(`d${dia}_drop`)}{renderColumnFilterButton(`d${dia}_drop`, `Ø${dia} Drop`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_pindah`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold text-violet-600 dark:text-violet-400 cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Pindah Lokasi</span>{renderSortArrows(`d${dia}_pindah`)}{renderColumnFilterButton(`d${dia}_pindah`, `Ø${dia} Pindah Lokasi`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_sisa`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold text-rose-600 dark:text-rose-400 cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Sisa Kebutuhan</span>{renderSortArrows(`d${dia}_sisa`)}{renderColumnFilterButton(`d${dia}_sisa`, `Ø${dia} Sisa Kebutuhan`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_pctDtg`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>% Kedatangan</span>{renderSortArrows(`d${dia}_pctDtg`)}{renderColumnFilterButton(`d${dia}_pctDtg`, `Ø${dia} % Kedatangan`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_pasangSap`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Pasang SAP</span>{renderSortArrows(`d${dia}_pasangSap`)}{renderColumnFilterButton(`d${dia}_pasangSap`, `Ø${dia} Pasang SAP`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_pasangManual`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Pasang Manual</span>{renderSortArrows(`d${dia}_pasangManual`)}{renderColumnFilterButton(`d${dia}_pasangManual`, `Ø${dia} Pasang Manual`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_saldo`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2.5 py-2 text-center font-bold text-amber-600 dark:text-amber-400 cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Saldo</span>{renderSortArrows(`d${dia}_saldo`)}{renderColumnFilterButton(`d${dia}_saldo`, `Ø${dia} Saldo`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_pctPasang`)} className="sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-2 py-2 text-center font-bold cursor-pointer select-none">
                        <div className="inline-flex items-center justify-center gap-0.5"><span>%Pasang</span>{renderSortArrows(`d${dia}_pctPasang`)}{renderColumnFilterButton(`d${dia}_pctPasang`, `Ø${dia} %Pasang`)}</div>
                      </th>
                      <th onClick={() => handleSort(`d${dia}_status`)} className={`sticky top-[34px] z-20 bg-slate-100 dark:bg-slate-800 border-b ${dia !== 100 ? 'border-r-2 border-slate-300 dark:border-slate-700' : 'border-r border-slate-200 dark:border-slate-700'} px-2.5 py-2 text-center font-bold cursor-pointer select-none`}>
                        <div className="inline-flex items-center justify-center gap-0.5"><span>Status</span>{renderSortArrows(`d${dia}_status`)}{renderColumnFilterButton(`d${dia}_status`, `Ø${dia} Status`)}</div>
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="text-slate-800 dark:text-slate-200">
                {isLoading ? (
                  <tr>
                    <td colSpan={54} className="px-4 py-12 text-center text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00873D]" />
                      <span>Memuat data monitoring gorong-gorong...</span>
                    </td>
                  </tr>
                ) : filteredOrderList.length === 0 ? (
                  <tr>
                    <td colSpan={54} className="px-4 py-12 text-center text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      Tidak ada data lokasi order yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrderList.map((item: any, idx: number) => (
                    <tr
                      key={item.lokasi}
                      className={`hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors group ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      {/* 11 Kolom Ter-Freeze dari No sampai Prioritas (Responsif Mobile & Desktop) */}
                      <td className={`sticky left-0 z-20 w-[45px] min-w-[45px] max-w-[45px] text-center font-mono text-[11px] text-slate-500 border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.fixedRank !== undefined && item.fixedRank !== null ? item.fixedRank : (item.statusAll === 'Close' ? '-' : idx + 1)}
                      </td>
                      <td className={`sticky left-[45px] z-20 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.10)] lg:shadow-none w-[85px] min-w-[85px] max-w-[85px] text-center font-bold border-r border-b border-slate-200 dark:border-slate-800 px-1 py-1.5 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        <button
                          type="button"
                          onClick={() => setSelectedDetailLokasi(item.lokasi)}
                          className="inline-flex items-center justify-center gap-1 w-full py-1 px-1 rounded-md text-[#00873D] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-400 font-bold transition-all cursor-pointer group/btn"
                          title={`Klik untuk melihat detail master data status lokasi ${item.lokasi}`}
                        >
                          <MapPin className="w-3 h-3 shrink-0 text-[#00873D] group-hover/btn:scale-110 transition-transform" />
                          <span className="underline decoration-dotted underline-offset-2 hover:decoration-solid">{item.lokasi}</span>
                        </button>
                      </td>
                      <td className={`relative lg:sticky lg:left-[130px] z-10 lg:z-20 w-[55px] min-w-[55px] max-w-[55px] text-center border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.wilayah}
                      </td>
                      <td className={`relative lg:sticky lg:left-[185px] z-10 lg:z-20 w-[60px] min-w-[60px] max-w-[60px] text-center font-mono border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.luas !== null && item.luas !== undefined ? Number(item.luas).toString() : '-'}
                      </td>
                      <td className={`relative lg:sticky lg:left-[245px] z-10 lg:z-20 w-[75px] min-w-[75px] max-w-[75px] text-center font-semibold border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.status}
                      </td>
                      <td className={`relative lg:sticky lg:left-[320px] z-10 lg:z-20 w-[65px] min-w-[65px] max-w-[65px] text-center font-mono border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.umurBulan}
                      </td>
                      <td className={`relative lg:sticky lg:left-[385px] z-10 lg:z-20 w-[85px] min-w-[85px] max-w-[85px] text-center font-mono text-[10px] text-slate-500 border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.tanggalOrder}
                      </td>
                      <td className={`relative lg:sticky lg:left-[470px] z-10 lg:z-20 w-[155px] min-w-[155px] max-w-[155px] text-center text-slate-700 dark:text-slate-300 font-medium border-r border-b border-slate-200 dark:border-slate-800 px-1.5 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`} title={item.aktBk}>
                        {item.aktBk}
                      </td>
                      <td className={`relative lg:sticky lg:left-[625px] z-10 lg:z-20 w-[70px] min-w-[70px] max-w-[70px] text-center text-[10px] border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.dsmBk}
                      </td>
                      <td className={`relative lg:sticky lg:left-[695px] z-10 lg:z-20 w-[70px] min-w-[70px] max-w-[70px] text-center text-[10px] border-r border-b border-slate-200 dark:border-slate-800 px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {item.dsmSt}
                      </td>
                      <td className={`relative lg:sticky lg:left-[765px] z-10 lg:z-20 w-[70px] min-w-[70px] max-w-[70px] text-center border-r-2 border-b border-slate-300 dark:border-slate-700 shadow-none lg:shadow-[2px_0_4px_-1px_rgba(0,0,0,0.12)] px-1 py-2 ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      } group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors`}>
                        {renderPriorityBadge(item.prioritas)}
                      </td>

                      {/* Kolom Bebas Geser ke Samping */}
                      <td className="px-2.5 py-2 text-center border-r-2 border-b border-slate-300 dark:border-slate-700 w-[75px] min-w-[75px]">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.statusAll === 'Close'
                            ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-600 border border-amber-500/30'
                        }`}>
                          {item.statusAll === 'Close' ? 'Close' : (item.statusAll === '-' ? 'Open' : item.statusAll || 'Open')}
                        </span>
                      </td>

                      {/* DIAMETER 40 (12 Kolom) */}
                      {(() => {
                        const d40 = item.d40;
                        return (
                          <>
                            <td className="px-2 py-2 text-center font-mono border-r border-b border-slate-200 dark:border-slate-800">
                              {item.ratioPerHa !== null && item.ratioPerHa !== undefined && item.ratioPerHa > 0 ? Math.round(Number(item.ratioPerHa)) : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono font-bold border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.order !== null && d40?.order !== undefined ? d40.order : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-emerald-600 dark:text-emerald-400 font-semibold border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.drop !== null && d40?.drop !== undefined ? d40.drop : '-'}
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono text-[10px] text-slate-400 border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.tglTerakhirDrop || '-'}
                            </td>
                            <td className={`px-2 py-2 text-center font-mono font-semibold border-r border-b border-slate-200 dark:border-slate-800 ${
                              d40?.pindah && d40.pindah < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : d40?.pindah && d40.pindah > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400 font-normal'
                            }`}>
                              {d40?.pindah !== null && d40?.pindah !== undefined && d40.pindah !== 0 ? (d40.pindah > 0 ? `+${d40.pindah}` : d40.pindah) : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-rose-500 font-semibold border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.sisaKebutuhan !== null && d40?.sisaKebutuhan !== undefined ? d40.sisaKebutuhan : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-[10.5px] border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.pctKedatangan === 'Belum' ? (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold text-[10px]">
                                  Belum
                                </span>
                              ) : d40?.pctKedatangan === '-' || d40?.pctKedatangan === '' || d40?.pctKedatangan === undefined || d40?.pctKedatangan === null ? (
                                <span className="text-slate-400 font-medium">-</span>
                              ) : (
                                <span>{d40?.pctKedatangan}%</span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-center font-mono border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.pasangManual !== null && d40?.pasangManual !== undefined ? d40.pasangManual : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-blue-600 dark:text-blue-400 font-semibold border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.pasangSap !== null && d40?.pasangSap !== undefined ? d40.pasangSap : '-'}
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/5 border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.saldo !== null && d40?.saldo !== undefined ? d40.saldo : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-[10.5px] border-r border-b border-slate-200 dark:border-slate-800">
                              {d40?.pctPasang === 'Check' ? (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-[10px] animate-pulse">
                                  Check
                                </span>
                              ) : d40?.pctPasang === '-' || d40?.pctPasang === '' || d40?.pctPasang === undefined || d40?.pctPasang === null ? (
                                <span className="text-slate-400 font-medium">-</span>
                              ) : (
                                <span>{d40?.pctPasang}%</span>
                              )}
                            </td>
                            <td className="px-1.5 py-1 text-center border-r-2 border-b border-slate-300 dark:border-slate-700">
                              {canEditOpenCloseStatus ? (
                                <select
                                  value={d40?.status === 'Close' ? 'Close' : d40?.status === 'Cek' ? 'Cek' : 'Open'}
                                  onChange={(e) => handleUpdateDiameterStatus(item.lokasi, 40, e.target.value)}
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer transition-all outline-none ${
                                    d40?.status === 'Close'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700'
                                      : d40?.status === 'Cek'
                                      ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                      : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                  }`}
                                  title={`Ubah status diameter 40 lokasi ${item.lokasi}`}
                                >
                                  <option value="Open">Open</option>
                                  <option value="Cek">Cek</option>
                                  <option value="Close">Close</option>
                                </select>
                              ) : (
                                <span
                                  className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border cursor-default select-none ${
                                    d40?.status === 'Close'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700'
                                      : d40?.status === 'Cek'
                                      ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                      : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                  }`}
                                >
                                  {d40?.status === 'Close' ? 'Close' : d40?.status === 'Cek' ? 'Cek' : 'Open'}
                                </span>
                              )}
                            </td>
                          </>
                        );
                      })()}

                      {/* DIAMETER 60, 80, 100 (Masing-masing 9 Kolom: Pasang SAP sebelum Pasang Manual) */}
                      {['d60', 'd80', 'd100'].map((diaKey, dIdx) => {
                        const d = item[diaKey];
                        return (
                          <React.Fragment key={diaKey}>
                            <td className="px-2 py-2 text-center font-mono font-bold border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.order !== null && d?.order !== undefined ? d.order : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-emerald-600 dark:text-emerald-400 font-semibold border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.drop !== null && d?.drop !== undefined ? d.drop : '-'}
                            </td>
                            <td className={`px-2 py-2 text-center font-mono font-semibold border-r border-b border-slate-200 dark:border-slate-800 ${
                              d?.pindah && d.pindah < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : d?.pindah && d.pindah > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400 font-normal'
                            }`}>
                              {d?.pindah !== null && d?.pindah !== undefined && d.pindah !== 0 ? (d.pindah > 0 ? `+${d.pindah}` : d.pindah) : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-rose-500 font-semibold border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.sisaKebutuhan !== null && d?.sisaKebutuhan !== undefined ? d.sisaKebutuhan : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-[10.5px] border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.pctKedatangan === 'Belum' ? (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold text-[10px]">
                                  Belum
                                </span>
                              ) : d?.pctKedatangan === '-' || d?.pctKedatangan === '' || d?.pctKedatangan === undefined || d?.pctKedatangan === null ? (
                                <span className="text-slate-400 font-medium">-</span>
                              ) : (
                                <span>{d?.pctKedatangan}%</span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-blue-600 dark:text-blue-400 font-semibold border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.pasangSap !== null && d?.pasangSap !== undefined ? d.pasangSap : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.pasangManual !== null && d?.pasangManual !== undefined ? d.pasangManual : '-'}
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/5 border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.saldo !== null && d?.saldo !== undefined ? d.saldo : '-'}
                            </td>
                            <td className="px-2 py-2 text-center font-mono text-[10.5px] border-r border-b border-slate-200 dark:border-slate-800">
                              {d?.pctPasang === 'Check' ? (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-[10px] animate-pulse">
                                  Check
                                </span>
                              ) : d?.pctPasang === '-' || d?.pctPasang === '' || d?.pctPasang === undefined || d?.pctPasang === null ? (
                                <span className="text-slate-400 font-medium">-</span>
                              ) : (
                                <span>{d?.pctPasang}%</span>
                              )}
                            </td>
                            <td className={`px-1.5 py-1 text-center border-b ${dIdx !== 2 ? 'border-r-2 border-slate-300 dark:border-slate-700' : 'border-r border-slate-200 dark:border-slate-700'}`}>
                              {canEditOpenCloseStatus ? (
                                <select
                                  value={d?.status === 'Close' ? 'Close' : d?.status === 'Cek' ? 'Cek' : 'Open'}
                                  onChange={(e) => {
                                    const diaNum = diaKey === 'd60' ? 60 : diaKey === 'd80' ? 80 : 100;
                                    handleUpdateDiameterStatus(item.lokasi, diaNum, e.target.value);
                                  }}
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer transition-all outline-none ${
                                    d?.status === 'Close'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700'
                                      : d?.status === 'Cek'
                                      ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                      : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                  }`}
                                  title={`Ubah status ${diaKey.toUpperCase()} lokasi ${item.lokasi}`}
                                >
                                  <option value="Open">Open</option>
                                  <option value="Cek">Cek</option>
                                  <option value="Close">Close</option>
                                </select>
                              ) : (
                                <span
                                  className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border cursor-default select-none ${
                                    d?.status === 'Close'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700'
                                      : d?.status === 'Cek'
                                      ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                      : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700'
                                  }`}
                                >
                                  {d?.status === 'Close' ? 'Close' : d?.status === 'Cek' ? 'Cek' : 'Open'}
                                </span>
                              )}
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {/* Table 1 Footer Info Bar */}
          <div className="px-3.5 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Menampilkan {filteredOrderList.length} Lokasi Order
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 italic hidden sm:inline">
              Scroll horizontal &amp; vertikal untuk melihat seluruh data
            </span>
          </div>
        </div>
      ) : (
        /* TABEL 2: LIST LOKASI BELUM ORDER */
        <div className="space-y-4">
          {/* 4 Summary Cards di atas Tabel Belum Order (Wilayah, Lokasi, Luas Ha, Status) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Wilayah */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                  Wilayah
                </span>
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-black text-slate-900 dark:text-slate-100">
                  {belumOrderSummary.totalWilayah} <span className="text-xs font-semibold text-slate-400">Wilayah</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">AW01 s/d AW07</p>
              </div>
            </div>

            {/* Card 2: Lokasi */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-500/10 via-blue-500/5 to-transparent border border-blue-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
                  Lokasi
                </span>
                <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  <MapPin className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-black text-slate-900 dark:text-slate-100">
                  {belumOrderSummary.totalLokasi} <span className="text-xs font-semibold text-slate-400">Lokasi</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Petak aktif belum order</p>
              </div>
            </div>

            {/* Card 3: Luas (Ha) */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                  Luas (Ha)
                </span>
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Calendar className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-black text-slate-900 dark:text-slate-100">
                  {belumOrderSummary.totalLuas} <span className="text-xs font-semibold text-slate-400">Ha</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Total akumulasi luas netto</p>
              </div>
            </div>

            {/* Card 4: Status */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-500/10 via-purple-500/5 to-transparent border border-purple-500/20 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-purple-800 dark:text-purple-300 uppercase tracking-wider">
                  Status
                </span>
                <div className="p-2 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-xl font-black text-slate-900 dark:text-slate-100">
                  BK & ST
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Setelah Dolomit s/d Selesai Tanam</p>
              </div>
            </div>
          </div>

          <div className="relative z-10 isolate rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-x-clip">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-amber-500/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Daftar Lokasi Lahan Aktif yang Belum Memiliki Permintaan Order Gorong-Gorong
                </span>
              </div>
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                Total: {filteredBelumOrderList.length} Lokasi
              </span>
            </div>

          <div className="overflow-x-auto scrollbar-thin border border-slate-200 dark:border-slate-800 w-full max-w-full">
            <table ref={belumTableRef} className="w-full text-center border-separate border-spacing-0 text-xs whitespace-nowrap">
              <thead ref={belumTheadRef} className="relative z-40 text-slate-700 dark:text-slate-200 font-bold shadow-[0_2px_6px_-1px_rgba(0,0,0,0.08)]">
                <tr className="h-[34px]">
                  <th className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-4 py-2.5 text-center font-bold">No</th>
                  <th
                    onClick={() => handleBelumSort('wilayah')}
                    className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-4 py-2.5 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Wilayah</span>
                      {renderBelumSortArrows('wilayah')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleBelumSort('lokasi')}
                    className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-4 py-2.5 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Lokasi</span>
                      {renderBelumSortArrows('lokasi')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleBelumSort('luasNetto')}
                    className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-4 py-2.5 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Luas Netto (Ha)</span>
                      {renderBelumSortArrows('luasNetto')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleBelumSort('status')}
                    className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-r border-b border-slate-200 dark:border-slate-700 px-4 py-2.5 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Status Tanaman</span>
                      {renderBelumSortArrows('status')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleBelumSort('aktBk')}
                    className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-2.5 text-center font-bold cursor-pointer select-none"
                  >
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>Aktivitas Terakhir (Akt. BK)</span>
                      {renderBelumSortArrows('aktBk')}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="text-slate-800 dark:text-slate-200">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#F58220]" />
                      <span>Memuat data petak belum order...</span>
                    </td>
                  </tr>
                ) : filteredBelumOrderList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      Seluruh petak lahan aktif sudah memiliki transaksi order.
                    </td>
                  </tr>
                ) : (
                  filteredBelumOrderList.map((item: any, idx: number) => (
                    <tr
                      key={item.lokasi}
                      className={`hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors ${
                        idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      <td className="px-4 py-2 font-mono text-slate-400 text-center border-r border-b border-slate-200 dark:border-slate-800">{item.fixedRank ?? idx + 1}</td>
                      <td className="px-4 py-2 font-bold text-center border-r border-b border-slate-200 dark:border-slate-800">{item.wilayah}</td>
                      <td className="px-3 py-1.5 font-bold text-center border-r border-b border-slate-200 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailLokasi(item.lokasi)}
                          className="inline-flex items-center justify-center gap-1 py-1 px-2 rounded-md text-[#00873D] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-400 font-bold transition-all cursor-pointer group/btn"
                          title={`Klik untuk melihat detail master data status lokasi ${item.lokasi}`}
                        >
                          <MapPin className="w-3 h-3 shrink-0 text-[#00873D] group-hover/btn:scale-110 transition-transform" />
                          <span className="underline decoration-dotted underline-offset-2 hover:decoration-solid">{item.lokasi}</span>
                        </button>
                      </td>
                      <td className="px-4 py-2 text-center font-mono border-r border-b border-slate-200 dark:border-slate-800">{item.luasNetto !== null && item.luasNetto !== undefined ? Number(item.luasNetto).toString() : '-'}</td>
                      <td className="px-4 py-2 font-medium text-center border-r border-b border-slate-200 dark:border-slate-800">{item.status}</td>
                      <td className="px-6 py-2 font-semibold text-amber-700 dark:text-amber-400 text-center border-b border-slate-200 dark:border-slate-800">
                        {item.aktBk}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {/* Table 2 Footer Info Bar */}
          <div className="px-3.5 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Menampilkan {filteredBelumOrderList.length} Lokasi Belum Order
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 italic hidden sm:inline">
              Scroll horizontal &amp; vertikal untuk melihat seluruh data
            </span>
          </div>
        </div>
      </div>
    )}

    {/* Modal / Drawer Detail Master Data Status Lokasi */}
    <MasterLokasiDetailDrawer
      isOpen={!!selectedDetailLokasi}
      onClose={() => setSelectedDetailLokasi(null)}
      lokasi={selectedDetailLokasi}
      orderData={selectedOrderRow}
    />

    {/* Popover Filter Kolom Diameter Ala Excel */}
    {openExcelFilter && (
      <div
        className="excel-col-filter-popover fixed z-120 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3 space-y-2.5 text-xs animate-in fade-in zoom-in-95 duration-100"
        style={{ top: openExcelFilter.top, left: openExcelFilter.left }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
          <div className="font-extrabold text-slate-800 dark:text-slate-100 truncate">
            Filter: {openExcelFilter.label}
          </div>
          <button
            type="button"
            onClick={() => setOpenExcelFilter(null)}
            className="p-0.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Search dalam pilihan kolom */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={excelFilterSearch}
            onChange={(e) => setExcelFilterSearch(e.target.value)}
            placeholder="Cari nilai..."
            autoFocus
            className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00873D]"
          />
        </div>

        {/* Pintasan Pilih Semua / Kosongkan */}
        <div className="flex items-center justify-between text-[11px] font-bold px-0.5">
          <button
            type="button"
            onClick={() =>
              setExcelFilterDraft((prev) =>
                Array.from(new Set([...prev, ...filteredExcelModalOptions]))
              )
            }
            className="text-[#00873D] dark:text-emerald-400 hover:underline cursor-pointer"
          >
            Pilih Semua ({filteredExcelModalOptions.length})
          </button>
          <button
            type="button"
            onClick={() =>
              setExcelFilterDraft((prev) =>
                prev.filter((v) => !filteredExcelModalOptions.includes(v))
              )
            }
            className="text-rose-500 hover:underline cursor-pointer"
          >
            Kosongkan
          </button>
        </div>

        {/* Daftar Nilai Checklist */}
        <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl scrollbar-thin">
          {filteredExcelModalOptions.length === 0 ? (
            <div className="py-4 text-center text-slate-400 italic">Tidak ada nilai yang cocok</div>
          ) : (
            filteredExcelModalOptions.map((val) => {
              const checked = excelFilterDraft.includes(val);
              return (
                <label
                  key={val}
                  className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setExcelFilterDraft((prev) =>
                        prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
                      )
                    }
                    className="rounded border-slate-300 text-[#00873D] focus:ring-[#00873D] cursor-pointer"
                  />
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {val}
                  </span>
                </label>
              );
            })
          )}
        </div>

        {/* Tombol Reset & Terapkan */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              const colField = openExcelFilter.field;
              setDiameterColumnFilters((prev) => {
                const next = { ...prev };
                delete next[colField];
                return next;
              });
              setOpenExcelFilter(null);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] cursor-pointer"
          >
            Reset Filter
          </button>
          <button
            type="button"
            disabled={excelFilterDraft.length === 0}
            onClick={() => {
              const colField = openExcelFilter.field;
              setDiameterColumnFilters((prev) => {
                const next = { ...prev };
                if (
                  excelFilterDraft.length === openExcelFilterOptions.length ||
                  excelFilterDraft.length === 0
                ) {
                  delete next[colField];
                } else {
                  next[colField] = excelFilterDraft;
                }
                return next;
              });
              setOpenExcelFilter(null);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-[#00873D] hover:bg-[#007033] disabled:opacity-40 text-white font-bold text-[11px] cursor-pointer"
          >
            Terapkan ({excelFilterDraft.length})
          </button>
        </div>
      </div>
    )}

    {/* Modal Atur Prioritas & Sort (Tersimpan ke DB, tidak mengubah logika default backend) */}
    {isPriorityModalOpen && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150">
        <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
          {/* Header Modal */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-[#00873D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Atur Prioritas &amp; Sort
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Konfigurasi aktivitas per prioritas, batas persentase drop, serta urutan kategori tabel.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isSavingPriorityConfig}
              onClick={() => setIsPriorityModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body Modal Scrollable */}
          <div className="p-5 overflow-y-auto space-y-5 text-xs">
            {priorityConfigFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  priorityConfigFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                }`}
              >
                <span>{priorityConfigFeedback.text}</span>
              </div>
            )}

            {/* Bagian 1: Kriteria Aktivitas & Drop per Prioritas */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  1. Aktivitas &amp; Batas Drop per Prioritas
                </h4>
                <span className="text-[11px] text-slate-400">Pilih tab Prioritas 1–4</span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {(['1', '2', '3', '4'] as const).map((pKey) => {
                  const rule = draftPriorityConfig.priorities.find((r) => r.priority === pKey);
                  const count = rule?.activities.length || 0;
                  const statusCount = (rule?.statuses ?? availableConfigPlantStatuses).length;
                  const dropLabel =
                    rule?.dropCondition === 'gt_50'
                      ? '> 50%'
                      : rule?.dropCondition === 'lte_50'
                        ? '<= 50%'
                        : 'Semua';
                  const isActive = activePriorityTab === pKey;
                  return (
                    <button
                      key={pKey}
                      type="button"
                      onClick={() => setActivePriorityTab(pKey)}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-[#00873D] ring-1 ring-[#00873D]/40'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-extrabold text-slate-900 dark:text-white text-xs">
                        Prioritas {pKey}
                      </div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {count} akt • {statusCount} status • Drop {dropLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const activeRule = draftPriorityConfig.priorities.find(
                  (r) => r.priority === activePriorityTab
                );
                if (!activeRule) return null;

                const updateActiveRule = (patch: Partial<typeof activeRule>) => {
                  setDraftPriorityConfig((prev) => ({
                    ...prev,
                    priorities: prev.priorities.map((item) =>
                      item.priority === activePriorityTab ? { ...item, ...patch } : item
                    ),
                  }));
                };

                const toggleActivity = (act: string) => {
                  const exists = activeRule.activities.includes(act);
                  updateActiveRule({
                    activities: exists
                      ? activeRule.activities.filter((a) => a !== act)
                      : [...activeRule.activities, act],
                  });
                };

                const activePlantStatuses: string[] =
                  activeRule.statuses ?? availableConfigPlantStatuses;

                const togglePlantStatus = (stVal: string) => {
                  const exists = activePlantStatuses.includes(stVal);
                  updateActiveRule({
                    statuses: exists
                      ? activePlantStatuses.filter((s) => s !== stVal)
                      : [...activePlantStatuses, stVal],
                  });
                };

                return (
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3">
                    {/* Pilihan Drop >50% / <=50% */}
                    <div>
                      <span className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                        Pilihan Persentase Drop (Prioritas {activePriorityTab})
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { value: 'lte_50', label: 'Drop <= 50%' },
                            { value: 'gt_50', label: 'Drop > 50%' },
                            { value: 'all', label: 'Semua Drop' },
                          ] as Array<{ value: GorongDropCondition; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateActiveRule({ dropCondition: opt.value })}
                            className={`py-1.5 px-2.5 rounded-lg border font-bold text-center transition-all cursor-pointer ${
                              activeRule.dropCondition === opt.value
                                ? 'bg-[#00873D] border-[#00873D] text-white shadow-2xs'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Checklist Status Tanaman (Open) yang Masuk Prioritas */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Status Tanaman (Open) yang Masuk Prioritas {activePriorityTab}
                        </span>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveRule({ statuses: [...availableConfigPlantStatuses] })
                            }
                            className="font-bold text-[#00873D] dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Pilih Semua
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => updateActiveRule({ statuses: [] })}
                            className="font-bold text-slate-500 hover:text-rose-500 hover:underline cursor-pointer"
                          >
                            Kosongkan
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                        {availableConfigPlantStatuses.map((stVal) => {
                          const checked = activePlantStatuses.includes(stVal);
                          return (
                            <label
                              key={stVal}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors select-none ${
                                checked
                                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white font-semibold'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePlantStatus(stVal)}
                                className="rounded border-slate-300 text-[#00873D] focus:ring-[#00873D] accent-[#00873D]"
                              />
                              <span className="truncate">{stVal}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Checklist Aktivitas */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Checklist Aktivitas yang Masuk Prioritas {activePriorityTab}
                        </span>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveRule({ activities: [...availableConfigActivities] })
                            }
                            className="font-bold text-[#00873D] dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Pilih Semua
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => updateActiveRule({ activities: [] })}
                            className="font-bold text-slate-500 hover:text-rose-500 hover:underline cursor-pointer"
                          >
                            Kosongkan
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                        {availableConfigActivities.map((act) => {
                          const checked = activeRule.activities.includes(act);
                          return (
                            <label
                              key={act}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors select-none ${
                                checked
                                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white font-semibold'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleActivity(act)}
                                className="rounded border-slate-300 text-[#00873D] focus:ring-[#00873D] accent-[#00873D]"
                              />
                              <span className="truncate">{act}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Bagian 2: Kategori & Arah Sort (Ascending / Descending) */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  2. Urutan Kategori Sort (Ascending / Descending)
                </h4>
                <span className="text-[11px] text-slate-400">Centang &amp; atur urutan prioritas sort</span>
              </div>

              <div className="space-y-1.5">
                {draftPriorityConfig.sortCategories.map((cat, idx) => {
                  const updateSortCat = (patch: { enabled?: boolean; direction?: GorongSortDirection }) => {
                    setDraftPriorityConfig((prev) => ({
                      ...prev,
                      sortCategories: prev.sortCategories.map((c) =>
                        c.key === cat.key ? { ...c, ...patch } : c
                      ),
                    }));
                  };

                  const moveSortCat = (delta: -1 | 1) => {
                    const targetIdx = idx + delta;
                    if (targetIdx < 0 || targetIdx >= draftPriorityConfig.sortCategories.length) return;
                    setDraftPriorityConfig((prev) => {
                      const next = [...prev.sortCategories];
                      const [moved] = next.splice(idx, 1);
                      next.splice(targetIdx, 0, moved);
                      return { ...prev, sortCategories: next };
                    });
                  };

                  return (
                    <div
                      key={cat.key}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                        cat.enabled
                          ? 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-75'
                      }`}
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer select-none min-w-[150px]">
                        <input
                          type="checkbox"
                          checked={cat.enabled}
                          onChange={(e) => updateSortCat({ enabled: e.target.checked })}
                          className="rounded border-slate-300 text-[#00873D] focus:ring-[#00873D] accent-[#00873D]"
                        />
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {cat.label}
                        </span>
                      </label>

                      <div className="flex items-center gap-1.5 ml-auto">
                        {/* Urutan Prioritas Naik / Turun */}
                        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden mr-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSortCat(-1)}
                            title="Naikkan urutan sort"
                            className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftPriorityConfig.sortCategories.length - 1}
                            onClick={() => moveSortCat(1)}
                            title="Turunkan urutan sort"
                            className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer border-l border-slate-200 dark:border-slate-700"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Pilihan Ascending / Descending */}
                        <button
                          type="button"
                          onClick={() => updateSortCat({ direction: 'asc' })}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                            cat.direction === 'asc'
                              ? 'bg-[#00873D] border-[#00873D] text-white'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Ascending
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSortCat({ direction: 'desc' })}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                            cat.direction === 'desc'
                              ? 'bg-[#00873D] border-[#00873D] text-white'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Descending
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer Buttons: Reset | Batal | Simpan */}
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 shrink-0">
            <button
              type="button"
              disabled={isSavingPriorityConfig}
              onClick={async () => {
                try {
                  setIsSavingPriorityConfig(true);
                  setPriorityConfigFeedback(null);
                  const res = await fetch('/api/gorong-gorong/priority-config', {
                    method: 'DELETE',
                  });
                  const json = await res.json();
                  if (!res.ok || !json.success) {
                    setPriorityConfigFeedback({
                      type: 'error',
                      text: json.message || 'Gagal mereset konfigurasi prioritas & sort.',
                    });
                    return;
                  }
                  if (json.data) {
                    setPriorityConfig(json.data);
                    setDraftPriorityConfig(json.data);
                  }
                  setPriorityConfigFeedback({
                    type: 'success',
                    text: 'Pengaturan dikembalikan ke default.',
                  });
                  await loadData(true);
                } catch {
                  setPriorityConfigFeedback({
                    type: 'error',
                    text: 'Terjadi kesalahan jaringan saat mereset pengaturan.',
                  });
                } finally {
                  setIsSavingPriorityConfig(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSavingPriorityConfig}
                onClick={() => setIsPriorityModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSavingPriorityConfig}
                onClick={async () => {
                  try {
                    setIsSavingPriorityConfig(true);
                    setPriorityConfigFeedback(null);
                    const res = await fetch('/api/gorong-gorong/priority-config', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(draftPriorityConfig),
                    });
                    const json = await res.json();
                    if (!res.ok || !json.success) {
                      setPriorityConfigFeedback({
                        type: 'error',
                        text: json.message || 'Gagal menyimpan konfigurasi prioritas & sort.',
                      });
                      return;
                    }
                    if (json.data) {
                      setPriorityConfig(json.data);
                      setDraftPriorityConfig(json.data);
                    }
                    await loadData(true);
                    setIsPriorityModalOpen(false);
                  } catch {
                    setPriorityConfigFeedback({
                      type: 'error',
                      text: 'Terjadi kesalahan jaringan saat menyimpan pengaturan.',
                    });
                  } finally {
                    setIsSavingPriorityConfig(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#00873D] hover:bg-[#007033] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSavingPriorityConfig && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
  </div>
);
}
