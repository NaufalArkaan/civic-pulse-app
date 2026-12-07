/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultHeader (Modern Minimalist File Manager Header + Compact Summary)
 */

import React, { memo } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { THEME } from "../../constants/theme";
import { VaultHeaderProps } from "../../types/components";
import { CivicIcon, StatusBadge } from "../common";

export const VaultHeader = memo(function VaultHeader({
  onRefresh,
  onAddFile,
  canAddFile = false,
  isRefreshing = false,
  isImporting = false,
  totalFiles = 0,
  totalSizeBytes = 0,
  storageStatusLabel = "Aman",
  storageStatusTone = "success",
}: VaultHeaderProps) {
  const formattedTotalSize =
    totalSizeBytes < 1024 * 1024
      ? `${(totalSizeBytes / 1024).toFixed(1)} KB`
      : `${(totalSizeBytes / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <View style={styles.header}>
      {/* Top Bar: Judul + Icon Refresh + Tombol Tambah (Hanya untuk Pengguna Berwenang) */}
      <View style={styles.topRow}>
        <Text style={styles.pageTitle}>Dokumen</Text>

        <View style={styles.actionsRow}>
          {onRefresh && (
            <TouchableOpacity
              style={[styles.iconBtn, isRefreshing && styles.disabled]}
              onPress={onRefresh}
              disabled={isRefreshing}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Segarkan dokumen"
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color={THEME.colors.primary} />
              ) : (
                <CivicIcon name="refresh" size={18} color={THEME.colors.textSecondary} />
              )}
            </TouchableOpacity>
          )}

          {canAddFile && onAddFile && (
            <TouchableOpacity
              style={[styles.addBtn, isImporting && styles.disabled]}
              onPress={onAddFile}
              disabled={isImporting}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Tambah berkas"
            >
              {isImporting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <CivicIcon name="plus" size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.addBtnText}>Tambah</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Compact Single-Row Summary Bar */}
      <View style={styles.summaryStrip}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{totalFiles}</Text>
          <Text style={styles.summaryLabel}>Berkas</Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{formattedTotalSize}</Text>
          <Text style={styles.summaryLabel}>Terpakai</Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.summaryItem}>
          <StatusBadge label={storageStatusLabel} tone={storageStatusTone} showDot />
          <Text style={styles.summaryLabel}>Status</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: THEME.spacing.screen,
    paddingTop: THEME.spacing.lg,
    paddingBottom: THEME.spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: THEME.spacing.md,
  },
  pageTitle: {
    fontSize: THEME.typography.pageTitle.fontSize,
    fontWeight: THEME.typography.pageTitle.fontWeight,
    lineHeight: THEME.typography.pageTitle.lineHeight,
    letterSpacing: THEME.typography.pageTitle.letterSpacing,
    color: THEME.colors.textPrimary,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: THEME.spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    minHeight: 40,
  },
  addBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  disabled: {
    opacity: 0.6,
  },
  summaryStrip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    paddingVertical: THEME.spacing.md,
    paddingHorizontal: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  summaryLabel: {
    fontSize: 11.5,
    color: THEME.colors.textSecondary,
    marginTop: 3,
  },
  summaryDivider: {
    width: 1,
    height: 24,
    backgroundColor: THEME.colors.divider,
  },
});
