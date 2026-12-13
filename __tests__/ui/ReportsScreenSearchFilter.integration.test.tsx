/**
 * Civic Pulse - Pertemuan 14 (Alur 2: Pencarian, Filter, Detail & Error/Retry Laporan)
 * UI Integration Test: ReportsScreen (src/app/reports.tsx)
 *
 * Boundary Mocking:
 * - Mock hanya pada boundary eksternal/service: `reportRepository`, `reportRealtimeService`, `supabaseAuthService`, `expo-router`, `networkService`.
 * - Tidak me-mock komponen utama (`ReportsScreen`, `ReportSearchBar`, `ReportFilterBar`, `ReportFilterBottomSheet`, `ReportList`, `ReportItem`)
 *   maupun Zustand store (`useReportFilterStore`) & RxJS pipeline (`reportSearchService`).
 */

import React from "react";
import { Alert } from "react-native";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ReportsScreen from "@/app/reports";
import { reportRepository } from "@/services/reports/reportRepository";
import { reportRealtimeService } from "@/services/reports/reportRealtimeService";
import { supabaseAuthService } from "@/services/supabase/supabaseAuthService";
import { reportSearchService } from "@/services/reports/reportSearchService";
import { useReportFilterStore } from "@/stores/useReportFilterStore";
import { networkService } from "@/services/network/networkService";
import type { Report } from "@/types/report";
import type { SearchCriteria } from "@/types/search";

const MOCK_REPORTS_DB: Report[] = [
  {
    id: "rep-1",
    reporterId: "user-citizen-1",
    title: "Genangan Banjir Jl. Soekarno Hatta",
    category: "flood",
    description: "Drainase tersumbat menyebabkan air meluap hingga 35cm di depan polinema.",
    status: "submitted",
    coordinate: { latitude: -7.9418, longitude: 112.6165 },
    severity: "high",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:00.000Z",
    isSimulation: false,
  },
  {
    id: "rep-2",
    reporterId: "user-citizen-2",
    title: "Jalan Berlubang Pertigaan Tlogomas",
    category: "road-damage",
    description: "Aspal amblas berdiameter 1 meter membahayakan pengendara roda dua.",
    status: "verified",
    coordinate: { latitude: -7.9225, longitude: 112.5982 },
    severity: "medium",
    createdAt: "2026-12-11T09:00:00.000Z",
    updatedAt: "2026-12-11T11:00:00.000Z",
    isSimulation: false,
  },
  {
    id: "rep-3",
    reporterId: "user-citizen-1",
    title: "Lampu PJU Mati Total Veteran",
    category: "street-light",
    description: "Area pejalan kaki gelap gulita sepanjang 200 meter.",
    status: "resolved",
    coordinate: { latitude: -7.9541, longitude: 112.6142 },
    severity: "low",
    createdAt: "2026-12-10T07:00:00.000Z",
    updatedAt: "2026-12-10T18:00:00.000Z",
    isSimulation: false,
  },
];

function filterReports(data: Report[], criteria?: SearchCriteria): Report[] {
  return data.filter((r) => {
    if (criteria?.category && criteria.category !== "all" && r.category !== criteria.category) {
      return false;
    }
    if (criteria?.status && criteria.status !== "all" && r.status !== criteria.status) {
      return false;
    }
    const q = (criteria?.query || "").trim().toLowerCase();
    if (q) {
      const hay = `${r.title} ${r.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

describe("UI Integration — Alur 2: Pencarian, Filter, Detail & Error State pada ReportsScreen", () => {
  beforeEach(() => {
    useReportFilterStore.getState().reset();
    reportSearchService.setCriteria({ query: "", category: "all", status: "all" });

    jest.spyOn(reportRealtimeService, "start").mockImplementation(() => {});
    jest.spyOn(reportRealtimeService, "stop").mockImplementation(() => {});
    jest.spyOn(reportRealtimeService, "getActiveProviderName").mockReturnValue("Mock Test Provider");
    jest.spyOn(networkService, "getNetworkState").mockReturnValue({
      isConnected: true,
      isInternetReachable: true,
      status: "online",
      type: "wifi",
    });

    jest.spyOn(supabaseAuthService, "getCurrentUser").mockReturnValue({
      id: "user-citizen-1",
      email: "warga@civicpulse.test",
      fullName: "Warga Terverifikasi",
      role: "citizen",
      isGuest: false,
    });
    jest.spyOn(supabaseAuthService, "onAuthStateChange").mockImplementation(() => () => {});
    jest.spyOn(supabaseAuthService, "isAdmin").mockReturnValue(false);

    jest.spyOn(reportRepository, "getReports").mockImplementation(async (criteria) => ({
      success: true,
      data: filterReports(MOCK_REPORTS_DB, criteria),
      error: null,
      isFromCache: false,
      staleTimestamp: null,
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("memuat daftar laporan, memproses pencarian teks RxJS (debounce 300ms), dan membersihkan kata kunci", async () => {
    await render(<ReportsScreen />);

    await waitFor(
      () => {
        expect(screen.getByText("3 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );

    // Ketik kata kunci pencarian 'tlogomas'
    const searchInput = screen.getByLabelText("Kolom pencarian laporan");
    await fireEvent.changeText(searchInput, "tlogomas");

    await waitFor(
      () => {
        expect(screen.getByText("1 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );
    expect(screen.getByText("Jalan Berlubang Pertigaan Tlogomas")).toBeOnTheScreen();
    expect(screen.queryByText("Genangan Banjir Jl. Soekarno Hatta")).not.toBeOnTheScreen();

    // Tekan tombol clear pencarian
    await fireEvent.press(screen.getByRole("button", { name: "Hapus kata kunci pencarian" }));

    await waitFor(
      () => {
        expect(screen.getByText("3 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );
  });

  it("menerapkan filter kategori cepat, bottom sheet filter status/urutan, dan reset filter", async () => {
    await render(<ReportsScreen />);

    await waitFor(
      () => {
        expect(screen.getByText("3 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );

    // 1. Klik chip kategori 'Banjir'
    await fireEvent.press(screen.getByRole("button", { name: "Filter kategori Banjir" }));

    await waitFor(
      () => {
        expect(screen.getByText("1 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );
    expect(screen.getByText("Genangan Banjir Jl. Soekarno Hatta")).toBeOnTheScreen();

    // 2. Reset via chip Reset inline
    await fireEvent.press(screen.getByRole("button", { name: "Reset semua filter" }));

    await waitFor(
      () => {
        expect(screen.getByText("3 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );

    // 3. Buka Filter & Urutkan Bottom Sheet, pilih status 'Terverifikasi' + Terapkan
    await fireEvent.press(screen.getByRole("button", { name: "Buka filter dan urutan laporan" }));
    expect(screen.getByText("Filter & Urutkan")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Terverifikasi" }));
    await fireEvent.press(screen.getByRole("button", { name: "Terapkan filter laporan" }));

    await waitFor(
      () => {
        expect(screen.getByText("1 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );
    expect(screen.getByText("Jalan Berlubang Pertigaan Tlogomas")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Buka filter laporan, 1 filter aktif" })
    ).toBeOnTheScreen();
  });

  it("membuka modal detail laporan saat kartu ditekan dan menutupnya dengan tombol Tutup", async () => {
    await render(<ReportsScreen />);

    await waitFor(
      () => {
        expect(screen.getByText("Genangan Banjir Jl. Soekarno Hatta")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );

    // Tekan kartu laporan Banjir
    await fireEvent.press(
      screen.getByRole("button", {
        name: /Laporan Banjir: Genangan Banjir Jl\. Soekarno Hatta/,
      })
    );

    expect(screen.getByText("-7.9418, 112.6165")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tutup modal rincian" })).toBeOnTheScreen();

    // Tutup modal detail
    await fireEvent.press(screen.getByRole("button", { name: "Tutup modal rincian" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Tutup modal rincian" })).not.toBeOnTheScreen();
    });
  });

  it("menampilkan error state ketika repository gagal dan dapat pulih melalui tombol Coba Lagi", async () => {
    jest
      .spyOn(reportRepository, "getReports")
      .mockResolvedValueOnce({
        success: false,
        data: null,
        error: "Server tidak merespons (Timeout 504)",
      })
      .mockResolvedValueOnce({
        success: true,
        data: MOCK_REPORTS_DB,
        error: null,
        isFromCache: false,
        staleTimestamp: null,
      });

    await render(<ReportsScreen />);

    await waitFor(
      () => {
        expect(
          screen.getByText("Waktu koneksi ke server habis karena jaringan lambat.")
        ).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );

    const retryBtn = screen.getByRole("button", { name: "Coba muat ulang laporan" });
    expect(retryBtn).toBeOnTheScreen();

    await fireEvent.press(retryBtn);

    await waitFor(
      () => {
        expect(screen.getByText("3 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );
    expect(
      screen.queryByText("Waktu koneksi ke server habis karena jaringan lambat.")
    ).not.toBeOnTheScreen();
  });

  it("memfilter tab Laporan Saya untuk warga terverifikasi dan menampilkan guard untuk mode tamu", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    await render(<ReportsScreen />);

    await waitFor(
      () => {
        expect(screen.getByText("3 laporan ditemukan")).toBeOnTheScreen();
      },
      { timeout: 2500 }
    );

    // Warga terverifikasi memiliki 2 laporan ('rep-1' dan 'rep-3')
    await fireEvent.press(screen.getByRole("tab", { name: "Laporan Saya" }));
    await waitFor(() => {
      expect(screen.getByText("2 laporan ditemukan")).toBeOnTheScreen();
    });
    expect(screen.queryByText("Jalan Berlubang Pertigaan Tlogomas")).not.toBeOnTheScreen();

    // Ubah auth menjadi Guest dan coba ketuk Laporan Saya
    jest.spyOn(supabaseAuthService, "getCurrentUser").mockReturnValue({
      id: "guest",
      email: "",
      fullName: "Warga Tamu",
      role: "guest",
      isGuest: true,
    });
    await fireEvent.press(screen.getByRole("tab", { name: "Semua (3)" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Laporan Saya" }));

    expect(alertSpy).toHaveBeenCalledWith(
      "Akses Laporan Saya",
      expect.stringContaining("Masuk dengan akun terverifikasi"),
      expect.any(Array)
    );
  });
});
