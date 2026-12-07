/**
 * Civic Pulse - Modul LBS & Geofencing
 * Utility: Evaluasi Spasial Geofencing Area Rawan Bencana
 * Role: Anggota 1 (Lead System Architect)
 */

import type { Coordinate } from "../types/location";
import type { DisasterHazardZone, GeofenceEvaluationResult, HazardLevel, DisasterCategory } from "../types/geofence";
import type { CivicReport } from "../types/report";

const EARTH_RADIUS_METERS = 6_371_000;
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

function isValidCoord(coord: Coordinate | null | undefined): coord is Coordinate {
  if (!coord) return false;
  const { latitude, longitude } = coord;
  if (typeof latitude !== "number" || typeof longitude !== "number") return false;
  if (isNaN(latitude) || isNaN(longitude) || !isFinite(latitude) || !isFinite(longitude)) return false;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return false;
  return true;
}

function calcHaversineDistance(
  pointA: Coordinate | null | undefined,
  pointB: Coordinate | null | undefined
): number | null {
  if (!isValidCoord(pointA) || !isValidCoord(pointB)) return null;
  const lat1 = toRadians(pointA.latitude);
  const lat2 = toRadians(pointB.latitude);
  const deltaLat = toRadians(pointB.latitude - pointA.latitude);
  const deltaLon = toRadians(pointB.longitude - pointA.longitude);
  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 100) / 100;
}

/**
 * Mengevaluasi apakah suatu koordinat berada di dalam radius suatu zona bahaya
 */
export function evaluateGeofence(
  userCoord: Coordinate | null | undefined,
  zone: DisasterHazardZone
): GeofenceEvaluationResult | null {
  if (!isValidCoord(userCoord) || !isValidCoord(zone.center)) {
    return null;
  }

  const distanceMeters = calcHaversineDistance(userCoord, zone.center);
  if (distanceMeters === null) {
    return null;
  }

  const isInside = distanceMeters <= zone.radiusMeters;

  return {
    zone,
    isInside,
    distanceMeters,
  };
}

/**
 * Mengevaluasi seluruh zona rawan bencana terhadap posisi pengguna
 */
export function evaluateAllGeofences(
  userCoord: Coordinate | null | undefined,
  zones: DisasterHazardZone[]
): GeofenceEvaluationResult[] {
  if (!isValidCoord(userCoord) || !Array.isArray(zones)) {
    return [];
  }

  const results: GeofenceEvaluationResult[] = [];
  for (const zone of zones) {
    const res = evaluateGeofence(userCoord, zone);
    if (res) {
      results.push(res);
    }
  }

  return results;
}

/**
 * Mendapatkan daftar zona bahaya yang saat ini sedang diterobos (pengguna berada di dalam radiusnya)
 */
export function findActiveBreaches(
  userCoord: Coordinate | null | undefined,
  zones: DisasterHazardZone[]
): DisasterHazardZone[] {
  const evaluations = evaluateAllGeofences(userCoord, zones);
  return evaluations
    .filter((e) => e.isInside)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .map((e) => e.zone);
}

/**
 * Mencari zona bahaya terdekat dan jaraknya ke posisi pengguna saat ini
 */
export function findNearestHazardZone(
  userCoord: Coordinate | null | undefined,
  zones: DisasterHazardZone[]
): { zone: DisasterHazardZone; distanceMeters: number } | null {
  const evaluations = evaluateAllGeofences(userCoord, zones);
  if (evaluations.length === 0) return null;

  evaluations.sort((a, b) => a.distanceMeters - b.distanceMeters);
  const nearest = evaluations[0];
  return {
    zone: nearest.zone,
    distanceMeters: nearest.distanceMeters,
  };
}

/**
 * Label dan styling visual untuk tingkat bahaya zona bencana
 */
export function getHazardLevelBadge(level: HazardLevel): {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
} {
  switch (level) {
    case "critical":
      return {
        label: "Bahaya Kritis",
        color: "#DC2626",
        bgColor: "#FEE2E2",
        borderColor: "#EF4444",
      };
    case "high":
      return {
        label: "Risiko Tinggi",
        color: "#EA580C",
        bgColor: "#FFEDD5",
        borderColor: "#F97316",
      };
    case "medium":
      return {
        label: "Risiko Sedang",
        color: "#D97706",
        bgColor: "#FEF3C7",
        borderColor: "#F59E0B",
      };
    case "low":
    default:
      return {
        label: "Waspada Ringan",
        color: "#2563EB",
        bgColor: "#DBEAFE",
        borderColor: "#3B82F6",
      };
  }
}

/**
 * Mengonversi laporan insiden/bencana nyata warga menjadi DisasterHazardZone (Geofencing Dinamis)
 */
export function convertReportToHazardZone(report: CivicReport): DisasterHazardZone {
  const isFlood = report.category === "flood";
  const isLandslide = report.category === "landslide";
  const isRoad = report.category === "road-damage";
  const isLight = report.category === "street-light";

  let category: DisasterCategory = "general";
  if (isFlood) category = "flood";
  else if (isLandslide) category = "landslide";
  else if (isRoad) category = "road_subsidence";
  else if (isLight) category = "infrastructure_collapse";

  let hazardLevel: HazardLevel = "medium";
  if (report.severity === "high") {
    hazardLevel = "critical";
  } else if (report.severity === "medium") {
    hazardLevel = "high";
  } else {
    hazardLevel = "medium";
  }

  // Radius dinamis zona bahaya (meter)
  let radiusMeters = 250;
  if (isFlood) {
    radiusMeters = report.severity === "high" ? 450 : report.severity === "medium" ? 300 : 180;
  } else if (isLandslide) {
    radiusMeters = report.severity === "high" ? 500 : report.severity === "medium" ? 350 : 200;
  } else if (isRoad) {
    radiusMeters = report.severity === "high" ? 350 : report.severity === "medium" ? 220 : 140;
  } else if (isLight) {
    radiusMeters = report.severity === "high" ? 250 : report.severity === "medium" ? 180 : 120;
  } else {
    radiusMeters = report.severity === "high" ? 400 : 250;
  }

  // Warna lingkaran geofencing transparan dan garis batas
  let strokeColor = "#F59E0B";
  let fillColor = "rgba(245, 158, 11, 0.22)";
  if (hazardLevel === "critical") {
    strokeColor = "#DC2626";
    fillColor = "rgba(220, 38, 38, 0.26)";
  } else if (hazardLevel === "high") {
    strokeColor = "#EA580C";
    fillColor = "rgba(234, 88, 12, 0.24)";
  } else if (hazardLevel === "medium") {
    strokeColor = isFlood ? "#0284C7" : isLight ? "#CA8A04" : "#F59E0B";
    fillColor = isFlood
      ? "rgba(2, 132, 199, 0.22)"
      : isLight
      ? "rgba(202, 138, 4, 0.20)"
      : "rgba(245, 158, 11, 0.22)";
  } else {
    strokeColor = "#3B82F6";
    fillColor = "rgba(59, 130, 246, 0.18)";
  }

  // Protokol Mitigasi SDG 11
  let mitigationGuideline = "Patuhi rambu pengaman dan jauhi area terdampak bahaya.";
  if (isFlood) {
    mitigationGuideline =
      "Waspadai kenaikan debit air dan arus deras. Jauhi bantaran drainase/sungai, jangan menerobos genangan tinggi, dan amankan dokumen penting ke tempat tinggi.";
  } else if (isLandslide) {
    mitigationGuideline =
      "Jauhi tebing lereng dan perhatikan suara retakan tanah atau pepohonan miring. Segera evakuasi ke tempat lapang yang kokoh terutama saat intensitas hujan tinggi.";
  } else if (isRoad) {
    mitigationGuideline =
      "Kurangi kecepatan kendaraan, waspadai lubang jalan atau penurunan aspal yang dapat menyebabkan kecelakaan fatal. Gunakan lajur atau rute alternatif.";
  } else if (isLight) {
    mitigationGuideline =
      "Area dengan visibilitas jalan terbatas di malam hari. Nyalakan lampu utama kendaraan, kurangi kecepatan, dan perhatikan pejalan kaki.";
  }

  // Kontak Darurat Resmi Malang Raya
  let emergencyContact = "Call Center 112 Kota Malang";
  if (isFlood || isLandslide) {
    emergencyContact = "BPBD Kota Malang: (0341) 714888 / 112";
  } else if (isRoad) {
    emergencyContact = "Dinas Pekerjaan Umum Kota Malang: (0341) 560000";
  } else if (isLight) {
    emergencyContact = "DLH & Dishub Kota Malang: (0341) 366385";
  }

  const categoryTitle = isFlood
    ? "Banjir"
    : isLandslide
    ? "Tanah Longsor"
    : isRoad
    ? "Kerusakan Jalan"
    : "Lampu PJU";

  const defaultCategoryPhoto = isFlood
    ? "https://images.unsplash.com/photo-1547683905-f686c993aae5?w=800&auto=format&fit=crop&q=80"
    : isLandslide
    ? "https://images.unsplash.com/photo-1590682680695-43b964a3ae17?w=800&auto=format&fit=crop&q=80"
    : isRoad
    ? "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&auto=format&fit=crop&q=80"
    : "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&auto=format&fit=crop&q=80";

  const resolvedPhoto = report.mediaPath || defaultCategoryPhoto;

  return {
    id: `report_zone_${report.id}`,
    name: `Zona Bahaya: ${report.title || categoryTitle}`,
    category,
    hazardLevel,
    center: {
      latitude: report.coordinate.latitude,
      longitude: report.coordinate.longitude,
    },
    radiusMeters,
    description:
      report.description?.trim() ||
      `Laporan titik bahaya dilaporkan warga di wilayah ini (${categoryTitle}). Dihimbau meningkatkan kewaspadaan dalam radius ${radiusMeters} meter.`,
    mitigationGuideline,
    emergencyContact,
    fillColor,
    strokeColor,
    photoUri: resolvedPhoto,
    mediaPath: report.mediaPath || null,
    createdAt: report.createdAt,
    reportId: report.id,
  };
}

/**
 * Mengonversi seluruh laporan insiden aktif menjadi daftar zona geofencing bahaya
 */
export function buildHazardZonesFromReports(reports: CivicReport[]): DisasterHazardZone[] {
  if (!Array.isArray(reports)) return [];
  return reports
    .filter(
      (r) =>
        Boolean(r) &&
        !r.deletedAt &&
        Boolean(r.coordinate) &&
        typeof r.coordinate.latitude === "number" &&
        typeof r.coordinate.longitude === "number" &&
        !isNaN(r.coordinate.latitude) &&
        !isNaN(r.coordinate.longitude) &&
        r.status !== "resolved" &&
        r.status !== "rejected"
    )
    .map(convertReportToHazardZone);
}
