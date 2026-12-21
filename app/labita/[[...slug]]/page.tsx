'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Clock,
  Lock,
  ShieldCheck,
  ArrowLeft,
  LayoutGrid,
} from 'lucide-react';
import Header from '@/components/Header';
import PageLoadingScreen from '@/components/PageLoadingScreen';
import KpiCards from '@/components/KpiCards';
import {
  RencanaRealisasiSection,
  ProsesTanamSection,
} from '@/components/ChartsSection';
import LandTable from '@/components/LandTable';
import ListStokLahanView from '@/components/ListStokLahanView';
import LandDetailModal from '@/components/LandDetailModal';
import LandEditModal from '@/components/LandEditModal';
import RerataBeroSection from '@/components/RerataBeroSection';
import PlantingView from '@/components/PlantingView';
import TanamBenchmarkChart from '@/components/TanamBenchmarkChart';
import RealTanamKemarinTable from '@/components/RealTanamKemarinTable';
import RealTanamBibitDonutChart from '@/components/RealTanamBibitDonutChart';
import SebaranBibitBulanChart from '@/components/SebaranBibitBulanChart';
import ListLokasiSelesaiTanamTable from '@/components/ListLokasiSelesaiTanamTable';
import ListLokasiProsesTanamTable from '@/components/ListLokasiProsesTanamTable';
import QuickUpdateTanamView from '@/components/QuickUpdateTanamView';
import InputRealTanamPetikView from '@/components/InputRealTanamPetikView';
import UserManagementView from '@/components/UserManagementView';
import { useAuth } from '@/components/AuthProvider';
import { usePortalAccess } from '@/lib/portalAccess';
import { canEditMenu, getDefaultPortalRoute, hasMenuAccess, hasPortalAccess } from '@/lib/menuAccess';
import {
  parseLabitaPathname,
  getLabitaRoute,
  LABITA_ROUTES,
} from '@/lib/portalRoutes';

export default function LabitaDashboardPage() {
  const { user, isAdmin, canEditMenuAccess, isLoading: authLoading } = useAuth();
  const { canAccessLabita } = usePortalAccess();
  const pathname = usePathname();
  const router = useRouter();
  const canEnterLabita = Boolean(user && hasPortalAccess(user, 'labita'));
  const canExecSummary = hasMenuAccess(user, 'labita', 'executive_summary');
  const canPengolahan = hasMenuAccess(user, 'labita', 'pengolahan_lahan_bibit_tanam');
  const canPlanting = hasMenuAccess(user, 'labita', 'planting');
  const canUserMgmt = hasMenuAccess(user, 'labita', 'user_management');
  const canEditPengolahan = canEditMenuAccess('labita', 'pengolahan_lahan_bibit_tanam');
  const canEditPlanting = canEditMenuAccess('labita', 'planting');

  // Guard login: sesuai role atau kustomisasi akses menu Labita oleh Super Admin
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace(
          `/login?callbackUrl=${encodeURIComponent(
            pathname || '/labita/executive-summary/pengolahan-lahan'
          )}`
        );
      } else if (!canEnterLabita) {
        router.replace('/login?error=unauthorized');
      }
    }
  }, [authLoading, user, canEnterLabita, pathname, router]);

  // Inisialisasi awal berdasarkan URL
  const initial = parseLabitaPathname(pathname || '/labita');
  const [activeTab, setActiveTab] = useState<string>(initial.activeTab);
  const [executiveSubTab, setExecutiveSubTab] = useState<string>(initial.executiveSubTab);
  const [pengolahanSubTab, setPengolahanSubTab] = useState<string>(initial.pengolahanSubTab);
  const [plantingSubTab, setPlantingSubTab] = useState<string>(initial.plantingSubTab);

  const [selectedWilayah, setSelectedWilayah] = useState<string>('ALL');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('LATEST');
  const [stokYear, setStokYear] = useState<number>(2026);
  const [stokMonth, setStokMonth] = useState<string>('CURRENT');
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('labita_table_search') || '';
    }
    return '';
  });
  const [plantingSearchQuery, setPlantingSearchQuery] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('labita_planting_search') || '';
    }
    return '';
  });
  const [selectedLandId, setSelectedLandId] = useState<number | string | null>(null);
  const [editingLandId, setEditingLandId] = useState<number | string | null>(null);
  const [refreshLandTrigger, setRefreshLandTrigger] = useState<number>(0);

  const [summaryData, setSummaryData] = useState<any>(null);
  const [chartsData, setChartsData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sinkronisasi state dari URL pathname & redirect otomatis jika diperlukan
  useEffect(() => {
    if (!pathname) return;
    const parsed = parseLabitaPathname(pathname);

    if (!authLoading && user && canEnterLabita) {
      if (pathname === '/labita' || !hasMenuAccess(user, 'labita', parsed.activeTab)) {
        const fallback = getDefaultPortalRoute(user, 'labita');
        if (fallback && fallback !== pathname) {
          const fallbackParsed = parseLabitaPathname(fallback);
          setActiveTab(fallbackParsed.activeTab);
          router.replace(fallback);
          return;
        }
      }
    }

    if (parsed.redirectTo && parsed.redirectTo !== pathname) {
      router.replace(parsed.redirectTo);
      return;
    }

    setActiveTab(parsed.activeTab);
    setExecutiveSubTab(parsed.executiveSubTab);
    setPengolahanSubTab(parsed.pengolahanSubTab);
    setPlantingSubTab(parsed.plantingSubTab);

    if (typeof window !== 'undefined') {
      sessionStorage.setItem('ggf_active_portal', pathname);
    }
  }, [pathname, router, authLoading, user, canEnterLabita]);

  // Guard tab manajemen user & update tanam sesuai izin menu
  useEffect(() => {
    if (activeTab === 'user_management' && !canUserMgmt) {
      const fallback = getDefaultPortalRoute(user, 'labita') || LABITA_ROUTES.executivePengolahan;
      router.replace(fallback);
    }
    if (activeTab === 'planting' && plantingSubTab === 'update' && !canEditPlanting) {
      router.replace(LABITA_ROUTES.plantingRealTanam);
    }
  }, [canUserMgmt, canEditPlanting, user, activeTab, plantingSubTab, router]);

  // Dukung tombol Back / Forward browser tanpa reload
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        const parsed = parseLabitaPathname(window.location.pathname);
        setActiveTab(parsed.activeTab);
        setExecutiveSubTab(parsed.executiveSubTab);
        setPengolahanSubTab(parsed.pengolahanSubTab);
        setPlantingSubTab(parsed.plantingSubTab);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Handler navigasi instan: ubah state langsung (0 ms jeda) dan perbarui URL di address bar
  const handleTabChange = (newTab: string) => {
    setActiveTab(newTab);
    let sub: string | undefined = undefined;
    if (newTab === 'executive_summary') sub = executiveSubTab;
    else if (newTab === 'pengolahan_lahan_bibit_tanam') sub = pengolahanSubTab;
    else if (newTab === 'planting') sub = plantingSubTab;
    const targetRoute = getLabitaRoute(newTab, sub);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', targetRoute);
      sessionStorage.setItem('ggf_active_portal', targetRoute);
    }
  };

  const handleExecutiveSubTabChange = (newSubTab: string) => {
    setExecutiveSubTab(newSubTab);
    const targetRoute = getLabitaRoute('executive_summary', newSubTab);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', targetRoute);
      sessionStorage.setItem('ggf_active_portal', targetRoute);
    }
  };

  const handlePengolahanSubTabChange = (newSubTab: string) => {
    setPengolahanSubTab(newSubTab);
    const targetRoute = getLabitaRoute('pengolahan_lahan_bibit_tanam', newSubTab);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', targetRoute);
      sessionStorage.setItem('ggf_active_portal', targetRoute);
    }
  };

  const handlePlantingSubTabChange = (newSubTab: string) => {
    setPlantingSubTab(newSubTab);
    const targetRoute = getLabitaRoute('planting', newSubTab);
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', targetRoute);
      sessionStorage.setItem('ggf_active_portal', targetRoute);
    }
  };

  // Load Dashboard Summary & Charts (Stale-While-Revalidate agar 0 ms jeda)
  const loadDashboardData = (isManualRefresh = false, isSilent = false) => {
    if (!isSilent && !summaryData) {
      setIsLoading(true);
    }
    const summaryParams = new URLSearchParams();
    if (selectedWilayah && selectedWilayah !== 'ALL') {
      summaryParams.set('wilayah', selectedWilayah);
    }
    if (selectedPeriod && selectedPeriod !== 'LATEST') {
      summaryParams.set('periode', selectedPeriod);
    }
    if (stokYear) {
      summaryParams.set('year', String(stokYear));
    }
    if (stokMonth) {
      summaryParams.set('month', stokMonth);
    }

    const chartsParams = new URLSearchParams();
    if (selectedWilayah && selectedWilayah !== 'ALL') {
      chartsParams.set('wilayah', selectedWilayah);
    }
    if (stokYear) {
      chartsParams.set('year', String(stokYear));
    }
    if (stokMonth) {
      chartsParams.set('month', stokMonth);
    }

    Promise.all([
      fetch(`/api/dashboard/summary?${summaryParams.toString()}`).then((res) => res.json()),
      fetch(`/api/dashboard/charts?${chartsParams.toString()}`).then((res) => res.json()),
    ])
      .then(([summaryRes, chartsRes]) => {
        if (summaryRes.success) setSummaryData(summaryRes.data);
        if (chartsRes.success) setChartsData(chartsRes.data);
      })
      .catch((err) => console.error('Error fetching dashboard data:', err))
      .finally(() => {
        setIsLoading(false);
      });
  };

  const handleRefresh = () => {
    setRefreshLandTrigger((prev) => prev + 1);
    loadDashboardData(true);
  };

  const handleSilentDataChanged = () => {
    setRefreshLandTrigger((prev) => prev + 1);
    loadDashboardData(false, true);
  };

  useEffect(() => {
    if (!canAccessLabita) return;
    loadDashboardData();
  }, [canAccessLabita, selectedWilayah, selectedPeriod, stokYear, stokMonth]);

  const getTabTitle = () => {
    switch (activeTab) {
      case 'executive_summary': {
        const subTitles: Record<string, string> = {
          pengolahan_lahan: 'Pengolahan Lahan',
          tanam: 'Tanam',
        };
        const sub = subTitles[executiveSubTab];
        return sub ? `Executive Summary • ${sub}` : 'Executive Summary';
      }
      case 'pengolahan_lahan_bibit_tanam': {
        const subTitles: Record<string, string> = {
          list_stok_lahan: 'List Stok Lahan',
          data_lahan: 'Data Lahan',
        };
        const sub = subTitles[pengolahanSubTab];
        return sub ? `Pengolahan Lahan • ${sub}` : 'Pengolahan Lahan';
      }
      case 'planting': {
        const subTitles: Record<string, string> = {
          real_tanam_nanas: 'Real Tanam Nanas',
          input_real_tanam_petik: 'Input Real Tanam & Petik Nanas',
          proses_selesai_tanam: 'Proses Tanam & Selesai Tanam',
          update: 'Update Tanam',
        };
        const sub = subTitles[plantingSubTab];
        return sub ? `Planting • ${sub}` : 'Planting';
      }
      case 'user_management':
        return 'Manajemen User';
      default:
        return 'Portal Labita';
    }
  };

  // Tampilan loading / pemeriksaan hak akses Portal Labita
  if (authLoading || !user || !canEnterLabita) {
    return (
      <PageLoadingScreen
        portal="labita"
        subtitle={
          !authLoading && user && !canEnterLabita
            ? 'Anda tidak memiliki akses Portal Labita. Mengalihkan'
            : undefined
        }
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-700 dark:selection:text-emerald-200 transition-colors duration-200 w-full max-w-full overflow-x-clip">
      {/* Top Header with Brand, Controls, Main Menu Navigation & Sub-Menu Navigation */}
      <Header
        currentPortal="labita"
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        executiveSubTab={executiveSubTab}
        setExecutiveSubTab={handleExecutiveSubTabChange}
        pengolahanSubTab={pengolahanSubTab}
        setPengolahanSubTab={handlePengolahanSubTabChange}
        plantingSubTab={plantingSubTab}
        setPlantingSubTab={handlePlantingSubTabChange}
        activeTabTitle={getTabTitle()}
        selectedWilayah={selectedWilayah}
        setSelectedWilayah={setSelectedWilayah}
        availableWilayahs={summaryData?.availableWilayahs || []}
        searchQuery={searchQuery}
        setSearchQuery={(query) => {
          setSearchQuery(query);
          if (typeof window !== 'undefined') {
            if (query) {
              sessionStorage.setItem('labita_table_search', query);
            } else {
              sessionStorage.removeItem('labita_table_search');
            }
          }
          if (query.trim() && (activeTab !== 'pengolahan_lahan_bibit_tanam' || pengolahanSubTab !== 'data_lahan')) {
            handlePengolahanSubTabChange('data_lahan');
          }
        }}
        onRefresh={handleRefresh}
        isLoading={isLoading}
        totalLands={summaryData?.totalLands || 0}
      />

      {/* Main Full-Width Content Area - Margin Dipepetkan Rapi ke Sisi Layar (Offset Mini Sidebar di Desktop) */}
      <div className="flex-1 md:pl-16 flex flex-col w-full min-w-0">
      <main className="flex-1 p-2 sm:p-4 md:p-5 space-y-4 sm:space-y-6 w-full max-w-full overflow-x-clip">
        {/* 1. MENU: EXECUTIVE SUMMARY (Dengan 2 Sub-Menu: Pengolahan Lahan & Tanam) */}
        {canExecSummary && (
          <div className={activeTab === 'executive_summary' ? 'space-y-8 animate-in fade-in duration-150' : 'hidden'}>
          {/* 1.1 SUB MENU: PENGOLAHAN LAHAN */}
          <div className={executiveSubTab === 'pengolahan_lahan' ? 'space-y-8' : 'hidden'}>
            {/* Kartu Stok Pengolahan */}
            <KpiCards
              data={summaryData}
              selectedYear={stokYear}
              selectedMonth={stokMonth}
              onSelectStokFilter={(yr, m) => {
                setStokYear(yr);
                setStokMonth(m);
              }}
              selectedPeriod={selectedPeriod}
              onSelectPeriod={(p) => setSelectedPeriod(p)}
              chartsData={chartsData}
              onSelectLand={(loc) => setSelectedLandId(loc)}
              selectedWilayah={selectedWilayah}
              setSelectedWilayah={setSelectedWilayah}
              availableWilayahs={summaryData?.availableWilayahs || []}
              activeSubTab="pengolahan_lahan"
            />

            {/* Grafik Rencana vs Realisasi */}
            <RencanaRealisasiSection
              chartsData={chartsData}
              onSelectLand={(loc) => setSelectedLandId(loc)}
            />

            {/* Grafik Rerata Umur Bero & Tren Penurunan */}
            <RerataBeroSection
              refreshTrigger={refreshLandTrigger}
            />
          </div>

          {/* 1.2 SUB MENU: TANAM */}
          <div className={executiveSubTab === 'tanam' ? 'space-y-8' : 'hidden'}>
            {/* KARTU KPI REALISASI & PROSES TANAM */}
            <KpiCards
              data={summaryData}
              selectedYear={stokYear}
              selectedMonth={stokMonth}
              onSelectStokFilter={(yr, m) => {
                setStokYear(yr);
                setStokMonth(m);
              }}
              selectedPeriod={selectedPeriod}
              onSelectPeriod={(p) => setSelectedPeriod(p)}
              chartsData={chartsData}
              onSelectLand={(loc) => setSelectedLandId(loc)}
              selectedWilayah={selectedWilayah}
              setSelectedWilayah={setSelectedWilayah}
              availableWilayahs={summaryData?.availableWilayahs || []}
              activeSubTab="tanam"
            />

            {/* SEBARAN BIBIT / BULAN (KIRI) & TABEL REAL TANAM KEMARIN (KANAN) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
              <SebaranBibitBulanChart data={chartsData?.sebaranBibitBulan} />
              <RealTanamKemarinTable data={chartsData?.realTanamKemarin} />
            </div>

            {/* KOMPOSISI REALISASI BIBIT TANAM & BENCHMARK HARIAN */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              <RealTanamBibitDonutChart data={chartsData?.realTanamBibitDonut} />
              <TanamBenchmarkChart data={chartsData?.tanamBenchmark} />
            </div>

            {/* LIST LOKASI PROSES TANAM & SELESAI TANAM */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              <ListLokasiProsesTanamTable
                data={chartsData?.listLokasiProsesTanam}
                onSelectLand={(loc) => setSelectedLandId(loc)}
              />
              <ListLokasiSelesaiTanamTable
                data={chartsData?.listLokasiSelesaiTanam}
                onSelectLand={(loc) => setSelectedLandId(loc)}
              />
            </div>
          </div>
        </div>
        )}

        {/* 2. MENU: PENGOLAHAN LAHAN (Dengan 2 Sub-Menu: List Stok Lahan & Data Lahan) */}
        {canPengolahan && (
        <div className={activeTab === 'pengolahan_lahan_bibit_tanam' ? 'space-y-8 animate-in fade-in duration-150' : 'hidden'}>
          {/* 2.1 SUB MENU: LIST STOK LAHAN */}
          <div className={pengolahanSubTab === 'list_stok_lahan' ? 'space-y-8' : 'hidden'}>
            <ListStokLahanView
              selectedWilayah={selectedWilayah}
              onSelectLand={(loc) => setSelectedLandId(loc)}
              chartsData={chartsData}
              isAdmin={canEditPengolahan}
              refreshTrigger={refreshLandTrigger}
            />
          </div>

          {/* 2.2 SUB MENU: DATA LAHAN (Tabel Induk Data Lahan) */}
          <div className={pengolahanSubTab === 'data_lahan' ? 'space-y-8' : 'hidden'}>
            <LandTable
              selectedWilayah={selectedWilayah}
              selectedPeriod={selectedPeriod}
              searchQuery={searchQuery}
              onSelectLand={(loc) => setSelectedLandId(loc)}
              onEditLand={(loc) => setEditingLandId(loc)}
              isAdmin={canEditPengolahan}
              refreshTrigger={refreshLandTrigger}
            />
          </div>
        </div>
        )}

        {/* 3. MENU: PLANTING (Dengan 4 Sub-Menu: Real Tanam Nanas, Input Tanam & Petik, Proses Selesai Tanam, Update) */}
        {canPlanting && (
        <div className={activeTab === 'planting' ? 'space-y-8 animate-in fade-in duration-150' : 'hidden'}>
          {/* 3.1 SUB MENU: REAL TANAM NANAS */}
          <div className={plantingSubTab === 'real_tanam_nanas' ? 'space-y-8' : 'hidden'}>
            <PlantingView isAdmin={canEditPlanting} />
          </div>

          {/* 3.2 SUB MENU: INPUT REAL TANAM & PETIK NANAS */}
          <div className={plantingSubTab === 'input_real_tanam_petik' ? 'space-y-8' : 'hidden'}>
            <InputRealTanamPetikView isAdmin={canEditPlanting} onDataChanged={handleSilentDataChanged} />
          </div>

          {/* 3.3 SUB MENU: PROSES TANAM & SELESAI TANAM */}
          <div className={plantingSubTab === 'proses_selesai_tanam' ? 'space-y-8' : 'hidden'}>
            <ProsesTanamSection
              chartsData={chartsData}
              onSelectLand={(loc) => setSelectedLandId(loc)}
            />
          </div>

          {/* 3.4 SUB MENU: UPDATE TANAM (Khusus Level Edit) */}
          {canEditPlanting && (
            <div className={plantingSubTab === 'update' ? 'space-y-8' : 'hidden'}>
              <QuickUpdateTanamView isAdmin={canEditPlanting} onDataChanged={handleSilentDataChanged} />
            </div>
          )}
        </div>
        )}

        {/* 4. MENU: MANAJEMEN USER */}
        {canUserMgmt && (
          <div className={activeTab === 'user_management' ? 'space-y-8 animate-in fade-in duration-150' : 'hidden'}>
            <UserManagementView portal="labita" />
          </div>
        )}
      </main>
      </div>

      {/* Modal Detail Petak Lahan */}
      {selectedLandId && (
        <LandDetailModal
          landId={selectedLandId}
          onClose={() => setSelectedLandId(null)}
          onUpdated={handleRefresh}
          onOpenEdit={(id) => {
            setSelectedLandId(null);
            setEditingLandId(id);
          }}
        />
      )}

      {/* Modal Edit Data Petak Lahan (Khusus Admin) */}
      {editingLandId && (
        <LandEditModal
          landId={editingLandId}
          onClose={() => setEditingLandId(null)}
          onSaved={handleRefresh}
        />
      )}
    </div>
  );
}
