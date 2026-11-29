/**
 * Civic Pulse - Modul LBS
 * Component: ReportMarker
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Desain Bersih, Konsisten & Mudah Dikenali:
 * - Menampilkan ikon visual kategori yang jelas (Jalan Rusak, Banjir, Longsor, Lampu PJU).
 * - Perbedaan warna kontras berdasarkan kategori laporan.
 * - Indikator dot tingkat keparahan insiden di sudut kanan atas marker.
 * - Efek visual elegan saat marker dipilih (halo seleksi & pembesaran proporsional).
 * - Menggunakan `React.memo` dengan comparator ketat untuk mempertahankan performa 60 FPS di Android.
 */

import React, { memo, useEffect, useState, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { Marker } from "react-native-maps";
import { ReportMarkerProps } from "../../types/components";
import { CivicReportCategory, CivicReportSeverity } from "../../types/report";

const CATEGORY_COLORS: Record<CivicReportCategory, { primary: string; bg: string }> = {
  "road-damage": { primary: "#EA580C", bg: "#FFF7ED" }, // Oranye Pekerjaan Jalan
  flood: { primary: "#0284C7", bg: "#F0F9FF" },         // Biru Laut Banjir
  landslide: { primary: "#B45309", bg: "#FEF3C7" },     // Cokelat Longsor
  "street-light": { primary: "#CA8A04", bg: "#FEFCE8" }, // Emas Lampu PJU
};

const SEVERITY_COLORS: Record<CivicReportSeverity, string> = {
  high: "#DC2626", // Merah Kritis
  medium: "#F59E0B", // Oranye Sedang
  low: "#10B981", // Hijau Rendah
};

const CATEGORY_NAMES: Record<CivicReportCategory, string> = {
  "road-damage": "Kerusakan Jalan",
  flood: "Banjir / Genangan",
  landslide: "Tanah Longsor",
  "street-light": "Lampu Jalan Padam",
};

const SEVERITY_NAMES: Record<CivicReportSeverity, string> = {
  high: "Kritis",
  medium: "Sedang",
  low: "Rendah",
};

/**
 * Pure Vector Category Icons (100% Cross-Platform, Ringan & Tajam di Semua Layar)
 */

function RoadDamageIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.box}>
      <View style={[iconStyles.roadTrack, { borderColor: color }]}>
        <View style={[iconStyles.roadDash, { backgroundColor: color }]} />
        <View style={[iconStyles.roadDash, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

function FloodIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.box}>
      {/* 2 Gelombang Air Bertumpuk */}
      <View style={[iconStyles.waveArcTop, { borderColor: color }]} />
      <View style={[iconStyles.waveArcBottom, { borderColor: color }]} />
    </View>
  );
}

function LandslideIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.box}>
      {/* Lereng Gunung */}
      <View style={[iconStyles.mountainSlope, { borderBottomColor: color }]} />
      {/* Runtuhan Batu */}
      <View style={[iconStyles.rockDot, { backgroundColor: color, top: 2.5, right: 2 }]} />
      <View style={[iconStyles.rockDot, { backgroundColor: color, top: 6, right: 3.5, width: 2.2, height: 2.2 }]} />
    </View>
  );
}

function StreetLightIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.box}>
      {/* Bola Lampu */}
      <View style={[iconStyles.bulbHead, { borderColor: color }]} />
      {/* Tiang / Dudukan Lampu */}
      <View style={[iconStyles.bulbBase, { backgroundColor: color }]} />
    </View>
  );
}

function renderCategoryIcon(category: CivicReportCategory, color: string) {
  switch (category) {
    case "road-damage":
      return <RoadDamageIcon color={color} />;
    case "flood":
      return <FloodIcon color={color} />;
    case "landslide":
      return <LandslideIcon color={color} />;
    case "street-light":
      return <StreetLightIcon color={color} />;
    default:
      return <RoadDamageIcon color={color} />;
  }
}

export const ReportMarker = memo(
  function ReportMarker({ report, isSelected, onPress }: ReportMarkerProps) {
    const catStyle = CATEGORY_COLORS[report.category] || { primary: "#4B5563", bg: "#F3F4F6" };
    const categoryName = CATEGORY_NAMES[report.category] || report.category;
    const severityName = SEVERITY_NAMES[report.severity] || report.severity;
    const severityColor = SEVERITY_COLORS[report.severity] || "#4B5563";

    const [tracksViewChanges, setTracksViewChanges] = useState<boolean>(true);
    const prevSelectedRef = useRef<boolean>(isSelected);

    useEffect(() => {
      if (prevSelectedRef.current !== isSelected) {
        prevSelectedRef.current = isSelected;
        setTracksViewChanges(true);
      }
    }, [isSelected]);

    useEffect(() => {
      if (tracksViewChanges) {
        const timer = setTimeout(() => {
          setTracksViewChanges(false);
        }, 150);
        return () => clearTimeout(timer);
      }
    }, [tracksViewChanges]);

    const a11yLabel = `Laporan: ${report.title}. Kategori ${categoryName}, Tingkat keparahan ${severityName}.${
      isSelected ? " Saat ini sedang dipilih." : ""
    }`;

    return (
      <Marker
        key={report.id}
        coordinate={report.coordinate}
        onPress={(e) => {
          e.stopPropagation();
          onPress(report);
        }}
        zIndex={isSelected ? 999 : 10}
        tracksViewChanges={tracksViewChanges}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityHint="Ketuk untuk melihat detail laporan dan jarak garis lurus"
      >
        <View style={styles.touchTarget}>
          {/* Active selection pulse halo */}
          {isSelected && (
            <View
              style={[
                styles.selectionHalo,
                { borderColor: catStyle.primary, backgroundColor: catStyle.primary + "25" },
              ]}
            />
          )}

          {/* Main Pin Container */}
          <View style={styles.pinWrapper}>
            <View
              style={[
                styles.markerPin,
                { borderColor: catStyle.primary },
                isSelected && styles.markerPinSelected,
              ]}
            >
              <View style={[styles.innerBadge, { backgroundColor: catStyle.primary }]}>
                {renderCategoryIcon(report.category, "#FFFFFF")}
              </View>
            </View>

            {/* Needle pointer */}
            <View
              style={[
                styles.pinNeedle,
                { borderTopColor: isSelected ? "#0F172A" : catStyle.primary },
              ]}
            />
          </View>

          {/* Severity Dot Indicator */}
          <View style={[styles.severityDot, { backgroundColor: severityColor }]} />
        </View>
      </Marker>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.isSelected === nextProps.isSelected &&
      prevProps.report.id === nextProps.report.id &&
      prevProps.report.severity === nextProps.report.severity &&
      prevProps.report.category === nextProps.report.category &&
      prevProps.report.mediaPath === nextProps.report.mediaPath &&
      prevProps.report.updatedAt === nextProps.report.updatedAt &&
      prevProps.report.coordinate.latitude === nextProps.report.coordinate.latitude &&
      prevProps.report.coordinate.longitude === nextProps.report.coordinate.longitude
    );
  }
);

const iconStyles = StyleSheet.create({
  box: {
    width: 14,
    height: 14,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  roadTrack: {
    width: 11,
    height: 12,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 1.2,
  },
  roadDash: {
    width: 1.4,
    height: 3,
    borderRadius: 0.7,
  },
  waveArcTop: {
    position: "absolute",
    top: 1.5,
    width: 12,
    height: 5,
    borderBottomWidth: 1.8,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  waveArcBottom: {
    position: "absolute",
    top: 6.5,
    width: 12,
    height: 5,
    borderBottomWidth: 1.8,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  mountainSlope: {
    position: "absolute",
    bottom: 1,
    left: 1,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 6,
    borderBottomWidth: 10,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  rockDot: {
    position: "absolute",
    width: 2.8,
    height: 2.8,
    borderRadius: 1.4,
  },
  bulbHead: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.6,
  },
  bulbBase: {
    width: 3.5,
    height: 3,
    borderRadius: 0.8,
    marginTop: -0.5,
  },
});

const styles = StyleSheet.create({
  touchTarget: {
    width: 48,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionHalo: {
    position: "absolute",
    top: 0,
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
  },
  pinWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  markerPin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  markerPinSelected: {
    transform: [{ scale: 1.15 }],
    backgroundColor: "#FFFFFF",
    borderWidth: 2.5,
    elevation: 8,
  },
  innerBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  pinNeedle: {
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderTopWidth: 5,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    marginTop: -1,
  },
  severityDot: {
    position: "absolute",
    top: 3,
    right: 4,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
});
