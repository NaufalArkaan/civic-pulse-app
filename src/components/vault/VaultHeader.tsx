/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultHeader
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Header Bar Minimalis & Berorientasi Pengguna:
 * - Judul: "Dokumen", Subjudul: "Bukti dan berkas laporan Anda."
 * - Tanpa tombol kembali ke peta (karena navigasi bawah sudah tersedia).
 * - Tombol segarkan data berkas dengan feedback visual.
 * - Ringkasan ringkas jumlah berkas dan kapasitas dokumen tersimpan.
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { VaultHeaderProps } from "../../types/components";

export const VaultHeader = memo(function VaultHeader({
  onRefresh,
  isRefreshing,
  totalFiles = 0,
  totalSizeBytes = 0,
}: VaultHeaderProps) {
  const formattedTotalSize =
    totalSizeBytes < 1024 * 1024
      ? `${(totalSizeBytes / 1024).toFixed(1)} KB`
      : `${(totalSizeBytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <View style={styles.header}>
      {/* Top Title Row */}
      <View style={styles.topRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Dokumen</Text>
          <Text style={styles.subtitle}>Bukti dan berkas laporan Anda</Text>
        </View>

        {onRefresh && (
          <TouchableOpacity
            style={[styles.refreshButton, isRefreshing && styles.refreshing]}
            onPress={onRefresh}
            disabled={isRefreshing}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Segarkan daftar dokumen"
          >
            <Text style={styles.refreshButtonText}>
              {isRefreshing ? "Memuat..." : "Segarkan"}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Metrics Summary Strip Ringkas */}
      <View style={styles.metricsStrip}>
        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>{totalFiles}</Text>
          <Text style={styles.metricLabel}>Total Dokumen</Text>
        </View>

        <View style={styles.metricDivider} />

        <View style={styles.metricItem}>
          <Text style={styles.metricValue}>{formattedTotalSize}</Text>
          <Text style={styles.metricLabel}>Kapasitas Terpakai</Text>
        </View>

        <View style={styles.metricDivider} />

        <View style={styles.metricItem}>
          <View style={styles.offlinePill}>
            <Text style={styles.offlinePillText}>Lokal & Aman</Text>
          </View>
          <Text style={styles.metricLabel}>Penyimpanan</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  refreshButton: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  refreshing: {
    opacity: 0.6,
  },
  refreshButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  metricsStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  metricItem: {
    flex: 1,
    alignItems: "center",
  },
  metricValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  metricLabel: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: "#E2E8F0",
  },
  offlinePill: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  offlinePillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#059669",
  },
});
