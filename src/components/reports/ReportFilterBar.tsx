/**
 * Civic Pulse - Compact Inline Category Filter Bar
 * Component: ReportFilterBar
 *
 * Hanya menampilkan 1 baris horizontal chip kategori utama yang ringkas
 * (Semua, Banjir, Longsor, Jalan, Lampu PJU) + tombol Reset saat filter aktif.
 * Filter status penanganan dan pengurutan ditempatkan rapi di ReportFilterBottomSheet.
 */

import React, { memo } from "react";
import { StyleSheet, View, ScrollView } from "react-native";
import { CivicReportCategory, ReportStatus } from "../../types/report";
import { CompactChip } from "../common/CompactControls";

export type ReportSortOption = "newest" | "severity" | "oldest";

type ReportFilterBarProps = {
  selectedCategory: CivicReportCategory | "all";
  onSelectCategory: (category: CivicReportCategory | "all") => void;
  selectedStatus: ReportStatus | "all";
  onSelectStatus: (status: ReportStatus | "all") => void;
  sortBy?: ReportSortOption;
  onOpenFilterSheet?: () => void;
  onResetFilters?: () => void;
};

const CATEGORIES: { label: string; value: CivicReportCategory | "all" }[] = [
  { label: "Semua", value: "all" },
  { label: "Banjir", value: "flood" },
  { label: "Longsor", value: "landslide" },
  { label: "Jalan", value: "road-damage" },
  { label: "Lampu PJU", value: "street-light" },
];

const STATUS_SHORT_LABELS: Record<ReportStatus, string> = {
  submitted: "Diajukan",
  verified: "Terverifikasi",
  in_progress: "Diproses",
  resolved: "Selesai",
  rejected: "Ditolak",
};

export const ReportFilterBar = memo(function ReportFilterBar({
  selectedCategory,
  onSelectCategory,
  selectedStatus,
  sortBy = "newest",
  onOpenFilterSheet,
  onResetFilters,
}: ReportFilterBarProps) {
  const isFilterActive =
    selectedCategory !== "all" || selectedStatus !== "all" || sortBy !== "newest";

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {CATEGORIES.map((cat) => (
          <CompactChip
            key={cat.value}
            label={cat.label}
            active={selectedCategory === cat.value}
            onPress={() => onSelectCategory(cat.value)}
            accessibilityLabel={`Filter kategori ${cat.label}`}
          />
        ))}

        {selectedStatus !== "all" && onOpenFilterSheet && (
          <CompactChip
            label={`Status: ${STATUS_SHORT_LABELS[selectedStatus]}`}
            active
            tone="dark"
            onPress={onOpenFilterSheet}
            accessibilityLabel={`Filter status aktif: ${STATUS_SHORT_LABELS[selectedStatus]}`}
          />
        )}

        {isFilterActive && onResetFilters && (
          <CompactChip
            label="Reset"
            active
            tone="danger"
            onPress={onResetFilters}
            accessibilityLabel="Reset semua filter"
          />
        )}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 6,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 6,
    alignItems: "center",
  },
});
