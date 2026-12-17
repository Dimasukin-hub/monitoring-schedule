'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import {
  parseGorongGorongPathname,
  parseLabitaPathname,
} from '@/lib/portalRoutes';

export type LoadingPortalKind = 'labita' | 'gorong_gorong' | 'sulam';

interface PageLoadingScreenProps {
  portal?: LoadingPortalKind;
  targetLabel?: string;
  subtitle?: string;
}

const LABITA_LABELS: Record<string, string> = {
  'executive_summary:pengolahan_lahan': 'Executive Summary - Pengolahan Lahan',
  'executive_summary:tanam': 'Executive Summary - Tanam',
  'pengolahan_lahan_bibit_tanam:list_stok_lahan': 'Pengolahan Lahan - List Stok Lahan',
  'pengolahan_lahan_bibit_tanam:data_lahan': 'Pengolahan Lahan - Data Lahan',
  'planting:real_tanam_nanas': 'Planting - Real Tanam Nanas',
  'planting:input_real_tanam_petik': 'Planting - Input Real Tanam & Petik Nanas',
  'planting:proses_selesai_tanam': 'Planting - Proses Tanam & Selesai Tanam',
  'planting:update': 'Planting - Update Tanam',
  user_management: 'Manajemen User Labita',
};

const GORONG_LABELS: Record<string, string> = {
  monitor_gorong_gorong: 'Monitor Gorong-Gorong',
  control_board: 'Control Board Gorong-Gorong',
  'form_input:order_gorong_gorong': 'Form Input - Order Gorong-Gorong',
  'master_data:master_status_lokasi': 'Master Data - Master Status Lokasi',
  'master_data:master_waterlogging': 'Master Data - Master Waterlogging',
  'master_data:master_order': 'Master Data - Master Data Order',
  'master_data:master_drop': 'Master Data - Master Data Drop',
  'master_data:master_pasang_manual': 'Master Data - Master Data Pasang Manual',
  'master_data:master_pindah': 'Master Data - Master Data Pindah Lokasi',
  'master_data:master_sap': 'Master Data - Upload Data Realisasi SAP',
  user_management: 'Manajemen User Gorong-Gorong',
};

export function resolvePortalLoadingLabel(
  pathname?: string | null,
  portalHint?: LoadingPortalKind
): string {
  const clean = (pathname || '').replace(/\/+$/, '');

  if (portalHint === 'labita' || clean.startsWith('/labita')) {
    if (!clean || clean === '/labita') return 'Portal Labita';
    const parsed = parseLabitaPathname(clean);
    if (parsed.activeTab === 'executive_summary') {
      return LABITA_LABELS[`executive_summary:${parsed.executiveSubTab}`] || 'Executive Summary';
    }
    if (parsed.activeTab === 'pengolahan_lahan_bibit_tanam') {
      return LABITA_LABELS[`pengolahan_lahan_bibit_tanam:${parsed.pengolahanSubTab}`] || 'Pengolahan Lahan';
    }
    if (parsed.activeTab === 'planting') {
      return LABITA_LABELS[`planting:${parsed.plantingSubTab}`] || 'Planting';
    }
    if (parsed.activeTab === 'user_management') {
      return LABITA_LABELS.user_management;
    }
    return 'Portal Labita';
  }

  if (portalHint === 'gorong_gorong' || clean.startsWith('/gorong-gorong')) {
    if (!clean || clean === '/gorong-gorong') return 'Monitor Gorong-Gorong';
    const parsed = parseGorongGorongPathname(clean);
    if (parsed.activeTab === 'form_input' || parsed.activeTab === 'order_wilayah') {
      return GORONG_LABELS['form_input:order_gorong_gorong'];
    }
    if (parsed.activeTab === 'master_data') {
      return GORONG_LABELS[`master_data:${parsed.masterDataSubTab}`] || 'Master Data Gorong-Gorong';
    }
    return GORONG_LABELS[parsed.activeTab] || 'Portal Gorong-Gorong';
  }

  return 'Portal Field Establishment';
}

export default function PageLoadingScreen({
  portal,
  targetLabel,
  subtitle,
}: PageLoadingScreenProps) {
  const pathname = usePathname();
  const resolvedTarget = (targetLabel || resolvePortalLoadingLabel(pathname, portal))
    .trim()
    .replace(/\.+$/, '');
  const displaySubtitle = (subtitle || `Membuka ${resolvedTarget}`)
    .trim()
    .replace(/\.+$/, '');

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-white dark:bg-slate-950">
      <div className="w-full max-w-[430px] rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_14px_40px_-10px_rgba(15,23,42,0.12)] dark:shadow-2xl px-8 py-10 flex flex-col items-center text-center">
        <img
          src="/assets/logo.png"
          alt="Great Giant Foods"
          className="h-14 w-auto object-contain mb-4 select-none"
        />
        <div
          className="w-11 h-11 rounded-full border-[4px] border-[#00873D]/15 border-t-[#00873D] border-r-[#00873D] animate-spin"
          aria-hidden="true"
        />
        <h2 className="mt-5 text-[18px] font-bold text-slate-800 dark:text-slate-100 tracking-tight">
          Memuat Laman
        </h2>
        <p className="mt-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
          {displaySubtitle}
        </p>
      </div>
    </div>
  );
}

