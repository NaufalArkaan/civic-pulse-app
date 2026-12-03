/**
 * Civic Pulse - Modul RBAC & Otorisasi Admin (SDG 11)
 * Utility: Pure Helpers untuk Validasi Role Admin, Mapping Domain Role & Statistik KPI
 * Role: Anggota 1 (Lead System Architect & Security Engineer)
 */

import type { Report } from "../types/report";
import type { UserRole } from "./supabaseSecurity";

export type AppAuthRole = "guest" | "citizen" | "officer" | "admin";

/**
 * Kredensial resmi Admin Koordinator BPBD untuk akses Portal Admin.
 * Akun ini bekerja baik secara online (jika terdaftar di Supabase) maupun offline lokal
 * tanpa mengganggu atau mencampuri akun warga terdaftar.
 */
export const DEFAULT_ADMIN_ACCOUNT = {
  id: "admin-bpbd-malang-001",
  email: "admin@civicpulse.id",
  password: "AdminCivic123!",
  fullName: "Admin Koordinator BPBD",
  phone: "0341714888",
  role: "admin" as const,
};

export const OFFICIAL_ADMIN_EMAILS: readonly string[] = [
  DEFAULT_ADMIN_ACCOUNT.email,
  "petugas@civicpulse.id",
  "bpbd@civicpulse.id",
];

/**
 * Memeriksa apakah email termasuk daftar email resmi Admin/Petugas
 */
export function isOfficialAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return OFFICIAL_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/**
 * Memeriksa apakah role aplikasi memiliki hak akses moderasi Admin / Petugas
 */
export function isAdminRole(role?: string | null): boolean {
  if (!role) return false;
  const normalized = role.trim().toLowerCase();
  return (
    normalized === "admin" ||
    normalized === "officer" ||
    normalized === "field_officer" ||
    normalized === "coordinator_admin"
  );
}

/**
 * Menormalisasi role mentah dari database / metadata Supabase ke AppAuthRole yang valid
 */
export function normalizeAppRole(
  rawRole?: string | null,
  email?: string | null
): "citizen" | "officer" | "admin" {
  const r = (rawRole || "").trim().toLowerCase();
  if (r === "admin" || r === "coordinator_admin") return "admin";
  if (r === "officer" || r === "field_officer") return "officer";
  if (isOfficialAdminEmail(email)) return "admin";
  return "citizen";
}

/**
 * Memetakan peran aplikasi (AuthUser) ke Domain UserRole untuk validasi otoritatif state machine
 */
export function mapAuthRoleToDomainRole(
  role?: AppAuthRole | string | null,
  isGuest?: boolean
): UserRole {
  if (isGuest) return "citizen_reporter";
  const normalized = (role || "").trim().toLowerCase();
  if (normalized === "admin" || normalized === "coordinator_admin") {
    return "coordinator_admin";
  }
  if (normalized === "officer" || normalized === "field_officer") {
    return "field_officer";
  }
  return "citizen_reporter";
}

export interface AdminKpiSummary {
  total: number;
  pendingVerification: number;
  verified: number;
  inProgress: number;
  activeHandling: number;
  criticalActive: number;
  resolved: number;
  rejected: number;
}

/**
 * Menghitung ringkasan statistik KPI bencana secara deterministik untuk Dashboard Admin
 */
export function computeAdminKpiSummary(reports: Report[]): AdminKpiSummary {
  const activeReports = Array.isArray(reports)
    ? reports.filter((r) => !r.deletedAt)
    : [];

  let pendingVerification = 0;
  let verified = 0;
  let inProgress = 0;
  let criticalActive = 0;
  let resolved = 0;
  let rejected = 0;

  for (const r of activeReports) {
    if (r.status === "submitted") pendingVerification += 1;
    else if (r.status === "verified") verified += 1;
    else if (r.status === "in_progress") inProgress += 1;
    else if (r.status === "resolved") resolved += 1;
    else if (r.status === "rejected") rejected += 1;

    if (
      r.severity === "high" &&
      r.status !== "resolved" &&
      r.status !== "rejected"
    ) {
      criticalActive += 1;
    }
  }

  return {
    total: activeReports.length,
    pendingVerification,
    verified,
    inProgress,
    activeHandling: verified + inProgress,
    criticalActive,
    resolved,
    rejected,
  };
}
