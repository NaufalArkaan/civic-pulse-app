/**
 * Civic Pulse - Modul Kamera & Watermark
 * Utility: Pemformatan & Validasi Metadata Watermark Koordinat & Waktu
 * Role: Anggota 1 (Lead System Architect)
 */

import type { Coordinate } from "../types/location";
import type { WatermarkData } from "../types/watermark";

function isValidCoordinate(coord: Coordinate | null | undefined): coord is Coordinate {
  if (!coord) return false;
  const { latitude, longitude } = coord;
  if (typeof latitude !== "number" || typeof longitude !== "number") return false;
  if (isNaN(latitude) || isNaN(longitude) || !isFinite(latitude) || !isFinite(longitude)) return false;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return false;
  return true;
}

const INDONESIAN_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/**
 * Format timestamp menjadi format tanggal dan waktu lokal Indonesia (WIB)
 * Contoh: "29 Nov 2026, 09:15:30 WIB"
 */
export function formatWatermarkDateTime(dateInput?: Date | string | number): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(date.getTime())) {
    return "Waktu Tidak Valid";
  }

  const day = String(date.getDate()).padStart(2, "0");
  const month = INDONESIAN_MONTHS[date.getMonth()];
  const year = date.getFullYear();

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${day} ${month} ${year}, ${hours}:${minutes}:${seconds} WIB`;
}

/**
 * Format koordinat latitude & longitude menjadi teks yang rapi dan presisi
 * Contoh: "Lat: -7.982600, Lng: 112.630800"
 */
export function formatWatermarkCoordinate(coord: Coordinate | null | undefined): string {
  if (!isValidCoordinate(coord)) {
    return "GPS: Koordinat Tidak Tersedia";
  }
  return `Lat: ${coord.latitude.toFixed(6)}, Lng: ${coord.longitude.toFixed(6)}`;
}

/**
 * Membentuk objek WatermarkData lengkap dari posisi koordinat dan timestamp
 */
export function createWatermarkData(
  coord: Coordinate | null | undefined,
  options: {
    locationName?: string;
    accuracyMeters?: number | null;
    cameraSource?: "camera" | "gallery" | "vault";
    timestamp?: string;
  } = {}
): WatermarkData {
  const now = options.timestamp ? new Date(options.timestamp) : new Date();
  const validCoord = isValidCoordinate(coord) ? coord : null;

  return {
    coordinate: validCoord,
    timestamp: now.toISOString(),
    formattedDate: formatWatermarkDateTime(now),
    locationName: options.locationName || (validCoord ? "Kota Malang, Jawa Timur" : undefined),
    accuracyMeters: typeof options.accuracyMeters === "number" ? Math.round(options.accuracyMeters) : null,
    appIdentifier: "Civic Pulse • SDG 11 Verified Evidence",
    cameraSource: options.cameraSource || "camera",
  };
}

/**
 * Validasi apakah objek memiliki struktur WatermarkData yang sah
 */
export function isValidWatermarkData(data: any): data is WatermarkData {
  if (!data || typeof data !== "object") return false;
  if (typeof data.timestamp !== "string" || typeof data.formattedDate !== "string") {
    return false;
  }
  if (typeof data.appIdentifier !== "string") {
    return false;
  }
  if (data.coordinate !== null && !isValidCoordinate(data.coordinate)) {
    return false;
  }
  return true;
}
