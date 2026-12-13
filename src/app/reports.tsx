/**
 * Civic Pulse - Real-Time Reports & Reactive Search Feed (SDG 11)
 * Screen: ReportsScreen (Modern Minimalist Civic Tech Redesign)
 *
 * Mempertahankan seluruh logika inti:
 * - RxJS Search & Filter Pipeline (debounceTime, distinctUntilChanged, switchMap)
 * - Realtime Data Stream (INSERT/UPDATE/DELETE events)
 * - Local SQLite Cache & Offline Outbox Queue
 * - RBAC Admin status workflow & Document Vault integration
 */

import React, { useState, useCallback, useMemo, useEffect, useRef } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  RefreshControl,
  Text,
  Modal,
  Platform,
  KeyboardAvoidingView,
  Alert,
  TouchableOpacity,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";

import { CivicReportCategory, Report, ReportStatus } from "../types/report";
import { THEME } from "../constants/theme";
import { useReportSearch } from "../hooks/useReportSearch";
import { reportSearchService } from "../services/reports/reportSearchService";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import { LAYOUT_CONSTRAINTS } from "../constants/breakpoints";
import { supabaseAuthService, AuthUser } from "../services/supabase/supabaseAuthService";
import { isAdminRole } from "../utils/adminAuth";
import { useReportFilterStore } from "../stores/useReportFilterStore";
import {
  getReportPhotoUri,
  isReportUsingVaultMedia,
  isReportDocumentMedia,
  getReportMediaFilename,
  DISASTER_CATEGORY_PHOTOS,
  readDocumentPreviewTextAsync,
  safeShareDocumentOrMediaAsync,
} from "../utils/reportMedia";
import {
  ReportSearchBar,
  ReportFilterBar,
  ReportFilterBottomSheet,
  ReportSortOption,
  ReportSyncBanner,
  ReportList,
  ReportCreateModal,
} from "../components/reports";
import {
  FeedbackToast,
  CivicImage,
  CivicIcon,
  FloatingNavBar,
  SegmentedTabs,
} from "../components/common";

const CATEGORY_LABELS: Record<CivicReportCategory, string> = {
  "road-damage": "Jalan Rusak",
  flood: "Banjir",
  landslide: "Tanah Longsor",
  "street-light": "Lampu PJU",
};

const STATUS_LABELS: Record<ReportStatus, string> = {
  submitted: "Diajukan",
  verified: "Terverifikasi",
  in_progress: "Diproses",
  resolved: "Selesai",
  rejected: "Ditolak",
};

const SEVERITY_RANK: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const SORT_LABELS: Record<ReportSortOption, string> = {
  newest: "Terbaru",
  severity: "Urgensi Tinggi",
  oldest: "Terlama",
};

export default function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    createWithVaultUri?: string;
    createWithVaultName?: string;
    createWithVaultCategory?: "photo" | "document" | "other";
    focusReportId?: string;
  }>();
  const { width, height, centeredContainerStyle } = useResponsiveLayout();

  // State modal detail laporan & pembaca dokumen in-app
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [detailDocPreview, setDetailDocPreview] = useState<string | null>(null);
  const [isDocReaderVisible, setIsDocReaderVisible] = useState<boolean>(true);
  const [isExportingDoc, setIsExportingDoc] = useState<boolean>(false);

  // State pembuatan laporan, lingkup tab, filter bottom sheet, dan pengurutan (Zustand Store)
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(
    Boolean(params?.createWithVaultUri)
  );
  const scopeFilter = useReportFilterStore((s) => s.scopeFilter);
  const setScopeFilter = useReportFilterStore((s) => s.setScopeFilter);
  const sortBy = useReportFilterStore((s) => s.sortBy);
  const setSortBy = useReportFilterStore((s) => s.setSortBy);
  const resetStoreFilters = useReportFilterStore((s) => s.resetFilters);
  const [isFilterSheetVisible, setIsFilterSheetVisible] = useState<boolean>(false);

  // Status autentikasi reaktif (RBAC)
  const [authUser, setAuthUser] = useState<AuthUser>(() =>
    supabaseAuthService.getCurrentUser()
  );

  // Feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error" | "info">("success");

  const handledFocusIdRef = useRef<string | null>(null);

  const {
    reports,
    loading,
    error,
    isFromCache,
    criteria,
    networkState,
    syncState,
    activeProviderName,
    setSearchQuery,
    setCategoryFilter,
    setStatusFilter,
    refresh,
    createReport,
    updateReportStatus,
    processOutbox,
    simulateIncomingReport,
  } = useReportSearch();

  useEffect(() => {
    const unsubscribe = supabaseAuthService.onAuthStateChange((user) => {
      setAuthUser(user);
    });
    return unsubscribe;
  }, []);

  const isAdminUser = !authUser.isGuest && isAdminRole(authUser.role);

  useEffect(() => {
    let isMounted = true;
    if (selectedReport && isReportDocumentMedia(selectedReport)) {
      readDocumentPreviewTextAsync(selectedReport.mediaPath, {
        title: selectedReport.title,
        description: selectedReport.description,
        category: selectedReport.category,
        createdAt: selectedReport.createdAt,
      }).then((res) => {
        if (isMounted) {
          setDetailDocPreview(res.content);
          setIsDocReaderVisible(true);
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [selectedReport]);

  // Buka otomatis detail laporan jika pengguna datang dari "Lihat Detail" di Peta
  useEffect(() => {
    const targetId = params?.focusReportId;
    if (!targetId || handledFocusIdRef.current === targetId) return;
    const found = reports.find((r) => r.id === targetId);
    if (!found) return;

    handledFocusIdRef.current = targetId;
    const timer = setTimeout(() => {
      setSelectedReport(found);
    }, 0);
    return () => clearTimeout(timer);
  }, [params?.focusReportId, reports]);

  // Tutup modal detail laporan otomatis jika laporan yang dibuka dihapus Admin
  useEffect(() => {
    const sub = reportSearchService.searchResults$.subscribe((state) => {
      const active = (state.reports || []).filter((r) => !r.deletedAt);
      setSelectedReport((prev) =>
        prev && !active.some((r) => r.id === prev.id) ? null : prev
      );
    });
    return () => sub.unsubscribe();
  }, []);

  // Jika dialihkan dari Dokumen dengan berkas terpilih, buka form buat laporan
  useEffect(() => {
    if (params?.createWithVaultUri) {
      const user = supabaseAuthService.getCurrentUser();
      if (!user.isGuest) {
        const timer = setTimeout(() => {
          setIsCreateModalVisible(true);
        }, 0);
        return () => clearTimeout(timer);
      }
    }
  }, [params?.createWithVaultUri]);

  const handleCloseDetailModal = useCallback(() => {
    setSelectedReport(null);
    setDetailDocPreview(null);
  }, []);

  const handleDismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const handleOpenCreateReport = useCallback(() => {
    const user = supabaseAuthService.getCurrentUser();
    if (user.isGuest) {
      Alert.alert(
        "Akses Pelaporan Terbatas",
        "Masuk atau daftar akun terverifikasi di menu Profil untuk membuat laporan baru.",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Buka Profil",
            onPress: () => router.push("/profile"),
          },
        ]
      );
      return;
    }
    setIsCreateModalVisible(true);
  }, [router]);

  const handleScopeChange = useCallback(
    (nextScope: "all" | "my") => {
      if (nextScope === "my") {
        const user = supabaseAuthService.getCurrentUser();
        if (user.isGuest) {
          Alert.alert(
            "Akses Laporan Saya",
            "Masuk dengan akun terverifikasi untuk melihat riwayat laporan yang Anda kirimkan.",
            [
              { text: "Nanti", style: "cancel" },
              {
                text: "Buka Profil",
                onPress: () => router.push("/profile"),
              },
            ]
          );
          return;
        }
      }
      setScopeFilter(nextScope);
    },
    [router, setScopeFilter]
  );

  const handleOpenDetailDoc = useCallback(async () => {
    if (!selectedReport?.mediaPath || isExportingDoc) return;
    setIsExportingDoc(true);
    try {
      const res = await safeShareDocumentOrMediaAsync({
        uri: selectedReport.mediaPath,
        displayName: getReportMediaFilename(selectedReport) || `Bukti_${selectedReport.id}.pdf`,
        fallbackTitle: selectedReport.title,
        fallbackDescription: selectedReport.description,
      });
      if (!res.success && res.error) {
        Alert.alert("Info Ekspor Dokumen", res.error);
      }
    } finally {
      setIsExportingDoc(false);
    }
  }, [selectedReport, isExportingDoc]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStatusFilter("all");
    resetStoreFilters();
    setToastType("info");
    setToastMessage("Filter laporan telah direset");
  }, [setSearchQuery, setCategoryFilter, setStatusFilter, resetStoreFilters]);

  const handleApplySheetFilters = useCallback(
    (filters: {
      category: CivicReportCategory | "all";
      status: ReportStatus | "all";
      sortBy: ReportSortOption;
    }) => {
      setCategoryFilter(filters.category);
      setStatusFilter(filters.status);
      setSortBy(filters.sortBy);
    },
    [setCategoryFilter, setStatusFilter, setSortBy]
  );

  const handleUpdateStatus = useCallback(
    async (id: string, newStatus: ReportStatus) => {
      if (!supabaseAuthService.isAdmin()) {
        setToastType("error");
        setToastMessage("Hanya Admin yang berwenang mengubah status laporan.");
        return;
      }

      const label = STATUS_LABELS[newStatus] || newStatus;
      const res = await updateReportStatus(id, newStatus);

      if (!res.success) {
        setToastType("error");
        setToastMessage(res.error || "Gagal memperbarui status laporan.");
        return;
      }

      if (res.syncOutcome === "queued_offline") {
        setToastType("info");
        setToastMessage(`Status '${label}' disimpan di antrean offline`);
      } else if (res.syncOutcome === "confirmed_remote") {
        setToastType("success");
        setToastMessage(`Status diperbarui ke '${label}'`);
      } else {
        setToastType("success");
        setToastMessage(`Status diperbarui secara lokal: ${label}`);
      }
    },
    [updateReportStatus]
  );

  const handleCreateReport = useCallback(
    async (newReportData: Omit<Report, "id" | "createdAt" | "updatedAt">) => {
      const res = await createReport(newReportData);

      if (!res.success) {
        setToastType("error");
        setToastMessage(res.error || "Gagal mengirim laporan.");
        return res;
      }

      if (res.syncOutcome === "queued_offline") {
        setToastType("info");
        setToastMessage("Laporan disimpan di antrean offline");
      } else if (res.syncOutcome === "confirmed_remote") {
        setToastType("success");
        setToastMessage("Laporan berhasil dikirim dan disinkronkan");
      } else {
        setToastType("success");
        setToastMessage("Laporan baru berhasil disimpan");
      }

      return res;
    },
    [createReport]
  );

  // Filter lingkup ("Semua" vs "Laporan Saya") dan pengurutan
  const displayedReports = useMemo(() => {
    const scoped =
      scopeFilter === "my"
        ? reports.filter(
            (r) =>
              r.reporterId === authUser.id ||
              (r as any).reporter_id === authUser.id
          )
        : reports;

    const list = [...scoped];
    if (sortBy === "oldest") {
      list.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    } else if (sortBy === "severity") {
      list.sort((a, b) => {
        const diff = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else {
      list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return list;
  }, [reports, scopeFilter, authUser.id, sortBy]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (criteria.category && criteria.category !== "all") count += 1;
    if (criteria.status && criteria.status !== "all") count += 1;
    if (sortBy !== "newest") count += 1;
    return count;
  }, [criteria.category, criteria.status, sortBy]);

  const scopeOptions = useMemo(
    () => [
      { id: "all" as const, label: `Semua (${reports.length})` },
      { id: "my" as const, label: "Laporan Saya" },
    ],
    [reports.length]
  );

  // Header FlatList yang termemoisasi agar TextInput pencarian tetap stabil
  const listHeader = useMemo(() => {
    return (
      <View style={styles.headerFeedContainer}>
        {/* 1. Compact Inline Status Bar (Online / Sinkron / Offline) */}
        <ReportSyncBanner
          networkState={networkState}
          syncState={syncState}
          providerName={activeProviderName}
          onSimulateRealtime={simulateIncomingReport}
          onProcessOutbox={processOutbox}
        />

        {/* 2. Search Bar + Tombol Filter Bottom Sheet */}
        <ReportSearchBar
          value={criteria.query}
          onChangeText={setSearchQuery}
          loading={loading}
          activeFilterCount={activeFilterCount}
          onOpenFilter={() => setIsFilterSheetVisible(true)}
        />

        {/* 3. Single-Row Compact Category Chips */}
        <ReportFilterBar
          selectedCategory={criteria.category || "all"}
          onSelectCategory={setCategoryFilter}
          selectedStatus={criteria.status || "all"}
          onSelectStatus={setStatusFilter}
          sortBy={sortBy}
          onOpenFilterSheet={() => setIsFilterSheetVisible(true)}
          onResetFilters={handleResetFilters}
        />

        {/* 4. Concise Report Count & Active Sort */}
        <View style={styles.countBar}>
          <Text style={styles.countText}>
            {displayedReports.length} laporan ditemukan
          </Text>
          {sortBy !== "newest" && (
            <TouchableOpacity
              style={styles.sortPill}
              onPress={() => setIsFilterSheetVisible(true)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Urutan aktif: ${SORT_LABELS[sortBy]}`}
            >
              <CivicIcon name="sort" size={12} color={THEME.colors.primary} strokeWidth={1.8} />
              <Text style={styles.sortPillText}>{SORT_LABELS[sortBy]}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 5. Feedback Toast */}
        <FeedbackToast
          message={toastMessage}
          type={toastType}
          onDismiss={handleDismissToast}
        />

        {/* 6. Clean Inline Error State */}
        {error && (
          <View style={styles.errorBanner}>
            <View style={styles.errorLeft}>
              <CivicIcon name="alert" size={16} color="#DC2626" strokeWidth={1.9} />
              <Text style={styles.errorText} numberOfLines={2}>
                {error}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={refresh}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Coba muat ulang laporan"
            >
              <Text style={styles.retryButtonText}>Coba Lagi</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }, [
    networkState,
    syncState,
    activeProviderName,
    simulateIncomingReport,
    processOutbox,
    criteria.query,
    criteria.category,
    criteria.status,
    setSearchQuery,
    loading,
    activeFilterCount,
    setCategoryFilter,
    setStatusFilter,
    sortBy,
    handleResetFilters,
    displayedReports.length,
    toastMessage,
    toastType,
    handleDismissToast,
    error,
    refresh,
  ]);

  const modalResponsiveWidth = Math.min(width - 28, LAYOUT_CONSTRAINTS.maxModalWidth);
  const modalMaxHeight = height > 520 ? Math.min(height * 0.82, 600) : height - 40;

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <View style={[styles.contentWrapper, centeredContainerStyle]}>
          {/* Top Header Bar: Judul, Subtitle Singkat, CTA Lapor Ringkas & Segmented Tabs */}
          <View style={styles.header}>
            <View style={styles.topRow}>
              <View style={styles.titleContainer}>
                <Text style={styles.title}>Laporan</Text>
                <Text style={styles.subtitle}>Pantau laporan sekitar</Text>
              </View>

              <TouchableOpacity
                style={styles.createReportHeaderBtn}
                onPress={handleOpenCreateReport}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Buat Laporan Baru"
              >
                <CivicIcon name="plus" size={14} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.createReportHeaderBtnText}>Lapor</Text>
              </TouchableOpacity>
            </View>

            <SegmentedTabs
              options={scopeOptions}
              activeId={scopeFilter}
              onChange={handleScopeChange}
              style={styles.scopeTabs}
            />
          </View>

          {/* Virtualized Report Feed */}
          <ReportList
            reports={displayedReports}
            loading={loading}
            isFromCache={isFromCache}
            onUpdateStatus={isAdminUser ? handleUpdateStatus : undefined}
            onPressItem={setSelectedReport}
            onResetFilters={handleResetFilters}
            ListHeaderComponent={listHeader}
            refreshControl={
              <RefreshControl
                refreshing={loading}
                onRefresh={refresh}
                tintColor={THEME.colors.primary}
                colors={[THEME.colors.primary]}
              />
            }
          />
        </View>
      </KeyboardAvoidingView>

      {/* Bottom Navigation */}
      <FloatingNavBar currentTab="reports" />

      {/* Filter & Urutkan Bottom Sheet */}
      <ReportFilterBottomSheet
        visible={isFilterSheetVisible}
        selectedCategory={criteria.category || "all"}
        selectedStatus={criteria.status || "all"}
        sortBy={sortBy}
        onApply={handleApplySheetFilters}
        onReset={handleResetFilters}
        onClose={() => setIsFilterSheetVisible(false)}
      />

      {/* Clean Minimalist Detail Modal */}
      <Modal
        visible={!!selectedReport}
        transparent
        animationType="fade"
        onRequestClose={handleCloseDetailModal}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { width: modalResponsiveWidth, maxHeight: modalMaxHeight },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {selectedReport?.title}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={handleCloseDetailModal}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Tutup rincian laporan"
              >
                <CivicIcon name="close" size={14} color={THEME.colors.textSecondary} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {selectedReport && isReportDocumentMedia(selectedReport) ? (
                <View style={styles.detailDocContainer}>
                  <View style={styles.detailDocCard}>
                    <View style={styles.detailDocIconBox}>
                      <CivicIcon name="file" size={20} color={THEME.colors.primary} strokeWidth={1.8} />
                    </View>
                    <View style={styles.detailDocTextGroup}>
                      <Text style={styles.detailDocTitle} numberOfLines={1}>
                        {getReportMediaFilename(selectedReport)}
                      </Text>
                      <Text style={styles.detailDocBadge}>Dokumen Bukti Lapangan</Text>
                    </View>
                  </View>

                  <View style={styles.detailDocActionRow}>
                    <TouchableOpacity
                      style={styles.detailDocToggleBtn}
                      onPress={() => setIsDocReaderVisible((prev) => !prev)}
                      activeOpacity={0.78}
                    >
                      <CivicIcon
                        name={isDocReaderVisible ? "chevron-up" : "eye"}
                        size={13}
                        color={THEME.colors.textPrimary}
                        strokeWidth={1.9}
                      />
                      <Text style={styles.detailDocToggleText}>
                        {isDocReaderVisible ? "Sembunyikan" : "Baca Isi"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.detailDocOpenBtn}
                      onPress={handleOpenDetailDoc}
                      activeOpacity={0.82}
                    >
                      <CivicIcon name="share" size={13} color="#FFFFFF" strokeWidth={1.9} />
                      <Text style={styles.detailDocOpenText}>
                        {isExportingDoc ? "Menyiapkan..." : "Ekspor PDF"}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {isDocReaderVisible && detailDocPreview && (
                    <View style={styles.detailDocPreviewBox}>
                      <Text style={styles.detailDocPreviewHeader}>Isi Dokumen</Text>
                      <Text style={styles.detailDocPreviewText}>{detailDocPreview}</Text>
                    </View>
                  )}
                </View>
              ) : selectedReport ? (
                <View style={styles.detailPhotoContainer}>
                  <CivicImage
                    uri={getReportPhotoUri(selectedReport)}
                    fallbackUri={DISASTER_CATEGORY_PHOTOS[selectedReport.category]}
                    category={selectedReport.category}
                    style={styles.detailPhoto}
                    label={selectedReport.title}
                  />
                  <View style={styles.detailPhotoBadge}>
                    <Text style={styles.detailPhotoBadgeText}>
                      {isReportUsingVaultMedia(selectedReport)
                        ? "Bukti Foto Warga"
                        : "Dokumentasi Mitigasi"}
                    </Text>
                  </View>
                </View>
              ) : null}

              <Text style={styles.modalDescription}>{selectedReport?.description}</Text>

              {selectedReport && (
                <View style={styles.modalMetaBox}>
                  <View style={styles.modalMetaRow}>
                    <Text style={styles.modalMetaLabel}>Kategori</Text>
                    <Text style={styles.modalMetaValue}>
                      {CATEGORY_LABELS[selectedReport.category] || selectedReport.category}
                    </Text>
                  </View>
                  <View style={styles.modalMetaDivider} />
                  <View style={styles.modalMetaRow}>
                    <Text style={styles.modalMetaLabel}>Status</Text>
                    <Text style={styles.modalMetaValue}>
                      {STATUS_LABELS[selectedReport.status] || selectedReport.status}
                    </Text>
                  </View>
                  <View style={styles.modalMetaDivider} />
                  <View style={styles.modalMetaRow}>
                    <Text style={styles.modalMetaLabel}>Koordinat</Text>
                    <Text style={styles.modalMetaValue}>
                      {selectedReport.coordinate.latitude.toFixed(4)},{" "}
                      {selectedReport.coordinate.longitude.toFixed(4)}
                    </Text>
                  </View>
                  <View style={styles.modalMetaDivider} />
                  <View style={styles.modalMetaRow}>
                    <Text style={styles.modalMetaLabel}>Waktu</Text>
                    <Text style={styles.modalMetaValue}>
                      {new Date(selectedReport.createdAt).toLocaleString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  </View>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.modalActionBtn}
              onPress={handleCloseDetailModal}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel="Tutup modal rincian"
            >
              <Text style={styles.modalActionBtnText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal Pembuatan Laporan Baru */}
      <ReportCreateModal
        visible={isCreateModalVisible}
        onClose={() => setIsCreateModalVisible(false)}
        onSubmit={handleCreateReport}
        initialVaultFileUri={params?.createWithVaultUri}
        initialVaultFileName={params?.createWithVaultName}
        initialVaultFileType={params?.createWithVaultCategory}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  keyboardAvoid: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.divider,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  subtitle: {
    color: THEME.colors.textSecondary,
    fontSize: 12.5,
    marginTop: 1,
    fontWeight: "500",
  },
  createReportHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.primary,
    borderRadius: 18,
    height: 36,
    paddingHorizontal: 13,
    gap: 5,
  },
  createReportHeaderBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700",
  },
  scopeTabs: {
    marginTop: 10,
  },
  headerFeedContainer: {
    backgroundColor: THEME.colors.background,
  },
  countBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 8,
  },
  countText: {
    fontSize: 12,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
  },
  sortPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  sortPillText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: THEME.colors.primary,
  },
  errorBanner: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  errorLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: "#991B1B",
    fontSize: 12,
    fontWeight: "600",
  },
  retryButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#B91C1C",
    fontSize: 11.5,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    width: "100%",
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.divider,
    gap: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
    flex: 1,
    lineHeight: 22,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalBody: {
    marginBottom: 14,
  },
  modalDescription: {
    fontSize: 13.5,
    color: "#334155",
    lineHeight: 20,
    marginBottom: 14,
  },
  modalMetaBox: {
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  modalMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  modalMetaDivider: {
    height: 1,
    backgroundColor: THEME.colors.divider,
  },
  modalMetaLabel: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    fontWeight: "500",
  },
  modalMetaValue: {
    fontSize: 12,
    color: THEME.colors.textPrimary,
    fontWeight: "600",
    textAlign: "right",
    flexShrink: 1,
  },
  modalActionBtn: {
    backgroundColor: THEME.colors.primary,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalActionBtnText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "700",
  },
  detailPhotoContainer: {
    width: "100%",
    height: 170,
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
    marginBottom: 14,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  detailPhoto: {
    width: "100%",
    height: "100%",
  },
  detailPhotoBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  detailPhotoBadgeText: {
    color: "#FFFFFF",
    fontSize: 10.5,
    fontWeight: "600",
  },
  detailDocContainer: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  detailDocCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  detailDocIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  detailDocTextGroup: {
    flex: 1,
  },
  detailDocTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
  },
  detailDocBadge: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  detailDocActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  detailDocToggleBtn: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    height: 36,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  detailDocToggleText: {
    color: THEME.colors.textPrimary,
    fontSize: 12,
    fontWeight: "600",
  },
  detailDocOpenBtn: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: THEME.colors.primary,
    height: 36,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  detailDocOpenText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  detailDocPreviewBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    padding: 10,
    borderWidth: 1,
    borderColor: THEME.colors.divider,
  },
  detailDocPreviewHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: THEME.colors.textSecondary,
    marginBottom: 4,
  },
  detailDocPreviewText: {
    fontSize: 11.5,
    color: "#334155",
    lineHeight: 17,
  },
});
