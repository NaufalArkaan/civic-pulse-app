/**
 * Civic Pulse - Pertemuan 14 (Alur 4: Dialog Autentikasi & Pemulihan Akun)
 * UI Integration Test: AuthModal (src/components/auth/AuthModal.tsx)
 *
 * Skenario yang diverifikasi:
 * 1. Login warga berhasil memanggil supabaseAuthService.signIn, onSuccess, dan menutup modal.
 * 2. Login gagal menampilkan pesan galat tanpa menutup dialog agar pengguna dapat memperbaiki input.
 * 3. Registrasi baru memanggil signUp, lalu memindahkan pengguna ke tab Masuk dengan email terisi & pesan sukses.
 * 4. Navigasi antar mode (Masuk -> Lupa kata sandi -> Kembali ke Masuk) berfungsi dengan baik.
 */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { AuthModal } from "@/components/auth/AuthModal";
import { supabaseAuthService } from "@/services/supabase/supabaseAuthService";

describe("UI Integration — Alur 4: Dialog Autentikasi (AuthModal)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("berhasil masuk akun warga dan memicu callback onSuccess serta onClose", async () => {
    const signInSpy = jest.spyOn(supabaseAuthService, "signIn").mockResolvedValue({
      success: true,
      user: {
        id: "user-101",
        email: "andi@civicpulse.test",
        fullName: "Andi Pratama",
        role: "citizen",
        isGuest: false,
      },
    });
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    await render(
      <AuthModal
        visible={true}
        initialMode="login"
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    await fireEvent.changeText(screen.getByLabelText("Email"), "andi@civicpulse.test");
    await fireEvent.changeText(screen.getByLabelText("Kata Sandi"), "Rahasia123");
    await fireEvent.press(screen.getByRole("button", { name: "Masuk Sekarang" }));

    await waitFor(() => {
      expect(signInSpy).toHaveBeenCalledWith("andi@civicpulse.test", "Rahasia123");
    });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  it("menampilkan pesan galat saat kredensial login ditolak dan mempertahankan dialog tetap terbuka", async () => {
    jest.spyOn(supabaseAuthService, "signIn").mockResolvedValue({
      success: false,
      error: "Email atau kata sandi salah.",
    });
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    await render(
      <AuthModal
        visible={true}
        initialMode="login"
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    await fireEvent.changeText(screen.getByLabelText("Email"), "salah@civicpulse.test");
    await fireEvent.changeText(screen.getByLabelText("Kata Sandi"), "123456");
    await fireEvent.press(screen.getByRole("button", { name: "Masuk Sekarang" }));

    await waitFor(() => {
      expect(screen.getByText("Email atau kata sandi salah.")).toBeOnTheScreen();
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("beralih ke tab Daftar Baru, mengirim registrasi, lalu kembali ke mode Masuk dengan konfirmasi", async () => {
    const signUpSpy = jest.spyOn(supabaseAuthService, "signUp").mockResolvedValue({
      success: true,
      user: {
        id: "user-102",
        email: "budi@civicpulse.test",
        fullName: "Budi Santoso",
        role: "citizen",
        isGuest: false,
      },
      message: "Pendaftaran berhasil! Silakan masuk menggunakan email dan kata sandi Anda.",
    });

    await render(
      <AuthModal
        visible={true}
        initialMode="login"
        onClose={jest.fn()}
      />
    );

    // Beralih ke tab Daftar Baru
    await fireEvent.press(screen.getByRole("button", { name: "Tab Daftar Baru" }));
    expect(screen.getByText("Daftar Akun Warga")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Nama Lengkap Pelapor"), "Budi Santoso");
    await fireEvent.changeText(screen.getByLabelText("Email"), "budi@civicpulse.test");
    await fireEvent.changeText(screen.getByLabelText("Nomor Telepon"), "081234567890");
    await fireEvent.changeText(screen.getByLabelText("Kata Sandi"), "PasswordAman99");

    await fireEvent.press(screen.getByRole("button", { name: "Daftar Akun" }));

    await waitFor(() => {
      expect(signUpSpy).toHaveBeenCalledWith(
        "budi@civicpulse.test",
        "PasswordAman99",
        "Budi Santoso",
        "081234567890"
      );
    });

    // Kembali ke mode Masuk dengan pesan sukses dan email terisi
    await waitFor(() => {
      expect(
        screen.getByText(
          "Pendaftaran berhasil! Silakan masuk menggunakan email dan kata sandi Anda."
        )
      ).toBeOnTheScreen();
    });
    expect(screen.getByText("Masuk Akun")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email").props.value).toBe("budi@civicpulse.test");
  });

  it("beralih ke mode Lupa Kata Sandi dan memicu resetPassword", async () => {
    const resetSpy = jest.spyOn(supabaseAuthService, "resetPassword").mockResolvedValue({
      success: true,
    });

    await render(
      <AuthModal
        visible={true}
        initialMode="login"
        onClose={jest.fn()}
      />
    );

    await fireEvent.press(screen.getByRole("button", { name: "Lupa kata sandi?" }));
    expect(screen.getByText("Lupa Kata Sandi")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Email"), "lupa@civicpulse.test");
    await fireEvent.press(screen.getByRole("button", { name: "Kirim Tautan Reset" }));

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith("lupa@civicpulse.test");
      expect(
        screen.getByText("Instruksi pemulihan kata sandi telah dikirim ke email Anda.")
      ).toBeOnTheScreen();
    });
  });
});
