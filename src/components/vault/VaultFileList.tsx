/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultFileList (Modern Mobile File List + Pencarian & Filter Adaptif)
 */

import React, { memo, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { THEME } from "../../constants/theme";
import { VaultFileListProps } from "../../types/components";
import { CivicIcon } from "../common";
import { VaultFileItem } from "./VaultFileItem";

type FileTypeFilter = "all" | "photo" | "document";

export const VaultFileList = memo(function VaultFileList({
  files,
  onOpenFile,
  onOpenFileMenu,
}: VaultFileListProps) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<FileTypeFilter>("all");

  // Tampilkan pencarian & filter otomatis saat jumlah berkas sudah banyak (>= 4) atau sedang aktif
  const showSearchAndFilter = files.length >= 4 || query.length > 0 || typeFilter !== "all";

  const filteredFiles = useMemo(() => {
    const norm = query.trim().toLowerCase();
    return files.filter((file) => {
      if (typeFilter === "photo" && file.category !== "photo") return false;
      if (typeFilter === "document" && file.category === "photo") return false;
      if (norm && !file.displayName.toLowerCase().includes(norm)) return false;
      return true;
    });
  }, [files, query, typeFilter]);

  return (
    <View style={styles.container}>
      {showSearchAndFilter && (
        <View style={styles.controlsBox}>
          <View style={styles.searchBar}>
            <CivicIcon name="search" size={16} color={THEME.colors.textTertiary} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Cari dokumen..."
              placeholderTextColor={THEME.colors.textTertiary}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery("")}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian"
              >
                <CivicIcon name="close" size={14} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.filterRow}>
            {(
              [
                { id: "all", label: "Semua" },
                { id: "photo", label: "Foto" },
                { id: "document", label: "Dokumen" },
              ] as { id: FileTypeFilter; label: string }[]
            ).map((chip) => {
              const active = typeFilter === chip.id;
              return (
                <TouchableOpacity
                  key={chip.id}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setTypeFilter(chip.id)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {filteredFiles.length === 0 ? (
        <View style={styles.emptyFilterCard}>
          <Text style={styles.emptyFilterText}>Tidak ada dokumen yang cocok.</Text>
        </View>
      ) : (
        <View style={styles.listSurface}>
          {filteredFiles.map((item, idx) => (
            <VaultFileItem
              key={item.id}
              item={item}
              onOpen={onOpenFile}
              onOpenMenu={onOpenFileMenu}
              isLast={idx === filteredFiles.length - 1}
            />
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  controlsBox: {
    marginBottom: THEME.spacing.md,
    gap: THEME.spacing.sm,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.md,
    minHeight: 42,
    gap: THEME.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: THEME.colors.textPrimary,
    paddingVertical: 8,
  },
  filterRow: {
    flexDirection: "row",
    gap: THEME.spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  filterChipActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
  },
  filterChipTextActive: {
    color: THEME.colors.primary,
    fontWeight: "600",
  },
  listSurface: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: "hidden",
  },
  emptyFilterCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingVertical: THEME.spacing.xl,
    alignItems: "center",
  },
  emptyFilterText: {
    fontSize: 13.5,
    color: THEME.colors.textSecondary,
  },
});
