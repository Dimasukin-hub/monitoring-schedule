'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Package,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Plus,
  Trash2,
  Pencil,
  X,
  Calendar,
  Layers,
  MapPin,
  Shield,
  User,
  ChevronDown,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/components/shared/AuthProvider';

interface LocationSlot {
  id: string;
  selectedLokasi: string;
  autoWilayah: string;
  searchLokasiInput: string;
  isDropdownOpen: boolean;

  selectedLokasiPengirim: string;
  autoWilayahPengirim: string;
  searchLokasiPengirimInput: string;
  isDropdownPengirimOpen: boolean;

  selectedLokasiPenerima: string;
  autoWilayahPenerima: string;
  searchLokasiPenerimaInput: string;
  isDropdownPenerimaOpen: boolean;

  qtyD40: string;
  qtyD60: string;
  qtyD80: string;
  qtyD100: string;
}

const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export default function FormOrderGorongGorongView() {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    isUser,
    isUserWilayah,
    isManagement,
    isKepalaWilayah,
    isTKVerifikatorFE,
    isMandorWilayah,
    isUserFE,
    isFormInputViewOnly,
    getPortalPermissions,
    roleDisplayName,
  } = useAuth();

  // Deteksi Wilayah Tugas Pengguna (Khusus Mandor Wilayah dan Kepala Wilayah)
  const assignedWilayah = useMemo<string | null>(() => {
    // Admin, Super Admin, dan Manajemen FE/FM/OSD bebas akses semua wilayah
    if (isAdmin || isSuperAdmin || isManagement) return null;

    // 1. Ambil dari field wilayah User jika sudah diset
    if (user?.wilayah && user.wilayah.trim() !== '' && user.wilayah.toUpperCase() !== 'ALL') {
      return user.wilayah.trim().toUpperCase();
    }

    // 2. Fallback deteksi cerdas dari username atau nama (w01, w02, ... w07, mandorw01, dll)
    const textToCheck = `${user?.username || user?.email || ''} ${user?.name || ''}`.toLowerCase();
    const match = textToCheck.match(/(?:aw|w|wilayah[\s_-]*|wil[\s_-]*)0?([1-7])(?!\d)/i);
    if (match) {
      return `AW0${match[1]}`;
    }

    return null;
  }, [user, isAdmin, isSuperAdmin, isManagement]);

  // State Form Multi-Lokasi: Default 3 Slot
  const createEmptySlot = (id: string): LocationSlot => ({
    id,
    selectedLokasi: '',
    autoWilayah: assignedWilayah || '',
    searchLokasiInput: '',
    isDropdownOpen: false,

    selectedLokasiPengirim: '',
    autoWilayahPengirim: assignedWilayah || '',
    searchLokasiPengirimInput: '',
    isDropdownPengirimOpen: false,

    selectedLokasiPenerima: '',
    autoWilayahPenerima: '',
    searchLokasiPenerimaInput: '',
    isDropdownPenerimaOpen: false,

    qtyD40: '',
    qtyD60: '',
    qtyD80: '',
    qtyD100: '',
  });

  const [slots, setSlots] = useState<LocationSlot[]>([
    createEmptySlot('slot-1'),
    createEmptySlot('slot-2'),
    createEmptySlot('slot-3'),
  ]);

  // Global Form Fields
  const [jenisTransaksi, setJenisTransaksi] = useState<'ORDER' | 'DROP' | 'PASANG_MANUAL' | 'PINDAH_LOKASI' | ''>('');
  const [isJenisDropdownOpen, setIsJenisDropdownOpen] = useState<boolean>(false);
  const [tanggal, setTanggal] = useState<string>('');
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);
  const [keterangan, setKeterangan] = useState<string>('');

  // Auto-set default jenis transaksi sesuai role user
  useEffect(() => {
    if (isTKVerifikatorFE || isUserFE) {
      setJenisTransaksi('DROP');
    } else if (isMandorWilayah) {
      // Role Mandor Wilayah: default dikosongkan, pilihan (Pasang Manual & Pindah Lokasi) muncul saat dropdown diklik
      setJenisTransaksi('');
    } else if (isKepalaWilayah) {
      setJenisTransaksi('ORDER');
    }
  }, [isTKVerifikatorFE, isUserFE, isMandorWilayah, isKepalaWilayah]);

  // Sinkronisasi otomatis wilayah tugas ke dalam slot form ketika assignedWilayah berhasil dimuat
  useEffect(() => {
    if (assignedWilayah) {
      setSlots((prev) =>
        prev.map((s) => ({
          ...s,
          autoWilayah: s.selectedLokasi ? s.autoWilayah : assignedWilayah,
          autoWilayahPengirim: s.selectedLokasiPengirim ? s.autoWilayahPengirim : assignedWilayah,
        }))
      );
    }
  }, [assignedWilayah]);

  // Calendar View State
  const initialDate = new Date();
  const [calendarYear, setCalendarYear] = useState<number>(initialDate.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(initialDate.getMonth());

  // Master Data & Riwayat
  const [masterLokasiList, setMasterLokasiList] = useState<any[]>([]);
  const [lokasiSaldoList, setLokasiSaldoList] = useState<any[]>([]);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [historyPage, setHistoryPage] = useState<number>(1);
  const [historyTotalPages, setHistoryTotalPages] = useState<number>(1);
  const [historyTotalCount, setHistoryTotalCount] = useState<number>(0);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // 1. Load Daftar Master Lokasi & Lokasi yang Memiliki Saldo (untuk Lokasi Pengirim Pindah Lokasi)
  const loadLokasiSaldo = async () => {
    try {
      const res = await fetch('/api/gorong-gorong/order?mode=saldo_pengirim');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setLokasiSaldoList(data.data);
      }
    } catch (e) {
      console.error('Error fetching lokasi with saldo:', e);
    }
  };

  const loadMasterLokasi = () => {
    fetch('/api/gorong-gorong/master-lokasi?all=true')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setMasterLokasiList(res.data);
        }
      })
      .catch((e) => console.error('Error fetching master lokasi:', e));
  };

  useEffect(() => {
    loadMasterLokasi();
    loadLokasiSaldo();

    const handleSync = () => {
      loadMasterLokasi();
      loadLokasiSaldo();
      loadHistory();
    };

    window.addEventListener('master_data_updated', handleSync);
    window.addEventListener('gorong_gorong_updated', handleSync);
    return () => {
      window.removeEventListener('master_data_updated', handleSync);
      window.removeEventListener('gorong_gorong_updated', handleSync);
    };
  }, []);

  // 2. Load Riwayat Transaksi (Paginasi Prev / Next)
  const loadHistory = async (targetPage = 1) => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`/api/gorong-gorong/order?limit=25&page=${targetPage}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setHistoryList(data.data);
        setHistoryPage(data.page || targetPage);
        setHistoryTotalPages(data.totalPages || 1);
        setHistoryTotalCount(data.total || data.data.length);
      }
    } catch (e) {
      console.error('Error fetching history:', e);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  // Click Outside Listener untuk menutup dropdown & kalender
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.lokasi-pengirim-dropdown-container') && !target.closest('.lokasi-penerima-dropdown-container') && !target.closest('.lokasi-dropdown-container')) {
        setSlots((prev) =>
          prev.map((s) => ({
            ...s,
            isDropdownOpen: false,
            isDropdownPengirimOpen: false,
            isDropdownPenerimaOpen: false,
          }))
        );
      }
      if (!target.closest('.jenis-dropdown-container')) {
        setIsJenisDropdownOpen(false);
      }
      if (!target.closest('.edit-lokasi-dropdown-container')) {
        setIsEditLokasiDropdownOpen(false);
      }
      if (!target.closest('.edit-lokasi-asal-dropdown-container')) {
        setIsEditLokasiAsalDropdownOpen(false);
      }
      if (!target.closest('.datepicker-container')) {
        setIsCalendarOpen(false);
      }
      if (!target.closest('.edit-datepicker-container')) {
        setIsEditCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Helper Format Tanggal Order Terakhir (DD-MM-YYYY WIB)
  const formatShortDateWib = (iso?: string | null) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
      .format(d)
      .replace(/\//g, '-');
  };

  // Helper Update Slot
  const updateSlot = (id: string, updates: Partial<LocationSlot>) => {
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };

  // Tambah Slot Baru
  const handleAddSlot = () => {
    setSlots((prev) => [...prev, createEmptySlot(`slot-${Date.now()}`)]);
  };

  // Hapus Slot
  const handleRemoveSlot = (id: string) => {
    setSlots((prev) => prev.filter((s) => s.id !== id));
  };

  // Reset Seluruh Form
  const handleResetForm = () => {
    setSlots([
      createEmptySlot('slot-1'),
      createEmptySlot('slot-2'),
      createEmptySlot('slot-3'),
    ]);
    setJenisTransaksi(
      isTKVerifikatorFE || isUserFE
        ? 'DROP'
        : isKepalaWilayah
        ? 'ORDER'
        : ''
    );
    setTanggal('');
    setKeterangan('');
    setNotification(null);
  };

  // Format Display Tanggal DD/MM/YYYY
  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr || dateStr === '-') return 'Pilih Tanggal';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dateStr;
  };

  // Render Grid Kalender Popover
  const renderCalendarGrid = () => {
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay(); // 0 = Minggu
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    const blanks = Array.from({ length: firstDayIndex });
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const isCurrentSelected = (d: number) => {
      const target = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return tanggal === target;
    };

    return (
      <div className="space-y-2">
        {/* Day Name Headers */}
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
          {dayNames.map((n) => (
            <div key={n} className="py-1">{n}</div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {blanks.map((_, i) => (
            <div key={`blank-${i}`} className="p-1.5" />
          ))}
          {days.map((d) => {
            const selected = isCurrentSelected(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  const newDate = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                  setTanggal(newDate);
                  setIsCalendarOpen(false);
                }}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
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
    );
  };

  // Submit Handler Multi-Slot Batch
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotification(null);

    if (isFormInputViewOnly) {
      setNotification({
        type: 'error',
        message: 'Akun Anda dalam mode tinjauan (view only). Anda tidak memiliki izin untuk menyimpan data.',
      });
      return;
    }

    if (!jenisTransaksi) {
      setNotification({
        type: 'error',
        message: 'Silakan pilih Jenis Data terlebih dahulu (Order, Drop, Pasang Manual, atau Pindah Lokasi).',
      });
      return;
    }

    const isPindah = jenisTransaksi === 'PINDAH_LOKASI';

    // Auto-resolve slots yang diketik manual jika belum dipilih lewat dropdown
    const resolvedSlots = slots.map((s) => {
      if (isPindah) {
        let pengirim = s.selectedLokasiPengirim;
        let wilPengirim = s.autoWilayahPengirim;
        if (!pengirim && s.searchLokasiPengirimInput.trim()) {
          const cleanInput = s.searchLokasiPengirimInput.trim().toUpperCase();
          const found = lokasiSaldoList.find((m) => m.lokasi.trim().toUpperCase() === cleanInput) ||
                        masterLokasiList.find((m) => m.lokasi.trim().toUpperCase() === cleanInput);
          pengirim = found ? found.lokasi : cleanInput;
          wilPengirim = found?.strucPlant || found?.wilayah || 'AW01';
        }

        let penerima = s.selectedLokasiPenerima || s.selectedLokasi;
        let wilPenerima = s.autoWilayahPenerima || s.autoWilayah;
        if (!penerima && s.searchLokasiPenerimaInput.trim()) {
          const cleanInput = s.searchLokasiPenerimaInput.trim().toUpperCase();
          const found = masterLokasiList.find((m) => m.lokasi.trim().toUpperCase() === cleanInput);
          penerima = found ? found.lokasi : cleanInput;
          wilPenerima = found?.strucPlant || 'AW01';
        }

        return {
          ...s,
          selectedLokasiPengirim: pengirim,
          autoWilayahPengirim: wilPengirim,
          selectedLokasiPenerima: penerima,
          autoWilayahPenerima: wilPenerima,
        };
      } else {
        let selectedLok = s.selectedLokasi || s.selectedLokasiPenerima;
        let autoWil = s.autoWilayah || s.autoWilayahPenerima;

        if (!selectedLok && s.searchLokasiInput.trim()) {
          const cleanInput = s.searchLokasiInput.trim().toUpperCase();
          const found = masterLokasiList.find((m) => m.lokasi.trim().toUpperCase() === cleanInput);
          selectedLok = found ? found.lokasi : cleanInput;
          autoWil = found?.strucPlant || 'AW01';
        }

        return {
          ...s,
          selectedLokasi: selectedLok,
          autoWilayah: autoWil,
        };
      }
    });

    // Filter slot yang terisi lokasi
    const filledSlots = resolvedSlots.filter((s) =>
      isPindah
        ? (s.selectedLokasiPenerima.trim() !== '' || s.selectedLokasiPengirim.trim() !== '')
        : (s.selectedLokasi.trim() !== '')
    );

    if (filledSlots.length === 0) {
      setNotification({
        type: 'error',
        message: isPindah
          ? 'Silakan pilih lokasi pengirim dan/atau lokasi penerima, serta isi jumlah gorong-gorong.'
          : 'Silakan pilih minimal 1 lokasi dan isi jumlah gorong-gorong.',
      });
      return;
    }

    // Validasi Ketat: Lokasi wajib terdaftar di master database sistem & sesuai wilayah tugas pengguna
    for (const s of filledSlots) {
      if (isPindah) {
        if (s.selectedLokasiPengirim) {
          const mPengirim = masterLokasiList.find(
            (m) => m.lokasi?.trim().toUpperCase() === s.selectedLokasiPengirim.trim().toUpperCase()
          );
          if (!mPengirim) {
            setNotification({
              type: 'error',
              message: `Lokasi pengirim '${s.selectedLokasiPengirim}' tidak terdaftar di sistem! Harap pilih lokasi resmi yang tersedia di dropdown (contoh: pastikan ada angka 0 seperti 085C).`,
            });
            return;
          }
          if (assignedWilayah && (mPengirim.strucPlant || mPengirim.wilayah || 'AW01') !== assignedWilayah) {
            setNotification({
              type: 'error',
              message: `Lokasi pengirim '${s.selectedLokasiPengirim}' (${mPengirim.strucPlant || mPengirim.wilayah || 'AW01'}) bukan bagian dari wilayah tugas Anda (${assignedWilayah})!`,
            });
            return;
          }
        }
        if (s.selectedLokasiPenerima) {
          const isValidPenerima = masterLokasiList.some(
            (m) => m.lokasi?.trim().toUpperCase() === s.selectedLokasiPenerima.trim().toUpperCase()
          );
          if (!isValidPenerima) {
            setNotification({
              type: 'error',
              message: `Lokasi penerima '${s.selectedLokasiPenerima}' tidak terdaftar di sistem! Harap pilih lokasi resmi yang tersedia di dropdown (contoh: pastikan ada angka 0 seperti 085C).`,
            });
            return;
          }
        }
      } else {
        const matchLokasi = masterLokasiList.find(
          (m) => m.lokasi?.trim().toUpperCase() === s.selectedLokasi.trim().toUpperCase()
        );
        if (!matchLokasi) {
          setNotification({
            type: 'error',
            message: `Lokasi '${s.selectedLokasi}' tidak terdaftar di sistem! Harap pilih lokasi resmi yang tersedia di dropdown (contoh: pastikan ada angka 0 seperti 085C).`,
          });
          return;
        }
        if (assignedWilayah && (matchLokasi.strucPlant || matchLokasi.wilayah || 'AW01') !== assignedWilayah) {
          setNotification({
            type: 'error',
            message: `Lokasi '${s.selectedLokasi}' (${matchLokasi.strucPlant || matchLokasi.wilayah || 'AW01'}) bukan bagian dari wilayah tugas Anda (${assignedWilayah})! Anda hanya dapat menginput data untuk petak wilayah ${assignedWilayah}.`,
          });
          return;
        }
      }
    }

    // Validasi kuantiti per slot
    for (const s of filledSlots) {
      const n40 = parseInt(s.qtyD40 || '0', 10);
      const n60 = parseInt(s.qtyD60 || '0', 10);
      const n80 = parseInt(s.qtyD80 || '0', 10);
      const n100 = parseInt(s.qtyD100 || '0', 10);

      if (n40 === 0 && n60 === 0 && n80 === 0 && n100 === 0) {
        const targetName = isPindah
          ? (s.selectedLokasiPenerima || s.selectedLokasiPengirim)
          : s.selectedLokasi;
        setNotification({
          type: 'error',
          message: `Minimal salah satu diameter (Ø40, Ø60, Ø80, atau Ø100) pada lokasi ${targetName} harus diisi lebih dari 0.`,
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const mappedUserRole = isTKVerifikatorFE || isUserFE
        ? 'VERIFIKATOR_FE'
        : isMandorWilayah
        ? 'MANDOR_WILAYAH'
        : isKepalaWilayah
        ? 'KEPALA_WILAYAH'
        : user?.role
        ? user.role.toUpperCase()
        : isAdmin
        ? 'ADMIN'
        : 'USER';

      const payloadItems = filledSlots.map((s) => {
        if (isPindah) {
          const destLok = s.selectedLokasiPenerima || s.selectedLokasiPengirim;
          const srcLok = s.selectedLokasiPengirim && s.selectedLokasiPenerima && s.selectedLokasiPengirim !== s.selectedLokasiPenerima
            ? s.selectedLokasiPengirim
            : null;
          const wil = s.autoWilayahPenerima || s.autoWilayahPengirim || 'AW01';

          return {
            lokasi: destLok,
            lokasiPenerima: destLok,
            lokasiPengirim: srcLok,
            wilayah: wil,
            jenisTransaksi: 'DROP',
            qtyD40: parseInt(s.qtyD40 || '0', 10),
            qtyD60: parseInt(s.qtyD60 || '0', 10),
            qtyD80: parseInt(s.qtyD80 || '0', 10),
            qtyD100: parseInt(s.qtyD100 || '0', 10),
            tanggal,
            keterangan,
            createdBy: user?.name || roleDisplayName || (isAdmin ? 'Admin FE' : 'User'),
            userRole: mappedUserRole,
          };
        } else {
          return {
            lokasi: s.selectedLokasi,
            lokasiPenerima: s.selectedLokasi,
            lokasiPengirim: null,
            wilayah: s.autoWilayah || 'AW01',
            jenisTransaksi,
            qtyD40: parseInt(s.qtyD40 || '0', 10),
            qtyD60: parseInt(s.qtyD60 || '0', 10),
            qtyD80: parseInt(s.qtyD80 || '0', 10),
            qtyD100: parseInt(s.qtyD100 || '0', 10),
            tanggal,
            keterangan,
            createdBy: user?.name || roleDisplayName || (isAdmin ? 'Admin FE' : 'User'),
            userRole: mappedUserRole,
          };
        }
      });

      const res = await fetch('/api/gorong-gorong/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: payloadItems }),
      });

      const data = await res.json();
      if (data.success) {
        setNotification({ type: 'success', message: data.message });
        handleResetForm();
        loadHistory(1);
        loadLokasiSaldo();
        // Trigger auto-refresh pada modul Monitor Gorong-Gorong
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gorong_gorong_updated'));
        }
      } else {
        setNotification({ type: 'error', message: data.message });
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Terjadi kesalahan sistem saat menyimpan.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // State untuk Modal Edit Riwayat Transaksi (Khusus Super Admin & Admin)
  const [editingTrx, setEditingTrx] = useState<any | null>(null);
  const [editJenisTransaksi, setEditJenisTransaksi] = useState<'ORDER' | 'DROP' | 'PASANG_MANUAL' | 'PINDAH_LOKASI'>('ORDER');
  const [editLokasi, setEditLokasi] = useState<string>('');
  const [editLokasiSearch, setEditLokasiSearch] = useState<string>('');
  const [isEditLokasiDropdownOpen, setIsEditLokasiDropdownOpen] = useState<boolean>(false);
  const [editWilayah, setEditWilayah] = useState<string>('');
  // Khusus Pindah Lokasi:
  const [editLokasiAsal, setEditLokasiAsal] = useState<string>('');
  const [editLokasiAsalSearch, setEditLokasiAsalSearch] = useState<string>('');
  const [isEditLokasiAsalDropdownOpen, setIsEditLokasiAsalDropdownOpen] = useState<boolean>(false);
  const [editWilayahAsal, setEditWilayahAsal] = useState<string>('');
  const [editTanggal, setEditTanggal] = useState<string>('');
  const [editQtyD40, setEditQtyD40] = useState<number | string>(0);
  const [editQtyD60, setEditQtyD60] = useState<number | string>(0);
  const [editQtyD80, setEditQtyD80] = useState<number | string>(0);
  const [editQtyD100, setEditQtyD100] = useState<number | string>(0);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [isEditCalendarOpen, setIsEditCalendarOpen] = useState<boolean>(false);
  const [editCalendarMonth, setEditCalendarMonth] = useState<number>(new Date().getMonth());
  const [editCalendarYear, setEditCalendarYear] = useState<number>(new Date().getFullYear());

  // Render Grid Kalender Popover Modal Edit
  const renderEditCalendarGrid = () => {
    const daysInMonth = new Date(editCalendarYear, editCalendarMonth + 1, 0).getDate();
    const firstDayIndex = new Date(editCalendarYear, editCalendarMonth, 1).getDay(); // 0 = Minggu
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    const blanks = Array.from({ length: firstDayIndex });
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const isCurrentSelected = (d: number) => {
      const target = `${editCalendarYear}-${String(editCalendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return editTanggal === target;
    };

    return (
      <div className="space-y-1.5">
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
          {dayNames.map((n) => (
            <div key={`edit-dn-${n}`} className="py-0.5">{n}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {blanks.map((_, i) => (
            <div key={`edit-blank-${i}`} className="p-1" />
          ))}
          {days.map((d) => {
            const selected = isCurrentSelected(d);
            return (
              <button
                key={`edit-d-${d}`}
                type="button"
                onClick={() => {
                  const newDate = `${editCalendarYear}-${String(editCalendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                  setEditTanggal(newDate);
                  setIsEditCalendarOpen(false);
                }}
                className={`py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selected
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // Filter pilihan lokasi untuk Modal Edit (Dibatasi ketat sesuai wilayah tugas user)
  const filteredEditLokasiOptions = masterLokasiList
    .filter((it) => {
      const matchSearch = it.lokasi.toLowerCase().includes((editLokasiSearch || '').toLowerCase());
      const itemWil = (it.strucPlant || it.wilayah || '').trim().toUpperCase();
      const matchWil = !assignedWilayah || itemWil === assignedWilayah.trim().toUpperCase();
      return matchSearch && matchWil;
    })
    .slice(0, 15);

  const filteredEditLokasiAsalOptions = (lokasiSaldoList.length > 0 ? lokasiSaldoList : masterLokasiList)
    .filter((it) => {
      const matchSearch = it.lokasi.toLowerCase().includes((editLokasiAsalSearch || '').toLowerCase());
      const itemWil = (it.strucPlant || it.wilayah || '').trim().toUpperCase();
      const matchWil = !assignedWilayah || itemWil === assignedWilayah.trim().toUpperCase();
      return matchSearch && matchWil;
    })
    .slice(0, 15);

  // Hak Akses Aksi Riwayat Transaksi (default role + pengecualian per akun dari Super Admin):
  const portalPerms = getPortalPermissions('gorong_gorong');
  const canEditTrx = !isFormInputViewOnly && portalPerms.canEditTransactions;
  const canDeleteTrx = !isFormInputViewOnly && portalPerms.canDeleteTransactions;
  // Kolom Aksi hanya tampil jika user memiliki hak Edit atau Hapus
  const canShowActionColumn = canEditTrx || canDeleteTrx;

  const handleOpenEditModal = (item: any) => {
    setEditingTrx(item);
    const isPindah = !!item.lokasiAsal;
    const initialJenis = isPindah ? 'PINDAH_LOKASI' : (item.jenisTransaksi || 'ORDER');
    setEditJenisTransaksi(initialJenis);

    // Lokasi & Auto-Wilayah
    const lok = item.lokasi || '';
    setEditLokasi(lok);
    setEditLokasiSearch(lok);
    const mWil = masterLokasiList.find((m) => m.lokasi?.trim().toUpperCase() === lok.trim().toUpperCase())?.strucPlant || item.wilayah || 'AW01';
    setEditWilayah(mWil);

    // Lokasi Asal (jika pindah lokasi)
    const lokAsal = item.lokasiAsal || '';
    setEditLokasiAsal(lokAsal);
    setEditLokasiAsalSearch(lokAsal);
    const mWilAsal = masterLokasiList.find((m) => m.lokasi?.trim().toUpperCase() === lokAsal.trim().toUpperCase())?.strucPlant || 'AW01';
    setEditWilayahAsal(mWilAsal);

    const dStr = item.tanggal
      ? new Date(item.tanggal).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    setEditTanggal(dStr);
    const dObj = new Date(dStr);
    if (!isNaN(dObj.getTime())) {
      setEditCalendarYear(dObj.getFullYear());
      setEditCalendarMonth(dObj.getMonth());
    }
    setIsEditCalendarOpen(false);
    setEditQtyD40(item.qtyD40 ?? 0);
    setEditQtyD60(item.qtyD60 ?? 0);
    setEditQtyD80(item.qtyD80 ?? 0);
    setEditQtyD100(item.qtyD100 ?? 0);
    setIsEditLokasiDropdownOpen(false);
    setIsEditLokasiAsalDropdownOpen(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrx) return;

    if (!editLokasi.trim()) {
      alert('Silakan pilih lokasi yang valid.');
      return;
    }

    const isValidEditLokasi = masterLokasiList.some(
      (m) => m.lokasi?.trim().toUpperCase() === editLokasi.trim().toUpperCase()
    );
    if (!isValidEditLokasi) {
      alert(`Lokasi '${editLokasi}' tidak terdaftar di sistem! Harap pilih lokasi resmi yang tersedia di pilihan dropdown (contoh: pastikan ada angka 0 seperti 085C).`);
      return;
    }

    if (assignedWilayah) {
      const matchEditLokasi = masterLokasiList.find(
        (m) => m.lokasi?.trim().toUpperCase() === editLokasi.trim().toUpperCase()
      );
      const wilLok = (matchEditLokasi?.strucPlant || matchEditLokasi?.wilayah || 'AW01').trim().toUpperCase();
      if (wilLok !== assignedWilayah.trim().toUpperCase()) {
        alert(`Akses Ditolak: Lokasi '${editLokasi}' (${wilLok}) bukan bagian dari wilayah tugas Anda (${assignedWilayah})!`);
        return;
      }
    }

    if (editJenisTransaksi === 'PINDAH_LOKASI') {
      if (!editLokasiAsal.trim()) {
        alert('Silakan pilih lokasi pengirim (asal) untuk pindah lokasi.');
        return;
      }
      const isValidEditAsal = masterLokasiList.some(
        (m) => m.lokasi?.trim().toUpperCase() === editLokasiAsal.trim().toUpperCase()
      );
      if (!isValidEditAsal) {
        alert(`Lokasi pengirim (asal) '${editLokasiAsal}' tidak terdaftar di sistem! Harap pilih lokasi resmi yang tersedia.`);
        return;
      }
      if (assignedWilayah) {
        const matchEditAsal = masterLokasiList.find(
          (m) => m.lokasi?.trim().toUpperCase() === editLokasiAsal.trim().toUpperCase()
        );
        const wilAsal = (matchEditAsal?.strucPlant || matchEditAsal?.wilayah || 'AW01').trim().toUpperCase();
        if (wilAsal !== assignedWilayah.trim().toUpperCase()) {
          alert(`Akses Ditolak: Lokasi pengirim (asal) '${editLokasiAsal}' (${wilAsal}) bukan bagian dari wilayah tugas Anda (${assignedWilayah})!`);
          return;
        }
      }
    }

    if (
      editJenisTransaksi === 'PINDAH_LOKASI' &&
      editLokasi.trim().toUpperCase() === editLokasiAsal.trim().toUpperCase()
    ) {
      alert('Lokasi pengirim dan lokasi penerima tidak boleh sama.');
      return;
    }

    const q40 = Math.round(Number(editQtyD40) || 0);
    const q60 = Math.round(Number(editQtyD60) || 0);
    const q80 = Math.round(Number(editQtyD80) || 0);
    const q100 = Math.round(Number(editQtyD100) || 0);

    if (q40 === 0 && q60 === 0 && q80 === 0 && q100 === 0) {
      alert('Minimal salah satu diameter (Ø40, Ø60, Ø80, atau Ø100) harus lebih dari 0.');
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch('/api/gorong-gorong/order', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingTrx.id,
          jenisTransaksi: editJenisTransaksi,
          lokasi: editLokasi.trim().toUpperCase(),
          lokasiAsal: editJenisTransaksi === 'PINDAH_LOKASI' ? editLokasiAsal.trim().toUpperCase() : null,
          wilayah: editWilayah || 'AW01',
          tanggal: editTanggal,
          qtyD40: q40,
          qtyD60: q60,
          qtyD80: q80,
          qtyD100: q100,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setNotification({
          type: 'success',
          message: data.message || 'Transaksi berhasil diperbarui.',
        });
        setEditingTrx(null);
        await loadHistory(historyPage);
        loadLokasiSaldo();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gorong_gorong_updated'));
          window.dispatchEvent(
            new CustomEvent('master_data_updated', { detail: { type: 'order' } })
          );
        }
      } else {
        setNotification({
          type: 'error',
          message: data.message || 'Gagal memperbarui transaksi.',
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Terjadi kesalahan sistem saat memperbarui transaksi.',
      });
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete Handler
  const handleDeleteTrx = async (id: number) => {
    if (!canDeleteTrx) {
      setNotification({
        type: 'error',
        message: 'Anda tidak memiliki izin untuk menghapus data riwayat transaksi.',
      });
      return;
    }
    if (!confirm('Apakah Anda yakin ingin menghapus data riwayat transaksi ini?')) return;
    try {
      const res = await fetch(`/api/gorong-gorong/order?id=${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': user?.role || (isAdmin ? 'admin' : 'user'),
        },
      });
      const data = await res.json();
      if (data.success) {
        setHistoryList((prev) => prev.filter((r) => r.id !== id));
        loadHistory(historyPage);
        loadLokasiSaldo();
        setNotification({ type: 'success', message: data.message || 'Transaksi berhasil dihapus.' });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gorong_gorong_updated'));
          window.dispatchEvent(
            new CustomEvent('master_data_updated', { detail: { type: 'order' } })
          );
        }
      } else {
        setNotification({ type: 'error', message: data.message || 'Gagal menghapus transaksi.' });
      }
    } catch (e: any) {
      console.error('Error deleting transaction:', e);
      setNotification({ type: 'error', message: e.message || 'Terjadi kesalahan sistem saat menghapus transaksi.' });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-5xl mx-auto w-full max-w-full overflow-x-hidden animate-in fade-in duration-300">
      {/* 1. HEADER INFO & ROLE BADGE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F58220] shadow-[0_0_8px_#F58220] shrink-0" />
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight break-words">
              Form Order &amp; Input Gorong-Gorong
            </h2>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium leading-relaxed break-words">
            Formulir pencatatan permintaan kebutuhan (Order), konfirmasi pengiriman (Drop), dan pemasangan manual di lapangan.
          </p>
        </div>

        {/* User Role Indicator (Sejajar dan muat rapi dalam card) */}
        <div className="inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 max-w-full">
          <div className="p-1.5 rounded-lg bg-[#00873D]/15 text-[#00873D] shrink-0">
            {isAdmin ? <Shield className="w-4 h-4" /> : <User className="w-4 h-4" />}
          </div>
          <div className="text-left min-w-0">
            <span className="text-[10px] block text-slate-400 font-bold uppercase tracking-wider leading-none mb-0.5">
              Hak Akses
            </span>
            <span className="text-xs font-black text-slate-800 dark:text-slate-200 break-words">
              {roleDisplayName || 'User'}
              {isFormInputViewOnly
                ? ' (View Only)'
                : isTKVerifikatorFE
                ? ' (Khusus Drop)'
                : isMandorWilayah
                ? ' (Pasang & Pindah)'
                : isKepalaWilayah
                ? ' (Order, Pasang & Pindah)'
                : ' (Akses Penuh)'}
            </span>
          </div>
        </div>
      </div>

      {/* BANNER MODE TINJAUAN (VIEW ONLY) */}
      {isFormInputViewOnly && (
        <div className="p-3.5 sm:p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-amber-800 dark:text-amber-300 text-xs font-medium">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Mode Tinjauan (View Only):</strong> Akun Anda memiliki izin melihat riwayat dan rincian transaksi tanpa akses menambah atau mengubah data.
          </span>
        </div>
      )}

      {/* NOTIFIKASI FEEDBACK */}
      {notification && (
        <div
          className={`p-3.5 sm:p-4 rounded-xl flex items-center gap-2.5 sm:gap-3 border text-xs font-semibold animate-in slide-in-from-top-2 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
              : 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="break-words">{notification.message}</span>
        </div>
      )}

      {/* 2. KARTU FORMULIR INPUT */}
      <div className="p-3.5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs backdrop-blur-md w-full max-w-full">
        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          {/* Header Global: Jenis Data & Tanggal Transaksi */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5 p-3 sm:p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60">
            {/* Dropdown Jenis Data dengan panah berputar */}
            <div className="relative jenis-dropdown-container">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#009EE2]" />
                <span>Jenis Data *</span>
              </label>

              <div
                onClick={() => {
                  if (!isTKVerifikatorFE && !isFormInputViewOnly) {
                    setIsJenisDropdownOpen((prev) => !prev);
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between transition-colors ${
                  isTKVerifikatorFE || isFormInputViewOnly
                    ? 'cursor-default bg-slate-50 dark:bg-slate-800/80 opacity-90'
                    : 'cursor-pointer shadow-2xs hover:border-[#00873D]'
                }`}
              >
                <span className={!jenisTransaksi ? 'text-slate-400 font-normal' : ''}>
                  {jenisTransaksi === 'ORDER'
                    ? 'Order'
                    : jenisTransaksi === 'DROP'
                    ? 'Drop'
                    : jenisTransaksi === 'PASANG_MANUAL'
                    ? 'Pasang Manual'
                    : jenisTransaksi === 'PINDAH_LOKASI'
                    ? 'Pindah Lokasi'
                    : 'Pilih Jenis Transaksi'}
                </span>
                {!isTKVerifikatorFE && !isFormInputViewOnly && (
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      isJenisDropdownOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                  />
                )}
              </div>

              {isJenisDropdownOpen && !isTKVerifikatorFE && !isFormInputViewOnly && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-150">
                  {/* Order: Ditampilkan untuk Admin, Kepala Wilayah, Management (Dikecualikan untuk Mandor Wilayah dan TK Verifikator FE) */}
                  {!isMandorWilayah && !isTKVerifikatorFE && !isUserFE && (isAdmin || isSuperAdmin || isKepalaWilayah || isManagement) && (
                    <button
                      type="button"
                      onClick={() => {
                        setJenisTransaksi('ORDER');
                        setIsJenisDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                        jenisTransaksi === 'ORDER'
                          ? 'bg-[#00873D]/10 text-[#00873D]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span>Order</span>
                      {jenisTransaksi === 'ORDER' && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                    </button>
                  )}

                  {/* Drop: Ditampilkan untuk Admin, TK Verifikator FE, dan Management (Dikecualikan untuk Mandor Wilayah) */}
                  {!isMandorWilayah && (isAdmin || isSuperAdmin || isTKVerifikatorFE || isUserFE || isManagement) && (
                    <button
                      type="button"
                      onClick={() => {
                        setJenisTransaksi('DROP');
                        setIsJenisDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                        jenisTransaksi === 'DROP'
                          ? 'bg-[#00873D]/10 text-[#00873D]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span>Drop</span>
                      {jenisTransaksi === 'DROP' && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                    </button>
                  )}

                  {/* Pasang Manual: Ditampilkan untuk Admin, Mandor Wilayah, Kepala Wilayah (Dikecualikan untuk TK Verifikator FE) */}
                  {(isAdmin || isSuperAdmin || isMandorWilayah || isKepalaWilayah || isManagement) && !isTKVerifikatorFE && !isUserFE && (
                    <button
                      type="button"
                      onClick={() => {
                        setJenisTransaksi('PASANG_MANUAL');
                        setIsJenisDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                        jenisTransaksi === 'PASANG_MANUAL'
                          ? 'bg-[#00873D]/10 text-[#00873D]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span>Pasang Manual</span>
                      {jenisTransaksi === 'PASANG_MANUAL' && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                    </button>
                  )}

                  {/* Pindah Lokasi: Ditampilkan untuk Admin, Mandor Wilayah, Kepala Wilayah (Dikecualikan untuk TK Verifikator FE) */}
                  {(isAdmin || isSuperAdmin || isMandorWilayah || isKepalaWilayah || isManagement) && !isTKVerifikatorFE && !isUserFE && (
                    <button
                      type="button"
                      onClick={() => {
                        setJenisTransaksi('PINDAH_LOKASI');
                        setIsJenisDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                        jenisTransaksi === 'PINDAH_LOKASI'
                          ? 'bg-[#00873D]/10 text-[#00873D]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span>Pindah Lokasi</span>
                      {jenisTransaksi === 'PINDAH_LOKASI' && <span className="w-1.5 h-1.5 rounded-full bg-[#00873D]" />}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Datepicker: Seluruh area kolom dapat diklik */}
            <div className="relative datepicker-container">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>Tanggal Transaksi</span>
              </label>

              <div
                onClick={() => setIsCalendarOpen((prev) => !prev)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between cursor-pointer shadow-2xs hover:border-[#00873D] transition-colors"
              >
                <span className={!tanggal ? 'text-slate-400' : ''}>{formatDateDisplay(tanggal)}</span>
                <Calendar className="w-4 h-4 text-slate-400" />
              </div>

              {/* Popover Kalender Ala Tabel Data Lahan */}
              {isCalendarOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                  {/* Month & Year Navigation */}
                  <div className="flex items-center justify-between mb-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (calendarMonth === 0) {
                          setCalendarMonth(11);
                          setCalendarYear((y) => y - 1);
                        } else {
                          setCalendarMonth((m) => m - 1);
                        }
                      }}
                      className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    </button>

                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {INDONESIAN_MONTHS[calendarMonth]} {calendarYear}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (calendarMonth === 11) {
                          setCalendarMonth(0);
                          setCalendarYear((y) => y + 1);
                        } else {
                          setCalendarMonth((m) => m + 1);
                        }
                      }}
                      className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                    </button>
                  </div>

                  {/* Kalender Grid */}
                  {renderCalendarGrid()}

                  {/* Tombol Pintas Kosongkan & Hari Ini */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setTanggal('');
                        setIsCalendarOpen(false);
                      }}
                      className="text-[11px] font-bold text-red-500 hover:text-red-600 hover:underline cursor-pointer"
                    >
                      Kosongkan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setCalendarYear(now.getFullYear());
                        setCalendarMonth(now.getMonth());
                        setTanggal(now.toISOString().slice(0, 10));
                        setIsCalendarOpen(false);
                      }}
                      className="text-[11px] font-bold text-[#00873D] hover:underline cursor-pointer"
                    >
                      Hari Ini
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Info Wilayah Tugas Pengguna (Khusus Mandor Wilayah) */}
          {assignedWilayah && (
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 shadow-2xs">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <div className="flex-1">
                <span className="font-bold">Wilayah Tugas Anda: {assignedWilayah}</span>
                <span className="text-emerald-700/80 dark:text-emerald-400/80 ml-1.5">
                  — Form input otomatis dikunci khusus untuk petak lokasi di wilayah {assignedWilayah}.
                </span>
              </div>
            </div>
          )}

          {/* DAFTAR SLOT LOKASI (DEFAULT 3 SLOT) */}
          <div className="space-y-4">
            {slots.map((slot, index) => {
              const filteredLokasiOptions = masterLokasiList
                .filter((item) => {
                  const matchSearch = item.lokasi.toUpperCase().includes((slot.searchLokasiInput || '').toUpperCase());
                  const matchWilayah = !assignedWilayah || (item.strucPlant || item.wilayah) === assignedWilayah;
                  return matchSearch && matchWilayah;
                })
                .slice(0, 30);

              const filteredPengirimOptions = lokasiSaldoList
                .filter((item) => {
                  const matchSearch = item.lokasi.toUpperCase().includes((slot.searchLokasiPengirimInput || '').toUpperCase());
                  const matchWilayah = !assignedWilayah || (item.strucPlant || item.wilayah) === assignedWilayah;
                  return matchSearch && matchWilayah;
                })
                .slice(0, 30);

              const filteredPenerimaOptions = masterLokasiList
                .filter((item) =>
                  item.lokasi.toUpperCase().includes((slot.searchLokasiPenerimaInput || '').toUpperCase())
                )
                .slice(0, 30);

              const selectedOrderMeta =
                jenisTransaksi === 'ORDER' && slot.selectedLokasi
                  ? masterLokasiList.find(
                      (item) =>
                        item.lokasi.trim().toUpperCase() === slot.selectedLokasi.trim().toUpperCase()
                    ) || null
                  : null;

              return (
                <div
                  key={slot.id}
                  className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-800/30 border-2 border-slate-200 dark:border-slate-700 shadow-2xs space-y-3 sm:space-y-3.5 relative"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-xs font-black text-[#00873D] dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#00873D]" />
                      Lokasi {index + 1}
                    </span>

                    {slots.length > 1 && !isFormInputViewOnly && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(slot.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        title={`Hapus Lokasi ${index + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {jenisTransaksi === 'PINDAH_LOKASI' ? (
                    /* Format Pindah Lokasi: Dua Kotak Pilih Lokasi (Pengirim / Asal & Penerima / Tujuan) */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                      {/* Kotak 1: Lokasi Pengirim (Asal) */}
                      <div className="relative lokasi-pengirim-dropdown-container">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-rose-500" />
                            <span>Lokasi Pengirim (Asal)</span>
                          </label>
                          {slot.autoWilayahPengirim && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                              Wilayah: {slot.autoWilayahPengirim}
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            value={slot.searchLokasiPengirimInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              const match = lokasiSaldoList.find(
                                (item) =>
                                  item.lokasi.trim().toUpperCase() === val.trim().toUpperCase() &&
                                  (!assignedWilayah || (item.strucPlant || item.wilayah) === assignedWilayah)
                              );
                              updateSlot(slot.id, {
                                searchLokasiPengirimInput: val,
                                isDropdownPengirimOpen: true,
                                selectedLokasiPengirim: match ? match.lokasi : val.trim().toUpperCase(),
                                autoWilayahPengirim: match ? (match.strucPlant || match.wilayah || 'AW01') : (assignedWilayah || slot.autoWilayahPengirim),
                              });
                            }}
                            onBlur={() => {
                              if (slot.searchLokasiPengirimInput.trim()) {
                                const match = lokasiSaldoList.find(
                                  (item) =>
                                    item.lokasi.trim().toUpperCase() === slot.searchLokasiPengirimInput.trim().toUpperCase() &&
                                    (!assignedWilayah || (item.strucPlant || item.wilayah) === assignedWilayah)
                                );
                                if (match) {
                                  updateSlot(slot.id, {
                                    selectedLokasiPengirim: match.lokasi,
                                    autoWilayahPengirim: match.strucPlant || match.wilayah || 'AW01',
                                    searchLokasiPengirimInput: match.lokasi,
                                  });
                                }
                              }
                            }}
                            onFocus={() => updateSlot(slot.id, { isDropdownPengirimOpen: true })}
                            placeholder="Pilih lokasi pengirim yang memiliki saldo..."
                            className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                          />

                          {slot.searchLokasiPengirimInput ? (
                            <button
                              type="button"
                              onClick={() => {
                                updateSlot(slot.id, {
                                  searchLokasiPengirimInput: '',
                                  selectedLokasiPengirim: '',
                                  autoWilayahPengirim: '',
                                  isDropdownPengirimOpen: false,
                                });
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                              title="Hapus / Reset Lokasi Pengirim"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          ) : (
                            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          )}
                        </div>

                        {/* Rincian Sisa Saldo Tersedia pada Lokasi Pengirim */}
                        {slot.selectedLokasiPengirim && (
                          <div className="mt-1.5 text-[10.5px] leading-tight flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-600 dark:text-slate-400">Saldo Tersedia:</span>
                            {(() => {
                              const match = lokasiSaldoList.find(
                                (l) => l.lokasi.trim().toUpperCase() === slot.selectedLokasiPengirim.trim().toUpperCase()
                              );
                              if (!match) {
                                return (
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium italic">
                                    (Lokasi belum memiliki catatan saldo di database)
                                  </span>
                                );
                              }
                              return (
                                <span className="font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 text-[10px]">
                                  Ø40: {match.saldoD40} &bull; Ø60: {match.saldoD60} &bull; Ø80: {match.saldoD80} &bull; Ø100: {match.saldoD100} (Total: {match.totalSaldo})
                                </span>
                              );
                            })()}
                          </div>
                        )}

                        {/* Dropdown Options Pengirim (Hanya yang memiliki saldo) */}
                        {slot.isDropdownPengirimOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1 max-h-48 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                            {filteredPengirimOptions.length === 0 ? (
                              <div className="px-3 py-2 text-xs text-slate-400 text-center">
                                Tidak ada lokasi bersaldo yang sesuai
                              </div>
                            ) : (
                              filteredPengirimOptions.map((opt) => (
                                <button
                                  key={`pengirim-${opt.lokasi}`}
                                  type="button"
                                  onClick={() => {
                                    updateSlot(slot.id, {
                                      selectedLokasiPengirim: opt.lokasi,
                                      autoWilayahPengirim: opt.strucPlant || opt.wilayah || 'AW01',
                                      searchLokasiPengirimInput: opt.lokasi,
                                      isDropdownPengirimOpen: false,
                                    });
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer transition-colors"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-rose-600 dark:text-rose-400">{opt.lokasi}</span>
                                    <span className="text-[10px] text-slate-500 font-semibold">{opt.strucPlant || opt.wilayah || 'AW01'}</span>
                                  </div>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                                    Saldo: {opt.totalSaldo}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      {/* Kotak 2: Lokasi Penerima (Tujuan) */}
                      <div className="relative lokasi-penerima-dropdown-container">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#00873D]" />
                            <span>Lokasi Penerima (Tujuan) *</span>
                          </label>
                          {slot.autoWilayahPenerima && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-[#00873D] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                              Wilayah: {slot.autoWilayahPenerima}
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            value={slot.searchLokasiPenerimaInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              const match = masterLokasiList.find(
                                (item) => item.lokasi.trim().toUpperCase() === val.trim().toUpperCase()
                              );
                              updateSlot(slot.id, {
                                searchLokasiPenerimaInput: val,
                                isDropdownPenerimaOpen: true,
                                selectedLokasiPenerima: match ? match.lokasi : val.trim().toUpperCase(),
                                autoWilayahPenerima: match ? (match.strucPlant || 'AW01') : slot.autoWilayahPenerima,
                              });
                            }}
                            onBlur={() => {
                              if (slot.searchLokasiPenerimaInput.trim()) {
                                const match = masterLokasiList.find(
                                  (item) => item.lokasi.trim().toUpperCase() === slot.searchLokasiPenerimaInput.trim().toUpperCase()
                                );
                                if (match) {
                                  updateSlot(slot.id, {
                                    selectedLokasiPenerima: match.lokasi,
                                    autoWilayahPenerima: match.strucPlant || 'AW01',
                                    searchLokasiPenerimaInput: match.lokasi,
                                  });
                                }
                              }
                            }}
                            onFocus={() => updateSlot(slot.id, { isDropdownPenerimaOpen: true })}
                            placeholder="Pilih lokasi penerima / tujuan..."
                            className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00873D] focus:ring-1 focus:ring-[#00873D]"
                          />

                          {slot.searchLokasiPenerimaInput ? (
                            <button
                              type="button"
                              onClick={() => {
                                updateSlot(slot.id, {
                                  searchLokasiPenerimaInput: '',
                                  selectedLokasiPenerima: '',
                                  autoWilayahPenerima: '',
                                  isDropdownPenerimaOpen: false,
                                });
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                              title="Hapus / Reset Lokasi Penerima"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          ) : (
                            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          )}
                        </div>

                        {/* Dropdown Options Penerima */}
                        {slot.isDropdownPenerimaOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1 max-h-48 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                            {filteredPenerimaOptions.length === 0 ? (
                              <div className="px-3 py-2 text-xs text-slate-400 text-center">Lokasi tidak ditemukan</div>
                            ) : (
                              filteredPenerimaOptions.map((opt) => (
                                <button
                                  key={`penerima-${opt.lokasi}`}
                                  type="button"
                                  onClick={() => {
                                    updateSlot(slot.id, {
                                      selectedLokasiPenerima: opt.lokasi,
                                      autoWilayahPenerima: opt.strucPlant || 'AW01',
                                      searchLokasiPenerimaInput: opt.lokasi,
                                      isDropdownPenerimaOpen: false,
                                    });
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer transition-colors"
                                >
                                  <span className="font-bold text-[#00873D]">{opt.lokasi}</span>
                                  <span className="text-[11px] text-slate-500 font-semibold">{opt.strucPlant || 'AW01'}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Format Standar (Order, Drop, Pasang Manual): Kotak 1 Lokasi & Kotak 2 Wilayah Otomatis */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                      {/* Kotak 1: Pilih Lokasi */}
                      <div className="relative lokasi-dropdown-container">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#00873D]" />
                          <span>Pilih Lokasi *</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={slot.searchLokasiInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              const match = masterLokasiList.find(
                                (item) =>
                                  item.lokasi.trim().toUpperCase() === val.trim().toUpperCase() &&
                                  (!assignedWilayah || (item.strucPlant || item.wilayah) === assignedWilayah)
                              );
                              updateSlot(slot.id, {
                                searchLokasiInput: val,
                                isDropdownOpen: true,
                                selectedLokasi: match ? match.lokasi : val.trim().toUpperCase(),
                                autoWilayah: match ? (match.strucPlant || 'AW01') : (assignedWilayah || slot.autoWilayah),
                              });
                            }}
                            onBlur={() => {
                              if (slot.searchLokasiInput.trim()) {
                                const match = masterLokasiList.find(
                                  (item) =>
                                    item.lokasi.trim().toUpperCase() === slot.searchLokasiInput.trim().toUpperCase() &&
                                    (!assignedWilayah || (item.strucPlant || item.wilayah) === assignedWilayah)
                                );
                                if (match) {
                                  updateSlot(slot.id, {
                                    selectedLokasi: match.lokasi,
                                    autoWilayah: match.strucPlant || 'AW01',
                                    searchLokasiInput: match.lokasi,
                                  });
                                }
                              }
                            }}
                            onFocus={() => updateSlot(slot.id, { isDropdownOpen: true })}
                            placeholder="Pilih lokasi petak..."
                            className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00873D] focus:ring-1 focus:ring-[#00873D]"
                          />

                          {slot.searchLokasiInput ? (
                            <button
                              type="button"
                              onClick={() => {
                                updateSlot(slot.id, {
                                  searchLokasiInput: '',
                                  selectedLokasi: '',
                                  autoWilayah: '',
                                  isDropdownOpen: false,
                                });
                              }}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                              title="Hapus / Reset Lokasi"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          ) : (
                            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          )}
                        </div>

                        {/* Dropdown Options */}
                        {slot.isDropdownOpen && (
                          <div className="absolute left-0 right-0 top-full mt-1 max-h-48 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                            {filteredLokasiOptions.length === 0 ? (
                              <div className="px-3 py-2 text-xs text-slate-400 text-center">Lokasi tidak ditemukan</div>
                            ) : (
                              filteredLokasiOptions.map((opt) => (
                                <button
                                  key={opt.lokasi}
                                  type="button"
                                  onClick={() => {
                                    updateSlot(slot.id, {
                                      selectedLokasi: opt.lokasi,
                                      autoWilayah: opt.strucPlant || 'AW01',
                                      searchLokasiInput: opt.lokasi,
                                      isDropdownOpen: false,
                                    });
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                                >
                                  <span className="font-bold text-[#00873D]">{opt.lokasi}</span>
                                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                    {jenisTransaksi === 'ORDER' && (opt.orderTotalPcs ?? 0) > 0 && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800 text-[10px] font-bold">
                                        Order: {(opt.orderTotalPcs ?? 0).toLocaleString('id-ID')} unit •{' '}
                                        {formatShortDateWib(opt.lastOrderDate)}
                                      </span>
                                    )}
                                    <span className="text-[11px] text-slate-500 font-semibold">{opt.strucPlant || 'AW01'}</span>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}

                        {jenisTransaksi === 'ORDER' &&
                          selectedOrderMeta &&
                          (selectedOrderMeta.orderTotalPcs ?? 0) > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>
                                  Sudah Order:{' '}
                                  {(selectedOrderMeta.orderTotalPcs ?? 0).toLocaleString('id-ID')} unit • Order
                                  terakhir: {formatShortDateWib(selectedOrderMeta.lastOrderDate)}
                                </span>
                              </span>
                            </div>
                          )}
                      </div>

                      {/* Kotak 2: Wilayah (Otomatis dari Master Status Lokasi) */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-[#F58220]" />
                          <span>Wilayah</span>
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={slot.autoWilayah || ''}
                          placeholder="Otomatis terisi..."
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/40 border-2 border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  )}

                  {/* Baris 2: Jumlah Gorong-Gorong (Maksimal 3 Angka) */}
                  <div>
                    <div className="mb-2">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#00873D]" />
                        Jumlah Gorong-Gorong (Maksimal 3 Angka)
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                      {/* Kotak 1: Ø40 */}
                      <div className="p-2 sm:p-3 rounded-lg sm:rounded-xl bg-emerald-500/5 dark:bg-emerald-500/10 border-2 border-emerald-500/40 dark:border-emerald-500/60 focus-within:border-emerald-500 transition-all text-center sm:text-left shadow-2xs">
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300 block mb-0.5 sm:mb-1 truncate">
                          Diameter 40 (Ø40)
                        </span>
                        <input
                          type="text"
                          maxLength={3}
                          value={slot.qtyD40}
                          onChange={(e) => {
                            const clean = e.target.value.replace(/\D/g, '').slice(0, 3);
                            updateSlot(slot.id, { qtyD40: clean });
                          }}
                          placeholder="0"
                          className="w-full text-center text-base sm:text-lg font-mono font-black text-slate-900 dark:text-white bg-transparent focus:outline-none py-0.5 sm:py-1"
                        />
                        <span className="text-[9px] sm:text-[10px] text-slate-400 block text-center mt-0.5 font-semibold">pcs</span>
                      </div>

                      {/* Kotak 2: Ø60 */}
                      <div className="p-2 sm:p-3 rounded-lg sm:rounded-xl bg-blue-500/5 dark:bg-blue-500/10 border-2 border-blue-500/40 dark:border-blue-500/60 focus-within:border-blue-500 transition-all text-center sm:text-left shadow-2xs">
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-blue-800 dark:text-blue-300 block mb-0.5 sm:mb-1 truncate">
                          Diameter 60 (Ø60)
                        </span>
                        <input
                          type="text"
                          maxLength={3}
                          value={slot.qtyD60}
                          onChange={(e) => {
                            const clean = e.target.value.replace(/\D/g, '').slice(0, 3);
                            updateSlot(slot.id, { qtyD60: clean });
                          }}
                          placeholder="0"
                          className="w-full text-center text-base sm:text-lg font-mono font-black text-slate-900 dark:text-white bg-transparent focus:outline-none py-0.5 sm:py-1"
                        />
                        <span className="text-[9px] sm:text-[10px] text-slate-400 block text-center mt-0.5 font-semibold">pcs</span>
                      </div>

                      {/* Kotak 3: Ø80 */}
                      <div className="p-2 sm:p-3 rounded-lg sm:rounded-xl bg-amber-500/5 dark:bg-amber-500/10 border-2 border-amber-500/40 dark:border-amber-500/60 focus-within:border-amber-500 transition-all text-center sm:text-left shadow-2xs">
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-amber-800 dark:text-amber-300 block mb-0.5 sm:mb-1 truncate">
                          Diameter 80 (Ø80)
                        </span>
                        <input
                          type="text"
                          maxLength={3}
                          value={slot.qtyD80}
                          onChange={(e) => {
                            const clean = e.target.value.replace(/\D/g, '').slice(0, 3);
                            updateSlot(slot.id, { qtyD80: clean });
                          }}
                          placeholder="0"
                          className="w-full text-center text-base sm:text-lg font-mono font-black text-slate-900 dark:text-white bg-transparent focus:outline-none py-0.5 sm:py-1"
                        />
                        <span className="text-[9px] sm:text-[10px] text-slate-400 block text-center mt-0.5 font-semibold">pcs</span>
                      </div>

                      {/* Kotak 4: Ø100 */}
                      <div className="p-2 sm:p-3 rounded-lg sm:rounded-xl bg-purple-500/5 dark:bg-purple-500/10 border-2 border-purple-500/40 dark:border-purple-500/60 focus-within:border-purple-500 transition-all text-center sm:text-left shadow-2xs">
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-purple-800 dark:text-purple-300 block mb-0.5 sm:mb-1 truncate">
                          Diameter 100 (Ø100)
                        </span>
                        <input
                          type="text"
                          maxLength={3}
                          value={slot.qtyD100}
                          onChange={(e) => {
                            const clean = e.target.value.replace(/\D/g, '').slice(0, 3);
                            updateSlot(slot.id, { qtyD100: clean });
                          }}
                          placeholder="0"
                          className="w-full text-center text-base sm:text-lg font-mono font-black text-slate-900 dark:text-white bg-transparent focus:outline-none py-0.5 sm:py-1"
                        />
                        <span className="text-[9px] sm:text-[10px] text-slate-400 block text-center mt-0.5 font-semibold">pcs</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Baris Catatan / Keterangan (Opsional) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Catatan / Keterangan (Opsional)
            </label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder=""
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border-2 border-slate-300 dark:border-slate-600 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00873D] focus:ring-1 focus:ring-[#00873D]"
            />
          </div>

          {/* Baris Aksi Bawah: Tombol Tambah Lokasi & Simpan */}
          {isFormInputViewOnly ? (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-500">
              <span className="italic">Mode Tinjauan (View Only) — Tombol tambah dan simpan data dinonaktifkan.</span>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              {/* Tombol Tambah Lokasi */}
              <button
                type="button"
                onClick={handleAddSlot}
                className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-dashed border-[#00873D] text-[#00873D] dark:text-emerald-400 hover:bg-[#00873D]/10 text-xs font-bold transition-all cursor-pointer w-full sm:w-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Lokasi</span>
              </button>

              {/* Actions: Reset Form & Simpan (Tanpa simbol plus) */}
              <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer text-center"
                >
                  Reset Form
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-[#00873D] hover:bg-[#006e31] text-white text-xs font-extrabold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 text-center"
                >
                  {isSubmitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Menyimpan...
                    </span>
                  ) : (
                    'Simpan'
                  )}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* 3. TABEL RIWAYAT INPUT (Alignment Tengah, Header Diameter, Kolom No) */}
      <div className="p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-xs w-full max-w-full overflow-hidden">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Riwayat Input
          </h3>
        </div>

        <div className="overflow-auto max-h-[65vh] sm:max-h-[440px] scrollbar-thin rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-full">
          <table className="w-full text-center border-separate border-spacing-0 text-xs whitespace-nowrap">
            <thead className="text-slate-700 dark:text-slate-200 font-bold">
              {/* Header Tier 1: Grup Header Diameter */}
              <tr className="h-[32px]">
                <th rowSpan={2} className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-center border-r border-b border-slate-200 dark:border-slate-700 w-12 font-bold">No</th>
                <th rowSpan={2} className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-center border-r border-b border-slate-200 dark:border-slate-700 font-bold">Tanggal</th>
                <th rowSpan={2} className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-center border-r border-b border-slate-200 dark:border-slate-700 font-bold">Jenis</th>
                <th rowSpan={2} className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-center border-r border-b border-slate-200 dark:border-slate-700 font-bold">Lokasi</th>
                <th rowSpan={2} className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-center border-r border-b border-slate-200 dark:border-slate-700 font-bold">Wilayah</th>
                <th colSpan={4} className="sticky top-0 z-20 px-3 py-1.5 text-center bg-slate-200 dark:bg-slate-700 border-r border-b border-slate-300 dark:border-slate-600 font-extrabold text-[#00873D] dark:text-emerald-400">
                  Diameter
                </th>
                <th rowSpan={2} className={`sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-center ${!canShowActionColumn ? 'border-b' : 'border-r border-b'} border-slate-200 dark:border-slate-700 font-bold`}>Penginput</th>
                {canShowActionColumn && (
                  <th rowSpan={2} className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-center border-b border-slate-200 dark:border-slate-700 font-bold">Aksi</th>
                )}
              </tr>
              {/* Header Tier 2: Rincian 4 Diameter (100% Solid Pekat) */}
              <tr className="h-[28px]">
                <th className="sticky top-[32px] z-20 px-3 py-1 text-center bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-r border-b border-slate-200 dark:border-slate-700 font-bold">Ø40</th>
                <th className="sticky top-[32px] z-20 px-3 py-1 text-center bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border-r border-b border-slate-200 dark:border-slate-700 font-bold">Ø60</th>
                <th className="sticky top-[32px] z-20 px-3 py-1 text-center bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-r border-b border-slate-200 dark:border-slate-700 font-bold">Ø80</th>
                <th className="sticky top-[32px] z-20 px-3 py-1 text-center bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border-r border-b border-slate-200 dark:border-slate-700 font-bold">Ø100</th>
              </tr>
            </thead>
            <tbody className="text-slate-700 dark:text-slate-300">
              {isLoadingHistory ? (
                <tr>
                  <td colSpan={!canShowActionColumn ? 10 : 11} className="px-4 py-8 text-center text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    Memuat riwayat transaksi...
                  </td>
                </tr>
              ) : historyList.length === 0 ? (
                <tr>
                  <td colSpan={!canShowActionColumn ? 10 : 11} className="px-4 py-8 text-center text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    Belum ada riwayat transaksi.
                  </td>
                </tr>
              ) : (
                historyList.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors ${
                      idx % 2 === 1 ? 'bg-slate-50 dark:bg-slate-900' : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-400 border-r border-b border-slate-200 dark:border-slate-800 text-center">
                      {(historyPage - 1) * 25 + idx + 1}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[11px] text-slate-500 border-r border-b border-slate-200 dark:border-slate-800 text-center">
                      {formatDateDisplay(new Date(item.tanggal).toISOString().slice(0, 10))}
                    </td>
                    <td className="px-3.5 py-2 border-r border-b border-slate-200 dark:border-slate-800 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.jenisTransaksi === 'ORDER'
                            ? 'bg-amber-500/15 text-amber-600 border border-amber-500/30'
                            : item.jenisTransaksi === 'DROP'
                            ? 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30'
                            : 'bg-blue-500/15 text-blue-600 border border-blue-500/30'
                        }`}
                      >
                        {item.jenisTransaksi === 'ORDER'
                          ? 'Order'
                          : item.lokasiAsal
                          ? 'Pindah Lokasi'
                          : item.jenisTransaksi === 'DROP'
                          ? 'Drop'
                          : 'Pasang Manual'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2 font-bold text-slate-900 dark:text-slate-100 border-r border-b border-slate-200 dark:border-slate-800 text-center">
                      {item.lokasiAsal ? (
                        <div className="inline-flex items-center justify-center gap-1 font-mono text-xs">
                          <span className="text-rose-600 dark:text-rose-400 font-bold" title="Lokasi Pengirim">{item.lokasiAsal}</span>
                          <span className="text-slate-400 text-[10px]">→</span>
                          <span className="text-[#00873D] dark:text-emerald-400 font-bold" title="Lokasi Penerima">{item.lokasi}</span>
                        </div>
                      ) : (
                        item.lokasi
                      )}
                    </td>
                    <td className="px-3 py-2 border-r border-b border-slate-200 dark:border-slate-800 text-center font-medium">
                      {item.wilayah || '-'}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800">
                      {item.qtyD40 || 0}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800">
                      {item.qtyD60 || 0}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800">
                      {item.qtyD80 || 0}
                    </td>
                    <td className="px-3 py-2 text-center font-mono font-semibold text-slate-700 dark:text-slate-200 border-r border-b border-slate-200 dark:border-slate-800">
                      {item.qtyD100 || 0}
                    </td>
                    <td className={`px-3.5 py-2 text-[11px] text-slate-500 ${!canShowActionColumn ? 'border-b' : 'border-r border-b'} border-slate-200 dark:border-slate-800 text-center`}>
                      {item.createdBy} ({item.userRole === 'USER_WILAYAH' || item.userRole === 'MANDOR_WILAYAH' ? 'MANDOR_WILAYAH' : item.userRole === 'USER_FE' || item.userRole === 'VERIFIKATOR_FE' ? 'VERIFIKATOR_FE' : item.userRole})
                    </td>
                    {canShowActionColumn && (
                      <td className="px-3 py-2 text-center border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-center gap-1">
                          {canEditTrx && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-500/10 cursor-pointer transition-colors"
                              title="Edit Transaksi (Super Admin & Admin)"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteTrx && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTrx(item.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer transition-colors"
                              title="Hapus Transaksi"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Clean Pagination Footer Prev / Next */}
        <div className="flex flex-col sm:flex-row items-center justify-between pt-3 text-xs text-slate-600 dark:text-slate-400 font-semibold gap-2">
          <div>
            Halaman {historyPage} dari {historyTotalPages}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadHistory(Math.max(1, historyPage - 1))}
              disabled={historyPage <= 1 || isLoadingHistory}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs font-semibold text-xs text-slate-700 dark:text-slate-300"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              onClick={() => loadHistory(Math.min(historyTotalPages, historyPage + 1))}
              disabled={historyPage >= historyTotalPages || isLoadingHistory}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-2xs font-semibold text-xs text-slate-700 dark:text-slate-300"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* MODAL EDIT TRANSAKSI (KHUSUS SUPER ADMIN & ADMIN) */}
      {editingTrx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full relative animate-in zoom-in-95 duration-200 my-auto">
            {/* Header Modal */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50 rounded-t-2xl">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Edit Riwayat Transaksi
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Perbarui kuantiti atau tanggal transaksi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingTrx(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Edit */}
            <form onSubmit={handleSaveEdit} className="p-4 sm:p-5 space-y-4">
              {/* 1. Pilih Jenis Transaksi (Posisi Paling Atas) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Jenis Transaksi *</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {[
                    { id: 'ORDER', label: 'Order' },
                    { id: 'DROP', label: 'Drop' },
                    { id: 'PASANG_MANUAL', label: 'Pasang Manual' },
                    { id: 'PINDAH_LOKASI', label: 'Pindah Lokasi' },
                  ].map((jt) => (
                    <button
                      key={jt.id}
                      type="button"
                      onClick={() => {
                        setEditJenisTransaksi(jt.id as any);
                        if (jt.id !== 'PINDAH_LOKASI') {
                          setEditLokasiAsal('');
                          setEditLokasiAsalSearch('');
                          setEditWilayahAsal('');
                        }
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                        editJenisTransaksi === jt.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {jt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Lokasi & Wilayah */}
              {editJenisTransaksi !== 'PINDAH_LOKASI' ? (
                /* Format Standar: Lokasi + Wilayah */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative edit-lokasi-dropdown-container">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#00873D]" />
                      <span>Lokasi</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={editLokasiSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditLokasiSearch(val);
                          setIsEditLokasiDropdownOpen(true);
                          const match = masterLokasiList.find(
                            (m) => m.lokasi?.trim().toUpperCase() === val.trim().toUpperCase()
                          );
                          if (match) {
                            setEditLokasi(match.lokasi);
                            setEditWilayah(match.strucPlant || 'AW01');
                          } else {
                            setEditLokasi(val.trim().toUpperCase());
                          }
                        }}
                        onFocus={() => setIsEditLokasiDropdownOpen(true)}
                        placeholder="Pilih lokasi petak..."
                        className="w-full pl-3.5 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 uppercase"
                      />
                      {editLokasiSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditLokasiSearch('');
                            setEditLokasi('');
                            setEditWilayah('');
                            setIsEditLokasiDropdownOpen(false);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Dropdown Options */}
                    {isEditLokasiDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 max-h-40 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                        {filteredEditLokasiOptions.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-slate-400 text-center">Lokasi tidak ditemukan</div>
                        ) : (
                          filteredEditLokasiOptions.map((opt) => (
                            <button
                              key={`edit-lok-${opt.lokasi}`}
                              type="button"
                              onClick={() => {
                                setEditLokasi(opt.lokasi);
                                setEditLokasiSearch(opt.lokasi);
                                setEditWilayah(opt.strucPlant || 'AW01');
                                setIsEditLokasiDropdownOpen(false);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer transition-colors"
                            >
                              <span className="font-bold text-blue-600 dark:text-blue-400">{opt.lokasi}</span>
                              <span className="text-[11px] text-slate-500 font-semibold">{opt.strucPlant || 'AW01'}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-500" />
                      <span>Wilayah</span>
                    </label>
                    <input
                      type="text"
                      value={editWilayah || '-'}
                      readOnly
                      disabled
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed select-none"
                    />
                  </div>
                </div>
              ) : (
                /* Format Pindah Lokasi: Pengirim (Asal) & Penerima (Tujuan) */
                <div className="space-y-3 p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
                  {/* Baris 1: Pengirim (Asal) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative edit-lokasi-asal-dropdown-container">
                      <label className="block text-xs font-bold text-rose-700 dark:text-rose-400 mb-1.5 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-rose-600" />
                        <span>Lokasi Pengirim (Asal) *</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={editLokasiAsalSearch}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditLokasiAsalSearch(val);
                            setIsEditLokasiAsalDropdownOpen(true);
                            const match = (lokasiSaldoList.length > 0 ? lokasiSaldoList : masterLokasiList).find(
                              (m) => m.lokasi?.trim().toUpperCase() === val.trim().toUpperCase()
                            );
                            if (match) {
                              setEditLokasiAsal(match.lokasi);
                              setEditWilayahAsal(match.strucPlant || 'AW01');
                            } else {
                              setEditLokasiAsal(val.trim().toUpperCase());
                            }
                          }}
                          onFocus={() => setIsEditLokasiAsalDropdownOpen(true)}
                          placeholder="Pilih lokasi asal..."
                          className="w-full pl-3.5 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 uppercase"
                        />
                        {editLokasiAsalSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditLokasiAsalSearch('');
                              setEditLokasiAsal('');
                              setEditWilayahAsal('');
                              setIsEditLokasiAsalDropdownOpen(false);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isEditLokasiAsalDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1 max-h-40 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                          {filteredEditLokasiAsalOptions.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-slate-400 text-center">Lokasi tidak ditemukan</div>
                          ) : (
                            filteredEditLokasiAsalOptions.map((opt) => (
                              <button
                                key={`edit-asal-${opt.lokasi}`}
                                type="button"
                                onClick={() => {
                                  setEditLokasiAsal(opt.lokasi);
                                  setEditLokasiAsalSearch(opt.lokasi);
                                  setEditWilayahAsal(opt.strucPlant || 'AW01');
                                  setIsEditLokasiAsalDropdownOpen(false);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer transition-colors"
                              >
                                <span className="font-bold text-rose-600 dark:text-rose-400">{opt.lokasi}</span>
                                <span className="text-[11px] text-slate-500 font-semibold">{opt.strucPlant || 'AW01'}</span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        <span>Wilayah Asal</span>
                      </label>
                      <input
                        type="text"
                        value={editWilayahAsal || '-'}
                        readOnly
                        disabled
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed select-none"
                      />
                    </div>
                  </div>

                  {/* Baris 2: Penerima (Tujuan) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative edit-lokasi-dropdown-container">
                      <label className="block text-xs font-bold text-[#00873D] dark:text-emerald-400 mb-1.5 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#00873D]" />
                        <span>Lokasi Penerima (Tujuan) *</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={editLokasiSearch}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditLokasiSearch(val);
                            setIsEditLokasiDropdownOpen(true);
                            const match = masterLokasiList.find(
                              (m) => m.lokasi?.trim().toUpperCase() === val.trim().toUpperCase()
                            );
                            if (match) {
                              setEditLokasi(match.lokasi);
                              setEditWilayah(match.strucPlant || 'AW01');
                            } else {
                              setEditLokasi(val.trim().toUpperCase());
                            }
                          }}
                          onFocus={() => setIsEditLokasiDropdownOpen(true)}
                          placeholder="Pilih lokasi tujuan..."
                          className="w-full pl-3.5 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00873D] focus:ring-1 focus:ring-[#00873D] uppercase"
                        />
                        {editLokasiSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditLokasiSearch('');
                              setEditLokasi('');
                              setEditWilayah('');
                              setIsEditLokasiDropdownOpen(false);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isEditLokasiDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1 max-h-40 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-xl z-50 divide-y divide-slate-100 dark:divide-slate-800 scrollbar-thin">
                          {filteredEditLokasiOptions.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-slate-400 text-center">Lokasi tidak ditemukan</div>
                          ) : (
                            filteredEditLokasiOptions.map((opt) => (
                              <button
                                key={`edit-dest-${opt.lokasi}`}
                                type="button"
                                onClick={() => {
                                  setEditLokasi(opt.lokasi);
                                  setEditLokasiSearch(opt.lokasi);
                                  setEditWilayah(opt.strucPlant || 'AW01');
                                  setIsEditLokasiDropdownOpen(false);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer transition-colors"
                              >
                                <span className="font-bold text-[#00873D] dark:text-emerald-400">{opt.lokasi}</span>
                                <span className="text-[11px] text-slate-500 font-semibold">{opt.strucPlant || 'AW01'}</span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        <span>Wilayah Tujuan</span>
                      </label>
                      <input
                        type="text"
                        value={editWilayah || '-'}
                        readOnly
                        disabled
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed select-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Tanggal Transaksi & Penginput Asal (Sejajar 2 Kolom) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Kotak Tanggal Transaksi: Seluruh area kotak dapat diklik */}
                <div className="relative edit-datepicker-container">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>Tanggal Transaksi *</span>
                  </label>
                  <div
                    onClick={() => setIsEditCalendarOpen((prev) => !prev)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between cursor-pointer hover:border-blue-500 transition-colors shadow-2xs"
                  >
                    <span>{formatDateDisplay(editTanggal)}</span>
                    <Calendar className="w-4 h-4 text-slate-400" />
                  </div>

                  {/* Popover Kalender Sama Persis Seperti di Form Input */}
                  {isEditCalendarOpen && (
                    <div className="absolute left-0 top-full mt-1.5 w-64 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center justify-between mb-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (editCalendarMonth === 0) {
                              setEditCalendarMonth(11);
                              setEditCalendarYear((y) => y - 1);
                            } else {
                              setEditCalendarMonth((m) => m - 1);
                            }
                          }}
                          className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                        </button>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {INDONESIAN_MONTHS[editCalendarMonth]} {editCalendarYear}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (editCalendarMonth === 11) {
                              setEditCalendarMonth(0);
                              setEditCalendarYear((y) => y + 1);
                            } else {
                              setEditCalendarMonth((m) => m + 1);
                            }
                          }}
                          className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                        </button>
                      </div>
                      {renderEditCalendarGrid()}
                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setEditTanggal('');
                            setIsEditCalendarOpen(false);
                          }}
                          className="text-[11px] font-bold text-red-500 hover:text-red-600 hover:underline cursor-pointer"
                        >
                          Kosongkan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            setEditCalendarYear(now.getFullYear());
                            setEditCalendarMonth(now.getMonth());
                            setEditTanggal(now.toISOString().slice(0, 10));
                            setIsEditCalendarOpen(false);
                          }}
                          className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          Hari Ini
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Kotak Penginput Asal (Sejajar dan Rapi) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    <span>Penginput Asal</span>
                  </label>
                  <div className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between cursor-not-allowed select-none min-h-[38px]">
                    <span className="truncate">{editingTrx.createdBy || '-'}</span>
                    <span className="text-[10px] font-normal text-slate-400 shrink-0 ml-1">
                      ({editingTrx.userRole === 'USER_WILAYAH' || editingTrx.userRole === 'MANDOR_WILAYAH' ? 'MANDOR_WILAYAH' : editingTrx.userRole === 'USER_FE' || editingTrx.userRole === 'VERIFIKATOR_FE' ? 'VERIFIKATOR_FE' : editingTrx.userRole || '-'})
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. 4 Diameter Gorong-Gorong */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Jumlah Gorong-Gorong per Diameter (Pcs) *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {/* Ø40 */}
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                    <span className="block text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 mb-1">
                      Ø40
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={editQtyD40}
                      onChange={(e) => setEditQtyD40(e.target.value === '' ? 0 : e.target.value)}
                      className="w-full text-center font-mono font-bold text-sm bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg py-1 px-1 focus:ring-2 focus:ring-emerald-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  {/* Ø60 */}
                  <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-center">
                    <span className="block text-[11px] font-extrabold text-blue-700 dark:text-blue-400 mb-1">
                      Ø60
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={editQtyD60}
                      onChange={(e) => setEditQtyD60(e.target.value === '' ? 0 : e.target.value)}
                      className="w-full text-center font-mono font-bold text-sm bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-700 rounded-lg py-1 px-1 focus:ring-2 focus:ring-blue-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  {/* Ø80 */}
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
                    <span className="block text-[11px] font-extrabold text-amber-700 dark:text-amber-400 mb-1">
                      Ø80
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={editQtyD80}
                      onChange={(e) => setEditQtyD80(e.target.value === '' ? 0 : e.target.value)}
                      className="w-full text-center font-mono font-bold text-sm bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg py-1 px-1 focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  {/* Ø100 */}
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-center">
                    <span className="block text-[11px] font-extrabold text-purple-700 dark:text-purple-400 mb-1">
                      Ø100
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={editQtyD100}
                      onChange={(e) => setEditQtyD100(e.target.value === '' ? 0 : e.target.value)}
                      className="w-full text-center font-mono font-bold text-sm bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 rounded-lg py-1 px-1 focus:ring-2 focus:ring-purple-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>
              </div>

              {/* Tombol Aksi Modal */}
              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTrx(null)}
                  disabled={isSavingEdit}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Simpan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
