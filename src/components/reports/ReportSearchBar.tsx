/**
 * Civic Pulse - Compact Reactive Search Bar + Filter Trigger
 * Component: ReportSearchBar
 *
 * - Input pencarian ramping ("Cari laporan...") dengan ikon CivicIcon (tanpa emoji).
 * - Tombol "Filter" seragam di sisi kanan dengan indikator jumlah filter aktif
 *   untuk membuka Filter Bottom Sheet.
 * - Menjaga kestabilan fokus kursor saat stream RxJS memperbarui daftar laporan.
 */

import React, { memo, useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  TextInput,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { THEME } from "../../constants/theme";
import { CivicIcon } from "../common/CivicIcon";

type ReportSearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  loading?: boolean;
  resultCount?: number;
  activeFilterCount?: number;
  onOpenFilter?: () => void;
};

export const ReportSearchBar = memo(function ReportSearchBar({
  value,
  onChangeText,
  loading,
  activeFilterCount = 0,
  onOpenFilter,
}: ReportSearchBarProps) {
  const [localText, setLocalText] = useState(value);

  useEffect(() => {
    setLocalText(value);
  }, [value]);

  const handleChangeText = useCallback(
    (text: string) => {
      setLocalText(text);
      onChangeText(text);
    },
    [onChangeText]
  );

  const handleClear = useCallback(() => {
    setLocalText("");
    onChangeText("");
  }, [onChangeText]);

  const hasActiveFilter = activeFilterCount > 0;

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <View style={styles.inputContainer} accessibilityRole="search">
          <CivicIcon name="search" size={16} color={THEME.colors.textMuted} strokeWidth={1.85} />
          <TextInput
            style={styles.input}
            placeholder="Cari laporan..."
            placeholderTextColor={THEME.colors.textMuted}
            value={localText}
            onChangeText={handleChangeText}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="never"
            accessibilityLabel="Kolom pencarian laporan"
            accessibilityHint="Ketik kata kunci pencarian laporan"
          />

          {loading ? (
            <ActivityIndicator size="small" color={THEME.colors.primary} />
          ) : localText.length > 0 ? (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={handleClear}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Hapus kata kunci pencarian"
            >
              <CivicIcon name="close" size={11} color={THEME.colors.textSecondary} strokeWidth={2.2} />
            </TouchableOpacity>
          ) : null}
        </View>

        {onOpenFilter && (
          <TouchableOpacity
            style={[styles.filterBtn, hasActiveFilter && styles.filterBtnActive]}
            onPress={onOpenFilter}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel={
              hasActiveFilter
                ? `Buka filter laporan, ${activeFilterCount} filter aktif`
                : "Buka filter dan urutan laporan"
            }
          >
            <CivicIcon
              name="sliders"
              size={15}
              color={hasActiveFilter ? THEME.colors.primary : THEME.colors.textPrimary}
              strokeWidth={1.8}
            />
            <Text style={[styles.filterBtnText, hasActiveFilter && styles.filterBtnTextActive]}>
              Filter
            </Text>
            {hasActiveFilter && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  inputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: THEME.colors.textPrimary,
    paddingVertical: 0,
    fontWeight: "500",
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  filterBtnActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: "#BFDBFE",
  },
  filterBtnText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  filterBtnTextActive: {
    color: THEME.colors.primary,
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: THEME.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
