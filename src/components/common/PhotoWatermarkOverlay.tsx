/**
 * Civic Pulse - Modul Kamera & Watermark
 * Component: PhotoWatermarkOverlay
 * Visual Watermark Stamp (GPS Map Camera style) untuk Bukti Laporan Lapangan
 * Role: Anggota 1 (Lead System Architect & Frontend UI)
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { WatermarkData } from "../../types/watermark";
import { formatWatermarkCoordinate, formatWatermarkDateTime } from "../../utils/watermark";

interface PhotoWatermarkOverlayProps {
  watermark?: WatermarkData | null;
  /** Fallback jika data watermark spesifik belum ada */
  coordinate?: { latitude: number; longitude: number } | null;
  timestamp?: string | number | Date | null;
  locationName?: string;
  compact?: boolean;
}

export const PhotoWatermarkOverlay: React.FC<PhotoWatermarkOverlayProps> = ({
  watermark,
  coordinate,
  timestamp,
  locationName,
  compact = false,
}) => {
  const coord = watermark?.coordinate ?? coordinate ?? null;
  const timeStr = watermark?.formattedDate ?? formatWatermarkDateTime(timestamp ?? undefined);
  const locStr = watermark?.locationName ?? locationName ?? "Malang Raya, Jawa Timur";
  const accuracy = watermark?.accuracyMeters;

  const coordStr = formatWatermarkCoordinate(coord);

  if (compact) {
    return (
      <View style={styles.compactContainer} pointerEvents="none">
        <View style={styles.compactRow}>
          <Text style={styles.compactBadgeText}>🛡️ CIVIC PULSE • SDG 11</Text>
        </View>
        <Text style={styles.compactText} numberOfLines={1}>
          📍 {coordStr}
        </Text>
        <Text style={styles.compactText} numberOfLines={1}>
          🕒 {timeStr}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container} pointerEvents="none">
      {/* Header Watermark Badge */}
      <View style={styles.headerBadgeRow}>
        <View style={styles.shieldBadge}>
          <Text style={styles.shieldBadgeText}>🛡️ VERIFIKASI BUKTI LAPANGAN SDG 11</Text>
        </View>
        <Text style={styles.appTitle}>CIVIC PULSE</Text>
      </View>

      {/* Grid Informasi Koordinat & Waktu */}
      <View style={styles.infoContent}>
        <View style={styles.dataRow}>
          <Text style={styles.labelIcon}>📍</Text>
          <Text style={styles.valueText} numberOfLines={1}>
            {coordStr}
            {typeof accuracy === "number" ? ` (±${accuracy}m)` : ""}
          </Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.labelIcon}>🕒</Text>
          <Text style={styles.valueText} numberOfLines={1}>
            {timeStr}
          </Text>
        </View>

        <View style={styles.dataRow}>
          <Text style={styles.labelIcon}>📌</Text>
          <Text style={styles.valueText} numberOfLines={1}>
            {locStr}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(15, 23, 42, 0.88)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopWidth: 1.5,
    borderTopColor: "rgba(56, 189, 248, 0.6)",
  },
  headerBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
    paddingBottom: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: "rgba(255, 255, 255, 0.2)",
  },
  shieldBadge: {
    backgroundColor: "rgba(16, 185, 129, 0.3)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 0.5,
    borderColor: "#34D399",
  },
  shieldBadgeText: {
    color: "#6EE7B7",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  appTitle: {
    color: "#94A3B8",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  infoContent: {
    gap: 2,
  },
  dataRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  labelIcon: {
    fontSize: 10,
    width: 16,
    color: "#F8FAFC",
  },
  valueText: {
    color: "#F8FAFC",
    fontSize: 10,
    fontWeight: "600",
    flex: 1,
    fontVariant: ["tabular-nums"],
  },
  compactContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  compactRow: {
    marginBottom: 2,
  },
  compactBadgeText: {
    color: "#38BDF8",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  compactText: {
    color: "#F8FAFC",
    fontSize: 9,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
