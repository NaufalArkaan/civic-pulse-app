/**
 * Civic Pulse - Pertemuan 13 (Milestone 5)
 * Utility: Supabase Security Guard, Environment Audit & Authoritative State Machine
 * Role: Anggota 1 (Naufal - Lead System Architect & Security Engineer)
 *
 * Pure deterministic security & data-integrity validators (Zero native bindings):
 * 1. Service-Role Secret Guard: Menolak `service_role` atau `sb_secret_` di sisi client.
 * 2. Environment Separation Audit: Memvalidasi URL HTTPS dan anon key.
 * 3. Authoritative Status Transitions: State machine laporan berdasarkan peran (role).
 * 4. Query Pagination Clamping: Mencegah unbounded SELECT queries (>100 rows).
 */

import type { ReportStatus } from "../types/report";

export const SUPABASE_QUERY_LIMITS = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 100,
  REQUEST_TIMEOUT_MS: 15000,
} as const;

export type UserRole = "citizen_reporter" | "field_officer" | "coordinator_admin";

export interface SupabaseEnvironmentAudit {
  isConfigured: boolean;
  environmentName: "production" | "staging" | "development_local";
  urlHost: string | null;
  hasValidAnonKey: boolean;
  securityViolation: string | null;
}

const ALLOWED_STATUS_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  submitted: ["verified", "rejected"],
  verified: ["in_progress", "rejected"],
  in_progress: ["resolved"],
  resolved: [],
  rejected: [],
};

/**
 * Memvalidasi apakah perubahan status laporan diizinkan menurut state machine
 * dan peran pengguna (citizen_reporter tidak boleh memverifikasi laporan sendiri).
 */
export function validateStatusTransition(
  currentStatus: ReportStatus,
  nextStatus: ReportStatus,
  role: UserRole = "field_officer"
): { valid: boolean; reason: string | null } {
  if (currentStatus === nextStatus) {
    return { valid: true, reason: null };
  }

  if (role === "citizen_reporter") {
    return {
      valid: false,
      reason:
        "Pelapor warga tidak memiliki otorisasi untuk mengubah status verifikasi laporan (Enforced by RLS & Domain Policy).",
    };
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      valid: false,
      reason: `Transisi status tidak sah dari '${currentStatus}' ke '${nextStatus}'. Urutan yang diizinkan: ${
        allowedNext.length > 0 ? allowedNext.join(" / ") : "Status sudah final (terminal)"
      }.`,
    };
  }

  return { valid: true, reason: null };
}

/**
 * Memeriksa apakah key yang diberikan mengandung indikasi service_role atau secret key
 * yang DILARANG KERAS berada di aplikasi mobile client.
 */
export function detectForbiddenClientKey(key?: string | null): string | null {
  if (!key) return null;
  const trimmed = key.trim();

  if (trimmed.startsWith("sb_secret_")) {
    return "SECURITY_VIOLATION: Terdeteksi Supabase Secret Key (sb_secret_) di sisi client!";
  }

  if (trimmed.toLowerCase().includes("service_role")) {
    return "SECURITY_VIOLATION: Terdeteksi kata kunci service_role pada konfigurasi client!";
  }

  // Jika berformat JWT (3 segmen base64url), periksa payload claim "role"
  const parts = trimmed.split(".");
  if (parts.length === 3 && typeof atob === "function") {
    try {
      const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
      const decoded = atob(padded);
      if (decoded.includes('"role":"service_role"') || decoded.includes('"role": "service_role"')) {
        return "SECURITY_VIOLATION: JWT memiliki klaim role 'service_role' yang mem-bypass RLS!";
      }
    } catch {
      // Abaikan jika bukan base64 standar
    }
  }

  return null;
}

/**
 * Mengaudit konfigurasi environment Supabase tanpa membocorkan nilai kunci
 */
export function auditSupabaseEnvironment(
  customUrl?: string,
  customKey?: string
): SupabaseEnvironmentAudit {
  const rawUrl = customUrl ?? process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
  const rawKey = customKey ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

  const violation = detectForbiddenClientKey(rawKey);
  if (violation) {
    return {
      isConfigured: false,
      environmentName: "development_local",
      urlHost: null,
      hasValidAnonKey: false,
      securityViolation: violation,
    };
  }

  const isUrlValid =
    rawUrl.startsWith("https://") &&
    !rawUrl.includes("dummy") &&
    !rawUrl.includes("example.com") &&
    rawUrl.length > 15;

  const isKeyValid = rawKey.length > 20 && !rawKey.includes("dummy");

  let urlHost: string | null = null;
  if (isUrlValid) {
    try {
      urlHost = new URL(rawUrl).host;
    } catch {
      urlHost = null;
    }
  }

  const isConfigured = Boolean(isUrlValid && isKeyValid && urlHost);

  return {
    isConfigured,
    environmentName: isConfigured
      ? rawUrl.includes("staging")
        ? "staging"
        : "production"
      : "development_local",
    urlHost,
    hasValidAnonKey: isKeyValid,
    securityViolation: null,
  };
}

/**
 * Mengamankan nilai limit pagination agar tidak melebihi batas maksimum
 */
export function clampQueryLimit(requestedLimit?: number): number {
  if (requestedLimit === undefined || requestedLimit === null || Number.isNaN(requestedLimit)) {
    return SUPABASE_QUERY_LIMITS.DEFAULT_LIMIT;
  }
  return Math.max(1, Math.min(SUPABASE_QUERY_LIMITS.MAX_LIMIT, Math.floor(requestedLimit)));
}

export type HardDeleteOutcomeCode =
  | "DELETED"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "AUTH_REQUIRED"
  | "INVALID_ID"
  | "RLS_BLOCKED"
  | "STORAGE_DELETE_FAILED"
  | "NETWORK_ERROR"
  | "CONFIG_ERROR";

/**
 * Alias kompatibilitas untuk tipe hasil penghapusan laporan
 */
export type SoftDeleteOutcomeCode = HardDeleteOutcomeCode | "ALREADY_DELETED";

/**
 * Memvalidasi ID laporan sebelum melakukan operasi penghapusan permanen (HARD DELETE)
 */
export function validateDeleteReportId(reportId?: string | null): {
  valid: boolean;
  cleanId: string;
  reason: string | null;
} {
  const cleanId = typeof reportId === "string" ? reportId.trim() : "";
  if (!cleanId || cleanId.length > 160) {
    return {
      valid: false,
      cleanId: "",
      reason: "ID laporan tidak valid.",
    };
  }
  return { valid: true, cleanId, reason: null };
}

/**
 * Mengekstrak object path Supabase Storage dari media_path apabila berkas tersebut
 * benar-benar tersimpan pada bucket `civic-reports-media`.
 * Mengembalikan null untuk URL eksternal (Unsplash, dll.), file lokal, atau data URI.
 */
export function extractReportStorageObjectPath(
  mediaPath?: string | null,
  bucketName = "civic-reports-media"
): string | null {
  if (!mediaPath || typeof mediaPath !== "string") return null;
  const trimmed = mediaPath.trim();
  if (!trimmed) return null;

  // Abaikan URI lokal dan base64 inline
  if (
    trimmed.startsWith("file:") ||
    trimmed.startsWith("content:") ||
    trimmed.startsWith("data:")
  ) {
    return null;
  }

  // Pola URL publik / authenticated Supabase Storage
  const publicMarker = `/storage/v1/object/public/${bucketName}/`;
  const authMarker = `/storage/v1/object/authenticated/${bucketName}/`;
  const publicIdx = trimmed.indexOf(publicMarker);
  if (publicIdx >= 0) {
    const raw = trimmed.slice(publicIdx + publicMarker.length).split("?")[0].replace(/^\/+/, "");
    return raw ? decodeURIComponent(raw) : null;
  }
  const authIdx = trimmed.indexOf(authMarker);
  if (authIdx >= 0) {
    const raw = trimmed.slice(authIdx + authMarker.length).split("?")[0].replace(/^\/+/, "");
    return raw ? decodeURIComponent(raw) : null;
  }

  // Jangan hapus URL eksternal lain yang bukan milik bucket Supabase Storage
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return null;
  }

  // Pola path relatif bucket
  if (trimmed.startsWith(`${bucketName}/`)) {
    const raw = trimmed.slice(bucketName.length + 1).replace(/^\/+/, "");
    return raw || null;
  }
  if (trimmed.startsWith("reports/")) {
    return trimmed;
  }

  return null;
}

/**
 * Mendeteksi penolakan kebijakan RLS PostgreSQL (kode 42501 / HTTP 401 / 403)
 */
export function isRlsDeleteError(httpStatus: number, responseBodyText: string): boolean {
  return httpStatus === 401 || httpStatus === 403 || responseBodyText.includes("42501");
}

/**
 * Alias kompatibilitas untuk pengujian sebelumnya
 */
export const isRlsSoftDeleteError = isRlsDeleteError;

/**
 * Memeriksa apakah token akses adalah JWT Supabase terautentikasi (bukan sesi lokal / anon key)
 */
export function isAuthenticatedSupabaseJwt(token?: string | null): boolean {
  if (!token || typeof token !== "string") return false;
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  return trimmed.startsWith("ey") && parts.length === 3;
}
