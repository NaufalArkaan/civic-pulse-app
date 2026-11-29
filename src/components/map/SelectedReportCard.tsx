/**
 * Civic Pulse - Modul LBS
 * Component: SelectedReportCard (Modern Minimalist Floating Preview Card)
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Desain Mengacu pada Screenshot Referensi:
 * - Floating card elegan tepat di atas floating bottom navigation bar.
 * - Thumbnail foto proporsional di sisi kiri dengan placeholder jujur "Foto tidak tersedia" (tanpa dummy).
 * - Badges ringkas: Kategori, Tingkat Keparahan, dan Status Penanganan.
 * - Informasi waktu laporan dan jarak garis lurus Haversine yang akurat.
 * - Aksi ganda: "Pusatkan Peta" dan "Lihat Detail" (navigasi ke feed).
 * - Bebas dari emoji dekoratif dan memiliki animasi slide-up Reanimated yang halus.
 */

import React, { memo, useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
  useWindowDimensions,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  ReduceMotion,
} from "react-native-reanimated";
import { useRouter } from "expo-router";
import { SelectedReportCardProps } from "../../types/components";
import { CivicReportCategory, CivicReportSeverity, ReportStatus } from "../../types/report";
import { LAYOUT_CONSTRAINTS } from "../../constants/breakpoints";
import { getReportPhotoUri } from "../../utils/reportMedia";
import { CivicImage } from "../common/CivicImage";
import { PhotoWatermarkOverlay } from "../common/PhotoWatermarkOverlay";

const CATEGORY_NAMES: Record<CivicReportCategory, { label: string; bg: string; text: string; border: string }> = {
  "road-damage": { label: "Jalan Rusak", bg: "#EFF6FF", text: "#1D4ED8", border: "#BFDBFE" },
  flood: { label: "Banjir", bg: "#F0F9FF", text: "#0369A1", border: "#BAE6FD" },
  landslide: { label: "Tanah Longsor", bg: "#FFFBEB", text: "#B45309", border: "#FDE68A" },
  "street-light": { label: "Lampu PJU", bg: "#FEFCE8", text: "#A16207", border: "#FEF08A" },
};

const SEVERITY_CONFIG: Record<CivicReportSeverity, { label: string; color: string; bg: string }> = {
  high: { label: "Kritis", color: "#DC2626", bg: "#FEF2F2" },
  medium: { label: "Sedang", color: "#D97706", bg: "#FFFBEB" },
  low: { label: "Rendah", color: "#059669", bg: "#ECFDF5" },
};

const STATUS_LABELS: Record<ReportStatus, { label: string; color: string; bg: string }> = {
  submitted: { label: "Diajukan", color: "#D97706", bg: "#FEF3C7" },
  verified: { label: "Terverifikasi", color: "#2563EB", bg: "#EFF6FF" },
  in_progress: { label: "Diproses", color: "#7C3AED", bg: "#F5F3FF" },
  resolved: { label: "Selesai", color: "#059669", bg: "#ECFDF5" },
  rejected: { label: "Ditolak", color: "#DC2626", bg: "#FEF2F2" },
};

export const SelectedReportCard = memo(function SelectedReportCard({
  report,
  userLocation,
  distanceFormatted,
  onClose,
  onFocusReport,
  insets,
  hazardZone,
  onViewHazardZone,
}: SelectedReportCardProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState<boolean>(false);
  const photoUri = getReportPhotoUri(report);

  const categoryMeta = CATEGORY_NAMES[report.category] || {
    label: report.category,
    bg: "#F1F5F9",
    text: "#334155",
    border: "#E2E8F0",
  };
  const severityMeta = SEVERITY_CONFIG[report.severity] || {
    label: report.severity,
    color: "#475569",
    bg: "#F1F5F9",
  };
  const statusMeta = STATUS_LABELS[report.status] || STATUS_LABELS.submitted;

  const cardWidth = Math.min(width - 32, LAYOUT_CONSTRAINTS.maxCardWidth);
  const leftOffset = (width - cardWidth) / 2;

  // Letakkan floating card tepat di atas FloatingNavBar (64dp nav bar + insets bottom)
  const bottomPosition = Math.max(insets?.bottom ?? 0, 12) + 72;

  const formattedDate = new Date(report.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Reanimated slide-up entrance animation
  const translateY = useSharedValue(60);

  useEffect(() => {
    translateY.value = withSpring(0, {
      damping: 18,
      stiffness: 180,
      reduceMotion: ReduceMotion.System,
    });
  }, [translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const handleOpenDetail = () => {
    router.push({
      pathname: "/reports",
      params: { focusReportId: report.id },
    } as any);
  };

  return (
    <>
      <Animated.View
        style={[
          styles.cardContainer,
          {
            width: cardWidth,
            left: leftOffset,
            bottom: bottomPosition,
          },
          animatedStyle,
        ]}
        accessibilityRole="summary"
        accessibilityLabel={`Laporan: ${report.title}. Kategori ${categoryMeta.label}, Jarak: ${distanceFormatted}`}
      >
        {/* 1. Header Row: Badges & Close Button */}
        <View style={styles.headerRow}>
          <View style={styles.badgeRow}>
            {/* Category Pill */}
            <View
              style={[
                styles.categoryBadge,
                { backgroundColor: categoryMeta.bg, borderColor: categoryMeta.border },
              ]}
            >
              <Text style={[styles.categoryLabel, { color: categoryMeta.text }]}>
                {categoryMeta.label}
              </Text>
            </View>

            {/* Severity Pill */}
            <View style={[styles.severityBadge, { backgroundColor: severityMeta.bg }]}>
              <View style={[styles.severityDot, { backgroundColor: severityMeta.color }]} />
              <Text style={[styles.severityText, { color: severityMeta.color }]}>
                {severityMeta.label}
              </Text>
            </View>

            {/* Status Pill */}
            <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
              <Text style={[styles.statusText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>

            {/* Geofence Radius Pill */}
            {hazardZone && onViewHazardZone && (
              <TouchableOpacity
                style={styles.geofencePill}
                onPress={() => onViewHazardZone(hazardZone)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Lihat protokol zona bahaya geofencing radius ${hazardZone.radiusMeters} meter`}
              >
                <Text style={styles.geofencePillIcon}>🛡️</Text>
                <Text style={styles.geofencePillText}>{hazardZone.radiusMeters}m</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Tutup kartu rincian laporan"
          >
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* 2. Content Row: Thumbnail di kiri, Rincian di kanan */}
        <View style={styles.contentRow}>
          {/* Thumbnail Foto */}
          <TouchableOpacity
            style={styles.thumbContainer}
            onPress={() => {
              if (photoUri) setIsPhotoModalVisible(true);
            }}
            disabled={!photoUri}
            activeOpacity={0.8}
            accessibilityRole={photoUri ? "imagebutton" : "none"}
            accessibilityLabel={photoUri ? "Perbesar foto laporan" : "Foto tidak tersedia"}
          >
            {photoUri ? (
              <CivicImage
                uri={photoUri}
                fallbackUri={null}
                category={report.category}
                style={styles.thumbImage}
                label={report.title}
                compact
              />
            ) : (
              <View style={styles.noPhotoBox}>
                <Text style={styles.noPhotoText}>Foto tidak tersedia</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Info Utama */}
          <View style={styles.infoCol}>
            <Text style={styles.titleText} numberOfLines={2}>
              {report.title}
            </Text>

            <View style={styles.metricsRow}>
              <Text style={styles.dateText}>{formattedDate}</Text>
              <Text style={styles.bulletSeparator}>•</Text>
              <Text style={styles.distanceText}>{distanceFormatted}</Text>
            </View>

            <Text style={styles.descSnippet} numberOfLines={1}>
              {report.description}
            </Text>
          </View>
        </View>

        {/* 3. Footer Action Buttons */}
        <View style={styles.footerRow}>
          {onFocusReport && (
            <TouchableOpacity
              style={styles.recenterActionBtn}
              onPress={() => onFocusReport(report)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Pusatkan peta ke lokasi laporan"
            >
              <Text style={styles.recenterActionBtnText}>Pusatkan di Peta</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.detailActionBtn}
            onPress={handleOpenDetail}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Buka detail laporan di feed"
          >
            <Text style={styles.detailActionBtnText}>Lihat di Feed</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* Modal Pratinjau Foto Penuh */}
      {photoUri && (
        <Modal
          visible={isPhotoModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsPhotoModalVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleCol}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {report.title}
                </Text>
                <Text style={styles.modalSub}>{categoryMeta.label} • {distanceFormatted}</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsPhotoModalVisible(false)}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalImageContainer}>
              <CivicImage
                uri={photoUri}
                fallbackUri={null}
                category={report.category}
                style={styles.modalFullImage}
                contentFit="contain"
                label={report.title}
              />
              <PhotoWatermarkOverlay
                coordinate={report.coordinate}
                timestamp={report.createdAt}
                locationName="Kota Malang, Jawa Timur"
              />
            </View>
          </View>
        </Modal>
      )}
    </>
  );
});

const styles = StyleSheet.create({
  cardContainer: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    padding: 14,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    flex: 1,
    paddingRight: 8,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  severityBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  severityText: {
    fontSize: 11,
    fontWeight: "600",
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  geofencePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    gap: 3,
  },
  geofencePillIcon: {
    fontSize: 10,
  },
  geofencePillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#DC2626",
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "700",
  },
  contentRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  thumbContainer: {
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  noPhotoBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    backgroundColor: "#F8FAFC",
  },
  noPhotoText: {
    fontSize: 9.5,
    color: "#94A3B8",
    textAlign: "center",
    fontWeight: "500",
  },
  infoCol: {
    flex: 1,
    gap: 3,
  },
  titleText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 18,
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dateText: {
    fontSize: 11,
    color: "#64748B",
  },
  bulletSeparator: {
    fontSize: 11,
    color: "#94A3B8",
  },
  distanceText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2563EB",
  },
  descSnippet: {
    fontSize: 11.5,
    color: "#475569",
    marginTop: 1,
  },
  footerRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    paddingTop: 2,
  },
  recenterActionBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  recenterActionBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  detailActionBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  detailActionBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    justifyContent: "center",
    padding: 16,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitleCol: {
    flex: 1,
    paddingRight: 10,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  modalSub: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCloseBtnText: {
    fontSize: 14,
    color: "#FFFFFF",
    fontWeight: "700",
  },
  modalImageContainer: {
    width: "100%",
    height: 360,
    borderRadius: 14,
    overflow: "hidden",
  },
  modalFullImage: {
    width: "100%",
    height: "100%",
  },
});
