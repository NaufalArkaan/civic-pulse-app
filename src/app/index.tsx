/**
 * Civic Pulse - Modul LBS
 * Screen: Map Screen (Interactive Mapping Engine & LBS Integration)
 * Role: Anggota 1 (System Architect) & Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Desain Bersih, Minimalis & Mengacu pada Screenshot Referensi:
 * - Peta layar penuh yang bersih tanpa POI komersial yang mengganggu.
 * - Floating top navigation bar (Real-Time Feed biru & Document Vault netral) bebas emoji.
 * - MapControls terpadu: Segmented control (5m, 20m, 50m) dan tombol "Lokasi Saya" mandiri.
 * - Floating SelectedReportCard melayang anggun tepat di atas FloatingNavBar tanpa menutupi navigasi.
 * - FloatingNavBar selalu terlihat di bagian bawah layar dengan penyesuaian safe area.
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Alert, Linking, Modal, Pressable } from "react-native";
import MapView from "react-native-maps";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TrackingMode } from "../types/location";
import { CivicReport, Report } from "../types/report";
import { useLocationTracking } from "../hooks/useLocationTracking";
import { haversineDistance } from "../utils/haversine";
import { formatDistance } from "../utils/formatDistance";
import { DEFAULT_FALLBACK_REGION, MAP_CONFIG } from "../constants/map";
import { DEFAULT_TRACKING_MODE } from "../constants/tracking";

import {
  CivicMap,
  MapControls,
  LocationStatusBanner,
  SelectedReportCard,
  GeofenceOverlay,
  GeofenceAlertBanner,
  GeofenceZoneModal,
} from "../components/map";
import { ReportCreateModal } from "../components/reports";
import { reportSearchService } from "../services/reports/reportSearchService";
import { reportRepository } from "../services/reports/reportRepository";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import { FloatingNavBar, CivicIcon, SegmentedTabs } from "../components/common";
import { THEME } from "../constants/theme";
import { useGeofencing } from "../hooks/useGeofencing";
import { DisasterHazardZone } from "../types/geofence";
import { MALANG_DISASTER_ZONES } from "../constants/disasterZones";
import { buildHazardZonesFromReports, convertReportToHazardZone } from "../utils/geofence";
import { getReportPhotoUri, DISASTER_CATEGORY_PHOTOS } from "../utils/reportMedia";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabaseAuthService } from "../services/supabase/supabaseAuthService";
import {
  geofenceConfigService,
  GeofenceConfigSnapshot,
} from "../services/geofence/geofenceConfigService";

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    focusLat?: string;
    focusLng?: string;
    focusZoneId?: string;
  }>();
  const mapRef = useRef<MapView>(null);
  const { centeredContainerStyle } = useResponsiveLayout();

  // Sinkronisasi konfigurasi zona aktif/nonaktif dari Panel Admin
  const [geofenceConfig, setGeofenceConfig] = useState<GeofenceConfigSnapshot>(() =>
    geofenceConfigService.getSnapshot()
  );

  useEffect(() => {
    return geofenceConfigService.subscribe((snap) => {
      setGeofenceConfig(snap);
    });
  }, []);

  // Laporan yang sedang dipilih pada peta
  const [selectedReport, setSelectedReport] = useState<CivicReport | null>(null);

  // Sumber data terpadu untuk marker peta (hanya laporan aktif yang tidak dihapus)
  const [mapReports, setMapReports] = useState<CivicReport[]>(() => {
    const cached = reportSearchService.getSnapshot().reports;
    return cached && cached.length > 0 ? cached.filter((r) => !r.deletedAt) : [];
  });

  useEffect(() => {
    const sub = reportSearchService.searchResults$.subscribe((state) => {
      const activeReports = (state.reports || []).filter((r) => !r.deletedAt);
      setMapReports(activeReports);
      // Tutup kartu detail peta otomatis apabila laporan yang dipilih baru saja dihapus Admin
      setSelectedReport((prev) =>
        prev && !activeReports.some((r) => r.id === prev.id) ? null : prev
      );
    });

    if (reportSearchService.getSnapshot().reports.length === 0) {
      reportSearchService.refresh();
    }

    return () => sub.unsubscribe();
  }, []);

  // Mode interval adaptif (high: 5m, balanced: 20m, low: 50m)
  const [trackingMode, setTrackingMode] = useState<TrackingMode>(DEFAULT_TRACKING_MODE);

  // State untuk Modal Buat Laporan Langsung dari Peta & Pengaturan Peta
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(false);
  const [createDefaultCoord, setCreateDefaultCoord] = useState<{ latitude: number; longitude: number } | undefined>(undefined);
  const [isMapSettingsVisible, setIsMapSettingsVisible] = useState<boolean>(false);

  // State untuk Modal Detail Zona Rawan Bencana (Geofencing)
  const [selectedHazardZone, setSelectedHazardZone] = useState<DisasterHazardZone | null>(null);

  // Menggabungkan zona rawan referensi statis Malang Raya dengan zona geofencing dinamis dari laporan bencana warga
  // lalu menyaring zona yang dinonaktifkan oleh Admin
  const combinedHazardZones = useMemo(() => {
    const disabledSet = new Set(geofenceConfig.disabledZoneIds);
    const dynamicZones = buildHazardZonesFromReports(mapReports);
    return [...MALANG_DISASTER_ZONES, ...dynamicZones].filter(
      (z) => !disabledSet.has(z.id)
    );
  }, [mapReports, geofenceConfig.disabledZoneIds]);

  const handleCreateReport = useCallback(
    async (newReport: Omit<Report, "id" | "createdAt" | "updatedAt">) => {
      const res = await reportRepository.createReport(newReport);
      if (res.success) {
        if (res.data) {
          // Segera tambahkan ke mapReports secara optimistik agar lingkaran geofencing langsung muncul
          setMapReports((prev) => {
            const exists = prev.some((r) => r.id === res.data!.id);
            if (exists) return prev.map((r) => (r.id === res.data!.id ? res.data! : r));
            return [res.data!, ...prev];
          });
        }
        reportSearchService.refresh();
      }
      return res;
    },
    []
  );

  // Hook LBS: Mengelola status lokasi perangkat & watcher
  const {
    location: userLocation,
    accuracy: userAccuracy,
    status: locationStatus,
    error: locationError,
    permissionGranted,
    refreshLocation,
  } = useLocationTracking({
    enabled: true,
    mode: trackingMode,
  });

  // Hook Geofencing: Memantau radius zona rawan bencana di Malang Raya (SDG 11)
  const {
    zones: disasterZones,
    currentWarningZone,
    isLayerVisible: isGeofenceLayerVisible,
    toggleLayerVisibility: toggleGeofenceLayer,
    dismissZoneAlert: dismissGeofenceAlert,
  } = useGeofencing({
    userLocation,
    zones: combinedHazardZones,
  });

  const hasAutoCenteredRef = useRef<boolean>(false);

  // Fokus kamera peta jika diarahkan dari Panel Admin ("Lihat di Peta")
  useEffect(() => {
    const lat = params.focusLat ? Number(params.focusLat) : NaN;
    const lng = params.focusLng ? Number(params.focusLng) : NaN;
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      hasAutoCenteredRef.current = true;
      const timer = setTimeout(() => {
        mapRef.current?.animateToRegion(
          {
            latitude: lat,
            longitude: lng,
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
          },
          MAP_CONFIG.recenterAnimationDurationMs
        );
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [params.focusLat, params.focusLng]);

  useEffect(() => {
    if (userLocation && !hasAutoCenteredRef.current) {
      hasAutoCenteredRef.current = true;
      mapRef.current?.animateToRegion(
        {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          latitudeDelta: MAP_CONFIG.initialZoomDelta,
          longitudeDelta: MAP_CONFIG.initialZoomDelta,
        },
        MAP_CONFIG.recenterAnimationDurationMs
      );
    }
  }, [userLocation]);

  const handleRecenter = useCallback(() => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          latitudeDelta: MAP_CONFIG.initialZoomDelta,
          longitudeDelta: MAP_CONFIG.initialZoomDelta,
        },
        MAP_CONFIG.recenterAnimationDurationMs
      );
    } else {
      refreshLocation();
    }
  }, [userLocation, refreshLocation]);

  const handleSelectReport = useCallback((report: CivicReport) => {
    setSelectedReport(report);
  }, []);

  const handleMapPress = useCallback(() => {
    setSelectedReport(null);
  }, []);

  const handleFocusReport = useCallback((report: CivicReport) => {
    mapRef.current?.animateToRegion(
      {
        latitude: report.coordinate.latitude,
        longitude: report.coordinate.longitude,
        latitudeDelta: MAP_CONFIG.initialZoomDelta,
        longitudeDelta: MAP_CONFIG.initialZoomDelta,
      },
      MAP_CONFIG.recenterAnimationDurationMs
    );
  }, []);

  const formattedDistance = useMemo(() => {
    if (!selectedReport || !userLocation) {
      return "Menunggu lokasi";
    }
    const distanceMeters = haversineDistance(userLocation, selectedReport.coordinate);
    return formatDistance(distanceMeters);
  }, [userLocation, selectedReport]);

  const selectedReportHazardZone = useMemo(() => {
    if (!selectedReport) return null;
    return (
      disasterZones.find((z) => z.id === `report_zone_${selectedReport.id}`) ||
      convertReportToHazardZone(selectedReport)
    );
  }, [selectedReport, disasterZones]);

  // Menjamin foto bukti dan timestamp selalu segar jika bersumber dari laporan warga
  const activeHazardZone = useMemo(() => {
    if (!selectedHazardZone) return null;
    const match = mapReports.find(
      (r) =>
        `report_zone_${r.id}` === selectedHazardZone.id ||
        r.id === selectedHazardZone.reportId
    );
    if (match) {
      const freshPhoto =
        getReportPhotoUri(match) ||
        match.mediaPath ||
        selectedHazardZone.photoUri ||
        DISASTER_CATEGORY_PHOTOS[match.category] ||
        null;
      return {
        ...selectedHazardZone,
        photoUri: freshPhoto,
        createdAt: selectedHazardZone.createdAt || match.createdAt,
      };
    }
    return selectedHazardZone;
  }, [selectedHazardZone, mapReports]);

  const handleOpenSettings = useCallback(() => {
    setIsMapSettingsVisible(true);
  }, []);

  const topInsetPadding = Math.max(insets.top, 10);

  // Guard untuk membatasi warga yang belum terverifikasi (Mode Tamu / Read-Only)
  const handleOpenCreateReport = useCallback(
    (overrideCoord?: { latitude: number; longitude: number }) => {
      const user = supabaseAuthService.getCurrentUser();
      if (user.isGuest) {
        Alert.alert(
          "Akses Pelaporan Terbatas",
          "Masuk atau daftar akun terverifikasi di menu Profil untuk mengirim laporan.",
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
      setCreateDefaultCoord(overrideCoord);
      setIsCreateModalVisible(true);
    },
    [router]
  );

  const handleReportSimilar = useCallback(
    (report: CivicReport) => {
      handleOpenCreateReport(report.coordinate);
    },
    [handleOpenCreateReport]
  );

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* 1. Peta Interaktif Layar Penuh (Clean Background View) */}
      <CivicMap
        mapRef={mapRef}
        region={DEFAULT_FALLBACK_REGION}
        userLocation={userLocation}
        accuracy={userAccuracy}
        trackingMode={trackingMode}
        reports={mapReports}
        selectedReportId={selectedReport?.id ?? null}
        onSelectReport={handleSelectReport}
        onMapPress={handleMapPress}
      >
        {/* Layer Lingkaran Geofencing Area Rawan Bencana (SDG 11) */}
        <GeofenceOverlay
          zones={disasterZones}
          visible={isGeofenceLayerVisible && geofenceConfig.isGlobalLayerVisible}
          onSelectZone={(zone) => setSelectedHazardZone(zone)}
        />
      </CivicMap>

      {/* Geofence Breach Alert Banner (Muncul otomatis jika pengguna masuk area rawan) */}
      <GeofenceAlertBanner
        zone={currentWarningZone}
        onViewDetails={(zone) => setSelectedHazardZone(zone)}
        onDismiss={dismissGeofenceAlert}
      />

      {/* 2. Top Floating Kontrol Peta (Tanpa Tombol Redundan) */}
      <View
        style={[styles.topOverlayContainer, { paddingTop: topInsetPadding }, centeredContainerStyle]}
        pointerEvents="box-none"
      >
        {/* Unified Map Controls: Segmented Interval, Lokasi Saya, Toggle Geofence & Pengaturan */}
        <MapControls
          mode={trackingMode}
          onModeChange={setTrackingMode}
          onRecenter={handleRecenter}
          isRecenterDisabled={!userLocation && locationStatus === "loading"}
          onOpenSettings={handleOpenSettings}
          isGeofenceVisible={isGeofenceLayerVisible && geofenceConfig.isGlobalLayerVisible}
          onToggleGeofence={() => {
            if (!geofenceConfig.isGlobalLayerVisible) {
              geofenceConfigService.setGlobalLayerVisible(true);
            } else {
              toggleGeofenceLayer();
            }
          }}
        />

        {/* Status Sensor Lokasi */}
        <LocationStatusBanner
          status={locationStatus}
          error={locationError}
          permissionGranted={permissionGranted}
          onRetry={refreshLocation}
        />
      </View>

      {/* 3. Bottom Sheet Rincian Insiden (Tampil di atas FloatingNavBar saat marker dipilih) */}
      {selectedReport && (
        <SelectedReportCard
          report={selectedReport}
          userLocation={userLocation}
          distanceFormatted={formattedDistance}
          onClose={handleMapPress}
          onFocusReport={handleFocusReport}
          onReportSimilar={handleReportSimilar}
          hazardZone={selectedReportHazardZone}
          onViewHazardZone={(zone) => setSelectedHazardZone(zone)}
          insets={insets}
        />
      )}

      {/* 4. Compact Floating Pill CTA: Buat Laporan */}
      {!selectedReport && (
        <TouchableOpacity
          style={[styles.mapFabButton, { bottom: Math.max(insets.bottom, 10) + 76 }]}
          onPress={() => handleOpenCreateReport()}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Buat Laporan Baru"
        >
          <CivicIcon name="plus" size={15} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={styles.mapFabText}>Lapor</Text>
        </TouchableOpacity>
      )}

      {/* 5. Modal Form Buat Laporan */}
      <ReportCreateModal
        visible={isCreateModalVisible}
        onClose={() => {
          setIsCreateModalVisible(false);
          setCreateDefaultCoord(undefined);
        }}
        onSubmit={handleCreateReport}
        defaultCoordinate={createDefaultCoord || userLocation || undefined}
      />

      {/* 5b. Bottom Sheet Pengaturan Peta & Sensor */}
      <Modal
        visible={isMapSettingsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsMapSettingsVisible(false)}
      >
        <Pressable
          style={styles.settingsBackdrop}
          onPress={() => setIsMapSettingsVisible(false)}
        >
          <Pressable
            style={[
              styles.settingsSheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.settingsHeader}>
              <Text style={styles.settingsTitle}>Pengaturan Peta</Text>
              <TouchableOpacity
                style={styles.settingsCloseBtn}
                onPress={() => setIsMapSettingsVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup pengaturan peta"
              >
                <CivicIcon name="close" size={14} color={THEME.colors.textSecondary} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            <View style={styles.settingsBlock}>
              <Text style={styles.settingsLabel}>Interval Pelacakan GPS</Text>
              <SegmentedTabs
                options={[
                  { id: "high", label: "5m • Akurat" },
                  { id: "balanced", label: "20m • Seimbang" },
                  { id: "low", label: "50m • Hemat" },
                ]}
                activeId={trackingMode}
                onChange={(val) => setTrackingMode(val as TrackingMode)}
              />
            </View>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                if (!geofenceConfig.isGlobalLayerVisible) {
                  geofenceConfigService.setGlobalLayerVisible(true);
                } else {
                  toggleGeofenceLayer();
                }
              }}
              activeOpacity={0.75}
            >
              <View style={styles.settingsRowLeft}>
                <CivicIcon name="layers" size={17} color={THEME.colors.primary} strokeWidth={1.8} />
                <Text style={styles.settingsRowTitle}>Lapisan Zona Rawan</Text>
              </View>
              <View
                style={[
                  styles.settingsPillBadge,
                  isGeofenceLayerVisible &&
                    geofenceConfig.isGlobalLayerVisible &&
                    styles.settingsPillBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.settingsPillBadgeText,
                    isGeofenceLayerVisible &&
                      geofenceConfig.isGlobalLayerVisible &&
                      styles.settingsPillBadgeTextActive,
                  ]}
                >
                  {isGeofenceLayerVisible && geofenceConfig.isGlobalLayerVisible ? "Aktif" : "Nonaktif"}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingsRow}
              onPress={() => {
                setIsMapSettingsVisible(false);
                Linking.openSettings().catch(() => {});
              }}
              activeOpacity={0.75}
            >
              <View style={styles.settingsRowLeft}>
                <CivicIcon name="locate" size={17} color={THEME.colors.textSecondary} strokeWidth={1.8} />
                <Text style={styles.settingsRowTitle}>Izin Lokasi Perangkat</Text>
              </View>
              <CivicIcon name="chevron-right" size={15} color={THEME.colors.textMuted} strokeWidth={1.8} />
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 6. Modal Detail Zona Bahaya Geofencing (SDG 11) */}
      <GeofenceZoneModal
        zone={activeHazardZone}
        visible={!!activeHazardZone}
        onClose={() => setSelectedHazardZone(null)}
        onFocusZone={(zone) => {
          mapRef.current?.animateToRegion(
            {
              latitude: zone.center.latitude,
              longitude: zone.center.longitude,
              latitudeDelta: 0.015,
              longitudeDelta: 0.015,
            },
            MAP_CONFIG.recenterAnimationDurationMs
          );
        }}
      />

      {/* 7. Floating Bottom Navigation Bar (Selalu Tampil Menemani Peta) */}
      <FloatingNavBar currentTab="map" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  topOverlayContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  mapFabButton: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.primary,
    borderRadius: 21,
    height: 42,
    paddingHorizontal: 15,
    gap: 6,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
    zIndex: 998,
  },
  mapFabText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  settingsBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "flex-end",
  },
  settingsSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 14,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
  },
  settingsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  settingsTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
  },
  settingsCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  settingsBlock: {
    gap: 8,
  },
  settingsLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  settingsRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  settingsRowTitle: {
    fontSize: 13.5,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  settingsPillBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
  },
  settingsPillBadgeActive: {
    backgroundColor: THEME.colors.primaryLight,
  },
  settingsPillBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
  },
  settingsPillBadgeTextActive: {
    color: THEME.colors.primary,
  },
});
