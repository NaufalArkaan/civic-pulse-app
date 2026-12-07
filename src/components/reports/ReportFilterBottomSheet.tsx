/**
 * Civic Pulse - Filter & Sort Bottom Sheet for Reports Screen
 * Component: ReportFilterBottomSheet
 *
 * Mengelompokkan filter Kategori, Status Penanganan, dan Urutkan dalam satu bottom sheet
 * yang rapi agar layar utama daftar laporan tetap bersih dan fokus pada konten.
 */

import React, { memo, useState, useEffect } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CivicReportCategory, ReportStatus } from "../../types/report";
import { THEME } from "../../constants/theme";
import { CivicIcon } from "../common/CivicIcon";
import { CompactChip } from "../common/CompactControls";
import { ReportSortOption } from "./ReportFilterBar";

interface ReportFilterBottomSheetProps {
  visible: boolean;
  selectedCategory: CivicReportCategory | "all";
  selectedStatus: ReportStatus | "all";
  sortBy: ReportSortOption;
  onApply: (filters: {
    category: CivicReportCategory | "all";
    status: ReportStatus | "all";
    sortBy: ReportSortOption;
  }) => void;
  onReset: () => void;
  onClose: () => void;
}

const CATEGORY_OPTIONS: { label: string; value: CivicReportCategory | "all" }[] = [
  { label: "Semua", value: "all" },
  { label: "Banjir", value: "flood" },
  { label: "Longsor", value: "landslide" },
  { label: "Jalan Rusak", value: "road-damage" },
  { label: "Lampu PJU", value: "street-light" },
];

const STATUS_OPTIONS: { label: string; value: ReportStatus | "all" }[] = [
  { label: "Semua", value: "all" },
  { label: "Diajukan", value: "submitted" },
  { label: "Terverifikasi", value: "verified" },
  { label: "Diproses", value: "in_progress" },
  { label: "Selesai", value: "resolved" },
  { label: "Ditolak", value: "rejected" },
];

const SORT_OPTIONS: { label: string; value: ReportSortOption }[] = [
  { label: "Terbaru", value: "newest" },
  { label: "Urgensi Tinggi", value: "severity" },
  { label: "Terlama", value: "oldest" },
];

export const ReportFilterBottomSheet = memo(function ReportFilterBottomSheet({
  visible,
  selectedCategory,
  selectedStatus,
  sortBy,
  onApply,
  onReset,
  onClose,
}: ReportFilterBottomSheetProps) {
  const insets = useSafeAreaInsets();
  const [draftCategory, setDraftCategory] = useState<CivicReportCategory | "all">(selectedCategory);
  const [draftStatus, setDraftStatus] = useState<ReportStatus | "all">(selectedStatus);
  const [draftSort, setDraftSort] = useState<ReportSortOption>(sortBy);

  useEffect(() => {
    if (visible) {
      setDraftCategory(selectedCategory);
      setDraftStatus(selectedStatus);
      setDraftSort(sortBy);
    }
  }, [visible, selectedCategory, selectedStatus, sortBy]);

  const handleResetPress = () => {
    setDraftCategory("all");
    setDraftStatus("all");
    setDraftSort("newest");
    onReset();
    onClose();
  };

  const handleApplyPress = () => {
    onApply({
      category: draftCategory,
      status: draftStatus,
      sortBy: draftSort,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 8 },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>Filter & Urutkan</Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup filter"
            >
              <CivicIcon name="close" size={14} color={THEME.colors.textSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Kategori</Text>
            <View style={styles.chipWrap}>
              {CATEGORY_OPTIONS.map((item) => (
                <CompactChip
                  key={item.value}
                  label={item.label}
                  active={draftCategory === item.value}
                  onPress={() => setDraftCategory(item.value)}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Status</Text>
            <View style={styles.chipWrap}>
              {STATUS_OPTIONS.map((item) => (
                <CompactChip
                  key={item.value}
                  label={item.label}
                  active={draftStatus === item.value}
                  tone="dark"
                  onPress={() => setDraftStatus(item.value)}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Urutkan</Text>
            <View style={styles.chipWrap}>
              {SORT_OPTIONS.map((item) => (
                <CompactChip
                  key={item.value}
                  label={item.label}
                  active={draftSort === item.value}
                  tone="neutral"
                  onPress={() => setDraftSort(item.value)}
                />
              ))}
            </View>
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={handleResetPress}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Reset semua filter"
            >
              <Text style={styles.resetBtnText}>Reset</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.applyBtn}
              onPress={handleApplyPress}
              activeOpacity={0.82}
              accessibilityRole="button"
              accessibilityLabel="Terapkan filter laporan"
            >
              <Text style={styles.applyBtnText}>Terapkan</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.42)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 16,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  resetBtn: {
    flex: 0.9,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  resetBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  applyBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    backgroundColor: THEME.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
