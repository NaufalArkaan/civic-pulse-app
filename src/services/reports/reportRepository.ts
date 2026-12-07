/**
 * Civic Pulse - Pertemuan 11–13
 * Repository: ReportRepository (Orkestrator Supabase PostgREST, SQLite Cache, Outbox & Realtime)
 * Role: Anggota 1 (Senior System Architect & Security Engineer)
 */

import { BehaviorSubject, Observable } from "rxjs";
import { CivicReportSeverity, Report, ReportStatus } from "../../types/report";
import { RepositoryResult, SyncState } from "../../types/sync";
import { SearchCriteria, normalizeQuery } from "../../types/search";
import { reportCacheRepository } from "../database/reportCacheRepository";
import { localReportStore } from "../database/localReportStore";
import { outboxRepository } from "../database/outboxRepository";
import { geofenceConfigService } from "../geofence/geofenceConfigService";
import { supabaseAuthService } from "../supabase/supabaseAuthService";
import { networkService } from "../network/networkService";
import { mockRealtimeProvider } from "../../providers/realtime/MockRealtimeProvider";
import {
  supabaseRestClient,
  validateStatusTransition,
  UserRole,
  HardDeleteOutcomeCode,
} from "../supabase/supabaseClient";
import {
  REPORTS_STORAGE_BUCKET,
  supabaseStorageService,
} from "../supabase/supabaseStorageService";
import { classifyAppError } from "../../utils/errorTaxonomy";
import {
  extractReportStorageObjectPath,
  isAuthenticatedSupabaseJwt,
} from "../../utils/supabaseSecurity";

export type MutationSyncOutcome = "confirmed_remote" | "queued_offline" | "updated_local";

export type MutationRepositoryResult<T> = RepositoryResult<T> & {
  syncOutcome?: MutationSyncOutcome;
  alreadyDeleted?: boolean;
  dbDeleted?: boolean;
  storageDeleted?: boolean;
  storageDeleteFailed?: boolean;
  deleteOutcomeCode?: HardDeleteOutcomeCode;
};

export class ReportRepository {
  private syncStateSubject = new BehaviorSubject<SyncState>("idle");
  // Menyimpan perubahan status/laporan lokal yang lebih baru agar tidak tertimpa fetch lama
  private localOverrides = new Map<string, Report>();

  get syncState$(): Observable<SyncState> {
    return this.syncStateSubject.asObservable();
  }

  getSyncState(): SyncState {
    return this.syncStateSubject.value;
  }

  /**
   * Menggabungkan hasil remote Supabase dengan perubahan lokal terbaru (Timestamp-Wins)
   * dan menerapkan filter kriteria pencarian secara konsisten.
   */
  private mergeAndFilterReports(remoteReports: Report[], criteria?: SearchCriteria): Report[] {
    const mergedMap = new Map<string, Report>();

    for (const remote of remoteReports) {
      const local = this.localOverrides.get(remote.id);
      if (
        local &&
        new Date(local.updatedAt).getTime() >= new Date(remote.updatedAt).getTime()
      ) {
        // Jika remote memiliki URL foto portabel (http/https/data:), utamakan daripada URI lokal perangkat lain
        if (
          remote.mediaPath &&
          (remote.mediaPath.startsWith("http") || remote.mediaPath.startsWith("data:")) &&
          (!local.mediaPath || (!local.mediaPath.startsWith("http") && !local.mediaPath.startsWith("data:")))
        ) {
          local.mediaPath = remote.mediaPath;
        }
        mergedMap.set(remote.id, local);
      } else {
        mergedMap.set(remote.id, remote);
      }
    }

    // Tambahkan laporan baru yang dibuat di lokal namun belum terindeks di halaman pertama remote
    for (const [id, local] of this.localOverrides.entries()) {
      if (!mergedMap.has(id) && !local.deletedAt) {
        mergedMap.set(id, local);
      }
    }

    const norm = criteria ? normalizeQuery(criteria.query) : "";
    const category = criteria?.category && criteria.category !== "all" ? criteria.category : null;
    const status = criteria?.status && criteria.status !== "all" ? criteria.status : null;

    return Array.from(mergedMap.values())
      .filter((r) => {
        if (r.deletedAt) return false;
        if (category && r.category !== category) return false;
        if (status && r.status !== status) return false;
        if (norm) {
          const matchTitle = r.title.toLowerCase().includes(norm);
          const matchDesc = r.description.toLowerCase().includes(norm);
          return matchTitle || matchDesc;
        }
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  /**
   * Mengambil daftar laporan berdasarkan kriteria pencarian dan status jaringan.
   */
  async getReports(criteria?: SearchCriteria): Promise<RepositoryResult<Report[]>> {
    try {
      const isOnline = networkService.getNetworkState().status === "online";

      if (isOnline && supabaseRestClient.isReady()) {
        // Ambil semua laporan aktif lalu terapkan merge & filter agar perubahan status lokal selalu sinkron
        const remote = await supabaseRestClient.fetchReports();
        if (remote.data && !remote.error) {
          // Self-Healing Laporan: Periksa apakah ada laporan lama yang media_path-nya masih berupa file:// lokal.
          // Jika berkas tersebut ada di perangkat ini (perangkat pembuat laporan), unggah ke Supabase Storage
          // agar perangkat lain (seperti HP teman) dapat segera melihat foto yang identik tanpa membebani database dengan Base64.
          for (const r of remote.data) {
            if (r.mediaPath && (r.mediaPath.startsWith("file://") || r.mediaPath.startsWith("content://"))) {
              if (supabaseStorageService.isConfigured()) {
                supabaseStorageService.uploadReportPhotoAsync(r.mediaPath, r.id).then(async (upRes) => {
                  if (upRes.success && upRes.publicUrl) {
                    const healed: Report = {
                      ...r,
                      mediaPath: upRes.publicUrl,
                      updatedAt: new Date().toISOString(),
                    };
                    this.localOverrides.set(r.id, healed);
                    await reportCacheRepository.upsertReport(healed);
                    await supabaseRestClient.upsertReportRemote(healed, `heal_${r.id}_${Date.now()}`);
                  }
                }).catch(() => {});
              }
            }
          }

          // Rekonsiliasi cache SQLite lokal agar laporan yang sudah di-soft-delete di server
          // tidak tersisa di SQLite dan muncul kembali saat offline atau restart.
          const pendingOps = await outboxRepository.getPendingOperations();
          const protectedPendingCreateIds = new Set<string>();
          for (const op of pendingOps) {
            const opType = op.type || op.operation_type;
            if (opType === "CREATE_REPORT" && op.payload?.id) {
              protectedPendingCreateIds.add(String(op.payload.id));
            }
          }

          const activeRemoteIds = new Set(remote.data.map((r) => r.id));
          await reportCacheRepository.reconcileActiveRemoteIds(
            activeRemoteIds,
            protectedPendingCreateIds
          );

          // Bersihkan localOverrides yang sudah tidak ada di daftar aktif server
          // (kecuali laporan baru yang masih mengantre di outbox)
          for (const [overrideId, overrideReport] of this.localOverrides.entries()) {
            if (
              !activeRemoteIds.has(overrideId) &&
              !protectedPendingCreateIds.has(overrideId) &&
              !overrideReport.deletedAt
            ) {
              this.localOverrides.delete(overrideId);
            }
          }

          const mergedAll = this.mergeAndFilterReports(remote.data);
          await reportCacheRepository.upsertReports(mergedAll);

          const filtered = this.mergeAndFilterReports(remote.data, criteria);
          return {
            success: true,
            data: filtered,
            error: null,
            isFromCache: false,
            staleTimestamp: null,
          };
        }
      }

      const cached = await reportCacheRepository.queryReports(criteria);
      const mergedCached = this.mergeAndFilterReports(cached, criteria);

      return {
        success: true,
        data: mergedCached,
        error: null,
        isFromCache: !isOnline || !supabaseRestClient.isReady(),
        staleTimestamp: !isOnline ? new Date().toISOString() : null,
      };
    } catch (err: unknown) {
      const classified = classifyAppError(err);
      return {
        success: false,
        data: null,
        error: classified.userMessage,
      };
    }
  }

  /**
   * Membuat laporan baru dengan dukungan Supabase PostgREST & offline outbox
   */
  async createReport(
    newReportData: Omit<Report, "id" | "createdAt" | "updatedAt">
  ): Promise<MutationRepositoryResult<Report>> {
    if (!newReportData.title || newReportData.title.trim().length < 5) {
      return {
        success: false,
        data: null,
        error: "Judul laporan minimal harus 5 karakter.",
      };
    }

    const reportId = `rep_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const idempotencyKey = `idemp_${reportId}`;

    const currentUser = supabaseAuthService.getCurrentUser();
    const report: Report = {
      ...newReportData,
      id: reportId,
      reporterId: newReportData.reporterId || (currentUser.isGuest ? null : currentUser.id),
      status: "submitted",
      createdAt: now,
      updatedAt: now,
    };

    this.localOverrides.set(report.id, report);
    await reportCacheRepository.upsertReport(report);

    const isOnline = networkService.getNetworkState().status === "online";

    if (isOnline) {
      if (supabaseRestClient.isReady()) {
        // Unggah foto lokal ke Supabase Storage terlebih dahulu.
        // Foto harus berhasil terunggah ke bucket sebelum laporan dikirim ke database publik,
        // sehingga URL publik konsisten di seluruh perangkat tanpa menyimpan Base64 besar di tabel.
        if (
          report.mediaPath &&
          !report.mediaPath.startsWith("http") &&
          !report.mediaPath.startsWith("data:")
        ) {
          if (!supabaseStorageService.isConfigured()) {
            return {
              success: false,
              data: null,
              error: "Supabase Storage belum dikonfigurasi. Pastikan bucket civic-reports-media siap.",
            };
          }

          const uploadRes = await supabaseStorageService.uploadReportPhotoAsync(
            report.mediaPath,
            report.id
          );

          if (!uploadRes.success || !uploadRes.publicUrl) {
            return {
              success: false,
              data: null,
              error: uploadRes.error || "Gagal mengunggah foto ke Supabase Storage. Silakan coba lagi.",
            };
          }

          report.mediaPath = uploadRes.publicUrl;
          this.localOverrides.set(report.id, report);
          await reportCacheRepository.upsertReport(report);
        }

        const remoteRes = await supabaseRestClient.upsertReportRemote(report, idempotencyKey);
        if (!remoteRes.confirmed) {
          await outboxRepository.enqueueOperation("CREATE_REPORT", report, idempotencyKey);
          this.syncStateSubject.next("pending");
          return {
            success: true,
            data: report,
            error: null,
            isFromCache: false,
            syncOutcome: "updated_local",
          };
        }

        return {
          success: true,
          data: report,
          error: null,
          isFromCache: false,
          syncOutcome: "confirmed_remote",
        };
      }

      mockRealtimeProvider.emitSimulatedEvent("INSERT", report);
      return {
        success: true,
        data: report,
        error: null,
        isFromCache: false,
        syncOutcome: "updated_local",
      };
    } else {
      await outboxRepository.enqueueOperation("CREATE_REPORT", report, idempotencyKey);
      this.syncStateSubject.next("pending");

      return {
        success: true,
        data: report,
        error: null,
        isFromCache: true,
        syncOutcome: "queued_offline",
      };
    }
  }

  /**
   * Memperbarui status laporan (Verifikasi -> Proses -> Selesai / Tolak).
   * Dibatasi secara ketat hanya untuk Admin / Petugas BPBD.
   */
  async updateReportStatus(
    reportId: string,
    newStatus: ReportStatus,
    actorRole?: UserRole
  ): Promise<MutationRepositoryResult<Report>> {
    const resolvedRole: UserRole = actorRole ?? supabaseAuthService.getDomainRole();

    let existing =
      this.localOverrides.get(reportId) ||
      (await reportCacheRepository.getReportById(reportId));

    if (!existing) {
      return {
        success: false,
        data: null,
        error: "Laporan tidak ditemukan di pangkalan data.",
      };
    }

    // Validasi otoritatif transisi status & otorisasi peran (Admin/Petugas)
    const transitionCheck = validateStatusTransition(existing.status, newStatus, resolvedRole);
    if (!transitionCheck.valid) {
      return {
        success: false,
        data: null,
        error: transitionCheck.reason,
      };
    }

    const now = new Date().toISOString();
    const updated: Report = {
      ...existing,
      status: newStatus,
      updatedAt: now,
    };

    // 1. Simpan segera ke localOverrides & SQLite Cache agar UI langsung berubah secara deterministik
    this.localOverrides.set(reportId, updated);
    await reportCacheRepository.upsertReport(updated);

    const idempotencyKey = `idemp_status_${reportId}_${newStatus}_${Date.now()}`;
    const isOnline = networkService.getNetworkState().status === "online";

    if (isOnline) {
      if (supabaseRestClient.isReady()) {
        const remoteRes = await supabaseRestClient.updateReportStatusRemote(
          reportId,
          newStatus,
          now
        );

        if (remoteRes.confirmed) {
          return {
            success: true,
            data: updated,
            error: null,
            isFromCache: false,
            syncOutcome: "confirmed_remote",
          };
        }

        // Jika belum terkonfirmasi di remote (misal policy RLS lama), tetap simpan perubahan di aplikasi
        await outboxRepository.enqueueOperation(
          "UPDATE_STATUS",
          { id: reportId, status: newStatus, updatedAt: now },
          idempotencyKey
        );
        return {
          success: true,
          data: updated,
          error: null,
          isFromCache: false,
          syncOutcome: "updated_local",
        };
      }

      return {
        success: true,
        data: updated,
        error: null,
        isFromCache: false,
        syncOutcome: "updated_local",
      };
    } else {
      await outboxRepository.enqueueOperation(
        "UPDATE_STATUS",
        { id: reportId, status: newStatus, updatedAt: now },
        idempotencyKey
      );
      this.syncStateSubject.next("pending");

      return {
        success: true,
        data: updated,
        error: null,
        isFromCache: true,
        syncOutcome: "queued_offline",
      };
    }
  }

  /**
   * Mengubah tingkat urgensi laporan (Severity Override — khusus Admin).
   * Memperbarui warna & radius geofencing di peta secara otomatis.
   */
  async updateReportSeverity(
    reportId: string,
    newSeverity: CivicReportSeverity
  ): Promise<MutationRepositoryResult<Report>> {
    if (!supabaseAuthService.isAdmin()) {
      return {
        success: false,
        data: null,
        error: "Hanya Admin yang berwenang mengubah tingkat urgensi bencana.",
      };
    }

    const existing =
      this.localOverrides.get(reportId) ||
      (await reportCacheRepository.getReportById(reportId));

    if (!existing) {
      return {
        success: false,
        data: null,
        error: "Laporan tidak ditemukan di pangkalan data.",
      };
    }

    if (existing.severity === newSeverity) {
      return {
        success: true,
        data: existing,
        error: null,
        syncOutcome: "updated_local",
      };
    }

    const now = new Date().toISOString();
    const updated: Report = {
      ...existing,
      severity: newSeverity,
      updatedAt: now,
    };

    this.localOverrides.set(reportId, updated);
    await reportCacheRepository.upsertReport(updated);

    const idempotencyKey = `idemp_severity_${reportId}_${newSeverity}_${Date.now()}`;
    const isOnline = networkService.getNetworkState().status === "online";

    if (isOnline && supabaseRestClient.isReady()) {
      const remoteRes = await supabaseRestClient.updateReportSeverityRemote(
        reportId,
        newSeverity,
        now
      );

      if (remoteRes.confirmed) {
        return {
          success: true,
          data: updated,
          error: null,
          isFromCache: false,
          syncOutcome: "confirmed_remote",
        };
      }

      await outboxRepository.enqueueOperation(
        "UPDATE_REPORT",
        { id: reportId, severity: newSeverity, updatedAt: now },
        idempotencyKey
      );
      return {
        success: true,
        data: updated,
        error: null,
        isFromCache: false,
        syncOutcome: "updated_local",
      };
    }

    if (!isOnline) {
      await outboxRepository.enqueueOperation(
        "UPDATE_REPORT",
        { id: reportId, severity: newSeverity, updatedAt: now },
        idempotencyKey
      );
      this.syncStateSubject.next("pending");
      return {
        success: true,
        data: updated,
        error: null,
        isFromCache: true,
        syncOutcome: "queued_offline",
      };
    }

    return {
      success: true,
      data: updated,
      error: null,
      isFromCache: false,
      syncOutcome: "updated_local",
    };
  }

  /**
   * Menghapus laporan secara PERMANEN (SQL HARD DELETE — khusus Admin terverifikasi).
   *
   * Alur & Jaminan Integritas Data:
   * 1. Validasi otorisasi Admin + kepemilikan JWT Supabase terautentikasi.
   * 2. Validasi ID laporan dan koneksi online (HARD DELETE wajib terkonfirmasi database).
   * 3. Menjalankan HTTP DELETE pada `public.reports` (diproteksi RLS `reports_delete_admin_only`).
   *    Record benar-benar dihapus dari database, bukan `UPDATE deleted_at`.
   * 4. Menghapus data lokal (memory override, SQLite `cached_reports`, `localReportStore`,
   *    dan entri zona geofencing dinamis terkait).
   * 5. Memeriksa relasi file lampiran di Supabase Storage (`civic-reports-media`):
   *    - Jika tidak digunakan oleh laporan lain, menghapus file tersebut dari Storage.
   *    - Jika penghapusan Storage gagal, melaporkan kegagalan secara jujur tanpa menyatakan
   *      seluruh proses berhasil.
   */
  async deleteReport(reportId: string): Promise<MutationRepositoryResult<void>> {
    if (!supabaseAuthService.isAdmin()) {
      return {
        success: false,
        data: null,
        dbDeleted: false,
        deleteOutcomeCode: "FORBIDDEN",
        error: "Hanya Admin berwenang yang dapat menghapus laporan secara permanen.",
      };
    }

    const cleanId = typeof reportId === "string" ? reportId.trim() : "";
    if (!cleanId) {
      return {
        success: false,
        data: null,
        dbDeleted: false,
        deleteOutcomeCode: "INVALID_ID",
        error: "ID laporan tidak valid.",
      };
    }

    const isOnline = networkService.getNetworkState().status === "online";
    if (!isOnline) {
      return {
        success: false,
        data: null,
        dbDeleted: false,
        deleteOutcomeCode: "NETWORK_ERROR",
        error:
          "Penghapusan permanen membutuhkan koneksi internet agar langsung terhapus di database.",
      };
    }

    if (!supabaseRestClient.isReady()) {
      return {
        success: false,
        data: null,
        dbDeleted: false,
        deleteOutcomeCode: "CONFIG_ERROR",
        error: "Konfigurasi Supabase belum siap untuk penghapusan permanen.",
      };
    }

    const jwtToken = supabaseAuthService.getJwtAccessToken();
    if (!isAuthenticatedSupabaseJwt(jwtToken)) {
      return {
        success: false,
        data: null,
        dbDeleted: false,
        deleteOutcomeCode: "AUTH_REQUIRED",
        error:
          "Sesi Admin belum terautentikasi ke Supabase. Masuk ulang dengan akun Admin yang terdaftar di Supabase.",
      };
    }

    const existing =
      this.localOverrides.get(cleanId) ||
      (await reportCacheRepository.getReportById(cleanId));

    // 1. Eksekusi SQL HARD DELETE pada database Supabase (protected by RLS FOR DELETE)
    const remoteRes = await supabaseRestClient.hardDeleteReportRemote(cleanId, jwtToken);

    if (!remoteRes.confirmed) {
      if (remoteRes.code === "NOT_FOUND") {
        // Sinkronkan cache lokal bila record memang sudah tidak ada di database
        this.localOverrides.delete(cleanId);
        await reportCacheRepository.hardDeleteReport(cleanId);
        await localReportStore.deleteReport(cleanId).catch(() => {});
        return {
          success: false,
          data: null,
          alreadyDeleted: true,
          dbDeleted: false,
          deleteOutcomeCode: "NOT_FOUND",
          error:
            remoteRes.error?.userMessage ||
            "Laporan tidak ditemukan atau sudah dihapus permanen sebelumnya.",
        };
      }

      // Gagal / ditolak RLS: JANGAN hapus dari tampilan maupun cache lokal
      return {
        success: false,
        data: null,
        dbDeleted: false,
        deleteOutcomeCode: remoteRes.code,
        error:
          remoteRes.error?.userMessage ||
          "Gagal menghapus laporan secara permanen dari database.",
      };
    }

    // 2. Record sudah terhapus permanen di database -> bersihkan cache lokal & zona dinamis
    const now = new Date().toISOString();
    const deletedRecord: Report = existing
      ? { ...existing, updatedAt: now }
      : {
          id: cleanId,
          title: "",
          category: "road-damage",
          description: "",
          status: "rejected",
          coordinate: { latitude: 0, longitude: 0 },
          createdAt: now,
          updatedAt: now,
          severity: "low",
          isSimulation: false,
        };

    this.localOverrides.delete(cleanId);
    await reportCacheRepository.hardDeleteReport(cleanId);
    await localReportStore.deleteReport(cleanId).catch(() => {});
    geofenceConfigService.setZoneEnabled(`report_zone_${cleanId}`, true);
    mockRealtimeProvider.emitSimulatedEvent("DELETE", deletedRecord);

    // 3. Periksa relasi lampiran file di Supabase Storage (`civic-reports-media`)
    const mediaPath = remoteRes.deletedMediaPath || existing?.mediaPath || null;
    const storageObjPath = extractReportStorageObjectPath(mediaPath, REPORTS_STORAGE_BUCKET);

    if (mediaPath && storageObjPath) {
      const refCheck = await supabaseRestClient.countOtherReportsUsingMedia(
        mediaPath,
        cleanId,
        jwtToken
      );

      if (refCheck.error) {
        return {
          success: false,
          data: null,
          dbDeleted: true,
          storageDeleted: false,
          storageDeleteFailed: true,
          deleteOutcomeCode: "STORAGE_DELETE_FAILED",
          syncOutcome: "confirmed_remote",
          error: `Record laporan terhapus dari database, tetapi verifikasi file lampiran gagal: ${refCheck.error}`,
        };
      }

      // Hanya hapus file Storage jika TIDAK dipakai oleh laporan lain
      if (refCheck.count === 0) {
        const storageDel = await supabaseStorageService.deleteReportPhotoAsync(
          mediaPath,
          jwtToken
        );

        if (!storageDel.success) {
          return {
            success: false,
            data: null,
            dbDeleted: true,
            storageDeleted: false,
            storageDeleteFailed: true,
            deleteOutcomeCode: "STORAGE_DELETE_FAILED",
            syncOutcome: "confirmed_remote",
            error: `Record laporan terhapus dari database, namun lampiran foto gagal dihapus dari Storage: ${storageDel.error}`,
          };
        }

        return {
          success: true,
          data: null,
          error: null,
          dbDeleted: true,
          storageDeleted: !storageDel.skipped,
          storageDeleteFailed: false,
          isFromCache: false,
          deleteOutcomeCode: "DELETED",
          syncOutcome: "confirmed_remote",
        };
      }
    }

    return {
      success: true,
      data: null,
      error: null,
      dbDeleted: true,
      storageDeleted: false,
      storageDeleteFailed: false,
      isFromCache: false,
      deleteOutcomeCode: "DELETED",
      syncOutcome: "confirmed_remote",
    };
  }

  /**
   * Mengirim seluruh operasi outbox yang tertunda saat koneksi pulih
   */
  async processOutbox(): Promise<number> {
    const isOnline = networkService.getNetworkState().status === "online";
    if (!isOnline) {
      return 0;
    }

    const pending = await outboxRepository.getPendingOperations();
    if (pending.length === 0) {
      this.syncStateSubject.next("synced");
      return 0;
    }

    this.syncStateSubject.next("syncing");
    let syncedCount = 0;

    for (const op of pending) {
      const opId = op.operationId || op.operation_id || "";
      try {
        await outboxRepository.markProcessing(opId);

        if (op.type === "CREATE_REPORT" || op.operation_type === "CREATE_REPORT") {
          const reportPayload: Report = { ...op.payload };
          // Jika foto masih berupa URI lokal saat dibuat offline, unggah ke Supabase Storage terlebih dahulu.
          // Hanya jika foto berhasil terunggah, laporan dikirim ke Supabase PostgREST dengan URL publik.
          if (
            reportPayload.mediaPath &&
            !reportPayload.mediaPath.startsWith("http") &&
            !reportPayload.mediaPath.startsWith("data:")
          ) {
            let uploadSuccess = false;
            if (supabaseStorageService.isConfigured()) {
              const uploadRes = await supabaseStorageService.uploadReportPhotoAsync(
                reportPayload.mediaPath,
                reportPayload.id
              );
              if (uploadRes.success && uploadRes.publicUrl) {
                reportPayload.mediaPath = uploadRes.publicUrl;
                uploadSuccess = true;
              }
            }

            if (!uploadSuccess) {
              // Jika upload foto gagal, tahan operasi ini di antrean outbox untuk dicoba lagi nanti.
              // JANGAN mengirim URI lokal perangkat ke database publik.
              continue;
            }

            this.localOverrides.set(reportPayload.id, reportPayload);
            await reportCacheRepository.upsertReport(reportPayload);
          }

          if (supabaseRestClient.isReady()) {
            const upsertRes = await supabaseRestClient.upsertReportRemote(
              reportPayload,
              op.idempotencyKey || `idemp_${opId}`
            );
            if (!upsertRes.confirmed) {
              throw new Error(upsertRes.error?.userMessage || "Gagal menyinkronkan laporan ke server.");
            }
          }
        } else if (op.type === "UPDATE_STATUS" || op.operation_type === "UPDATE_STATUS") {
          if (supabaseRestClient.isReady() && op.payload?.id && op.payload?.status) {
            const statusRes = await supabaseRestClient.updateReportStatusRemote(
              op.payload.id,
              op.payload.status,
              op.payload.updatedAt || new Date().toISOString()
            );
            if (!statusRes.confirmed) {
              throw new Error(statusRes.error?.userMessage || "Gagal menyinkronkan status laporan.");
            }
          }
        } else if (op.type === "UPDATE_REPORT" || op.operation_type === "UPDATE_REPORT") {
          if (supabaseRestClient.isReady() && op.payload?.id && op.payload?.severity) {
            const sevRes = await supabaseRestClient.updateReportSeverityRemote(
              op.payload.id,
              op.payload.severity,
              op.payload.updatedAt || new Date().toISOString()
            );
            if (!sevRes.confirmed) {
              throw new Error(sevRes.error?.userMessage || "Gagal menyinkronkan urgensi laporan.");
            }
          }
        } else if (op.type === "DELETE_REPORT" || op.operation_type === "DELETE_REPORT") {
          if (supabaseRestClient.isReady() && op.payload?.id) {
            const delRes = await supabaseRestClient.hardDeleteReportRemote(
              op.payload.id,
              supabaseAuthService.getJwtAccessToken()
            );
            if (!delRes.confirmed && delRes.code !== "NOT_FOUND") {
              throw new Error(
                delRes.error?.userMessage || "Gagal menyinkronkan penghapusan permanen ke server."
              );
            }
          }
        }

        await outboxRepository.markSynced(opId);
        syncedCount += 1;
      } catch (err: any) {
        await outboxRepository.markFailed(opId, err?.message || "Sinkronisasi gagal");
      }
    }

    const remaining = await outboxRepository.getPendingOperations();
    this.syncStateSubject.next(remaining.length === 0 ? "synced" : "failed");

    return syncedCount;
  }
}

export const reportRepository = new ReportRepository();
