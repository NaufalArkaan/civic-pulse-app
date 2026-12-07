/**
 * Civic Pulse - Virtualized Reactive Report List
 * Component: ReportList
 *
 * - Mempertahankan virtualisasi FlatList 60 FPS dan memoized header element.
 * - Empty state, cache notice, dan indikator sinkronisasi minimalis bebas emoji.
 */

import React, { memo, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ListRenderItem,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  Platform,
  TouchableOpacity,
} from "react-native";
import { Report, ReportStatus } from "../../types/report";
import { THEME } from "../../constants/theme";
import { CivicIcon } from "../common/CivicIcon";
import { ReportItem } from "./ReportItem";
import { ReportSkeletonList } from "./ReportSkeleton";

type ReportListProps = {
  reports: Report[];
  loading: boolean;
  isFromCache: boolean;
  onUpdateStatus?: (id: string, newStatus: ReportStatus) => void;
  onPressItem?: (report: Report) => void;
  onResetFilters?: () => void;
  ListHeaderComponent?: React.ReactElement | null;
  refreshControl?: React.ReactElement;
  contentContainerStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: "always" | "never" | "handled";
};

export const ReportList = memo(function ReportList({
  reports,
  loading,
  isFromCache,
  onUpdateStatus,
  onPressItem,
  onResetFilters,
  ListHeaderComponent,
  refreshControl,
  contentContainerStyle,
  keyboardShouldPersistTaps = "handled",
}: ReportListProps) {
  const renderItem: ListRenderItem<Report> = useCallback(
    ({ item }) => (
      <ReportItem
        report={item}
        onUpdateStatus={onUpdateStatus}
        onPressItem={onPressItem}
      />
    ),
    [onUpdateStatus, onPressItem]
  );

  const keyExtractor = useCallback((item: Report) => item.id, []);

  const renderEmptyComponent = useCallback(() => {
    if (loading && reports.length === 0) {
      return <ReportSkeletonList />;
    }

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <CivicIcon name="report" size={24} color={THEME.colors.textSecondary} strokeWidth={1.6} />
        </View>
        <Text style={styles.emptyTitle}>Tidak ada laporan</Text>
        <Text style={styles.emptySubtitle}>
          Ubah kata kunci pencarian atau reset filter untuk melihat laporan lainnya.
        </Text>

        {onResetFilters && (
          <TouchableOpacity
            style={styles.resetButton}
            onPress={onResetFilters}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Reset semua filter"
          >
            <Text style={styles.resetButtonText}>Reset Filter</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }, [loading, reports.length, onResetFilters]);

  const headerElement = useMemo(() => {
    return (
      <View>
        {ListHeaderComponent}

        {isFromCache && (
          <View style={styles.cacheNotice}>
            <Text style={styles.cacheNoticeText}>
              Menampilkan data tersimpan secara lokal (mode offline)
            </Text>
          </View>
        )}

        {loading && reports.length > 0 && (
          <View style={styles.inlineLoadingBar}>
            <ActivityIndicator size="small" color={THEME.colors.primary} />
            <Text style={styles.inlineLoadingText}>Memperbarui daftar...</Text>
          </View>
        )}
      </View>
    );
  }, [ListHeaderComponent, isFromCache, loading, reports.length]);

  return (
    <View style={styles.container}>
      <FlatList
        data={reports}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={headerElement}
        ListEmptyComponent={renderEmptyComponent}
        refreshControl={refreshControl}
        contentContainerStyle={[styles.listContent, contentContainerStyle]}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 112,
  },
  cacheNotice: {
    backgroundColor: "#FFFBEB",
    borderColor: "#FEF3C7",
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  cacheNoticeText: {
    fontSize: 11.5,
    color: "#B45309",
    fontWeight: "600",
    textAlign: "center",
  },
  inlineLoadingBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    marginHorizontal: 16,
    marginBottom: 8,
    gap: 8,
  },
  inlineLoadingText: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    fontWeight: "500",
  },
  emptyContainer: {
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
    marginBottom: 4,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: THEME.colors.textSecondary,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 14,
  },
  resetButton: {
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  resetButtonText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: THEME.colors.primary,
  },
});
