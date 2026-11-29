/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultEmptyState (Tampilan Kosong Dokumen Minimalis)
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface VaultEmptyStateProps {
  onAddFile: () => void;
  isImporting?: boolean;
}

export const VaultEmptyState = memo(function VaultEmptyState({
  onAddFile,
  isImporting = false,
}: VaultEmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <View style={styles.folderIcon}>
          <View style={styles.folderTab} />
          <View style={styles.folderBody} />
        </View>
      </View>

      <Text style={styles.title}>Belum Ada Dokumen</Text>
      <Text style={styles.description}>
        Simpan foto dan berkas dokumen bukti lapangan untuk dilampirkan pada laporan insiden atau keperluan verifikasi.
      </Text>

      <TouchableOpacity
        style={[styles.primaryButton, isImporting && styles.disabledButton]}
        onPress={onAddFile}
        disabled={isImporting}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Tambah berkas bukti baru"
      >
        <Text style={styles.primaryButtonText}>
          {isImporting ? "Memproses..." : "+ Tambah Berkas"}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    marginTop: 10,
    marginHorizontal: 16,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  folderIcon: {
    width: 28,
    height: 22,
    position: "relative",
  },
  folderTab: {
    width: 12,
    height: 5,
    backgroundColor: "#2563EB",
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  folderBody: {
    width: 28,
    height: 18,
    backgroundColor: "#3B82F6",
    borderRadius: 3,
    marginTop: -1,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },
  description: {
    fontSize: 12.5,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 18,
    maxWidth: 280,
  },
  primaryButton: {
    backgroundColor: "#2563EB",
    paddingVertical: 11,
    paddingHorizontal: 22,
    borderRadius: 20,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
