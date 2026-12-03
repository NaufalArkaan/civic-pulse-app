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
import { StyleSheet, View, Text, TouchableOpacity, Alert, Linking } from "react-native";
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
import { FloatingNavBar } from "../components/common";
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

  // Sumber data terpadu untuk marker peta
  const [mapReports, setMapReports] = useState<CivicReport[]>(() => {
    const cached = reportSearchService.getSnapshot().reports;
    return cached && cached.length > 0 ? cached : [];
  });

  useEffect(() => {
    const sub = reportSearchService.searchResults$.subscribe((state) => {
      setMapReports(state.reports || []);
    });

    if (reportSearchService.getSnapshot().reports.length === 0) {
      reportSearchService.refresh();
    }

    return () => sub.unsubscribe();
  }, []);

  // Mode interval adaptif (high: 5m, balanced: 20m, low: 50m)
  const [trackingMode, setTrackingMode] = useState<TrackingMode>(DEFAULT_TRACKING_MODE);

  // Laporan yang sedang dipilih pada peta
  const [selectedReport, setSelectedReport] = useState<CivicReport | null>(null);

  // State untuk Modal Buat Laporan Langsung dari Peta
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(false);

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
    Alert.alert(
      "Pengaturan Peta & Sensor",
      `Mode pembaruan interval GPS saat ini: ${
        trackingMode === "high"
          ? "5m (Akurasi Tinggi)"
          : trackingMode === "balanced"
          ? "20m (Seimbang)"
          : "50m (Hemat Daya)"
      }.\n\nAnda dapat menyesuaikan izin lokasi atau preferensi GPS melalui pengaturan perangkat.`,
      [
        { text: "Tutup", style: "cancel" },
        {
          text: "Buka Pengaturan",
          onPress: () => {
            Linking.openSettings().catch(() => {});
          },
        },
      ]
    );
  }, [trackingMode]);

  const topInsetPadding = Math.max(insets.top, 12);

  // Guard untuk membatasi warga yang belum terverifikasi (Mode Tamu / Read-Only)
  const handleOpenCreateReport = useCallback(() => {
    const user = supabaseAuthService.getCurrentUser();
    if (user.isGuest) {
      Alert.alert(
        "Akses Pelaporan Terbatas (Read-Only)",
        "Warga yang belum terverifikasi hanya dapat memantau dan membaca laporan di peta (Read-Only).\n\nSilakan masuk atau buat akun terverifikasi di menu Profil untuk dapat melaporkan bencana dan kerusakan fasilitas publik.",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Buka Profil / Masuk",
            onPress: () => router.push("/profile"),
          },
        ]
      );
      return;
    }
    setIsCreateModalVisible(true);
  }, [router]);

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

      {/* 3. Floating Selected Report Card (Tampil di atas FloatingNavBar saat marker dipilih) */}
      {selectedReport && (
        <SelectedReportCard
          report={selectedReport}
          userLocation={userLocation}
          distanceFormatted={formattedDistance}
          onClose={handleMapPress}
          onFocusReport={handleFocusReport}
          hazardZone={selectedReportHazardZone}
          onViewHazardZone={(zone) => setSelectedHazardZone(zone)}
          insets={insets}
        />
      )}

      {/* 4. Floating Action Button (FAB): Buat Laporan di Peta */}
      {!selectedReport && (
        <TouchableOpacity
          style={[styles.mapFabButton, { bottom: Math.max(insets.bottom, 12) + 72 }]}
          onPress={handleOpenCreateReport}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Buat Laporan Baru"
        >
          <Text style={styles.mapFabIcon}>+</Text>
          <Text style={styles.mapFabText}>Buat Laporan</Text>
        </TouchableOpacity>
      )}

      {/* 5. Modal Form Buat Laporan */}
      <ReportCreateModal
        visible={isCreateModalVisible}
        onClose={() => setIsCreateModalVisible(false)}
        onSubmit={handleCreateReport}
        defaultCoordinate={userLocation || undefined}
      />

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
    right: 18,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 6,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 998,
  },
  mapFabIcon: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginTop: -1,
  },
  mapFabText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
