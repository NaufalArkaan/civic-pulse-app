/**
 * Civic Pulse - Compact Report Skeleton Placeholder
 * Component: ReportSkeleton
 * Meniru struktur kartu laporan ringkas (teks kiri + thumbnail 76x76 kanan).
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { SkeletonLoader } from "../common/SkeletonLoader";
import { THEME } from "../../constants/theme";

export function ReportSkeletonCard() {
  return (
    <View style={styles.card}>
      <View style={styles.mainRow}>
        <View style={styles.leftCol}>
          <View style={styles.badgeRow}>
            <SkeletonLoader width={64} height={18} borderRadius={6} />
            <SkeletonLoader width={72} height={18} borderRadius={6} />
          </View>
          <SkeletonLoader width="90%" height={16} style={styles.title} />
          <SkeletonLoader width="100%" height={12} style={styles.descLine} />
          <SkeletonLoader width="68%" height={12} />
        </View>
        <SkeletonLoader width={76} height={76} borderRadius={12} />
      </View>

      <View style={styles.footerRow}>
        <SkeletonLoader width={96} height={12} borderRadius={6} />
        <SkeletonLoader width={70} height={14} borderRadius={6} />
      </View>
    </View>
  );
}

export function ReportSkeletonList() {
  return (
    <View style={styles.listContainer} accessibilityLabel="Memuat daftar laporan">
      <ReportSkeletonCard />
      <ReportSkeletonCard />
      <ReportSkeletonCard />
    </View>
  );
}

const styles = StyleSheet.create({
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 10,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  mainRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  leftCol: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 8,
  },
  title: {
    marginBottom: 8,
  },
  descLine: {
    marginBottom: 5,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.divider,
  },
});
