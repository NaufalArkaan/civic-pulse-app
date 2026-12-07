/**
 * Civic Pulse - Pertemuan 13 (Milestone 5)
 * Service: Supabase PostgREST Client
 * Role: Anggota 1 (Naufal - Lead System Architect & Security Engineer)
 */

import type { CivicReportSeverity, Report, ReportStatus } from "../../types/report";
import { SearchCriteria, normalizeQuery } from "../../types/search";
import { classifyAppError, ClassifiedError } from "../../utils/errorTaxonomy";
import {
  SUPABASE_QUERY_LIMITS,
  UserRole,
  SupabaseEnvironmentAudit,
  HardDeleteOutcomeCode,
  SoftDeleteOutcomeCode,
  validateStatusTransition,
  detectForbiddenClientKey,
  auditSupabaseEnvironment,
  clampQueryLimit,
  validateDeleteReportId,
  isRlsDeleteError,
  isAuthenticatedSupabaseJwt,
} from "../../utils/supabaseSecurity";

export {
  SUPABASE_QUERY_LIMITS,
  validateStatusTransition,
  detectForbiddenClientKey,
  auditSupabaseEnvironment,
  clampQueryLimit,
};
export type {
  UserRole,
  SupabaseEnvironmentAudit,
  HardDeleteOutcomeCode,
  SoftDeleteOutcomeCode,
};

export type HardDeleteRemoteResult = {
  confirmed: boolean;
  code: HardDeleteOutcomeCode;
  deletedMediaPath?: string | null;
  error: ClassifiedError | null;
  status: number;
};

/**
 * Supabase PostgREST Client ringan dengan proteksi timeout, pagination, dan RLS header
 */
export class SupabaseRestClient {
  private baseUrl: string;
  private anonKey: string;

  constructor(customUrl?: string, customKey?: string) {
    this.baseUrl = (customUrl ?? process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
    this.anonKey = customKey ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
  }

  isReady(): boolean {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    return audit.isConfigured && !audit.securityViolation;
  }

  /**
   * Mengambil daftar laporan dari tabel `public.reports` dengan batas limit & filter
   */
  async fetchReports(
    criteria?: SearchCriteria,
    options?: { limit?: number; offset?: number; accessToken?: string | null }
  ): Promise<{ data: Report[] | null; error: ClassifiedError | null; status: number }> {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    if (audit.securityViolation) {
      return {
        data: null,
        error: classifyAppError(new Error(audit.securityViolation), 403),
        status: 403,
      };
    }

    if (!audit.isConfigured) {
      return {
        data: null,
        error: classifyAppError(new Error("Supabase environment not configured"), 0),
        status: 0,
      };
    }

    const limit = clampQueryLimit(options?.limit);
    const offset = Math.max(0, options?.offset ?? 0);

    const queryParams = new URLSearchParams();
    queryParams.set(
      "select",
      "id,reporter_id,title,category,description,status,latitude,longitude,media_path,severity,created_at,updated_at"
    );
    queryParams.set("deleted_at", "is.null");
    queryParams.set("order", "updated_at.desc");
    queryParams.set("limit", String(limit));
    queryParams.set("offset", String(offset));

    if (criteria?.category && criteria.category !== "all") {
      queryParams.set("category", `eq.${criteria.category}`);
    }
    if (criteria?.status && criteria.status !== "all") {
      queryParams.set("status", `eq.${criteria.status}`);
    }
    const norm = criteria ? normalizeQuery(criteria.query) : "";
    if (norm) {
      queryParams.set("or", `(title.ilike.*${norm}*,description.ilike.*${norm}*)`);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      SUPABASE_QUERY_LIMITS.REQUEST_TIMEOUT_MS
    );

    try {
      const token = options?.accessToken || this.anonKey;
      const response = await fetch(
        `${this.baseUrl}/rest/v1/reports?${queryParams.toString()}`,
        {
          method: "GET",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        return {
          data: null,
          error: classifyAppError(
            new Error(`Supabase query failed with HTTP ${response.status}`),
            response.status
          ),
          status: response.status,
        };
      }

      const rows = (await response.json()) as any[];
      const mapped: Report[] = rows.map((row) => {
        const rawMediaPath = row.media_path ? String(row.media_path).trim() : null;
        let resolvedMediaPath: string | null = rawMediaPath;

        if (rawMediaPath) {
          if (
            rawMediaPath.startsWith("http://") ||
            rawMediaPath.startsWith("https://") ||
            rawMediaPath.startsWith("file:") ||
            rawMediaPath.startsWith("content:") ||
            rawMediaPath.startsWith("data:")
          ) {
            // URL lengkap, data URI base64, atau URI lokal
            resolvedMediaPath = rawMediaPath;
          } else if (rawMediaPath.startsWith("reports/")) {
            // Object key Supabase Storage yang valid — konstruksi public URL
            resolvedMediaPath = `${this.baseUrl}/storage/v1/object/public/civic-reports-media/${rawMediaPath}`;
          } else if (rawMediaPath.startsWith("civic-reports-media/")) {
            // Path diawali nama bucket
            resolvedMediaPath = `${this.baseUrl}/storage/v1/object/public/${rawMediaPath}`;
          } else if (/\.(jpg|jpeg|png|webp|heic|heif)$/i.test(rawMediaPath) && !rawMediaPath.includes("/")) {
            // Filename gambar langsung tanpa prefix folder
            resolvedMediaPath = `${this.baseUrl}/storage/v1/object/public/civic-reports-media/reports/${rawMediaPath}`;
          } else {
            // Path tidak dikenali — jadikan null agar komponen merender placeholder jujur
            resolvedMediaPath = null;
          }
        }

        return {
          id: String(row.id),
          reporterId: row.reporter_id ?? undefined,
          title: String(row.title || ""),
          category: row.category,
          description: String(row.description || ""),
          status: row.status,
          coordinate: {
            latitude: Number(row.latitude),
            longitude: Number(row.longitude),
          },
          mediaPath: resolvedMediaPath,
          createdAt: String(row.created_at),
          updatedAt: String(row.updated_at),
          severity: row.severity || "medium",
          isSimulation: false,
        };
      });

      return { data: mapped, error: null, status: response.status };
    } catch (err) {
      return {
        data: null,
        error: classifyAppError(err),
        status: 0,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Membuat / menyisipkan laporan baru secara idempotent ke Supabase PostgREST
   */
  async upsertReportRemote(
    report: Report,
    idempotencyKey: string,
    accessToken?: string | null
  ): Promise<{ confirmed: boolean; error: ClassifiedError | null; status: number }> {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    if (audit.securityViolation) {
      return {
        confirmed: false,
        error: classifyAppError(new Error(audit.securityViolation), 403),
        status: 403,
      };
    }

    if (!audit.isConfigured) {
      return {
        confirmed: false,
        error: classifyAppError(new Error("Supabase environment not configured"), 0),
        status: 0,
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      SUPABASE_QUERY_LIMITS.REQUEST_TIMEOUT_MS
    );

    try {
      const token = accessToken || this.anonKey;
      const payload = {
        id: report.id,
        reporter_id: null,
        title: report.title,
        category: report.category,
        description: report.description,
        status: report.status,
        latitude: report.coordinate.latitude,
        longitude: report.coordinate.longitude,
        media_path: report.mediaPath ?? null,
        severity: report.severity,
        idempotency_key: idempotencyKey,
        created_at: report.createdAt,
        updated_at: report.updatedAt,
      };

      const response = await fetch(`${this.baseUrl}/rest/v1/reports`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          confirmed: false,
          error: classifyAppError(
            new Error(`Supabase insert rejected with HTTP ${response.status}`),
            response.status
          ),
          status: response.status,
        };
      }

      return { confirmed: true, error: null, status: response.status };
    } catch (err) {
      return {
        confirmed: false,
        error: classifyAppError(err),
        status: 0,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Memperbarui status laporan menggunakan HTTP PATCH pada baris spesifik (?id=eq.{id})
   * Menghindari benturan dengan kebijakan INSERT RLS yang mewajibkan status='submitted'.
   */
  async updateReportStatusRemote(
    reportId: string,
    newStatus: ReportStatus,
    updatedAt: string,
    accessToken?: string | null
  ): Promise<{ confirmed: boolean; error: ClassifiedError | null; status: number }> {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    if (audit.securityViolation) {
      return {
        confirmed: false,
        error: classifyAppError(new Error(audit.securityViolation), 403),
        status: 403,
      };
    }

    if (!audit.isConfigured) {
      return {
        confirmed: false,
        error: classifyAppError(new Error("Supabase environment not configured"), 0),
        status: 0,
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      SUPABASE_QUERY_LIMITS.REQUEST_TIMEOUT_MS
    );

    try {
      const token = accessToken || this.anonKey;
      const response = await fetch(
        `${this.baseUrl}/rest/v1/reports?id=eq.${encodeURIComponent(reportId)}`,
        {
          method: "PATCH",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            status: newStatus,
            updated_at: updatedAt,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        return {
          confirmed: false,
          error: classifyAppError(
            new Error(`Supabase status update rejected with HTTP ${response.status}`),
            response.status
          ),
          status: response.status,
        };
      }

      const updatedRows = await response.json();
      const wasRowUpdated = Array.isArray(updatedRows) && updatedRows.length > 0;

      return {
        confirmed: wasRowUpdated,
        error: wasRowUpdated
          ? null
          : classifyAppError(
              new Error("RLS policy blocked anonymous update on remote row"),
              403
            ),
        status: wasRowUpdated ? response.status : 403,
      };
    } catch (err) {
      return {
        confirmed: false,
        error: classifyAppError(err),
        status: 0,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Memperbarui tingkat urgensi (severity override) laporan via HTTP PATCH
   */
  async updateReportSeverityRemote(
    reportId: string,
    newSeverity: CivicReportSeverity,
    updatedAt: string,
    accessToken?: string | null
  ): Promise<{ confirmed: boolean; error: ClassifiedError | null; status: number }> {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    if (audit.securityViolation) {
      return {
        confirmed: false,
        error: classifyAppError(new Error(audit.securityViolation), 403),
        status: 403,
      };
    }

    if (!audit.isConfigured) {
      return {
        confirmed: false,
        error: classifyAppError(new Error("Supabase environment not configured"), 0),
        status: 0,
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      SUPABASE_QUERY_LIMITS.REQUEST_TIMEOUT_MS
    );

    try {
      const token = accessToken || this.anonKey;
      const response = await fetch(
        `${this.baseUrl}/rest/v1/reports?id=eq.${encodeURIComponent(reportId)}`,
        {
          method: "PATCH",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            severity: newSeverity,
            updated_at: updatedAt,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        return {
          confirmed: false,
          error: classifyAppError(
            new Error(`Supabase severity update rejected with HTTP ${response.status}`),
            response.status
          ),
          status: response.status,
        };
      }

      const updatedRows = await response.json();
      const wasRowUpdated = Array.isArray(updatedRows) && updatedRows.length > 0;

      return {
        confirmed: wasRowUpdated,
        error: wasRowUpdated
          ? null
          : classifyAppError(new Error("RLS policy blocked remote severity update"), 403),
        status: wasRowUpdated ? response.status : 403,
      };
    } catch (err) {
      return {
        confirmed: false,
        error: classifyAppError(err),
        status: 0,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Memeriksa apakah ada laporan lain di database yang masih mereferensikan media_path yang sama.
   * Mencegah penghapusan file di Supabase Storage jika masih dipakai oleh laporan lain.
   */
  async countOtherReportsUsingMedia(
    mediaPath: string,
    excludeReportId: string,
    accessToken?: string | null
  ): Promise<{ count: number; error: string | null }> {
    const cleanMedia = (mediaPath || "").trim();
    if (!cleanMedia) return { count: 0, error: null };

    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    if (!audit.isConfigured || audit.securityViolation) {
      return { count: 1, error: "Konfigurasi Supabase belum siap." };
    }

    try {
      const token = isAuthenticatedSupabaseJwt(accessToken) ? accessToken!.trim() : this.anonKey;
      const params = new URLSearchParams();
      params.set("select", "id");
      params.set("media_path", `eq.${cleanMedia}`);
      params.set("id", `neq.${excludeReportId}`);
      params.set("limit", "1");

      const resp = await fetch(`${this.baseUrl}/rest/v1/reports?${params.toString()}`, {
        method: "GET",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      if (!resp.ok) {
        // Fail-safe: jangan hapus file Storage jika pengecekan referensi gagal
        return { count: 1, error: `Gagal memeriksa relasi media laporan (HTTP ${resp.status}).` };
      }

      const rows = (await resp.json()) as any[];
      return { count: Array.isArray(rows) ? rows.length : 0, error: null };
    } catch {
      return { count: 1, error: "Gagal terhubung ke server saat memeriksa relasi file lampiran." };
    }
  }

  /**
   * Menghapus record laporan secara PERMANEN (SQL HARD DELETE) dari tabel `public.reports`.
   *
   * Keamanan & RLS:
   * - Menggunakan operasi HTTP `DELETE /rest/v1/reports?id=eq.<id>` (bukan UPDATE deleted_at).
   * - WAJIB menggunakan JWT Supabase terautentikasi milik Admin (`reports_delete_admin_only` RLS).
   * - Jika RLS memblokir (0 baris terhapus sementara record masih ada di DB), mengembalikan
   *   `FORBIDDEN` / `RLS_BLOCKED` secara jujur tanpa pernah menganggap penghapusan berhasil.
   */
  async hardDeleteReportRemote(
    reportId: string,
    accessToken?: string | null
  ): Promise<HardDeleteRemoteResult> {
    const idCheck = validateDeleteReportId(reportId);
    if (!idCheck.valid) {
      return {
        confirmed: false,
        code: "INVALID_ID",
        error: classifyAppError(new Error(idCheck.reason || "ID laporan tidak valid."), 400),
        status: 400,
      };
    }
    const cleanId = idCheck.cleanId;

    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    if (audit.securityViolation) {
      return {
        confirmed: false,
        code: "CONFIG_ERROR",
        error: classifyAppError(new Error(audit.securityViolation), 403),
        status: 403,
      };
    }

    if (!audit.isConfigured) {
      return {
        confirmed: false,
        code: "CONFIG_ERROR",
        error: classifyAppError(new Error("Supabase environment not configured"), 0),
        status: 0,
      };
    }

    if (!isAuthenticatedSupabaseJwt(accessToken)) {
      return {
        confirmed: false,
        code: "AUTH_REQUIRED",
        error: {
          ...classifyAppError(new Error("Authenticated Admin JWT required for hard delete"), 401),
          userMessage:
            "Sesi Admin Supabase belum terautentikasi. Masuk ulang dengan akun Admin terdaftar di Supabase.",
        },
        status: 401,
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      SUPABASE_QUERY_LIMITS.REQUEST_TIMEOUT_MS
    );

    try {
      const token = accessToken!.trim();
      const deleteResponse = await fetch(
        `${this.baseUrl}/rest/v1/reports?id=eq.${encodeURIComponent(cleanId)}`,
        {
          method: "DELETE",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            Prefer: "return=representation",
          },
          signal: controller.signal,
        }
      );

      if (!deleteResponse.ok) {
        let errText = "";
        try {
          errText = await deleteResponse.text();
        } catch {
          errText = "";
        }

        if (isRlsDeleteError(deleteResponse.status, errText)) {
          return {
            confirmed: false,
            code: "RLS_BLOCKED",
            error: {
              ...classifyAppError(
                new Error(`Supabase HARD DELETE blocked by RLS (HTTP ${deleteResponse.status})`),
                403
              ),
              userMessage:
                "Penghapusan permanen ditolak kebijakan RLS. Pastikan akun memiliki role Admin terverifikasi di Supabase.",
            },
            status: deleteResponse.status,
          };
        }

        return {
          confirmed: false,
          code: "NETWORK_ERROR",
          error: classifyAppError(
            new Error(`Supabase HARD DELETE failed with HTTP ${deleteResponse.status}`),
            deleteResponse.status
          ),
          status: deleteResponse.status,
        };
      }

      const deletedRows = (await deleteResponse.json()) as any[];
      if (Array.isArray(deletedRows) && deletedRows.length > 0) {
        const deletedRow = deletedRows[0];
        const rawMedia = deletedRow?.media_path ? String(deletedRow.media_path).trim() : null;
        return {
          confirmed: true,
          code: "DELETED",
          deletedMediaPath: rawMedia,
          error: null,
          status: deleteResponse.status,
        };
      }

      // 0 baris terhapus: bedakan antara laporan tidak ditemukan vs ditolak oleh policy RLS DELETE
      const verifyResp = await fetch(
        `${this.baseUrl}/rest/v1/reports?id=eq.${encodeURIComponent(cleanId)}&select=id&limit=1`,
        {
          method: "GET",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          signal: controller.signal,
        }
      );

      if (verifyResp.ok) {
        const stillExists = (await verifyResp.json()) as any[];
        if (Array.isArray(stillExists) && stillExists.length > 0) {
          return {
            confirmed: false,
            code: "FORBIDDEN",
            error: {
              ...classifyAppError(
                new Error("DELETE affected 0 rows while record still exists (RLS denied)"),
                403
              ),
              userMessage:
                "Akses ditolak RLS: Akun ini belum memiliki hak DELETE Admin pada database Supabase.",
            },
            status: 403,
          };
        }
      }

      return {
        confirmed: false,
        code: "NOT_FOUND",
        error: {
          ...classifyAppError(new Error("Report not found on remote database"), 404),
          userMessage: "Laporan tidak ditemukan atau sudah dihapus permanen sebelumnya.",
        },
        status: 404,
      };
    } catch (err) {
      return {
        confirmed: false,
        code: "NETWORK_ERROR",
        error: classifyAppError(err),
        status: 0,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export const supabaseRestClient = new SupabaseRestClient();
