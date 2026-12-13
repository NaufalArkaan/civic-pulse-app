/**
 * Civic Pulse - Pertemuan 14 (Fase 4)
 * Unit Test: Zustand Store — useReportFilterStore
 * Menguji initial state, action filter/sort/scope/selection/sync status,
 * input kosong/invalid, resetFilters vs full reset, serta konsistensi rangkaian action.
 */

import {
  INITIAL_REPORT_FILTER_STATE,
  selectActiveFilterCount,
  selectHasActiveFilters,
  useReportFilterStore,
} from "@/stores/useReportFilterStore";
import type { CivicReportCategory, ReportStatus } from "@/types/report";

describe("Zustand Store — useReportFilterStore", () => {
  beforeEach(() => {
    useReportFilterStore.getState().reset();
  });

  it("memiliki initial state default yang deterministik", () => {
    const state = useReportFilterStore.getState();

    expect(state.query).toBe(INITIAL_REPORT_FILTER_STATE.query);
    expect(state.category).toBe("all");
    expect(state.status).toBe("all");
    expect(state.scopeFilter).toBe("all");
    expect(state.sortBy).toBe("newest");
    expect(state.selectedReportId).toBeNull();
    expect(state.syncStatus).toBe("idle");
    expect(state.lastError).toBeNull();
    expect(selectActiveFilterCount(state)).toBe(0);
    expect(selectHasActiveFilters(state)).toBe(false);
  });

  it("memperbarui query, kategori, status, lingkup, urutan, dan menghitung filter aktif dengan benar", () => {
    const store = useReportFilterStore.getState();

    store.setQuery("banjir tlogomas");
    store.setCategory("flood");
    store.setStatus("verified");
    store.setScopeFilter("my");
    store.setSortBy("severity");

    const state = useReportFilterStore.getState();
    expect(state.query).toBe("banjir tlogomas");
    expect(state.category).toBe("flood");
    expect(state.status).toBe("verified");
    expect(state.scopeFilter).toBe("my");
    expect(state.sortBy).toBe("severity");
    expect(selectActiveFilterCount(state)).toBe(4);
    expect(selectHasActiveFilters(state)).toBe(true);
  });

  it("menolak nilai kategori/status/scope/sort yang tidak valid dan menjaga state tetap konsisten", () => {
    const store = useReportFilterStore.getState();

    store.setCategory("flood");
    store.setCategory("unknown-category" as unknown as CivicReportCategory);
    expect(useReportFilterStore.getState().category).toBe("flood");

    store.setStatus("in_progress");
    store.setStatus("invalid-status" as unknown as ReportStatus);
    expect(useReportFilterStore.getState().status).toBe("in_progress");

    // Query hanya spasi tidak dihitung sebagai filter aktif
    store.setQuery("    ");
    expect(selectActiveFilterCount(useReportFilterStore.getState())).toBe(2);

    // Input non-string pada setQuery dikembalikan ke string kosong aman
    store.setQuery(null as unknown as string);
    expect(useReportFilterStore.getState().query).toBe("");
  });

  it("memodelkan transisi status sinkronisasi (pending -> syncing -> failed -> synced) dan error handling", () => {
    const store = useReportFilterStore.getState();

    store.setSyncStatus("pending");
    expect(useReportFilterStore.getState().syncStatus).toBe("pending");
    expect(useReportFilterStore.getState().lastError).toBeNull();

    store.setSyncStatus("syncing");
    expect(useReportFilterStore.getState().syncStatus).toBe("syncing");

    store.setSyncStatus("failed", "Koneksi terputus saat mengirim outbox");
    expect(useReportFilterStore.getState().syncStatus).toBe("failed");
    expect(useReportFilterStore.getState().lastError).toBe(
      "Koneksi terputus saat mengirim outbox"
    );

    store.clearError();
    expect(useReportFilterStore.getState().lastError).toBeNull();

    // Failed tanpa pesan memakai fallback pesan yang aman
    store.setSyncStatus("failed");
    expect(useReportFilterStore.getState().lastError).toBe("Sinkronisasi gagal.");

    // Transisi ke synced otomatis membersihkan error
    store.setSyncStatus("synced");
    expect(useReportFilterStore.getState().syncStatus).toBe("synced");
    expect(useReportFilterStore.getState().lastError).toBeNull();
  });

  it("membedakan resetFilters (hanya kriteria filter) dengan reset penuh (seluruh state store)", () => {
    const store = useReportFilterStore.getState();

    // Rangkaian beberapa action
    store.setQuery("longsor");
    store.setCategory("landslide");
    store.setStatus("submitted");
    store.setSortBy("oldest");
    store.setScopeFilter("my");
    store.selectReport("  rep_123  ");
    store.setSyncStatus("pending");

    expect(useReportFilterStore.getState().selectedReportId).toBe("rep_123");

    // resetFilters mereset filter & sort, namun mempertahankan scopeFilter, selectedReportId, syncStatus
    store.resetFilters();
    const afterPartialReset = useReportFilterStore.getState();
    expect(afterPartialReset.query).toBe("");
    expect(afterPartialReset.category).toBe("all");
    expect(afterPartialReset.status).toBe("all");
    expect(afterPartialReset.sortBy).toBe("newest");
    expect(afterPartialReset.scopeFilter).toBe("my");
    expect(afterPartialReset.selectedReportId).toBe("rep_123");
    expect(afterPartialReset.syncStatus).toBe("pending");
    expect(selectHasActiveFilters(afterPartialReset)).toBe(false);

    // reset penuh membersihkan seluruh state untuk isolasi test
    store.reset();
    const afterFullReset = useReportFilterStore.getState();
    expect(afterFullReset.scopeFilter).toBe("all");
    expect(afterFullReset.selectedReportId).toBeNull();
    expect(afterFullReset.syncStatus).toBe("idle");
  });
});
