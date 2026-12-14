/**
 * Civic Pulse - Modul LBS
 * Component: CivicMap
 * Role: Anggota 2 (Lead Frontend & Performance Specialist) & Anggota 3 (Reliability)
 *
 * Crash-Proof Standalone Safeguard:
 * - Pada iOS, Expo Go, atau Android Standalone yang telah memiliki `GOOGLE_MAPS_API_KEY`
 *   (`extra.hasGoogleMapsApiKey === true`), merender native `react-native-maps` (`MapView`).
 * - Pada Android Standalone APK tanpa `GOOGLE_MAPS_API_KEY`, otomatis menggunakan
 *   `OsmFallbackMap` (OpenStreetMap + Leaflet) tanpa memount `com.google.android.gms.maps.MapView`
 *   agar terhindar dari fatal native crash `java.lang.RuntimeException: API key not found`.
 */

import React, { memo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import MapView, { PROVIDER_DEFAULT } from "react-native-maps";
import { CivicMapProps } from "../../types/components";
import { UserLocationMarker } from "./UserLocationMarker";
import { ReportMarker } from "./ReportMarker";
import { OsmFallbackMap } from "./OsmFallbackMap";

function shouldUseNativeMap(): boolean {
  if (Platform.OS !== "android") {
    return true;
  }

  const hasApiKey = Boolean(Constants.expoConfig?.extra?.hasGoogleMapsApiKey);
  if (hasApiKey) {
    return true;
  }

  // Di Expo Go (storeClient), Google Maps menggunakan API key bawaan Expo Go
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return true;
  }

  // Android Standalone APK tanpa GOOGLE_MAPS_API_KEY -> gunakan OpenStreetMap fallback
  return false;
}

export const CivicMap = memo(function CivicMap({
  region,
  userLocation,
  reports,
  selectedReportId,
  onSelectReport,
  onMapPress,
  mapRef,
  trackingMode = "balanced",
  accuracy,
  hazardZones,
  isGeofenceVisible = true,
  onSelectHazardZone,
  children,
}: CivicMapProps) {
  if (!shouldUseNativeMap()) {
    return (
      <OsmFallbackMap
        region={region}
        userLocation={userLocation}
        accuracy={accuracy}
        reports={reports}
        selectedReportId={selectedReportId}
        onSelectReport={onSelectReport}
        onMapPress={onMapPress}
        mapRef={mapRef}
        hazardZones={hazardZones}
        isGeofenceVisible={isGeofenceVisible}
        onSelectHazardZone={onSelectHazardZone}
      />
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        initialRegion={region}
        showsUserLocation={false} // Menggunakan custom UserLocationMarker sesuai deliverable LBS
        showsMyLocationButton={false} // Menggunakan custom MapControls
        showsCompass={true}
        rotateEnabled={true}
        scrollEnabled={true}
        zoomEnabled={true}
        onPress={onMapPress}
      >
        {/* Layer Geofencing & Children Overlays */}
        {children}

        {/* User Location Marker (Hanya muncul jika koordinat telah diperoleh) */}
        {userLocation && (
          <UserLocationMarker
            coordinate={userLocation}
            accuracy={accuracy}
            trackingMode={trackingMode}
          />
        )}

        {/* Civic Incident Markers (Key stabil berbasis report.id) */}
        {reports.map((report) => (
          <ReportMarker
            key={report.id}
            report={report}
            isSelected={selectedReportId === report.id}
            onPress={onSelectReport}
          />
        ))}
      </MapView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  map: {
    width: "100%",
    height: "100%",
  },
});
