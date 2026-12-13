/**
 * Civic Pulse - Pertemuan 14 (Alur 1: Daftar Laporan & Status Offline/Sinkronisasi)
 * UI Integration Test: ReportList, ReportItem, ReportSkeletonList, ReportSyncBanner
 *
 * Skenario yang diverifikasi:
 * 1. Initial loading menampilkan skeleton loader tanpa memunculkan empty state.
 * 2. Data tampil lengkap (judul, kategori, status, urgensi) dan interaksi tekan kartu / aksi admin.
 * 3. Empty state tampil saat hasil nihil beserta tombol Reset Filter yang berfungsi.
 * 4. Offline cache & refreshing state tetap menjaga daftar tetap terbaca sembari menampilkan notice lokal.
 * 5. ReportSyncBanner membedakan status Online, Offline/Cache Lokal, Pending/Kirim Antrean, dan Gagal Sinkron.
 */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { ReportList } from "@/components/reports/ReportList";
import { ReportSyncBanner } from "@/components/reports/ReportSyncBanner";
import { networkService } from "@/services/network/networkService";
import type { Report } from "@/types/report";

const SAMPLE_REPORTS: Report[] = [
  {
    id: "rep-ui-1",
    reporterId: "user-1",
    title: "Banjir Genangan Jalan Tlogomas",
    category: "flood",
    description: "Ketinggian air 45cm menutup separuh badan jalan raya utama.",
    status: "submitted",
    coordinate: { latitude: -7.9225, longitude: 112.5982 },
    severity: "high",
    createdAt: "2026-12-10T08:30:00.000Z",
    updatedAt: "2026-12-10T08:30:00.000Z",
    isSimulation: false,
  },
  {
    id: "rep-ui-2",
    reporterId: "user-2",
    title: "Lampu PJU Padam Simpang Veteran",
    category: "street-light",
    description: "Tiga tiang penerangan mati total sejak kemarin malam.",
    status: "verified",
    coordinate: { latitude: -7.9541, longitude: 112.6142 },
    severity: "medium",
    createdAt: "2026-12-09T19:00:00.000Z",
    updatedAt: "2026-12-09T20:00:00.000Z",
    isSimulation: false,
  },
];

describe("UI Integration — Alur 1: Daftar Laporan & Status Offline/Sinkronisasi", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("menampilkan skeleton loader saat initial loading (loading=true, reports=[])", async () => {
    await render(
      <ReportList
        reports={[]}
        loading={true}
        isFromCache={false}
      />
    );

    expect(screen.getByLabelText("Memuat daftar laporan")).toBeOnTheScreen();
    expect(screen.queryByText("Tidak ada laporan")).not.toBeOnTheScreen();
  });

  it("merender daftar laporan beserta atribut status, kategori, urgensi, dan merespons penekanan kartu & aksi status", async () => {
    const onPressItem = jest.fn();
    const onUpdateStatus = jest.fn();

    await render(
      <ReportList
        reports={SAMPLE_REPORTS}
        loading={false}
        isFromCache={false}
        onPressItem={onPressItem}
        onUpdateStatus={onUpdateStatus}
      />
    );

    // Pastikan tidak ada skeleton maupun empty state
    expect(screen.queryByLabelText("Memuat daftar laporan")).not.toBeOnTheScreen();
    expect(screen.queryByText("Tidak ada laporan")).not.toBeOnTheScreen();

    // Verifikasi teks konten terlihat oleh pengguna
    expect(screen.getByText("Banjir Genangan Jalan Tlogomas")).toBeOnTheScreen();
    expect(screen.getByText("Lampu PJU Padam Simpang Veteran")).toBeOnTheScreen();
    expect(screen.getByText("Banjir")).toBeOnTheScreen();
    expect(screen.getByText("Lampu PJU")).toBeOnTheScreen();
    expect(screen.getByText("Diajukan")).toBeOnTheScreen();
    expect(screen.getByText("Terverifikasi")).toBeOnTheScreen();
    expect(screen.getByText("Kritis")).toBeOnTheScreen();
    expect(screen.getByText("Sedang")).toBeOnTheScreen();

    // Interaksi tekan kartu laporan pertama
    await fireEvent.press(
      screen.getByRole("button", {
        name: /Laporan Banjir: Banjir Genangan Jalan Tlogomas/,
      })
    );
    expect(onPressItem).toHaveBeenCalledTimes(1);
    expect(onPressItem).toHaveBeenCalledWith(SAMPLE_REPORTS[0]);

    // Interaksi tombol aksi cepat status (Verifikasi untuk status 'submitted')
    await fireEvent.press(screen.getByRole("button", { name: "Verifikasi laporan ini" }));
    expect(onUpdateStatus).toHaveBeenCalledTimes(1);
    expect(onUpdateStatus).toHaveBeenCalledWith("rep-ui-1", "verified");
  });

  it("menampilkan empty state dan memicu onResetFilters saat tombol Reset Filter ditekan", async () => {
    const onResetFilters = jest.fn();

    await render(
      <ReportList
        reports={[]}
        loading={false}
        isFromCache={false}
        onResetFilters={onResetFilters}
      />
    );

    expect(screen.getByText("Tidak ada laporan")).toBeOnTheScreen();
    const resetBtn = screen.getByRole("button", { name: "Reset semua filter" });
    expect(resetBtn).toBeOnTheScreen();

    await fireEvent.press(resetBtn);
    expect(onResetFilters).toHaveBeenCalledTimes(1);
  });

  it("mempertahankan data cache saat offline/refreshing dan menampilkan banner notice tanpa menghapus kartu", async () => {
    await render(
      <ReportList
        reports={SAMPLE_REPORTS}
        loading={true}
        isFromCache={true}
      />
    );

    // Data laporan tetap terlihat di layar (bukan diganti skeleton)
    expect(screen.queryByLabelText("Memuat daftar laporan")).not.toBeOnTheScreen();
    expect(screen.getByText("Banjir Genangan Jalan Tlogomas")).toBeOnTheScreen();
    expect(
      screen.getByText("Menampilkan data tersimpan secara lokal (mode offline)")
    ).toBeOnTheScreen();
    expect(screen.getByText("Memperbarui daftar...")).toBeOnTheScreen();
  });

  it("merender status ReportSyncBanner untuk mode online, offline cache, pending outbox, dan gagal sinkron", async () => {
    const onProcessOutbox = jest.fn();
    const onSimulateRealtime = jest.fn();
    const simSpy = jest.spyOn(networkService, "simulateNetworkState").mockImplementation(() => {});

    // 1. Kondisi Offline + Pending Outbox
    const { rerender } = await render(
      <ReportSyncBanner
        networkState={{
          isConnected: false,
          isInternetReachable: false,
          status: "offline",
          type: "none",
        }}
        syncState="pending"
        onProcessOutbox={onProcessOutbox}
        onSimulateRealtime={onSimulateRealtime}
      />
    );

    expect(screen.getByText("Offline")).toBeOnTheScreen();
    expect(screen.getByText("Kirim Antrean")).toBeOnTheScreen();

    // Menekan tombol kirim antrean outbox
    await fireEvent.press(
      screen.getByRole("button", { name: "Kirim antrean laporan offline sekarang" })
    );
    expect(onProcessOutbox).toHaveBeenCalledTimes(1);

    // 2. Kondisi Offline + Idle -> harus jujur menampilkan Cache Lokal
    await rerender(
      <ReportSyncBanner
        networkState={{
          isConnected: false,
          isInternetReachable: false,
          status: "offline",
          type: "none",
        }}
        syncState="idle"
        onProcessOutbox={onProcessOutbox}
        onSimulateRealtime={onSimulateRealtime}
      />
    );
    expect(screen.getByText("Cache Lokal")).toBeOnTheScreen();

    // Menekan toggle simulasi untuk kembali ke Online
    await fireEvent.press(screen.getByRole("button", { name: "Kembali ke mode online" }));
    expect(simSpy).toHaveBeenCalledWith("online");

    // 3. Kondisi Online + Gagal Sinkron -> menampilkan chip Gagal Sinkron yang bisa diketuk retry
    await rerender(
      <ReportSyncBanner
        networkState={{
          isConnected: true,
          isInternetReachable: true,
          status: "online",
          type: "wifi",
        }}
        syncState="failed"
        onProcessOutbox={onProcessOutbox}
        onSimulateRealtime={onSimulateRealtime}
      />
    );
    expect(screen.getByText("Online")).toBeOnTheScreen();
    expect(screen.getByText("Gagal Sinkron")).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole("button", { name: "Kirim antrean laporan offline sekarang" })
    );
    expect(onProcessOutbox).toHaveBeenCalledTimes(2);
  });
});
