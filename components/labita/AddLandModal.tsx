'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Calendar,
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  XCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { REAL_MASTER_STATUSES } from '@/components/labita/LandTable';

export interface MasterCycle {
  year: number;
  bruto: number;
  netto: number;
  sts: string;
  rawSts: string;
  wil: string;
}

interface AddLandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  availableWilayahs?: string[];
  availableStatuses?: string[];
  availableBulanTanams?: string[];
}

interface LandSlotState {
  id: string;
  lokasi: string;
  luasBruto: string;
  luasNetto: string;
  wilayah: string;
  status: string;
  bulanTanam: string;
  rencBkrDate: string; // Formatted DD/MM/YYYY
  rencanaBero: string;
}

const DEFAULT_WILAYAHS = ['W01', 'W02', 'W03', 'W04', 'W05', 'W06', 'W07'];

const BULAN_TANAM_OPTIONS = [
  'Jan-26', 'Feb-26', 'Mar-26', 'Apr-26', 'Mei-26', 'Jun-26',
  'Jul-26', 'Agu-26', 'Sep-26', 'Okt-26', 'Nov-26', 'Des-26',
  'Jan-27', 'Feb-27', 'Mar-27', 'Apr-27', 'Mei-27', 'Jun-27',
  'Jul-27', 'Agu-27', 'Sep-27', 'Okt-27', 'Nov-27', 'Des-27',
];

const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function createEmptyLandSlot(): LandSlotState {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    lokasi: '',
    luasBruto: '',
    luasNetto: '',
    wilayah: '',
    status: '',
    bulanTanam: '',
    rencBkrDate: '',
    rencanaBero: '',
  };
}

function parseDateStr(str: string | null | undefined): { year: number; month: number; day: number } | null {
  if (!str || str === '-' || str === '0' || str.trim() === '') return null;
  const s = str.trim();
  const slashParts = s.split('/');
  if (slashParts.length === 3) {
    const d = parseInt(slashParts[0], 10);
    const m = parseInt(slashParts[1], 10) - 1;
    let y = parseInt(slashParts[2], 10);
    if (y < 100) y += 2000;
    if (!isNaN(d) && !isNaN(m) && !isNaN(y) && m >= 0 && m <= 11) {
      return { day: d, month: m, year: y };
    }
  }
  const dashParts = s.split('-');
  if (dashParts.length === 3) {
    const y = parseInt(dashParts[0], 10);
    const m = parseInt(dashParts[1], 10) - 1;
    const d = parseInt(dashParts[2], 10);
    if (!isNaN(d) && !isNaN(m) && !isNaN(y) && m >= 0 && m <= 11) {
      return { day: d, month: m, year: y };
    }
  }
  return null;
}

export default function AddLandModal({
  isOpen,
  onClose,
  onSuccess,
  availableWilayahs = DEFAULT_WILAYAHS,
  availableStatuses: _availableStatuses = REAL_MASTER_STATUSES,
  availableBulanTanams = BULAN_TANAM_OPTIONS,
}: AddLandModalProps) {
  // Default hanya menampilkan 1 kotak tambah data
  const [slots, setSlots] = useState<LandSlotState[]>(() => [createEmptyLandSlot()]);
  const [bulanTanamYearTab, setBulanTanamYearTab] = useState<'2026' | '2027'>('2026');

  // Active portal target slot IDs
  const [activeWilayahSlotId, setActiveWilayahSlotId] = useState<string | null>(null);
  const [activeBulanTanamSlotId, setActiveBulanTanamSlotId] = useState<string | null>(null);
  const [activeDateSlotId, setActiveDateSlotId] = useState<string | null>(null);

  // Floating portal coordinates
  const [wilayahCoords, setWilayahCoords] = useState<{ top: number; left: number; width: number } | null>(null);
  const [bulanTanamCoords, setBulanTanamCoords] = useState<{ top: number; left: number; width: number } | null>(null);
  const [dateCoords, setDateCoords] = useState<{ top: number; left: number } | null>(null);

  // Calendar popover state
  const today = new Date();
  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [manualDateInput, setManualDateInput] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const wilayahTriggerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const bulanTanamTriggerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dateTriggerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const wilayahDropdownRef = useRef<HTMLDivElement>(null);
  const bulanTanamDropdownRef = useRef<HTMLDivElement>(null);
  const datePopoverRef = useRef<HTMLDivElement>(null);

  const updateSlot = (slotId: string, patch: Partial<LandSlotState>) => {
    setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, ...patch } : s)));
  };

  const resetAllForm = () => {
    setSlots([createEmptyLandSlot()]);
    setActiveWilayahSlotId(null);
    setActiveBulanTanamSlotId(null);
    setActiveDateSlotId(null);
    setErrorMessage(null);
  };

  const closeAllPopovers = () => {
    setActiveWilayahSlotId(null);
    setActiveBulanTanamSlotId(null);
    setActiveDateSlotId(null);
  };

  const updateWilayahPosition = (slotId: string) => {
    const el = wilayahTriggerRefs.current[slotId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = Math.max(rect.width, 240);
    let left = rect.left;
    if (left + popoverWidth > window.innerWidth - 12) {
      left = window.innerWidth - popoverWidth - 12;
    }
    if (left < 12) left = 12;
    setWilayahCoords({ top: rect.bottom + 6, left, width: popoverWidth });
  };

  const updateBulanTanamPosition = (slotId: string) => {
    const el = bulanTanamTriggerRefs.current[slotId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = Math.max(rect.width, 310);
    let left = rect.left;
    if (left + popoverWidth > window.innerWidth - 12) {
      left = window.innerWidth - popoverWidth - 12;
    }
    if (left < 12) left = 12;
    setBulanTanamCoords({ top: rect.bottom + 6, left, width: popoverWidth });
  };

  const updateDatePosition = (slotId: string) => {
    const el = dateTriggerRefs.current[slotId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 260;
    const popoverHeight = 310;

    let left = rect.left + rect.width / 2 - popoverWidth / 2;
    if (left + popoverWidth > window.innerWidth - 12) {
      left = window.innerWidth - popoverWidth - 12;
    }
    if (left < 12) left = 12;

    let top = rect.bottom + 6;
    if (top + popoverHeight > window.innerHeight - 12 && rect.top > popoverHeight + 12) {
      top = rect.top - popoverHeight - 6;
    }
    setDateCoords({ top, left });
  };

  useEffect(() => {
    if (activeWilayahSlotId) updateWilayahPosition(activeWilayahSlotId);
  }, [activeWilayahSlotId]);

  useEffect(() => {
    if (activeBulanTanamSlotId) updateBulanTanamPosition(activeBulanTanamSlotId);
  }, [activeBulanTanamSlotId]);

  useEffect(() => {
    if (activeDateSlotId) {
      updateDatePosition(activeDateSlotId);
      const slot = slots.find((s) => s.id === activeDateSlotId);
      const p = parseDateStr(slot?.rencBkrDate);
      if (p) {
        setViewYear(p.year);
        setViewMonth(p.month);
        setManualDateInput(slot?.rencBkrDate || '');
      } else {
        setViewYear(2026);
        setViewMonth(today.getMonth());
        setManualDateInput('');
      }
    }
  }, [activeDateSlotId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (activeWilayahSlotId) {
        const trigger = wilayahTriggerRefs.current[activeWilayahSlotId];
        if (
          trigger &&
          !trigger.contains(target) &&
          wilayahDropdownRef.current &&
          !wilayahDropdownRef.current.contains(target)
        ) {
          setActiveWilayahSlotId(null);
        }
      }
      if (activeBulanTanamSlotId) {
        const trigger = bulanTanamTriggerRefs.current[activeBulanTanamSlotId];
        if (
          trigger &&
          !trigger.contains(target) &&
          bulanTanamDropdownRef.current &&
          !bulanTanamDropdownRef.current.contains(target)
        ) {
          setActiveBulanTanamSlotId(null);
        }
      }
      if (activeDateSlotId) {
        const trigger = dateTriggerRefs.current[activeDateSlotId];
        if (
          trigger &&
          !trigger.contains(target) &&
          datePopoverRef.current &&
          !datePopoverRef.current.contains(target)
        ) {
          setActiveDateSlotId(null);
        }
      }
    };

    const handleScrollOrResize = () => {
      if (activeWilayahSlotId) updateWilayahPosition(activeWilayahSlotId);
      if (activeBulanTanamSlotId) updateBulanTanamPosition(activeBulanTanamSlotId);
      if (activeDateSlotId) updateDatePosition(activeDateSlotId);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [activeWilayahSlotId, activeBulanTanamSlotId, activeDateSlotId]);

  useEffect(() => {
    if (isOpen) {
      resetAllForm();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeDateSlot = slots.find((s) => s.id === activeDateSlotId) || null;
  const parsedDate = parseDateStr(activeDateSlot?.rencBkrDate);
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (dayNum: number) => {
    if (!activeDateSlotId) return;
    const dd = String(dayNum).padStart(2, '0');
    const mm = String(viewMonth + 1).padStart(2, '0');
    updateSlot(activeDateSlotId, { rencBkrDate: `${dd}/${mm}/${viewYear}` });
    setActiveDateSlotId(null);
  };

  const handleSetToday = () => {
    if (!activeDateSlotId) return;
    const t = new Date();
    const dd = String(t.getDate()).padStart(2, '0');
    const mm = String(t.getMonth() + 1).padStart(2, '0');
    updateSlot(activeDateSlotId, { rencBkrDate: `${dd}/${mm}/${t.getFullYear()}` });
    setActiveDateSlotId(null);
  };

  const handleClearDate = () => {
    if (!activeDateSlotId) return;
    updateSlot(activeDateSlotId, { rencBkrDate: '' });
    setActiveDateSlotId(null);
  };

  const handleApplyManualDate = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeDateSlotId) return;
    if (!manualDateInput.trim()) {
      handleClearDate();
      return;
    }
    const p = parseDateStr(manualDateInput);
    if (p) {
      const dd = String(p.day).padStart(2, '0');
      const mm = String(p.month + 1).padStart(2, '0');
      updateSlot(activeDateSlotId, { rencBkrDate: `${dd}/${mm}/${p.year}` });
      setActiveDateSlotId(null);
    } else {
      alert('Format tanggal tidak valid. Gunakan format DD/MM/YYYY (contoh: 15/10/2026)');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const payloadItems: Array<{
      lokasi: string;
      wilayah: string;
      luasBruto: number;
      luasNetto: number;
      status: string;
      bulanTanam: string;
      rencBkr: string | null;
      rencanaBero: number | null;
    }> = [];

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const prefix = slots.length > 1 ? `Lokasi #${i + 1}: ` : '';
      const cleanLokasi = s.lokasi.trim().toUpperCase();
      if (!cleanLokasi) {
        setErrorMessage(`${prefix}Nama lokasi / petak wajib diisi.`);
        return;
      }

      const brutoNum = parseFloat(s.luasBruto);
      const nettoNum = parseFloat(s.luasNetto);

      if (isNaN(brutoNum) || brutoNum <= 0) {
        setErrorMessage(`${prefix}Luas bruto harus berupa angka valid lebih dari 0.`);
        return;
      }

      if (isNaN(nettoNum) || nettoNum <= 0) {
        setErrorMessage(`${prefix}Luas netto harus berupa angka valid lebih dari 0.`);
        return;
      }

      if (!s.bulanTanam) {
        setErrorMessage(`${prefix}Bulan tanam wajib dipilih.`);
        return;
      }

      const rencBkrFormatted =
        s.rencBkrDate && s.rencBkrDate.trim() !== '' && s.rencBkrDate.trim() !== '-'
          ? s.rencBkrDate.trim()
          : null;

      const trimmedBero = s.rencanaBero.trim();
      const parsedBero = trimmedBero !== '' ? Number(trimmedBero) : null;
      if (parsedBero !== null && (isNaN(parsedBero) || parsedBero < 0)) {
        setErrorMessage(`${prefix}Rencana Bero harus berupa angka yang valid.`);
        return;
      }

      payloadItems.push({
        lokasi: cleanLokasi,
        wilayah: s.wilayah ? s.wilayah.trim() : 'W01',
        luasBruto: brutoNum,
        luasNetto: nettoNum,
        status: s.status ? s.status.trim() : 'NSBK',
        bulanTanam: s.bulanTanam,
        rencBkr: rencBkrFormatted,
        rencanaBero: parsedBero !== null ? Math.trunc(parsedBero) : null,
      });
    }

    setIsSubmitting(true);
    try {
      const bodyPayload =
        payloadItems.length === 1 ? payloadItems[0] : { items: payloadItems };

      const res = await fetch('/api/lands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || 'Gagal menambahkan data lahan');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error submitting land:', err);
      setErrorMessage(err.message || 'Terjadi kesalahan saat menyimpan data');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const activeWilayahSlot = slots.find((s) => s.id === activeWilayahSlotId) || null;
  const activeBulanTanamSlot = slots.find((s) => s.id === activeBulanTanamSlotId) || null;

  const modalContent = (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div
        ref={modalRef}
        className="relative my-auto w-full max-w-xl max-h-[calc(100vh-2rem)] sm:max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl animate-in zoom-in-95 duration-150 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800/80 bg-gradient-to-r from-emerald-50 via-teal-50/40 to-transparent dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tambah Data Lahan
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{errorMessage}</span>
              </div>
            )}

            {slots.map((slot, slotIdx) => (
              <div
                key={slot.id}
                className={
                  slots.length > 1
                    ? 'p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-3.5'
                    : 'space-y-4'
                }
              >
                {slots.length > 1 && (
                  <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800 pb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Lokasi Lahan #{slotIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllPopovers();
                        setSlots((prev) => prev.filter((item) => item.id !== slot.id));
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer transition-colors"
                      title="Hapus lokasi ini"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  </div>
                )}

                {/* Row 1: Lokasi (bebas input tanpa pembatasan master 2017-2020) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Lokasi <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="Masukkan kode lokasi"
                      value={slot.lokasi}
                      onChange={(e) => updateSlot(slot.id, { lokasi: e.target.value.toUpperCase() })}
                      className="w-full pl-3 pr-9 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase transition-all h-[38px]"
                    />
                    {slot.lokasi && (
                      <button
                        type="button"
                        onClick={() => updateSlot(slot.id, { lokasi: '' })}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-rose-500 cursor-pointer transition-colors"
                        title="Kosongkan lokasi"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 2: Luas Bruto & Luas Netto */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Luas Bruto (Ha) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={slot.luasBruto}
                      onChange={(e) => updateSlot(slot.id, { luasBruto: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 h-[38px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Luas Netto (Ha) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={slot.luasNetto}
                      onChange={(e) => updateSlot(slot.id, { luasNetto: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 h-[38px]"
                    />
                  </div>
                </div>

                {/* Row 3: Wilayah & STS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Wilayah
                    </label>
                    <div
                      ref={(el) => {
                        wilayahTriggerRefs.current[slot.id] = el;
                      }}
                      onClick={() => {
                        const nextOpen = activeWilayahSlotId === slot.id ? null : slot.id;
                        if (nextOpen) updateWilayahPosition(slot.id);
                        setActiveWilayahSlotId(nextOpen);
                        setActiveBulanTanamSlotId(null);
                        setActiveDateSlotId(null);
                      }}
                      className="relative flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-colors h-[38px]"
                    >
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 min-h-[1rem]">
                        {slot.wilayah}
                      </span>
                      {slot.wilayah ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSlot(slot.id, { wilayah: '' });
                          }}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-0.5 -mr-0.5 rounded-full z-10"
                          title="Kosongkan wilayah"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      ) : (
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                            activeWilayahSlotId === slot.id ? 'rotate-180 text-emerald-500' : ''
                          }`}
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      STS
                    </label>
                    <input
                      type="text"
                      value={slot.status}
                      onChange={(e) => updateSlot(slot.id, { status: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500 h-[38px]"
                    />
                  </div>
                </div>

                {/* Row 4: Bulan Tanam & Rencana Tanggal Bongkar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Bulan Tanam <span className="text-rose-500">*</span>
                    </label>
                    <div
                      ref={(el) => {
                        bulanTanamTriggerRefs.current[slot.id] = el;
                      }}
                      onClick={() => {
                        const nextOpen = activeBulanTanamSlotId === slot.id ? null : slot.id;
                        if (nextOpen) updateBulanTanamPosition(slot.id);
                        setActiveBulanTanamSlotId(nextOpen);
                        setActiveWilayahSlotId(null);
                        setActiveDateSlotId(null);
                      }}
                      className="relative flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-colors h-[38px]"
                    >
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 min-h-[1rem]">
                        {slot.bulanTanam}
                      </span>
                      {slot.bulanTanam ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSlot(slot.id, { bulanTanam: '' });
                          }}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-0.5 -mr-0.5 rounded-full z-10"
                          title="Kosongkan bulan tanam"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      ) : (
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                            activeBulanTanamSlotId === slot.id ? 'rotate-180 text-emerald-500' : ''
                          }`}
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Rencana Tanggal Bongkar
                    </label>
                    <div
                      ref={(el) => {
                        dateTriggerRefs.current[slot.id] = el;
                      }}
                      onClick={() => {
                        const nextOpen = activeDateSlotId === slot.id ? null : slot.id;
                        if (nextOpen) updateDatePosition(slot.id);
                        setActiveDateSlotId(nextOpen);
                        setActiveWilayahSlotId(null);
                        setActiveBulanTanamSlotId(null);
                      }}
                      className="relative flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-colors h-[38px]"
                    >
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 min-h-[1rem]">
                        {slot.rencBkrDate}
                      </span>
                      {slot.rencBkrDate ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSlot(slot.id, { rencBkrDate: '' });
                          }}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-0.5 -mr-0.5 rounded-full z-10"
                          title="Kosongkan tanggal bongkar"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      ) : (
                        <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Row 5: Rencana Bero */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Rencana Bero
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={slot.rencanaBero}
                    onChange={(e) =>
                      updateSlot(slot.id, {
                        rencanaBero: e.target.value.replace(/[^\d]/g, ''),
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 h-[38px]"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Footer Actions: Tambah Lokasi (kiri) + Batal & Simpan (kanan) */}
          <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/40 dark:bg-slate-900/80 shrink-0">
            <button
              type="button"
              onClick={() => {
                closeAllPopovers();
                setSlots((prev) => [...prev, createEmptyLandSlot()]);
              }}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Lokasi</span>
            </button>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all duration-150 active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Floating Wilayah Dropdown via Portal */}
      {activeWilayahSlotId &&
        activeWilayahSlot &&
        wilayahCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={wilayahDropdownRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${wilayahCoords.top}px`,
              left: `${wilayahCoords.left}px`,
              width: `${wilayahCoords.width}px`,
              zIndex: 99999,
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2.5 animate-in fade-in zoom-in-95 duration-100 select-none ring-1 ring-black/5 dark:ring-white/10"
          >
            <div className="grid grid-cols-4 gap-1.5">
              {availableWilayahs.map((w) => {
                const isSel = activeWilayahSlot.wilayah === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      updateSlot(activeWilayahSlot.id, { wilayah: w });
                      setActiveWilayahSlotId(null);
                    }}
                    className={`px-2 py-1.5 rounded-lg text-xs font-bold text-center transition-all cursor-pointer ${
                      isSel
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      {/* Floating Bulan Tanam Dropdown via Portal */}
      {activeBulanTanamSlotId &&
        activeBulanTanamSlot &&
        bulanTanamCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={bulanTanamDropdownRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${bulanTanamCoords.top}px`,
              left: `${bulanTanamCoords.left}px`,
              width: `${bulanTanamCoords.width}px`,
              zIndex: 99999,
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2.5 animate-in fade-in zoom-in-95 duration-100 select-none ring-1 ring-black/5 dark:ring-white/10"
          >
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setBulanTanamYearTab('2026')}
                className={`flex-1 py-1 text-center rounded-lg transition-all cursor-pointer ${
                  bulanTanamYearTab === '2026'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                Tahun 2026
              </button>
              {availableBulanTanams.some((m) => m.endsWith('-27')) && (
                <button
                  type="button"
                  onClick={() => setBulanTanamYearTab('2027')}
                  className={`flex-1 py-1 text-center rounded-lg transition-all cursor-pointer ${
                    bulanTanamYearTab === '2027'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  Tahun 2027
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {availableBulanTanams
                .filter((m) => m.endsWith(bulanTanamYearTab === '2026' ? '-26' : '-27'))
                .map((bt) => {
                  const isSel = activeBulanTanamSlot.bulanTanam === bt;
                  return (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => {
                        updateSlot(activeBulanTanamSlot.id, { bulanTanam: bt });
                        setActiveBulanTanamSlotId(null);
                      }}
                      className={`px-2 py-1.5 rounded-lg text-xs font-bold text-center transition-all cursor-pointer ${
                        isSel
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {bt}
                    </button>
                  );
                })}
            </div>
          </div>,
          document.body
        )}

      {/* Floating Datepicker Popover Portal */}
      {activeDateSlotId &&
        dateCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={datePopoverRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${dateCoords.top}px`,
              left: `${dateCoords.left}px`,
              zIndex: 99999,
            }}
            className="w-[260px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3 animate-in fade-in zoom-in-95 duration-150 select-none text-slate-800 dark:text-slate-200 text-xs font-sans ring-1 ring-black/5 dark:ring-white/10"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                title="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  {INDONESIAN_MONTHS[viewMonth]} {viewYear}
                </span>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                title="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyManualDate} className="flex items-center gap-1 mb-2">
              <input
                type="text"
                placeholder="DD/MM/YYYY"
                value={manualDateInput}
                onChange={(e) => setManualDateInput(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
              >
                OK
              </button>
            </form>

            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {DAYS_SHORT.map((d, i) => (
                <span
                  key={d}
                  className={`text-[10px] font-bold py-0.5 ${
                    i === 0 ? 'text-rose-500' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {d}
                </span>
              ))}

              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="w-7 h-7" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const isSelected =
                  parsedDate &&
                  parsedDate.year === viewYear &&
                  parsedDate.month === viewMonth &&
                  parsedDate.day === dayNum;

                const isTodayDate =
                  today.getFullYear() === viewYear &&
                  today.getMonth() === viewMonth &&
                  today.getDate() === dayNum;

                return (
                  <button
                    key={`day-${dayNum}`}
                    type="button"
                    onClick={() => handleSelectDay(dayNum)}
                    className={`w-7 h-7 text-xs font-mono font-medium rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white font-bold shadow-sm'
                        : isTodayDate
                        ? 'ring-1 ring-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-50 dark:hover:bg-slate-800'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={handleClearDate}
                className="font-medium text-rose-500 hover:underline cursor-pointer"
              >
                Kosongkan
              </button>

              <button
                type="button"
                onClick={handleSetToday}
                className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Hari Ini
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );

  return createPortal(modalContent, document.body);
}
