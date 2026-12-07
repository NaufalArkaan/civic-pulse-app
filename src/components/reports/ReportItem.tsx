/**
 * Civic Pulse - Compact Minimalist Report Card
 * Component: ReportItem
 *
 * Desain Modern Minimalist Civic Tech:
 * - Kartu ringkas dengan permukaan flat #FFFFFF, border 1px #E2E8F0, bebas shadow berat.
 * - Hirarki visual jelas: Judul paling menonjol, diikuti status/urgensi, kategori,
 *   cuplikan 2 baris, dan thumbnail konsisten 76x76 di sisi kanan (bukan foto full-width besar).
 * - Bebas emoji antarmuka; seluruh ikon memakai CivicIcon seragam.
 * - React.memo comparator ketat untuk menjaga 60 FPS (<16ms frame time).
 */

import React, { memo, useCallback } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { CivicReportCategory, Report, ReportStatus } from "../../types/report";
import {
  getReportPhotoUri,
  isReportDocumentMedia,
  getReportMediaFilename,
} from "../../utils/reportMedia";
import { THEME } from "../../constants/theme";
import { CivicImage } from "../common/CivicImage";
import { CivicIcon } from "../common/CivicIcon";

type ReportItemProps = {
  report: Report;
  onUpdateStatus?: (id: string, newStatus: ReportStatus) => void;
  onPressItem?: (report: Report) => void;
};

const CATEGORY_NAMES: Record<CivicReportCategory, string> = {
  "road-damage": "Jalan Rusak",
  flood: "Banjir",
  landslide: "Longsor",
  "street-light": "Lampu PJU",
};

const STATUS_LABELS: Record<
  ReportStatus,
  { label: string; color: string; bg: string }
> = {
  submitted: { label: "Diajukan", color: "#B45309", bg: "#FEF3C7" },
  verified: { label: "Terverifikasi", color: "#1D4ED8", bg: "#EFF6FF" },
  in_progress: { label: "Diproses", color: "#6D28D9", bg: "#F5F3FF" },
  resolved: { label: "Selesai", color: "#047857", bg: "#ECFDF5" },
  rejected: { label: "Ditolak", color: "#B91C1C", bg: "#FEF2F2" },
};

const SEVERITY_INFO: Record<string, { label: string; color: string }> = {
  high: { label: "Kritis", color: "#DC2626" },
  medium: { label: "Sedang", color: "#D97706" },
  low: { label: "Rendah", color: "#059669" },
};

export const ReportItem = memo(
  function ReportItem({
    report,
    onUpdateStatus,
    onPressItem,
  }: ReportItemProps) {
    const categoryName = CATEGORY_NAMES[report.category] || report.category;
    const statusInfo = STATUS_LABELS[report.status] || STATUS_LABELS.submitted;
    const severity = SEVERITY_INFO[report.severity] || SEVERITY_INFO.medium;
    const photoUri = getReportPhotoUri(report);
    const isDocument = isReportDocumentMedia(report);
    const docFilename = getReportMediaFilename(report);

    const formattedDate = new Date(report.createdAt).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    const isRecentlyCreated =
      Date.now() - new Date(report.createdAt).getTime() < 3 * 60 * 1000;

    const a11yLabel = `Laporan ${categoryName}: ${report.title}. Status: ${statusInfo.label}. Urgensi: ${severity.label}.`;

    const scale = useSharedValue(1);

    const handlePressIn = useCallback(() => {
      scale.value = withSpring(0.988, {
        damping: 18,
        stiffness: 260,
        reduceMotion: ReduceMotion.System,
      });
    }, [scale]);

    const handlePressOut = useCallback(() => {
      scale.value = withSpring(1, {
        damping: 18,
        stiffness: 260,
        reduceMotion: ReduceMotion.System,
      });
    }, [scale]);

    const animatedCardStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    return (
      <Animated.View style={animatedCardStyle}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => onPressItem?.(report)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={0.86}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
        >
          {/* 1. Main Row: Info di Kiri + Thumbnail Ringkas Konsisten di Kanan */}
          <View style={styles.mainRow}>
            <View style={styles.infoCol}>
              {/* Compact Badges Row */}
              <View style={styles.badgeRow}>
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryText}>{categoryName}</Text>
                </View>

                <View style={[styles.statusPill, { backgroundColor: statusInfo.bg }]}>
                  <Text style={[styles.statusText, { color: statusInfo.color }]}>
                    {statusInfo.label}
                  </Text>
                </View>

                <View style={styles.severityInline}>
                  <View style={[styles.severityDot, { backgroundColor: severity.color }]} />
                  <Text style={[styles.severityText, { color: severity.color }]}>
                    {severity.label}
                  </Text>
                </View>

                {isRecentlyCreated && (
                  <View style={styles.liveBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveText}>Baru</Text>
                  </View>
                )}
              </View>

              {/* Title (Elemen paling menonjol) */}
              <Text style={styles.title} numberOfLines={2}>
                {report.title}
              </Text>

              {/* Description Snippet (Maks 2 baris) */}
              {report.description ? (
                <Text style={styles.description} numberOfLines={2}>
                  {report.description}
                </Text>
              ) : null}
            </View>

            {/* Right Consistent Compact Media Thumbnail (76x76) */}
            <View style={styles.thumbBox}>
              {isDocument ? (
                <View style={styles.docThumb} accessibilityLabel={`Lampiran dokumen ${docFilename || "PDF"}`}>
                  <CivicIcon name="file" size={22} color={THEME.colors.primary} strokeWidth={1.75} />
                  <Text style={styles.docThumbLabel} numberOfLines={1}>
                    PDF
                  </Text>
                </View>
              ) : (
                <CivicImage
                  uri={photoUri}
                  category={report.category}
                  style={styles.thumbPhoto}
                  contentFit="cover"
                  label={report.title}
                  compact
                  accessibilityLabel={`Foto bukti laporan ${report.title}`}
                />
              )}
            </View>
          </View>

          {/* 2. Compact Footer Row: Waktu & Aksi Ringkas */}
          <View style={styles.footerRow}>
            <View style={styles.metaLeft}>
              <CivicIcon name="clock" size={12} color={THEME.colors.textMuted} strokeWidth={1.75} />
              <Text style={styles.timestampText}>{formattedDate}</Text>
            </View>

            <View style={styles.actionGroup}>
              {onUpdateStatus && report.status === "submitted" ? (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={() => onUpdateStatus(report.id, "verified")}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Verifikasi laporan ini"
                >
                  <CivicIcon name="check" size={11} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.actionBtnText}>Verifikasi</Text>
                </TouchableOpacity>
              ) : onUpdateStatus && report.status === "verified" ? (
                <TouchableOpacity
                  style={styles.progressBtn}
                  onPress={() => onUpdateStatus(report.id, "in_progress")}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Tandai laporan sedang diproses"
                >
                  <Text style={styles.actionBtnText}>Proses</Text>
                </TouchableOpacity>
              ) : onUpdateStatus && report.status === "in_progress" ? (
                <TouchableOpacity
                  style={styles.resolveBtn}
                  onPress={() => onUpdateStatus(report.id, "resolved")}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Tandai laporan telah selesai"
                >
                  <CivicIcon name="check" size={11} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={styles.actionBtnText}>Selesai</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.detailCue}>
                  <Text style={styles.detailCueText}>Lihat Detail</Text>
                  <CivicIcon
                    name="chevron-right"
                    size={12}
                    color={THEME.colors.primary}
                    strokeWidth={2}
                  />
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.report.id === nextProps.report.id &&
      prevProps.report.status === nextProps.report.status &&
      prevProps.report.severity === nextProps.report.severity &&
      prevProps.report.category === nextProps.report.category &&
      prevProps.report.isSimulation === nextProps.report.isSimulation &&
      prevProps.report.mediaPath === nextProps.report.mediaPath &&
      prevProps.report.title === nextProps.report.title &&
      prevProps.report.description === nextProps.report.description &&
      prevProps.report.updatedAt === nextProps.report.updatedAt &&
      prevProps.onUpdateStatus === nextProps.onUpdateStatus &&
      prevProps.onPressItem === nextProps.onPressItem
    );
  }
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  mainRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    marginBottom: 2,
  },
  categoryPill: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  categoryText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#334155",
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  severityInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3.5,
    paddingHorizontal: 2,
  },
  severityDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  severityText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#10B981",
  },
  liveText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#047857",
  },
  title: {
    fontSize: 14.5,
    fontWeight: "700",
    color: THEME.colors.textPrimary,
    lineHeight: 20,
    letterSpacing: -0.15,
  },
  description: {
    fontSize: 12.5,
    color: THEME.colors.textSecondary,
    lineHeight: 17.5,
  },
  thumbBox: {
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  thumbPhoto: {
    width: "100%",
    height: "100%",
  },
  docThumb: {
    flex: 1,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  docThumbLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: THEME.colors.primary,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.divider,
  },
  metaLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  timestampText: {
    fontSize: 11.5,
    color: THEME.colors.textMuted,
    fontWeight: "500",
  },
  actionGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  verifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  progressBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#6D28D9",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  resolveBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#059669",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "600",
  },
  detailCue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  detailCueText: {
    fontSize: 12,
    fontWeight: "600",
    color: THEME.colors.primary,
  },
});
