/**
 * Civic Pulse - Modul Feed Laporan & Filter Reaktif (SDG 11)
 * Store: useReportFilterStore (Zustand)
 * Mengelola state lingkup tab, pengurutan, kriteria filter UI, pemilihan laporan,
 * dan status sinkronisasi/error feed laporan secara deterministik dan mudah diuji.
 */

import { create } from "zustand";
import type { CivicReportCategory, ReportStatus } from "../types/report";
import type { SyncState } from "../types/sync";

export type ReportScopeFilter = "all" | "my";
export type ReportSortMode = "newest" | "severity" | "oldest";

const VALID_CATEGORIES = new Set<CivicReportCategory | "all">([
  "all",
  "road-damage",
  "flood",
  "landslide",
  "street-light",
]);

const VALID_STATUSES = new Set<ReportStatus | "all">([
  "all",
  "submitted",
  "verified",
  "in_progress",
  "resolved",
  "rejected",
]);

const VALID_SCOPES = new Set<ReportScopeFilter>(["all", "my"]);
const VALID_SORT_MODES = new Set<ReportSortMode>(["newest", "severity", "oldest"]);
const VALID_SYNC_STATES = new Set<SyncState>([
  "idle",
  "pending",
  "syncing",
  "synced",
  "failed",
]);

export interface ReportFilterStoreState {
  query: string;
  category: CivicReportCategory | "all";
  status: ReportStatus | "all";
  scopeFilter: ReportScopeFilter;
  sortBy: ReportSortMode;
  selectedReportId: string | null;
  syncStatus: SyncState;
  lastError: string | null;
}

export interface ReportFilterStoreActions {
  setQuery: (query: string) => void;
  setCategory: (category: CivicReportCategory | "all") => void;
  setStatus: (status: ReportStatus | "all") => void;
  setScopeFilter: (scope: ReportScopeFilter) => void;
  setSortBy: (sortBy: ReportSortMode) => void;
  selectReport: (reportId: string | null) => void;
  setSyncStatus: (syncStatus: SyncState, error?: string | null) => void;
  clearError: () => void;
  resetFilters: () => void;
  reset: () => void;
}

export type ReportFilterStore = ReportFilterStoreState & ReportFilterStoreActions;

export const INITIAL_REPORT_FILTER_STATE: ReportFilterStoreState = {
  query: "",
  category: "all",
  status: "all",
  scopeFilter: "all",
  sortBy: "newest",
  selectedReportId: null,
  syncStatus: "idle",
  lastError: null,
};

export const useReportFilterStore = create<ReportFilterStore>((set) => ({
  ...INITIAL_REPORT_FILTER_STATE,

  setQuery: (query) => {
    set({ query: typeof query === "string" ? query : "" });
  },

  setCategory: (category) => {
    if (!VALID_CATEGORIES.has(category)) return;
    set({ category });
  },

  setStatus: (status) => {
    if (!VALID_STATUSES.has(status)) return;
    set({ status });
  },

  setScopeFilter: (scopeFilter) => {
    if (!VALID_SCOPES.has(scopeFilter)) return;
    set({ scopeFilter });
  },

  setSortBy: (sortBy) => {
    if (!VALID_SORT_MODES.has(sortBy)) return;
    set({ sortBy });
  },

  selectReport: (reportId) => {
    if (reportId === null) {
      set({ selectedReportId: null });
      return;
    }
    const clean = typeof reportId === "string" ? reportId.trim() : "";
    set({ selectedReportId: clean || null });
  },

  setSyncStatus: (syncStatus, error = null) => {
    if (!VALID_SYNC_STATES.has(syncStatus)) return;
    set({
      syncStatus,
      lastError: syncStatus === "failed" ? error || "Sinkronisasi gagal." : null,
    });
  },

  clearError: () => {
    set({ lastError: null });
  },

  resetFilters: () => {
    set({
      query: "",
      category: "all",
      status: "all",
      sortBy: "newest",
    });
  },

  reset: () => {
    set({ ...INITIAL_REPORT_FILTER_STATE });
  },
}));

/**
 * Selectors untuk menghitung jumlah filter aktif dan status filter
 */
export const selectActiveFilterCount = (state: ReportFilterStoreState): number => {
  let count = 0;
  if (state.query.trim().length > 0) count += 1;
  if (state.category !== "all") count += 1;
  if (state.status !== "all") count += 1;
  if (state.sortBy !== "newest") count += 1;
  return count;
};

export const selectHasActiveFilters = (state: ReportFilterStoreState): boolean =>
  selectActiveFilterCount(state) > 0;
