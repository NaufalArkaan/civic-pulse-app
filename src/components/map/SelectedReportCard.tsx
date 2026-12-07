/**
 * Civic Pulse - Modul LBS
 * Component: SelectedReportCard (Modern Minimalist Incident Bottom Sheet)
 *
 * Desain Modern Minimalist Civic Tech:
 * - Bottom sheet ringkas bersudut atas membulat tepat di atas FloatingNavBar.
 * - Drag handle di bagian atas untuk memperluas/meringkas deskripsi & koordinat.
 * - Badges ringkas (Kategori, Status, Urgensi, Radius Zona) dengan CivicIcon bebas emoji.
 * - Aksi utama jelas: "Lihat Detail", "Lapor Serupa", dan ikon pusatkan peta.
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
import { THEME } from "../../constants/theme";
import { getReportPhotoUri } from "../../utils/reportMedia";
import { CivicImage } from "../common/CivicImage";
import { CivicIcon } from "../common/CivicIcon";
import { PhotoWatermarkOverlay } from "../common/PhotoWatermarkOverlay";

const CATEGORY_NAMES: Record<CivicReportCategory, { label: string; bg: string; text: string }> = {
  "road-damage": { label: "Jalan Rusak", bg: "#EFF6FF", text: "#1D4ED8" },
  flood: { label: "Banjir", bg: "#F0F9FF", text: "#0369A1" },
  landslide: { label: "Longsor", bg: "#FFFBEB", text: "#B45309" },
  "street-light": { label: "Lampu PJU", bg: "#FEFCE8", text: "#A16207" },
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
  distanceFormatted,
  onClose,
  onFocusReport,
  onReportSimilar,
  insets,
  hazardZone,
  onViewHazardZone,
}: SelectedReportCardProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const photoUri = getReportPhotoUri(report);

  const categoryMeta = CATEGORY_NAMES[report.category] || {
    label: report.category,
    bg: "#F1F5F9",
    text: "#334155",
  };
  const severityMeta = SEVERITY_CONFIG[report.severity] || {
    label: report.severity,
    color: "#475569",
    bg: "#F1F5F9",
  };
  const statusMeta = STATUS_LABELS[report.status] || STATUS_LABELS.submitted;

  const sheetWidth = Math.min(width - 24, LAYOUT_CONSTRAINTS.maxCardWidth);
  const leftOffset = (width - sheetWidth) / 2;
  const bottomPosition = Math.max(insets?.bottom ?? 0, 10) + 74;

  const formattedDate = new Date(report.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  const translateY = useSharedValue(64);

  useEffect(() => {
    translateY.value = withSpring(0, {
      damping: 20,
      stiffness: 200,
      reduceMotion: ReduceMotion.System,
    });
  }, [translateY, report.id]);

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
          styles.sheetContainer,
          {
            width: sheetWidth,
            left: leftOffset,
            bottom: bottomPosition,
          },
          animatedStyle,
        ]}
        accessibilityRole="summary"
        accessibilityLabel={`Laporan: ${report.title}. Kategori ${categoryMeta.label}, Jarak: ${distanceFormatted}`}
      >
        {/* 1. Handle Bar (Ketuk untuk perluas/ringkas detail) */}
        <TouchableOpacity
          style={styles.handleRow}
          onPress={() => setIsExpanded((prev) => !prev)}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 24, right: 24 }}
          accessibilityRole="button"
          accessibilityLabel={isExpanded ? "Ringkas detail laporan" : "Perluas detail laporan"}
        >
          <View style={styles.handlePill} />
        </TouchableOpacity>

        {/* 2. Header Row: Badges & Close */}
        <View style={styles.headerRow}>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: categoryMeta.bg }]}>
              <Text style={[styles.badgeText, { color: categoryMeta.text }]}>
                {categoryMeta.label}
              </Text>
            </View>

            <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
              <Text style={[styles.badgeText, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
            </View>

            <View style={[styles.badge, styles.severityBadge, { backgroundColor: severityMeta.bg }]}>
              <View style={[styles.severityDot, { backgroundColor: severityMeta.color }]} />
              <Text style={[styles.badgeText, { color: severityMeta.color }]}>
                {severityMeta.label}
              </Text>
            </View>

            {hazardZone && onViewHazardZone && (
              <TouchableOpacity
                style={styles.geofencePill}
                onPress={() => onViewHazardZone(hazardZone)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`Zona bahaya radius ${hazardZone.radiusMeters} meter`}
              >
                <CivicIcon name="shield" size={11} color="#DC2626" strokeWidth={1.9} />
                <Text style={styles.geofencePillText}>{hazardZone.radiusMeters}m</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Tutup panel rincian laporan"
          >
            <CivicIcon name="close" size={13} color={THEME.colors.textSecondary} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        {/* 3. Main Content: Thumbnail + Title & Location */}
        <View style={styles.contentRow}>
          <TouchableOpacity
            style={styles.thumbContainer}
            onPress={() => {
              if (photoUri) setIsPhotoModalVisible(true);
            }}
            disabled={!photoUri}
            activeOpacity={0.82}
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
                <CivicIcon name="image" size={18} color={THEME.colors.textMuted} strokeWidth={1.6} />
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.infoCol}>
            <Text style={styles.titleText} numberOfLines={2}>
              {report.title}
            </Text>

            <View style={styles.metricsRow}>
              <CivicIcon name="map-pin" size={11} color={THEME.colors.primary} strokeWidth={1.9} />
              <Text style={styles.distanceText}>{distanceFormatted}</Text>
              <Text style={styles.bulletSeparator}>•</Text>
              <Text style={styles.dateText} numberOfLines={1}>
                {formattedDate}
              </Text>
            </View>

            <Text style={styles.descSnippet} numberOfLines={isExpanded ? 5 : 1}>
              {report.description}
            </Text>
          </View>
        </View>

        {/* 4. Expanded Coordinate Metadata */}
        {isExpanded && (
          <View style={styles.expandedMetaRow}>
            <Text style={styles.expandedMetaText}>
              Koordinat: {report.coordinate.latitude.toFixed(4)}, {report.coordinate.longitude.toFixed(4)}
            </Text>
            {hazardZone && onViewHazardZone && (
              <TouchableOpacity
                onPress={() => onViewHazardZone(hazardZone)}
                activeOpacity={0.75}
              >
                <Text style={styles.expandedLinkText}>Protokol Mitigasi</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* 5. Footer Action Bar */}
        <View style={styles.footerRow}>
          {onFocusReport && (
            <TouchableOpacity
              style={styles.focusIconBtn}
              onPress={() => onFocusReport(report)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Pusatkan peta ke lokasi laporan"
            >
              <CivicIcon name="locate" size={16} color={THEME.colors.textPrimary} strokeWidth={1.8} />
            </TouchableOpacity>
          )}

          {onReportSimilar && (
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => onReportSimilar(report)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Laporkan kondisi serupa di sekitar lokasi ini"
            >
              <Text style={styles.secondaryActionText} numberOfLines={1}>
                Lapor Serupa
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={handleOpenDetail}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Lihat detail lengkap laporan"
          >
            <Text style={styles.primaryActionText}>Lihat Detail</Text>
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
                <Text style={styles.modalSub}>
                  {categoryMeta.label} • {distanceFormatted}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsPhotoModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup pratinjau foto"
              >
                <CivicIcon name="close" size={16} color="#FFFFFF" strokeWidth={2} />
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
  sheetContainer: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 6,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 10,
    zIndex: 997,
  },
  handleRow: {
    alignItems: "center",
    paddingVertical: 2,
  },
  handlePill: {
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
    flex: 1,
    paddingRight: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  severityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  severityDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  geofencePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 8,
    gap: 3,
  },
  geofencePillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#DC2626",
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  contentRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  thumbContainer: {
    width: 68,
    height: 68,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  noPhotoBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  infoCol: {
    flex: 1,
    gap: 3,
  },
  titleText: {
    fontSize: 14,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
    lineHeight: 19,
    letterSpacing: -0.15,
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dateText: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    flexShrink: 1,
  },
  bulletSeparator: {
    fontSize: 11,
    color: THEME.colors.textMuted,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: "600",
    color: THEME.colors.primary,
  },
  descSnippet: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    lineHeight: 16.5,
    marginTop: 1,
  },
  expandedMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: THEME.colors.divider,
  },
  expandedMetaText: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    fontWeight: "500",
  },
  expandedLinkText: {
    fontSize: 11,
    color: THEME.colors.primary,
    fontWeight: "600",
  },
  footerRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  focusIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryActionBtn: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  secondaryActionText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  primaryActionBtn: {
    flex: 1.15,
    height: 38,
    borderRadius: 11,
    backgroundColor: THEME.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  primaryActionText: {
    fontSize: 12.5,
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
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    alignItems: "center",
    justifyContent: "center",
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
