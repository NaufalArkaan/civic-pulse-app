/**
 * Civic Pulse - Modul Kamera & Watermark (Pertemuan 12–13)
 * Contract: Watermark Metadata & Formatting
 * Role: Anggota 1 (Lead System Architect & Security Engineer)
 */

import type { Coordinate } from "./location";

export interface WatermarkData {
  coordinate: Coordinate | null;
  timestamp: string; // ISO-8601 string
  formattedDate: string; // Misal: "29 Nov 2026, 09:15:00 WIB"
  locationName?: string; // Misal: "Klojen, Kota Malang"
  accuracyMeters?: number | null;
  appIdentifier: string; // "Civic Pulse • SDG 11 Verified"
  cameraSource?: "camera" | "gallery" | "vault";
}

export interface WatermarkedPhotoResult {
  uri: string;
  watermark: WatermarkData;
}
