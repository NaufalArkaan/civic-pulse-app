/**
 * Civic Pulse - Modul LBS
 * Component: MapControls
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Desain Minimalis & Ergonomis:
 * - Segmented control tunggal untuk interval GPS (5m, 20m, 50m) dengan latar semi-transparan.
 * - Tombol "Lokasi Saya" terpisah dengan ikon outline murni dan feedback sentuhan halus.
 * - Tombol pengaturan peta dengan ikon roda gigi minimalis untuk penyesuaian izin dan sensor.
 * - Tanpa emoji dekoratif; mematuhi standar aksesibilitas touch target mobile (>= 44dp).
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MapControlsProps } from "../../types/components";
import { TrackingMode } from "../../types/location";
import { TRACKING_CONFIG } from "../../constants/tracking";

const MODES: { mode: TrackingMode; label: string }[] = [
  { mode: "high", label: "5m" },
  { mode: "balanced", label: "20m" },
  { mode: "low", label: "50m" },
];

function CrosshairIcon({ color }: { color: string }) {
  return (
    <View style={styles.crosshairBox}>
      <View style={[styles.crosshairCircle, { borderColor: color }]}>
        <View style={[styles.crosshairDot, { backgroundColor: color }]} />
      </View>
      <View style={[styles.crosshairHLine, { backgroundColor: color }]} />
      <View style={[styles.crosshairVLine, { backgroundColor: color }]} />
    </View>
  );
}

function GearIcon({ color }: { color: string }) {
  return (
    <View style={styles.gearBox}>
      <View style={[styles.gearOuterCircle, { borderColor: color }]}>
        <View style={[styles.gearInnerHole, { backgroundColor: color }]} />
      </View>
      <View style={[styles.gearTooth, { backgroundColor: color, top: 0, left: 6, width: 2.4, height: 2.5 }]} />
      <View style={[styles.gearTooth, { backgroundColor: color, bottom: 0, left: 6, width: 2.4, height: 2.5 }]} />
      <View style={[styles.gearTooth, { backgroundColor: color, left: 0, top: 6, width: 2.5, height: 2.4 }]} />
      <View style={[styles.gearTooth, { backgroundColor: color, right: 0, top: 6, width: 2.5, height: 2.4 }]} />
    </View>
  );
}

export const MapControls = memo(function MapControls({
  mode,
  onModeChange,
  onRecenter,
  isRecenterDisabled,
  onOpenSettings,
  isGeofenceVisible = true,
  onToggleGeofence,
}: MapControlsProps) {
  return (
    <View style={styles.controlsRow} pointerEvents="box-none">
      {/* 1. Segmented Control Interval GPS */}
      <View style={styles.segmentedContainer}>
        {MODES.map((item) => {
          const isActive = item.mode === mode;
          const config = TRACKING_CONFIG[item.mode];

          return (
            <TouchableOpacity
              key={item.mode}
              style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
              onPress={() => onModeChange(item.mode)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Interval GPS ${item.label} (${config.label})`}
              accessibilityState={{ selected: isActive }}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            >
              <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 2. Sisi Kanan: Tombol Lokasi Saya, Toggle Geofence & Tombol Pengaturan */}
      <View style={styles.rightActionRow} pointerEvents="box-none">
        {onToggleGeofence && (
          <TouchableOpacity
            style={[
              styles.geofenceToggleBtn,
              isGeofenceVisible && styles.geofenceToggleBtnActive,
            ]}
            onPress={onToggleGeofence}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={
              isGeofenceVisible
                ? "Sembunyikan lapisan zona rawan bencana"
                : "Tampilkan lapisan zona rawan bencana"
            }
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={styles.geofenceToggleIcon}>
              {isGeofenceVisible ? "🛡️" : "⚪"}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.recenterBtn, isRecenterDisabled && styles.recenterBtnDisabled]}
          onPress={onRecenter}
          disabled={isRecenterDisabled}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Pusatkan peta ke lokasi saya"
          accessibilityState={{ disabled: isRecenterDisabled }}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <CrosshairIcon color={isRecenterDisabled ? "#94A3B8" : "#2563EB"} />
          <Text style={[styles.recenterText, isRecenterDisabled && styles.recenterTextDisabled]}>
            Lokasi Saya
          </Text>
        </TouchableOpacity>

        {onOpenSettings && (
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={onOpenSettings}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Buka pengaturan peta dan sensor lokasi"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <GearIcon color="#475569" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  controlsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 4,
    width: "100%",
  },
  segmentedContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 16,
    minHeight: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBtnActive: {
    backgroundColor: "#2563EB",
  },
  segmentText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#64748B",
  },
  segmentTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  rightActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recenterBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 34,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    gap: 6,
  },
  recenterBtnDisabled: {
    opacity: 0.6,
  },
  recenterText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  recenterTextDisabled: {
    color: "#94A3B8",
  },
  geofenceToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  geofenceToggleBtnActive: {
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2",
  },
  geofenceToggleIcon: {
    fontSize: 14,
  },
  settingsBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  crosshairBox: {
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  crosshairCircle: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 1.6,
    alignItems: "center",
    justifyContent: "center",
  },
  crosshairDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  crosshairHLine: {
    position: "absolute",
    width: 16,
    height: 1,
    top: 7.5,
  },
  crosshairVLine: {
    position: "absolute",
    width: 1,
    height: 16,
    left: 7.5,
  },
  gearBox: {
    width: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  gearOuterCircle: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  gearInnerHole: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  gearTooth: {
    position: "absolute",
    borderRadius: 0.8,
  },
});
