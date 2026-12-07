/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultEmptyState (Minimalist Empty State)
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { THEME } from "../../constants/theme";
import { VaultEmptyStateProps } from "../../types/components";
import { CivicIcon } from "../common";

export const VaultEmptyState = memo(function VaultEmptyState({
  onAddFile,
  onPressLogin,
  isGuest = false,
  isImporting = false,
}: VaultEmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <CivicIcon
          name="folder"
          size={28}
          color={isGuest ? THEME.colors.textSecondary : THEME.colors.primary}
          strokeWidth={1.6}
        />
      </View>

      <Text style={styles.title}>Belum ada dokumen</Text>
      <Text style={styles.description}>
        {isGuest
          ? "Masuk untuk menambahkan berkas."
          : "Tambahkan berkas bukti laporan."}
      </Text>

      {!isGuest && onAddFile && (
        <TouchableOpacity
          style={[styles.primaryButton, isImporting && styles.disabled]}
          onPress={onAddFile}
          disabled={isImporting}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Tambah Berkas"
        >
          <CivicIcon name="plus" size={16} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={styles.primaryButtonText}>
            {isImporting ? "Memproses..." : "Tambah Berkas"}
          </Text>
        </TouchableOpacity>
      )}

      {isGuest && onPressLogin && (
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={onPressLogin}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Masuk"
        >
          <Text style={styles.secondaryButtonText}>Masuk</Text>
        </TouchableOpacity>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    paddingVertical: THEME.spacing.xxl,
    paddingHorizontal: THEME.spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: THEME.spacing.lg,
  },
  title: {
    fontSize: 16,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
    marginBottom: THEME.spacing.xs,
  },
  description: {
    fontSize: 13.5,
    color: THEME.colors.textSecondary,
    textAlign: "center",
    marginBottom: THEME.spacing.lg,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: THEME.colors.primary,
    paddingVertical: 11,
    paddingHorizontal: 20,
    borderRadius: THEME.radius.md,
    minHeight: 44,
  },
  secondaryButton: {
    backgroundColor: THEME.colors.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: THEME.radius.md,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: THEME.colors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
