/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultFileList (Daftar Dokumen Minimalis & Ergonomis)
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 */

import React, { memo, useCallback } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  FlatList,
  ListRenderItem,
} from "react-native";
import { VaultFile } from "../../types/vault";
import { VaultFileItem } from "./VaultFileItem";

interface VaultFileListProps {
  files: VaultFile[];
  onOpenFile: (file: VaultFile) => void;
  onDeleteFile: (id: string) => void;
  onAddFile: () => void;
  isImporting?: boolean;
}

export const VaultFileList = memo(function VaultFileList({
  files,
  onOpenFile,
  onDeleteFile,
  onAddFile,
  isImporting = false,
}: VaultFileListProps) {
  const renderItem: ListRenderItem<VaultFile> = useCallback(
    ({ item }) => (
      <VaultFileItem
        item={item}
        onOpen={onOpenFile}
        onDelete={onDeleteFile}
      />
    ),
    [onOpenFile, onDeleteFile]
  );

  const keyExtractor = useCallback((item: VaultFile) => item.id, []);

  return (
    <View style={styles.container}>
      {/* Header Baris Tunggal dengan Tombol Tambah Berkas Utama */}
      <View style={styles.headerRow}>
        <View style={styles.titleBox}>
          <Text style={styles.sectionTitle}>Daftar Berkas</Text>
          <Text style={styles.fileCount}>{files.length} berkas tersimpan</Text>
        </View>

        <TouchableOpacity
          style={[styles.addFileBtn, isImporting && styles.btnDisabled]}
          onPress={onAddFile}
          disabled={isImporting}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Tambah berkas baru"
        >
          <Text style={styles.addFileBtnText}>
            {isImporting ? "Memproses..." : "+ Tambah Berkas"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Daftar Berkas */}
      <FlatList
        data={files}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        scrollEnabled={false}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginTop: 10,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  titleBox: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  fileCount: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 1,
  },
  addFileBtn: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  addFileBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700",
  },
  listContent: {
    paddingBottom: 8,
  },
});
