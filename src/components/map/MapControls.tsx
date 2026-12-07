/**
 * Civic Pulse - Modul LBS
 * Component: MapControls (Minimalist Floating Map Controls)
 *
 * Desain Modern Minimalist Civic Tech:
 * - Segmented control ramping untuk interval GPS (5m, 20m, 50m).
 * - Tombol "Lokasi Saya", toggle layer zona rawan, dan pengaturan seragam
 *   menggunakan CivicIcon outline murni tanpa emoji dekoratif.
 * - Overlay ringan dengan border tipis #E2E8F0 dan shadow halus agar peta tetap dominan.
 */

import React, { memo, useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { MapControlsProps } from "../../types/components";
import { TrackingMode } from "../../types/location";
import { TRACKING_CONFIG } from "../../constants/tracking";
import { THEME } from "../../constants/theme";
import { CivicIcon } from "../common/CivicIcon";
import { SegmentedTabs, SegmentedTabOption } from "../common/CompactControls";

export const MapControls = memo(function MapControls({
  mode,
  onModeChange,
  onRecenter,
  isRecenterDisabled,
  onOpenSettings,
  isGeofenceVisible = true,
  onToggleGeofence,
}: MapControlsProps) {
  const { width } = useWindowDimensions();
  const isCompactWidth = width < 380;

  const modeOptions = useMemo<SegmentedTabOption<TrackingMode>[]>(
    () => [
      { id: "high", label: "5m", accessibilityLabel: `Interval GPS 5m (${TRACKING_CONFIG.high.label})` },
      { id: "balanced", label: "20m", accessibilityLabel: `Interval GPS 20m (${TRACKING_CONFIG.balanced.label})` },
      { id: "low", label: "50m", accessibilityLabel: `Interval GPS 50m (${TRACKING_CONFIG.low.label})` },
    ],
    []
  );

  return (
    <View style={styles.controlsRow} pointerEvents="box-none">
      {/* 1. Segmented Control Interval GPS (5m, 20m, 50m) */}
      <SegmentedTabs
        options={modeOptions}
        activeId={mode}
        onChange={onModeChange}
        size="sm"
      />

      {/* 2. Sisi Kanan: Layer Geofence, Lokasi Saya & Pengaturan Peta */}
      <View style={styles.rightActionRow} pointerEvents="box-none">
        {onToggleGeofence && (
          <TouchableOpacity
            style={[
              styles.iconPillBtn,
              isGeofenceVisible && styles.iconPillBtnActive,
            ]}
            onPress={onToggleGeofence}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityState={{ selected: isGeofenceVisible }}
            accessibilityLabel={
              isGeofenceVisible
                ? "Sembunyikan lapisan zona rawan bencana"
                : "Tampilkan lapisan zona rawan bencana"
            }
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <CivicIcon
              name="layers"
              size={16}
              color={isGeofenceVisible ? THEME.colors.primary : THEME.colors.textSecondary}
              active={isGeofenceVisible}
              strokeWidth={1.75}
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.recenterBtn,
            isCompactWidth && styles.recenterBtnCompact,
            isRecenterDisabled && styles.recenterBtnDisabled,
          ]}
          onPress={onRecenter}
          disabled={isRecenterDisabled}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel="Pusatkan peta ke lokasi saya"
          accessibilityState={{ disabled: isRecenterDisabled }}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <CivicIcon
            name="locate"
            size={15}
            color={isRecenterDisabled ? THEME.colors.textMuted : THEME.colors.primary}
            strokeWidth={1.8}
          />
          {!isCompactWidth && (
            <Text style={[styles.recenterText, isRecenterDisabled && styles.recenterTextDisabled]}>
              Lokasi Saya
            </Text>
          )}
        </TouchableOpacity>

        {onOpenSettings && (
          <TouchableOpacity
            style={styles.iconPillBtn}
            onPress={onOpenSettings}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Buka pengaturan peta dan sensor lokasi"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <CivicIcon
              name="settings"
              size={16}
              color={THEME.colors.textSecondary}
              strokeWidth={1.75}
            />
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
    paddingHorizontal: 14,
    paddingVertical: 4,
    width: "100%",
    gap: 8,
  },
  rightActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  recenterBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 18,
    paddingHorizontal: 11,
    height: 34,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    gap: 6,
  },
  recenterBtnCompact: {
    width: 34,
    paddingHorizontal: 0,
    justifyContent: "center",
  },
  recenterBtnDisabled: {
    opacity: 0.6,
  },
  recenterText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
    letterSpacing: -0.1,
  },
  recenterTextDisabled: {
    color: THEME.colors.textMuted,
  },
  iconPillBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  iconPillBtnActive: {
    borderColor: "#BFDBFE",
    backgroundColor: THEME.colors.primaryLight,
  },
});
