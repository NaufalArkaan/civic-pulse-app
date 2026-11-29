/**
 * Civic Pulse - Modul LBS & Geofencing
 * Utility: Evaluasi Spasial Geofencing Area Rawan Bencana
 * Role: Anggota 1 (Lead System Architect)
 */

import type { Coordinate } from "../types/location";
import type { DisasterHazardZone, GeofenceEvaluationResult, HazardLevel } from "../types/geofence";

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
