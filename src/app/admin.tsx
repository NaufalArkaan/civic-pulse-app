/**
 * Civic Pulse - Modul Panel Admin & Moderasi Bencana (SDG 11)
 * Screen: AdminScreen (Dashboard KPI, Action Queue, Moderasi Spam, Severity Override & Manajemen Zona)
 * Role: Anggota 1 (Lead System Architect & Security Engineer) & Anggota 2 (Lead Frontend UI)
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ListRenderItem,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CivicImage, FeedbackToast, FloatingNavBar } from "../components/common";
import { AuthModal } from "../components/auth/AuthModal";
import { MALANG_DISASTER_ZONES } from "../constants/disasterZones";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import {
  geofenceConfigService,
  GeofenceConfigSnapshot,
} from "../services/geofence/geofenceConfigService";
import { reportRealtimeService } from "../services/reports/reportRealtimeService";
import { reportRepository } from "../services/reports/reportRepository";
import { reportSearchService } from "../services/reports/reportSearchService";
import { AuthUser, supabaseAuthService } from "../services/supabase/supabaseAuthService";
import { DisasterHazardZone } from "../types/geofence";
import {
  CivicReportCategory,
  CivicReportSeverity,
  Report,
  ReportStatus,
} from "../types/report";
import { computeAdminKpiSummary, isAdminRole } from "../utils/adminAuth";
import {
  buildHazardZonesFromReports,
  convertReportToHazardZone,
  getHazardLevelBadge,
} from "../utils/geofence";
import { getReportPhotoUri, isReportDocumentMedia } from "../utils/reportMedia";

type AdminMainTab = "moderation" | "zones";
type QueueFilter = "all" | "submitted" | "verified" | "in_progress" | "resolved" | "rejected" | "critical";

const CATEGORY_LABELS: Record<CivicReportCategory, string> = {
  "road-damage": "Jalan Rusak",
  flood: "Banjir",
  landslide: "Tanah Longsor",
  "street-light": "Lampu PJU",
};

const STATUS_META: Record<
  ReportStatus,
  { label: string; color: string; bg: string; border: string }
> = {
  submitted: {
    label: "Menunggu Verifikasi",
    color: "#B45309",
    bg: "#FEF3C7",
    border: "#FDE68A",
  },
  verified: {
    label: "Terverifikasi",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
  },
  in_progress: {
    label: "Sedang Diproses",
    color: "#6D28D9",
    bg: "#F5F3FF",
    border: "#DDD6FE",
  },
  resolved: {
    label: "Telah Selesai",
    color: "#047857",
    bg: "#ECFDF5",
    border: "#A7F3D0",
  },
  rejected: {
    label: "Ditolak",
    color: "#B91C1C",
    bg: "#FEF2F2",
    border: "#FECACA",
  },
};

const SEVERITY_OPTIONS: {
  value: CivicReportSeverity;
  label: string;
  activeColor: string;
  activeBg: string;
}[] = [
  { value: "low", label: "Rendah", activeColor: "#047857", activeBg: "#ECFDF5" },
  { value: "medium", label: "Sedang", activeColor: "#B45309", activeBg: "#FFFBEB" },
  { value: "high", label: "Kritis", activeColor: "#DC2626", activeBg: "#FEF2F2" },
];

export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { centeredContainerStyle } = useResponsiveLayout();

  // State autentikasi & otorisasi RBAC
  const [authUser, setAuthUser] = useState<AuthUser>(() =>
    supabaseAuthService.getCurrentUser()
  );
  const [isAdminLoginModalVisible, setIsAdminLoginModalVisible] = useState(false);

  // State data laporan & loading
  const [allReports, setAllReports] = useState<Report[]>(() => {
    const snap = reportSearchService.getSnapshot().reports;
    return Array.isArray(snap) ? snap : [];
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [selectedDetailReport, setSelectedDetailReport] = useState<Report | null>(null);

  // State tab & filter moderasi
  const [activeTab, setActiveTab] = useState<AdminMainTab>("moderation");
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("submitted");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // State konfigurasi zona geofencing aktif/nonaktif
  const [geofenceConfig, setGeofenceConfig] = useState<GeofenceConfigSnapshot>(() =>
    geofenceConfigService.getSnapshot()
  );

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error" | "info">("success");

  const showToast = useCallback(
    (msg: string, type: "success" | "error" | "info" = "success") => {
      setToastType(type);
      setToastMessage(msg);
    },
    []
  );

  const isAdmin = !authUser.isGuest && isAdminRole(authUser.role);

  // Berlangganan status autentikasi & konfigurasi geofence
  useEffect(() => {
    void supabaseAuthService.init();
    const unsubAuth = supabaseAuthService.onAuthStateChange((u) => {
      setAuthUser(u);
    });
    const unsubGeo = geofenceConfigService.subscribe((snap) => {
      setGeofenceConfig(snap);
    });
    return () => {
      unsubAuth();
      unsubGeo();
    };
  }, []);

  // Muat seluruh laporan (tanpa terpengaruh filter screen /reports)
  const loadAdminReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportRepository.getReports();
      if (res.success && res.data) {
        setAllReports(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let isCancelled = false;

    const fetchLatest = async () => {
      const res = await reportRepository.getReports();
      if (!isCancelled && res.success && res.data) {
        setAllReports(res.data);
      }
    };

    void fetchLatest();

    reportRealtimeService.start();
    const rtSub = reportRealtimeService.events$.subscribe(() => {
      void fetchLatest();
    });

    return () => {
      isCancelled = true;
      rtSub.unsubscribe();
      reportRealtimeService.stop();
    };
  }, [isAdmin]);

  // KPI Statistik Ringkas Real-Time
  const kpi = useMemo(() => computeAdminKpiSummary(allReports), [allReports]);

  // Daftar laporan tersaring untuk Action Queue
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allReports.filter((r) => {
      if (r.deletedAt) return false;
      if (queueFilter === "critical") {
        if (r.severity !== "high" || r.status === "resolved" || r.status === "rejected") {
          return false;
        }
      } else if (queueFilter !== "all" && r.status !== queueFilter) {
        return false;
      }

      if (q) {
        return (
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          (CATEGORY_LABELS[r.category] || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allReports, queueFilter, searchQuery]);

  // Seluruh zona geofencing (Statis BPBD + Dinamis Laporan Warga)
  const allHazardZones = useMemo(() => {
    const dynamicZones = buildHazardZonesFromReports(allReports);
    return [...dynamicZones, ...MALANG_DISASTER_ZONES];
  }, [allReports]);

  const disabledZoneSet = useMemo(
    () => new Set(geofenceConfig.disabledZoneIds),
    [geofenceConfig.disabledZoneIds]
  );

  const activeZonesCount = useMemo(() => {
    return allHazardZones.filter((z) => !disabledZoneSet.has(z.id)).length;
  }, [allHazardZones, disabledZoneSet]);

  // Handler: Ubah Status Laporan (Verifikasi / Proses / Selesai / Tolak)
  const executeStatusUpdate = useCallback(
    async (report: Report, nextStatus: ReportStatus) => {
      setBusyReportId(report.id);
      try {
        const res = await reportRepository.updateReportStatus(report.id, nextStatus);
        if (!res.success || !res.data) {
          showToast(res.error || "Gagal memperbarui status laporan.", "error");
          return;
        }

        const updated = res.data;
        setAllReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setSelectedDetailReport((prev) => (prev && prev.id === updated.id ? updated : prev));
        reportSearchService.applyImmediateReportUpdate(updated);

        const label = STATUS_META[nextStatus]?.label || nextStatus;
        if (nextStatus === "resolved" || nextStatus === "rejected") {
          showToast(`Status '${label}' disimpan. Zona bahaya peta otomatis dinonaktifkan.`, "success");
        } else if (res.syncOutcome === "queued_offline") {
          showToast(`Status '${label}' disimpan ke antrean offline.`, "info");
        } else {
          showToast(`Berhasil: Laporan diperbarui ke '${label}'.`, "success");
        }
      } finally {
        setBusyReportId(null);
      }
    },
    [showToast]
  );

  const handleConfirmReject = useCallback(
    (report: Report) => {
      Alert.alert(
        "Tolak Laporan?",
        `Laporan "${report.title}" akan ditandai sebagai Ditolak dan radius geofencing-nya akan dinonaktifkan dari peta.`,
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Tolak Laporan",
            style: "destructive",
            onPress: () => void executeStatusUpdate(report, "rejected"),
          },
        ]
      );
    },
    [executeStatusUpdate]
  );

  // Handler: Ubah Tingkat Urgensi (Severity Override)
  const handleSeverityChange = useCallback(
    async (report: Report, newSeverity: CivicReportSeverity) => {
      if (report.severity === newSeverity) return;

      setBusyReportId(report.id);
      try {
        const res = await reportRepository.updateReportSeverity(report.id, newSeverity);
        if (!res.success || !res.data) {
          showToast(res.error || "Gagal mengubah tingkat urgensi.", "error");
          return;
        }

        const updated = res.data;
        setAllReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setSelectedDetailReport((prev) => (prev && prev.id === updated.id ? updated : prev));
        reportSearchService.applyImmediateReportUpdate(updated);

        const zonePreview = convertReportToHazardZone(updated);
        const sevLabel =
          SEVERITY_OPTIONS.find((s) => s.value === newSeverity)?.label || newSeverity;
        showToast(
          `Urgensi diubah ke ${sevLabel} • Radius zona bahaya diperbarui ke ${zonePreview.radiusMeters}m.`,
          "success"
        );
      } finally {
        setBusyReportId(null);
      }
    },
    [showToast]
  );

  // Handler: Hapus Laporan Secara Permanen (SQL HARD DELETE + Cleanup Storage Eksklusif)
  const handleDeleteSpamReport = useCallback(
    (report: Report) => {
      Alert.alert(
        "Hapus Laporan Permanen",
        "Apakah Anda yakin ingin menghapus laporan ini secara permanen? Data yang telah dihapus tidak dapat dikembalikan.",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Hapus Permanen",
            style: "destructive",
            onPress: async () => {
              setBusyReportId(report.id);
              try {
                const res = await reportRepository.deleteReport(report.id);
                if (!res.success) {
                  if (res.dbDeleted && res.storageDeleteFailed) {
                    // Record DB sudah terhapus permanen, tetapi hapus lampiran Storage gagal:
                    // perbarui daftar dan tampilkan pesan error jujur tanpa mengklaim berhasil penuh.
                    setAllReports((prev) => prev.filter((item) => item.id !== report.id));
                    setSelectedDetailReport((prev) => (prev?.id === report.id ? null : prev));
                    reportSearchService.applyImmediateReportDelete(report.id);
                    reportSearchService.refresh();
                    showToast(
                      res.error ||
                        "Record laporan terhapus dari database, namun file lampiran di Storage gagal dihapus.",
                      "error"
                    );
                    return;
                  }

                  if (res.alreadyDeleted) {
                    setAllReports((prev) => prev.filter((item) => item.id !== report.id));
                    setSelectedDetailReport((prev) => (prev?.id === report.id ? null : prev));
                    reportSearchService.applyImmediateReportDelete(report.id);
                    showToast(
                      res.error || "Laporan sudah tidak ada atau telah dihapus sebelumnya.",
                      "info"
                    );
                    return;
                  }

                  // Penghapusan ditolak / gagal: pertahankan item di tampilan dan tampilkan error ringkas
                  showToast(
                    res.error || "Gagal menghapus laporan secara permanen di database.",
                    "error"
                  );
                  return;
                }

                setAllReports((prev) => prev.filter((item) => item.id !== report.id));
                setSelectedDetailReport((prev) => (prev?.id === report.id ? null : prev));
                reportSearchService.applyImmediateReportDelete(report.id);
                reportSearchService.refresh();
                showToast(
                  res.storageDeleted
                    ? "Laporan dan lampiran foto berhasil dihapus secara permanen."
                    : "Laporan berhasil dihapus secara permanen dari database.",
                  "success"
                );
              } finally {
                setBusyReportId(null);
              }
            },
          },
        ]
      );
    },
    [showToast]
  );

  // Handler: Fokus ke lokasi di Peta
  const handleFocusOnMap = useCallback(
    (lat: number, lng: number, zoneId?: string) => {
      router.push({
        pathname: "/",
        params: {
          focusLat: String(lat),
          focusLng: String(lng),
          ...(zoneId ? { focusZoneId: zoneId } : {}),
        },
      } as any);
    },
    [router]
  );

  // Render kartu moderasi laporan
  const renderModerationItem: ListRenderItem<Report> = useCallback(
    ({ item }) => {
      const statusMeta = STATUS_META[item.status] || STATUS_META.submitted;
      const isFinal = item.status === "resolved" || item.status === "rejected";
      const isBusy = busyReportId === item.id;
      const photoUri = getReportPhotoUri(item);
      const isDoc = isReportDocumentMedia(item);
      const dynamicZone = !isFinal ? convertReportToHazardZone(item) : null;

      const formattedTime = new Date(item.createdAt).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

      return (
        <View style={styles.reportCard}>
          {/* Baris Atas: Kategori, Status, Radius Geofence */}
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardBadgeGroup}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>
                  {CATEGORY_LABELS[item.category] || item.category}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusMeta.bg, borderColor: statusMeta.border },
                ]}
              >
                <Text style={[styles.statusBadgeText, { color: statusMeta.color }]}>
                  {statusMeta.label}
                </Text>
              </View>
            </View>

            {dynamicZone ? (
              <View style={styles.radiusPill}>
                <Text style={styles.radiusPillText}>Radius {dynamicZone.radiusMeters}m</Text>
              </View>
            ) : (
              <View style={styles.radiusPillMuted}>
                <Text style={styles.radiusPillMutedText}>Zona Nonaktif</Text>
              </View>
            )}
          </View>

          {/* Konten Utama (Dapat ditekan untuk membuka Detail Laporan) */}
          <TouchableOpacity
            style={styles.cardBodyRow}
            onPress={() => setSelectedDetailReport(item)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`Lihat detail laporan ${item.title}`}
          >
            <View style={styles.thumbBox}>
              {isDoc ? (
                <View style={styles.docThumbPlaceholder}>
                  <Text style={styles.docThumbLabel}>PDF</Text>
                </View>
              ) : (
                <CivicImage
                  uri={photoUri}
                  category={item.category}
                  style={styles.thumbImg}
                  contentFit="cover"
                  label={item.title}
                  compact
                />
              )}
            </View>

            <View style={styles.cardInfoCol}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {item.description}
              </Text>
              <Text style={styles.cardMetaText} numberOfLines={1}>
                {formattedTime} • {item.coordinate.latitude.toFixed(4)},{" "}
                {item.coordinate.longitude.toFixed(4)}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Fitur 5: Severity Override (Hanya untuk laporan aktif) */}
          {!isFinal && (
            <View style={styles.severityControlRow}>
              <Text style={styles.severityControlLabel}>Urgensi & Radius:</Text>
              <View style={styles.severityPillGroup}>
                {SEVERITY_OPTIONS.map((opt) => {
                  const active = item.severity === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.severityChip,
                        active && {
                          backgroundColor: opt.activeBg,
                          borderColor: opt.activeColor,
                        },
                      ]}
                      onPress={() => void handleSeverityChange(item, opt.value)}
                      disabled={isBusy}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={`Ubah tingkat urgensi ke ${opt.label}`}
                    >
                      <Text
                        style={[
                          styles.severityChipText,
                          active && { color: opt.activeColor, fontWeight: "800" },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Fitur 3 & 4: Tombol Aksi Verifikasi Cepat, Peta & Hapus Permanen */}
          <View style={styles.actionFooterRow}>
            <View style={styles.primaryActionsGroup}>
              {item.status === "submitted" && (
                <>
                  <TouchableOpacity
                    style={[styles.btnVerify, isBusy && styles.btnDisabled]}
                    onPress={() => void executeStatusUpdate(item, "verified")}
                    disabled={isBusy}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.btnVerifyText}>Verifikasi</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnReject, isBusy && styles.btnDisabled]}
                    onPress={() => handleConfirmReject(item)}
                    disabled={isBusy}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.btnRejectText}>Tolak</Text>
                  </TouchableOpacity>
                </>
              )}

              {item.status === "verified" && (
                <>
                  <TouchableOpacity
                    style={[styles.btnProgress, isBusy && styles.btnDisabled]}
                    onPress={() => void executeStatusUpdate(item, "in_progress")}
                    disabled={isBusy}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.btnProgressText}>Proses</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnReject, isBusy && styles.btnDisabled]}
                    onPress={() => handleConfirmReject(item)}
                    disabled={isBusy}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.btnRejectText}>Tolak</Text>
                  </TouchableOpacity>
                </>
              )}

              {item.status === "in_progress" && (
                <TouchableOpacity
                  style={[styles.btnResolve, isBusy && styles.btnDisabled]}
                  onPress={() => void executeStatusUpdate(item, "resolved")}
                  disabled={isBusy}
                  activeOpacity={0.8}
                >
                  <Text style={styles.btnResolveText}>Tandai Selesai</Text>
                </TouchableOpacity>
              )}

              {isFinal && (
                <View style={styles.finalStatusBadge}>
                  <Text style={styles.finalStatusText}>Status Final</Text>
                </View>
              )}
            </View>

            <View style={styles.utilityActionsGroup}>
              <TouchableOpacity
                style={styles.mapActionBtn}
                onPress={() =>
                  handleFocusOnMap(
                    item.coordinate.latitude,
                    item.coordinate.longitude,
                    dynamicZone?.id
                  )
                }
                disabled={isBusy}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Lihat titik laporan di peta"
              >
                <Text style={styles.mapActionText}>Peta</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.deleteSpamBtn, isBusy && styles.btnDisabled]}
                onPress={() => handleDeleteSpamReport(item)}
                disabled={isBusy}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Hapus laporan secara permanen"
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <Text style={styles.deleteSpamText}>Hapus</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    },
    [
      busyReportId,
      executeStatusUpdate,
      handleConfirmReject,
      handleSeverityChange,
      handleDeleteSpamReport,
      handleFocusOnMap,
    ]
  );

  // Render kartu manajemen zona bahaya
  const renderZoneItem = useCallback(
    (zone: DisasterHazardZone) => {
      const isEnabled = !disabledZoneSet.has(zone.id);
      const isDynamic = zone.id.startsWith("report_zone_");
      const badge = getHazardLevelBadge(zone.hazardLevel);

      return (
        <View
          key={zone.id}
          style={[styles.zoneCard, !isEnabled && styles.zoneCardDisabled]}
        >
          <View style={styles.zoneTopRow}>
            <View style={styles.zoneTitleCol}>
              <View style={styles.zoneBadgesRow}>
                <View
                  style={[
                    styles.zoneSourcePill,
                    isDynamic ? styles.zoneSourceDynamic : styles.zoneSourceStatic,
                  ]}
                >
                  <Text
                    style={[
                      styles.zoneSourceText,
                      isDynamic
                        ? styles.zoneSourceDynamicText
                        : styles.zoneSourceStaticText,
                    ]}
                  >
                    {isDynamic ? "Laporan Warga" : "Zona Statis BPBD"}
                  </Text>
                </View>

                <View style={[styles.zoneLevelPill, { backgroundColor: badge.bgColor }]}>
                  <Text style={[styles.zoneLevelText, { color: badge.color }]}>
                    {badge.label}
                  </Text>
                </View>
              </View>

              <Text style={styles.zoneName} numberOfLines={2}>
                {zone.name}
              </Text>
              <Text style={styles.zoneMeta}>
                Radius {zone.radiusMeters}m • 📍 {zone.center.latitude.toFixed(4)},{" "}
                {zone.center.longitude.toFixed(4)}
              </Text>
            </View>

            <View style={styles.zoneSwitchCol}>
              <Switch
                value={isEnabled}
                onValueChange={(val) => {
                  geofenceConfigService.setZoneEnabled(zone.id, val);
                  showToast(
                    val
                      ? `Zona "${zone.name}" diaktifkan di peta.`
                      : `Zona "${zone.name}" disembunyikan dari peta.`,
                    "info"
                  );
                }}
                trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
                thumbColor={isEnabled ? "#2563EB" : "#F8FAFC"}
              />
              <Text style={styles.zoneSwitchLabel}>{isEnabled ? "Aktif" : "Mati"}</Text>
            </View>
          </View>

          <View style={styles.zoneFooterRow}>
            <Text style={styles.zoneContactText} numberOfLines={1}>
              📞 {zone.emergencyContact}
            </Text>
            <TouchableOpacity
              style={styles.zoneMapBtn}
              onPress={() =>
                handleFocusOnMap(zone.center.latitude, zone.center.longitude, zone.id)
              }
              activeOpacity={0.8}
            >
              <Text style={styles.zoneMapBtnText}>🗺️ Lihat di Peta</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    },
    [disabledZoneSet, handleFocusOnMap, showToast]
  );

  // Guard: Tampilan khusus jika non-Admin membuka /admin
  if (!isAdmin) {
    return (
      <View
        style={[
          styles.container,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <StatusBar style="dark" />
        <View style={[styles.restrictedContainer, centeredContainerStyle]}>
          <View style={styles.restrictedCard}>
            <Text style={styles.restrictedIcon}>🛡️</Text>
            <Text style={styles.restrictedTitle}>Akses Khusus Admin / Petugas BPBD</Text>
            <Text style={styles.restrictedDesc}>
              Halaman ini digunakan untuk memverifikasi laporan bencana, mengubah tingkat urgensi,
              moderasi spam, dan mengelola radius zona bahaya geofencing.
            </Text>
            <TouchableOpacity
              style={styles.restrictedPrimaryBtn}
              onPress={() => setIsAdminLoginModalVisible(true)}
              activeOpacity={0.85}
            >
              <Text style={styles.restrictedPrimaryBtnText}>Masuk Portal Admin</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.restrictedSecondaryBtn}
              onPress={() => router.replace("/")}
              activeOpacity={0.8}
            >
              <Text style={styles.restrictedSecondaryBtnText}>Kembali ke Peta</Text>
            </TouchableOpacity>
          </View>
        </View>

        <AuthModal
          visible={isAdminLoginModalVisible}
          initialMode="admin_login"
          onClose={() => setIsAdminLoginModalVisible(false)}
          onSuccess={() => {
            showToast("Berhasil masuk sebagai Admin Koordinator BPBD.", "success");
          }}
        />
        <FloatingNavBar currentTab="profile" />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <StatusBar style="dark" />

      <View style={[styles.contentWrapper, centeredContainerStyle]}>
        {/* Header Panel Admin */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleCol}>
              <View style={styles.adminBadgeRow}>
                <Text style={styles.headerTitle}>Panel Admin</Text>
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>ADMIN</Text>
                </View>
              </View>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {authUser.fullName} • Pusat Kendali Mitigasi
              </Text>
            </View>

            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={() => void loadAdminReports()}
              disabled={loading}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Segarkan data laporan admin"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Text style={styles.refreshBtnText}>Segarkan</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Fitur 2: Dashboard Statistik Ringkas (KPI Bencana Real-Time 2x2 Responsif) */}
          <View style={styles.kpiGrid}>
            <TouchableOpacity
              style={[
                styles.kpiCard,
                { backgroundColor: "#FFFBEB", borderColor: "#FDE68A" },
                activeTab === "moderation" &&
                  queueFilter === "submitted" &&
                  styles.kpiCardSelected,
              ]}
              onPress={() => {
                setActiveTab("moderation");
                setQueueFilter("submitted");
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.kpiDot, { backgroundColor: "#D97706" }]} />
              <View style={styles.kpiTextCol}>
                <Text style={[styles.kpiValue, { color: "#B45309" }]}>
                  {kpi.pendingVerification}
                </Text>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  Perlu Verifikasi
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.kpiCard,
                { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" },
                activeTab === "moderation" &&
                  queueFilter === "in_progress" &&
                  styles.kpiCardSelected,
              ]}
              onPress={() => {
                setActiveTab("moderation");
                setQueueFilter("in_progress");
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.kpiDot, { backgroundColor: "#2563EB" }]} />
              <View style={styles.kpiTextCol}>
                <Text style={[styles.kpiValue, { color: "#1D4ED8" }]}>
                  {kpi.activeHandling}
                </Text>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  Ditangani
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.kpiCard,
                { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
                activeTab === "moderation" &&
                  queueFilter === "critical" &&
                  styles.kpiCardSelected,
              ]}
              onPress={() => {
                setActiveTab("moderation");
                setQueueFilter("critical");
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.kpiDot, { backgroundColor: "#DC2626" }]} />
              <View style={styles.kpiTextCol}>
                <Text style={[styles.kpiValue, { color: "#DC2626" }]}>
                  {kpi.criticalActive}
                </Text>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  Urgensi Kritis
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.kpiCard,
                { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" },
                activeTab === "moderation" &&
                  queueFilter === "resolved" &&
                  styles.kpiCardSelected,
              ]}
              onPress={() => {
                setActiveTab("moderation");
                setQueueFilter("resolved");
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.kpiDot, { backgroundColor: "#059669" }]} />
              <View style={styles.kpiTextCol}>
                <Text style={[styles.kpiValue, { color: "#047857" }]}>{kpi.resolved}</Text>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  Selesai
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Switcher Tab Utama Admin */}
          <View style={styles.mainTabRow}>
            <TouchableOpacity
              style={[
                styles.mainTabBtn,
                activeTab === "moderation" && styles.mainTabBtnActive,
              ]}
              onPress={() => setActiveTab("moderation")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.mainTabText,
                  activeTab === "moderation" && styles.mainTabTextActive,
                ]}
                numberOfLines={1}
              >
                Moderasi Laporan ({kpi.total})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.mainTabBtn,
                activeTab === "zones" && styles.mainTabBtnActive,
              ]}
              onPress={() => setActiveTab("zones")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.mainTabText,
                  activeTab === "zones" && styles.mainTabTextActive,
                ]}
                numberOfLines={1}
              >
                Zona Bahaya ({activeZonesCount}/{allHazardZones.length})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Feedback Toast */}
        <FeedbackToast
          message={toastMessage}
          type={toastType}
          onDismiss={() => setToastMessage(null)}
        />

        {/* Konten Tab 1: Moderasi & Antrean Verifikasi Cepat */}
        {activeTab === "moderation" ? (
          <FlatList
            data={filteredReports}
            renderItem={renderModerationItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={loading}
                onRefresh={() => void loadAdminReports()}
                tintColor="#2563EB"
                colors={["#2563EB"]}
              />
            }
            ListHeaderComponent={
              <View style={styles.queueHeaderBox}>
                {/* Pencarian Cepat */}
                <TextInput
                  style={styles.searchInput}
                  placeholder="Cari laporan berdasarkan judul, lokasi, atau kategori..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />

                {/* Filter Antrean Moderasi */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipRow}
                >
                  {(
                    [
                      { id: "submitted", label: `Perlu Verifikasi (${kpi.pendingVerification})` },
                      { id: "verified", label: `Terverifikasi (${kpi.verified})` },
                      { id: "in_progress", label: `Diproses (${kpi.inProgress})` },
                      { id: "critical", label: `Kritis (${kpi.criticalActive})` },
                      { id: "resolved", label: `Selesai (${kpi.resolved})` },
                      { id: "rejected", label: `Ditolak (${kpi.rejected})` },
                      { id: "all", label: `Semua (${kpi.total})` },
                    ] as { id: QueueFilter; label: string }[]
                  ).map((chip) => {
                    const active = queueFilter === chip.id;
                    return (
                      <TouchableOpacity
                        key={chip.id}
                        style={[styles.filterChip, active && styles.filterChipActive]}
                        onPress={() => setQueueFilter(chip.id)}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {chip.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            }
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={styles.emptyIcon}>✅</Text>
                <Text style={styles.emptyTitle}>Antrean Bersih</Text>
                <Text style={styles.emptyDesc}>
                  Tidak ada laporan pada kategori filter ini saat ini.
                </Text>
                {queueFilter !== "all" && (
                  <TouchableOpacity
                    style={styles.emptyResetBtn}
                    onPress={() => {
                      setQueueFilter("all");
                      setSearchQuery("");
                    }}
                  >
                    <Text style={styles.emptyResetBtnText}>Tampilkan Semua Laporan</Text>
                  </TouchableOpacity>
                )}
              </View>
            }
          />
        ) : (
          /* Konten Tab 2: Manajemen Zona Rawan Bencana (Toggle & Pantau Radius) */
          <ScrollView
            style={styles.zoneScroll}
            contentContainerStyle={styles.zoneListContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={loading}
                onRefresh={() => void loadAdminReports()}
                tintColor="#2563EB"
                colors={["#2563EB"]}
              />
            }
          >
            {/* Kontrol Global Lapisan Geofencing */}
            <View style={styles.zoneGlobalCard}>
              <View style={styles.zoneGlobalInfo}>
                <Text style={styles.zoneGlobalTitle}>Lapisan Radius Geofencing Peta</Text>
                <Text style={styles.zoneGlobalDesc}>
                  {activeZonesCount} dari {allHazardZones.length} zona bahaya sedang aktif dipantau
                  di peta warga.
                </Text>
              </View>
              <Switch
                value={geofenceConfig.isGlobalLayerVisible}
                onValueChange={(val) => {
                  geofenceConfigService.setGlobalLayerVisible(val);
                  showToast(
                    val
                      ? "Lapisan geofencing diaktifkan di peta."
                      : "Seluruh lapisan geofencing disembunyikan dari peta.",
                    "info"
                  );
                }}
                trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
                thumbColor={geofenceConfig.isGlobalLayerVisible ? "#2563EB" : "#F8FAFC"}
              />
            </View>

            {geofenceConfig.disabledZoneIds.length > 0 && (
              <TouchableOpacity
                style={styles.enableAllBtn}
                onPress={() => {
                  geofenceConfigService.enableAllZones();
                  showToast("Seluruh zona bahaya telah diaktifkan kembali.", "success");
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.enableAllBtnText}>
                  ↻ Aktifkan Kembali Semua Zona ({geofenceConfig.disabledZoneIds.length} Nonaktif)
                </Text>
              </TouchableOpacity>
            )}

            {allHazardZones.map(renderZoneItem)}
          </ScrollView>
        )}
      </View>

      {/* Modal Detail Laporan Admin */}
      <Modal
        visible={Boolean(selectedDetailReport)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDetailReport(null)}
      >
        {selectedDetailReport && (() => {
          const detailStatus =
            STATUS_META[selectedDetailReport.status] || STATUS_META.submitted;
          const detailBusy = busyReportId === selectedDetailReport.id;
          const detailPhoto = getReportPhotoUri(selectedDetailReport);
          const detailIsDoc = isReportDocumentMedia(selectedDetailReport);
          const detailFinal =
            selectedDetailReport.status === "resolved" ||
            selectedDetailReport.status === "rejected";
          const detailZone = !detailFinal
            ? convertReportToHazardZone(selectedDetailReport)
            : null;
          const detailTime = new Date(selectedDetailReport.createdAt).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <View style={styles.detailBackdrop}>
              <View style={styles.detailCard}>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailHeaderTitle}>Detail Laporan</Text>
                  <TouchableOpacity
                    style={styles.detailCloseBtn}
                    onPress={() => setSelectedDetailReport(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Tutup detail laporan"
                  >
                    <Text style={styles.detailCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={styles.detailScroll}
                  showsVerticalScrollIndicator={false}
                >
                  {!detailIsDoc && detailPhoto && (
                    <CivicImage
                      uri={detailPhoto}
                      category={selectedDetailReport.category}
                      style={styles.detailHeroImg}
                      contentFit="cover"
                      label={selectedDetailReport.title}
                    />
                  )}

                  <View style={styles.detailBadgeRow}>
                    <View style={styles.catBadge}>
                      <Text style={styles.catBadgeText}>
                        {CATEGORY_LABELS[selectedDetailReport.category] ||
                          selectedDetailReport.category}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: detailStatus.bg,
                          borderColor: detailStatus.border,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.statusBadgeText, { color: detailStatus.color }]}
                      >
                        {detailStatus.label}
                      </Text>
                    </View>
                    {detailZone && (
                      <View style={styles.radiusPill}>
                        <Text style={styles.radiusPillText}>
                          Radius {detailZone.radiusMeters}m
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.detailTitle}>{selectedDetailReport.title}</Text>
                  <Text style={styles.detailDesc}>{selectedDetailReport.description}</Text>

                  <View style={styles.detailMetaBox}>
                    <Text style={styles.detailMetaLine}>Waktu: {detailTime}</Text>
                    <Text style={styles.detailMetaLine}>
                      Koordinat: {selectedDetailReport.coordinate.latitude.toFixed(5)},{" "}
                      {selectedDetailReport.coordinate.longitude.toFixed(5)}
                    </Text>
                    <Text style={styles.detailMetaLine}>
                      ID Laporan: {selectedDetailReport.id}
                    </Text>
                  </View>
                </ScrollView>

                <View style={styles.detailFooter}>
                  <TouchableOpacity
                    style={styles.mapActionBtn}
                    onPress={() => {
                      const target = selectedDetailReport;
                      setSelectedDetailReport(null);
                      handleFocusOnMap(
                        target.coordinate.latitude,
                        target.coordinate.longitude,
                        detailZone?.id
                      );
                    }}
                    disabled={detailBusy}
                  >
                    <Text style={styles.mapActionText}>Lihat di Peta</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.deleteSpamBtn, detailBusy && styles.btnDisabled]}
                    onPress={() => handleDeleteSpamReport(selectedDetailReport)}
                    disabled={detailBusy}
                  >
                    {detailBusy ? (
                      <ActivityIndicator size="small" color="#DC2626" />
                    ) : (
                      <Text style={styles.deleteSpamText}>Hapus Permanen</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })()}
      </Modal>

      {/* Navigasi Bawah Floating Pill */}
      <FloatingNavBar currentTab="admin" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  contentWrapper: {
    flex: 1,
    width: "100%",
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerTitleCol: {
    flex: 1,
    marginRight: 10,
  },
  adminBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },
  rolePill: {
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  rolePillText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#4338CA",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  refreshBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 36,
    justifyContent: "center",
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  kpiCard: {
    width: "48.5%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  kpiCardSelected: {
    borderWidth: 2,
  },
  kpiDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  kpiTextCol: {
    flex: 1,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 21,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
    marginTop: 1,
  },
  mainTabRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  mainTabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
  },
  mainTabBtnActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  mainTabText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  mainTabTextActive: {
    color: "#0F172A",
    fontWeight: "800",
  },
  listContent: {
    paddingBottom: 120,
  },
  queueHeaderBox: {
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0F172A",
    marginHorizontal: 16,
    marginBottom: 10,
  },
  filterChipRow: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 4,
  },
  filterChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  filterChipActive: {
    backgroundColor: "#1E293B",
    borderColor: "#1E293B",
  },
  filterChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#475569",
  },
  filterChipTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  reportCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    gap: 6,
  },
  cardBadgeGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    flex: 1,
  },
  catBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#334155",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
  radiusPill: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  radiusPillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#DC2626",
  },
  radiusPillMuted: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  radiusPillMutedText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#64748B",
  },
  cardBodyRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  thumbBox: {
    width: 68,
    height: 68,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F1F5F9",
  },
  thumbImg: {
    width: "100%",
    height: "100%",
  },
  docThumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF2FF",
  },
  docThumbIcon: {
    fontSize: 22,
  },
  docThumbLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#4338CA",
  },
  cardInfoCol: {
    flex: 1,
    justifyContent: "center",
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 3,
  },
  cardDesc: {
    fontSize: 12,
    color: "#475569",
    lineHeight: 16,
    marginBottom: 4,
  },
  cardMetaText: {
    fontSize: 10.5,
    color: "#64748B",
  },
  severityControlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  severityControlLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  severityPillGroup: {
    flexDirection: "row",
    gap: 6,
  },
  severityChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
  },
  severityChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
  },
  actionFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 10,
    gap: 8,
  },
  primaryActionsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    flexWrap: "wrap",
  },
  utilityActionsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  btnVerify: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  btnVerifyText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  btnProgress: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  btnProgressText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  btnResolve: {
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  btnResolveText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  btnReject: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  btnRejectText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "700",
  },
  finalStatusBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  finalStatusText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },
  mapActionBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 11,
    paddingVertical: 8,
    minHeight: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  mapActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  deleteSpamBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingHorizontal: 11,
    paddingVertical: 8,
    minHeight: 36,
    minWidth: 64,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteSpamText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#DC2626",
  },
  detailBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  detailCard: {
    width: "100%",
    maxWidth: 460,
    maxHeight: "85%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  detailHeaderTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  detailCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  detailCloseText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
  detailScroll: {
    padding: 16,
  },
  detailHeroImg: {
    width: "100%",
    height: 190,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#F1F5F9",
  },
  detailBadgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  detailTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },
  detailDesc: {
    fontSize: 13.5,
    color: "#334155",
    lineHeight: 20,
    marginBottom: 14,
  },
  detailMetaBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 4,
    marginBottom: 8,
  },
  detailMetaLine: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "500",
  },
  detailFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
  btnDisabled: {
    opacity: 0.5,
  },
  emptyBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 28,
    marginHorizontal: 16,
    marginTop: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: "#64748B",
    textAlign: "center",
  },
  emptyResetBtn: {
    marginTop: 12,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyResetBtnText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700",
  },
  zoneScroll: {
    flex: 1,
  },
  zoneListContent: {
    padding: 16,
    paddingBottom: 120,
  },
  zoneGlobalCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
    gap: 10,
  },
  zoneGlobalInfo: {
    flex: 1,
  },
  zoneGlobalTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  zoneGlobalDesc: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  enableAllBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    marginBottom: 12,
  },
  enableAllBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  zoneCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 10,
  },
  zoneCardDisabled: {
    opacity: 0.65,
    backgroundColor: "#F8FAFC",
  },
  zoneTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  zoneTitleCol: {
    flex: 1,
  },
  zoneBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
    flexWrap: "wrap",
  },
  zoneSourcePill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  zoneSourceDynamic: {
    backgroundColor: "#EEF2FF",
  },
  zoneSourceStatic: {
    backgroundColor: "#F1F5F9",
  },
  zoneSourceText: {
    fontSize: 10,
    fontWeight: "700",
  },
  zoneSourceDynamicText: {
    color: "#4338CA",
  },
  zoneSourceStaticText: {
    color: "#475569",
  },
  zoneLevelPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  zoneLevelText: {
    fontSize: 10,
    fontWeight: "800",
  },
  zoneName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 3,
  },
  zoneMeta: {
    fontSize: 11,
    color: "#64748B",
  },
  zoneSwitchCol: {
    alignItems: "center",
  },
  zoneSwitchLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748B",
    marginTop: 2,
  },
  zoneFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 9,
    gap: 8,
  },
  zoneContactText: {
    flex: 1,
    fontSize: 11.5,
    color: "#475569",
    fontWeight: "600",
  },
  zoneMapBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  zoneMapBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#2563EB",
  },
  restrictedContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 90,
  },
  restrictedCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  restrictedIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  restrictedTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: 8,
  },
  restrictedDesc: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 18,
  },
  restrictedPrimaryBtn: {
    width: "100%",
    backgroundColor: "#312E81",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 10,
  },
  restrictedPrimaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  restrictedSecondaryBtn: {
    width: "100%",
    backgroundColor: "#F1F5F9",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  restrictedSecondaryBtnText: {
    color: "#334155",
    fontSize: 13.5,
    fontWeight: "700",
  },
});
