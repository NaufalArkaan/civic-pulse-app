/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultFileItem (Kartu Item Berkas Minimalis)
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 */

import React, { memo } from "react";
import { StyleSheet, Text, View, Alert, TouchableOpacity } from "react-native";
import { VaultFile } from "../../types/vault";
import { CivicImage } from "../common/CivicImage";

interface VaultFileItemProps {
  item: VaultFile;
  onOpen: (file: VaultFile) => void;
  onDelete: (id: string) => void;
}

export const VaultFileItem = memo(
  function VaultFileItem({ item, onOpen, onDelete }: VaultFileItemProps) {
    const formattedSize = item.sizeBytes
      ? item.sizeBytes < 1024 * 1024
        ? `${(item.sizeBytes / 1024).toFixed(1)} KB`
        : `${(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : "-";

    const formattedDate = new Date(item.createdAt).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    function handleDeletePress() {
      Alert.alert(
        "Hapus Berkas",
        `Apakah Anda yakin ingin menghapus "${item.displayName}" dari dokumen tersimpan? Tindakan ini tidak dapat dibatalkan.`,
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Hapus",
            style: "destructive",
            onPress: () => onDelete(item.id),
          },
        ]
      );
    }

    const a11yLabel = `Berkas ${item.displayName}, kategori ${
      item.category === "photo" ? "Foto" : "Dokumen"
    }, ukuran ${formattedSize}, tanggal ${formattedDate}`;

    return (
      <View style={styles.container} accessibilityLabel={a11yLabel}>
        {/* Thumbnail / Document Icon Box */}
        <TouchableOpacity
          style={styles.contentArea}
          onPress={() => onOpen(item)}
          activeOpacity={0.7}
        >
          <View style={styles.thumbnailBox}>
            {item.category === "photo" && !item.isMissing ? (
              <CivicImage
                uri={item.localUri}
                fallbackUri={null}
                compact
                style={styles.thumbnailImage}
                accessibilityLabel={`Thumbnail ${item.displayName}`}
              />
            ) : (
              <View style={styles.docIconBox}>
                <Text style={styles.docIconText}>
                  {item.category === "photo" ? "IMG" : "DOC"}
                </Text>
              </View>
            )}
          </View>

          {/* Info Text */}
          <View style={styles.infoBox}>
            <Text style={styles.fileName} numberOfLines={1}>
              {item.displayName}
            </Text>
            <Text style={styles.metaText} numberOfLines={1}>
              {formattedSize} • {formattedDate}
            </Text>
            <View style={styles.statusPill}>
              <View style={styles.statusDot} />
              <Text style={styles.statusPillText}>Tersimpan Aman</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Action Buttons: Lihat & Hapus */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.viewBtn}
            onPress={() => onOpen(item)}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={styles.viewBtnText}>Lihat</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDeletePress}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={styles.deleteBtnText}>Hapus</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.item.id === nextProps.item.id &&
      prevProps.item.displayName === nextProps.item.displayName &&
      prevProps.item.sizeBytes === nextProps.item.sizeBytes &&
      prevProps.item.isMissing === nextProps.item.isMissing &&
      prevProps.item.localUri === nextProps.item.localUri
    );
  }
);

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  contentArea: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 10,
  },
  thumbnailBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnailImage: {
    width: 48,
    height: 48,
  },
  docIconBox: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EFF6FF",
  },
  docIconText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#2563EB",
  },
  infoBox: {
    flex: 1,
    marginLeft: 12,
  },
  fileName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  metaText: {
    fontSize: 11.5,
    color: "#64748B",
    marginTop: 2,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#059669",
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#059669",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  viewBtn: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  deleteBtn: {
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  deleteBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#DC2626",
  },
});
