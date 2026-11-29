/**
 * Civic Pulse - Modul LBS & Geofencing (SDG 11)
 * Contract: Geofencing Area Rawan Bencana
 * Role: Anggota 1 (Lead System Architect & Spatial Engineer)
 */

import type { Coordinate } from "./location";

export type HazardLevel = "low" | "medium" | "high" | "critical";

export type DisasterCategory =
  | "flood" // Banjir / Luapan Sungai
  | "landslide" // Tanah Longsor
  | "road_subsidence" // Jalan Ambles / Erosi Tanah
  | "fallen_tree" // Pohon Tumbang & Cuaca Ekstrem
  | "infrastructure_collapse" // Kerusakan Jembatan / Tanggul
  | "general";

export interface DisasterHazardZone {
  id: string;
  name: string;
  category: DisasterCategory;
  hazardLevel: HazardLevel;
  center: Coordinate;
  radiusMeters: number; // Radius bahaya dalam meter
  description: string;
  mitigationGuideline: string; // Rekomendasi mitigasi SDG 11
  emergencyContact: string; // Nomor darurat terkait (BPBD / Damkar / PMI)
  fillColor: string; // Warna lingkaran transparan di peta
  strokeColor: string; // Warna garis batas lingkaran
  /** URI foto bukti lapangan untuk zona bahaya */
  photoUri?: string | null;
  /** Jalur berkas media asli laporan */
  mediaPath?: string | null;
  /** Waktu pencatatan/laporan */
  createdAt?: string;
  /** ID laporan insiden terkait jika dinamis */
  reportId?: string;
}

export interface GeofenceEvaluationResult {
  zone: DisasterHazardZone;
  isInside: boolean;
  distanceMeters: number;
}

export interface GeofencingState {
  isInsideAnyHazard: boolean;
  activeBreachZones: DisasterHazardZone[];
  nearestZone: DisasterHazardZone | null;
  distanceToNearestMeters: number | null;
  isLayerVisible: boolean;
}
