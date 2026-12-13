/**
 * Civic Pulse - Pertemuan 14 (Fase 3)
 * Unit Test: Utilitas Keamanan, Validasi Berkas, Watermark, RBAC Admin & Error Taxonomy
 * Menguji fungsi aktual dalam repository tanpa koneksi backend live atau data pribadi nyata.
 */

import {
  MAX_FILE_SIZE_BYTES,
  inferFileCategory,
  isAllowedFile,
  maskNIK,
  maskToken,
  sanitizeFileName,
  validateFileEntry,
  validateFileSize,
} from "@/utils/fileValidation";
import {
  createWatermarkData,
  formatWatermarkCoordinate,
  formatWatermarkDateTime,
  isValidWatermarkData,
} from "@/utils/watermark";
import {
  SUPABASE_QUERY_LIMITS,
  auditSupabaseEnvironment,
  clampQueryLimit,
  detectForbiddenClientKey,
  validateStatusTransition,
} from "@/utils/supabaseSecurity";
import {
  computeAdminKpiSummary,
  isAdminRole,
  mapAuthRoleToDomainRole,
  normalizeAppRole,
} from "@/utils/adminAuth";
import { classifyAppError, redactSensitiveData } from "@/utils/errorTaxonomy";
import type { Report } from "@/types/report";

describe("Utility — fileValidation.ts", () => {
  it("membersihkan percobaan path traversal dan karakter berbahaya", () => {
    expect(sanitizeFileName("../../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("..\\..\\windows\\cmd.exe")).toBe("cmd.exe");
    expect(sanitizeFileName("laporan..banjir.pdf")).toBe("laporan.banjir.pdf");
    expect(sanitizeFileName("")).toMatch(/^file_/);
    expect(sanitizeFileName("..")).toMatch(/^file_/);
  });

  it("menerima media/dokumen sah dan menolak executable/skrip berbahaya", () => {
    expect(isAllowedFile("bukti.jpg", "image/jpeg")).toBe(true);
    expect(isAllowedFile("berita_acara.pdf", "application/pdf")).toBe(true);
    expect(isAllowedFile("payload.exe", "application/x-msdownload")).toBe(false);
    expect(isAllowedFile("inject.sh", "application/x-sh")).toBe(false);
  });

  it("mengklasifikasikan kategori berkas, batas ukuran, dan validasi entri lengkap", () => {
    expect(inferFileCategory("foto.webp")).toBe("photo");
    expect(inferFileCategory("dokumen.pdf")).toBe("document");
    expect(inferFileCategory("arsip.bin")).toBe("other");

    expect(validateFileSize(0).valid).toBe(true);
    expect(validateFileSize(MAX_FILE_SIZE_BYTES).valid).toBe(true);
    expect(validateFileSize(MAX_FILE_SIZE_BYTES + 1).valid).toBe(false);
    expect(validateFileSize(-10).valid).toBe(false);

    const validEntry = validateFileEntry("foto_retakan.png", "image/png", 1024 * 500);
    expect(validEntry.valid).toBe(true);
    expect(validEntry.category).toBe("photo");

    const invalidEntry = validateFileEntry("malware.exe", "application/octet-stream", 1024);
    expect(invalidEntry.valid).toBe(false);
  });

  it("menyamarkan NIK dan token agar tidak tampil utuh di UI/log", () => {
    expect(maskNIK("3573010101010001")).toBe("357301******0001");
    expect(maskNIK(null)).toBe("-");
    expect(maskToken("civic_tok_aabbccddeeff")).toBe("civic_tok_****eeff");
    expect(maskToken(undefined)).toBe("-");
  });
});

describe("Utility — watermark.ts", () => {
  it("memformat koordinat 6 desimal dan menangani input invalid dengan aman", () => {
    expect(formatWatermarkCoordinate({ latitude: -7.9826, longitude: 112.6308 })).toBe(
      "Lat: -7.982600, Lng: 112.630800"
    );
    expect(formatWatermarkCoordinate(null)).toBe("GPS: Koordinat Tidak Tersedia");
    expect(formatWatermarkCoordinate({ latitude: 99, longitude: 112 })).toBe(
      "GPS: Koordinat Tidak Tersedia"
    );
  });

  it("membentuk dan memvalidasi objek WatermarkData secara deterministik", () => {
    const fixedTime = "2026-12-01T02:15:30.000Z";
    const formatted = formatWatermarkDateTime(fixedTime);
    expect(formatted).toContain("WIB");
    expect(formatWatermarkDateTime("invalid-date")).toBe("Waktu Tidak Valid");

    const wm = createWatermarkData(
      { latitude: -7.9213, longitude: 112.5994 },
      { locationName: "Tlogomas, Malang", accuracyMeters: 12.6, timestamp: fixedTime }
    );
    expect(isValidWatermarkData(wm)).toBe(true);
    expect(wm.accuracyMeters).toBe(13);
    expect(wm.locationName).toBe("Tlogomas, Malang");

    expect(isValidWatermarkData(null)).toBe(false);
    expect(isValidWatermarkData({ ...wm, coordinate: { latitude: 120, longitude: 0 } })).toBe(
      false
    );
  });
});

function encodeBase64Url(obj: Record<string, string>): string {
  return btoa(JSON.stringify(obj))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

describe("Utility — supabaseSecurity.ts & errorTaxonomy.ts", () => {
  it("menolak sb_secret_ dan JWT service_role di client serta mengizinkan anon key sah", () => {
    const header = encodeBase64Url({ alg: "HS256", typ: "JWT" });
    const servicePayload = encodeBase64Url({ role: "service_role" });
    const anonPayload = encodeBase64Url({ role: "anon" });

    expect(detectForbiddenClientKey("sb_secret_test_only")).not.toBeNull();
    expect(detectForbiddenClientKey(`${header}.${servicePayload}.sig`)).not.toBeNull();
    expect(detectForbiddenClientKey(`${header}.${anonPayload}.sig`)).toBeNull();

    const unsafeAudit = auditSupabaseEnvironment(
      "https://mock-project.supabase.co",
      `${header}.${servicePayload}.sig`
    );
    expect(unsafeAudit.isConfigured).toBe(false);
    expect(unsafeAudit.securityViolation).not.toBeNull();

    const safeAudit = auditSupabaseEnvironment(
      "https://mock-project.supabase.co",
      `${header}.${anonPayload}.sig`
    );
    expect(safeAudit.isConfigured).toBe(true);
    expect(safeAudit.urlHost).toBe("mock-project.supabase.co");
  });

  it("menegakkan state machine status laporan dan clamping pagination limit", () => {
    expect(validateStatusTransition("submitted", "verified", "citizen_reporter").valid).toBe(false);
    expect(validateStatusTransition("submitted", "verified", "coordinator_admin").valid).toBe(true);
    expect(validateStatusTransition("verified", "in_progress", "field_officer").valid).toBe(true);
    expect(validateStatusTransition("in_progress", "resolved", "coordinator_admin").valid).toBe(
      true
    );
    expect(validateStatusTransition("resolved", "submitted", "coordinator_admin").valid).toBe(
      false
    );

    expect(clampQueryLimit(undefined)).toBe(SUPABASE_QUERY_LIMITS.DEFAULT_LIMIT);
    expect(clampQueryLimit(0)).toBe(1);
    expect(clampQueryLimit(500)).toBe(SUPABASE_QUERY_LIMITS.MAX_LIMIT);
  });

  it("mengklasifikasikan error dan menyensor data sensitif dari log teknis", () => {
    expect(classifyAppError(new Error("Network request failed"), 0).category).toBe("network");
    expect(classifyAppError(new Error("Request aborted due to timeout"), 408).category).toBe(
      "timeout"
    );
    expect(classifyAppError(new Error("row-level security policy"), 403).category).toBe("auth");

    const fakeJwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.signature123";
    const redacted = redactSensitiveData(
      `Err NIK 3573019999990001 token ${fakeJwt} key sb_secret_12345 at -7.9213489, 112.5994123`
    );
    expect(redacted).not.toContain("3573019999990001");
    expect(redacted).not.toContain("eyJhbGci");
    expect(redacted).not.toContain("sb_secret_12345");
    expect(redacted).not.toContain("-7.9213489");
    expect(redacted).toContain("[REDACTED_NIK]");
    expect(redacted).toContain("[REDACTED_JWT]");
  });
});

describe("Utility — adminAuth.ts (RBAC & KPI Summary)", () => {
  it("memetakan peran aplikasi ke domain role secara konsisten", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("officer")).toBe(true);
    expect(isAdminRole("citizen")).toBe(false);
    expect(isAdminRole("guest")).toBe(false);

    expect(normalizeAppRole("citizen", "warga@example.test")).toBe("citizen");
    expect(normalizeAppRole("admin", "koordinator@example.test")).toBe("admin");

    expect(mapAuthRoleToDomainRole("guest", true)).toBe("citizen_reporter");
    expect(mapAuthRoleToDomainRole("citizen", false)).toBe("citizen_reporter");
    expect(mapAuthRoleToDomainRole("admin", false)).toBe("coordinator_admin");
  });

  it("menghitung ringkasan KPI secara akurat dan mengabaikan laporan terhapus", () => {
    const base: Omit<Report, "id" | "status" | "severity"> = {
      title: "Laporan Uji",
      category: "flood",
      description: "Deskripsi uji deterministik",
      coordinate: { latitude: -7.95, longitude: 112.61 },
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
      isSimulation: false,
    };

    const kpi = computeAdminKpiSummary([
      { ...base, id: "r1", status: "submitted", severity: "high" },
      { ...base, id: "r2", status: "verified", severity: "medium" },
      { ...base, id: "r3", status: "in_progress", severity: "high" },
      { ...base, id: "r4", status: "resolved", severity: "high" },
      { ...base, id: "r5", status: "rejected", severity: "low" },
      { ...base, id: "r6", status: "submitted", severity: "high", deletedAt: "2026-12-01T11:00:00Z" },
    ]);

    expect(kpi).toEqual({
      total: 5,
      pendingVerification: 1,
      verified: 1,
      inProgress: 1,
      activeHandling: 2,
      criticalActive: 2,
      resolved: 1,
      rejected: 1,
    });
  });
});
