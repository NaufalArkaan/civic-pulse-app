/**
 * Civic Pulse - Pertemuan 14 (Alur 3: Form Pelaporan Insiden)
 * UI Integration Test: ReportCreateModal (src/components/reports/ReportCreateModal.tsx)
 *
 * Skenario yang diverifikasi:
 * 1. Validasi inline judul (<5 karakter), deskripsi (<10 karakter), dan koordinat tidak valid.
 * 2. Pemilihan kategori, tingkat keparahan, dan titik cepat Malang mengaktifkan tombol Kirim Laporan.
 * 3. Submit sukses memanggil onSubmit dengan payload bersih, menampilkan status Mengirim..., mereset form, dan menutup modal.
 * 4. Submit gagal menjaga draft input pengguna tetap utuh serta menampilkan pesan galat di layar.
 * 5. Mode Tamu (Read-Only) menampilkan peringatan dan menonaktifkan pengiriman.
 */

import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { ReportCreateModal } from "@/components/reports/ReportCreateModal";
import { documentVault } from "@/services/files/documentVault";
import { supabaseAuthService } from "@/services/supabase/supabaseAuthService";

describe("UI Integration — Alur 3: Form Pelaporan Insiden (ReportCreateModal)", () => {
  beforeEach(() => {
    jest.spyOn(documentVault, "listFiles").mockResolvedValue({
      success: true,
      data: [],
      error: null,
    });
    jest.spyOn(supabaseAuthService, "getCurrentUser").mockReturnValue({
      id: "user-verified-1",
      email: "pelapor@civicpulse.test",
      fullName: "Siti Rahma",
      role: "citizen",
      isGuest: false,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("memvalidasi input judul/deskripsi secara inline dan menonaktifkan tombol kirim sebelum valid", async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await render(
      <ReportCreateModal
        visible={true}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    const submitBtn = screen.getByRole("button", { name: "Kirim Laporan" });
    expect(submitBtn).toBeDisabled();

    // Judul terlalu pendek (< 5 karakter)
    const titleInput = screen.getByLabelText("Judul laporan");
    await fireEvent.changeText(titleInput, "Ret");
    expect(screen.getByText("Judul laporan minimal 5 karakter")).toBeOnTheScreen();
    expect(submitBtn).toBeDisabled();

    // Judul valid, tapi deskripsi terlalu pendek (< 10 karakter)
    await fireEvent.changeText(titleInput, "Retakan Tebing Tlogomas");
    expect(screen.queryByText("Judul laporan minimal 5 karakter")).not.toBeOnTheScreen();

    const descInput = screen.getByLabelText("Deskripsi laporan");
    await fireEvent.changeText(descInput, "Bahaya");
    expect(screen.getByText("Deskripsi minimal 10 karakter")).toBeOnTheScreen();
    expect(submitBtn).toBeDisabled();

    // Deskripsi valid -> tombol Kirim Laporan aktif
    await fireEvent.changeText(descInput, "Terdapat retakan selebar 25cm di bahu jalan raya.");
    expect(screen.queryByText("Deskripsi minimal 10 karakter")).not.toBeOnTheScreen();
    expect(submitBtn).toBeEnabled();
  });

  it("memvalidasi rentang koordinat invalid saat pengguna mengubah latitude/longitude", async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await render(
      <ReportCreateModal
        visible={true}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    await fireEvent.changeText(screen.getByLabelText("Judul laporan"), "Banjir Luapan Saluran");
    await fireEvent.changeText(
      screen.getByLabelText("Deskripsi laporan"),
      "Air meluap ke badan jalan setinggi 40cm."
    );
    await fireEvent.changeText(screen.getByLabelText("Koordinat Latitude"), "140.5");

    await fireEvent.press(screen.getByRole("button", { name: "Kirim Laporan" }));

    expect(
      screen.getByText(/Koordinat tidak valid\. Pastikan latitude \(-90 s\/d 90\)/)
    ).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("mengirim payload laporan lengkap sesuai kategori, keparahan, dan titik cepat lalu menutup modal saat sukses", async () => {
    let resolveSubmit!: (val: { success: boolean; syncOutcome: string }) => void;
    const onSubmit = jest.fn(
      () =>
        new Promise<{ success: boolean; syncOutcome: string }>((resolve) => {
          resolveSubmit = resolve;
        })
    );
    const onClose = jest.fn();

    await render(
      <ReportCreateModal
        visible={true}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    await fireEvent.changeText(
      screen.getByLabelText("Judul laporan"),
      "  Genangan Parah Jl. Tlogomas  "
    );
    await fireEvent.changeText(
      screen.getByLabelText("Deskripsi laporan"),
      "  Saluran tersumbat sampah dan menggenangi rumah warga sekitar.  "
    );

    // Pilih kategori Banjir, keparahan Kritis, dan titik cepat Tlogomas
    await fireEvent.press(screen.getByRole("button", { name: "Banjir" }));
    await fireEvent.press(screen.getByRole("button", { name: "Kritis" }));
    await fireEvent.press(screen.getByRole("button", { name: "Titik cepat Tlogomas" }));

    const pressPromise = fireEvent.press(
      screen.getByRole("button", { name: "Kirim Laporan" })
    );

    // Indikator loading tampil selama pengiriman berlangsung
    await waitFor(() => {
      expect(screen.getByText("Mengirim...")).toBeOnTheScreen();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      title: "Genangan Parah Jl. Tlogomas",
      category: "flood",
      description: "Saluran tersumbat sampah dan menggenangi rumah warga sekitar.",
      status: "submitted",
      coordinate: { latitude: -7.9225, longitude: 112.5982 },
      severity: "high",
      mediaPath: null,
      isSimulation: false,
    });

    await act(async () => {
      resolveSubmit({ success: true, syncOutcome: "confirmed_remote" });
    });
    await pressPromise;

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("mempertahankan input form dan menampilkan pesan error bila pengiriman gagal", async () => {
    const onSubmit = jest.fn(async () => ({
      success: false,
      error: "Koneksi server Supabase terputus",
    }));
    const onClose = jest.fn();

    await render(
      <ReportCreateModal
        visible={true}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );

    const titleInput = screen.getByLabelText("Judul laporan");
    const descInput = screen.getByLabelText("Deskripsi laporan");

    await fireEvent.changeText(titleInput, "Tiang Listrik Miring");
    await fireEvent.changeText(
      descInput,
      "Kabel menjuntai rendah di atas trotoar pejalan kaki."
    );
    await fireEvent.press(screen.getByRole("button", { name: "Kirim Laporan" }));

    await waitFor(() => {
      expect(screen.getByText("Koneksi server Supabase terputus")).toBeOnTheScreen();
    });

    // Modal tetap terbuka dan draft input tidak hilang
    expect(onClose).not.toHaveBeenCalled();
    expect(titleInput.props.value).toBe("Tiang Listrik Miring");
    expect(descInput.props.value).toBe("Kabel menjuntai rendah di atas trotoar pejalan kaki.");
  });

  it("menampilkan banner Mode Pantau (Read-Only) dan menonaktifkan kirim untuk pengguna tamu", async () => {
    jest.spyOn(supabaseAuthService, "getCurrentUser").mockReturnValue({
      id: "guest",
      email: "",
      fullName: "Warga Tamu",
      role: "guest",
      isGuest: true,
    });

    const onSubmit = jest.fn();
    await render(
      <ReportCreateModal
        visible={true}
        onClose={jest.fn()}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByText(/Mode Pantau \(Read-Only\)/)).toBeOnTheScreen();
    expect(screen.getByText("Perlu Akun Terverifikasi (Read-Only)")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Judul laporan"), "Laporan Warga Tamu");
    await fireEvent.changeText(
      screen.getByLabelText("Deskripsi laporan"),
      "Deskripsi cukup panjang untuk menguji tombol."
    );

    const submitBtn = screen.getByRole("button", { name: "Kirim Laporan" });
    expect(submitBtn).toBeDisabled();
    await fireEvent.press(submitBtn);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
