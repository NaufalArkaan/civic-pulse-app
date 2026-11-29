/**
 * Civic Pulse - Modul Otentikasi Supabase
 * Service: SupabaseAuthService
 * Role: Anggota 1 (Lead System Architect & Security Engineer)
 *
 * Mendukung:
 * - Mode Tamu (Guest Mode) default tanpa hambatan bagi warga
 * - Registrasi Akun Warga & Petugas via Supabase GoTrue Auth
 * - Login dengan Email & Password
 * - Manajemen Sesi & Token di Hardware Keystore (expo-secure-store)
 * - Pemulihan Kata Sandi & Pembaruan Profil
 * - Event Listener Real-Time Perubahan Status Sesi
 */

import { secureStorage } from "../secure/secureStorage";
import { SECURE_STORAGE_KEYS } from "../../types/secure";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: "guest" | "citizen" | "officer";
  isGuest: boolean;
  createdAt?: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  user: AuthUser;
  expiresAt?: number;
}

type AuthStateListener = (user: AuthUser) => void;

class SupabaseAuthService {
  private baseUrl: string;
  private anonKey: string;
  private currentUser: AuthUser;
  private currentSession: AuthSession | null = null;
  private listeners: Set<AuthStateListener> = new Set();
  private isInitialized = false;

  constructor() {
    this.baseUrl = (
      process.env.EXPO_PUBLIC_SUPABASE_URL || "https://vxipkokxhkfprlbrmkaq.supabase.co"
    ).replace(/\/+$/, "");
    this.anonKey =
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
      "sb_publishable_1NOEEGpIfqaXRfSyqEt2WQ_Zv02XvK-";

    // Default: Mode Tamu (Guest Mode)
    this.currentUser = {
      id: "guest",
      email: "",
      fullName: "Warga Tamu",
      role: "guest",
      isGuest: true,
    };
  }

  /**
   * Inisialisasi sesi dari Hardware Keystore saat aplikasi dibuka
   */
  async init(): Promise<AuthUser> {
    if (this.isInitialized) return this.currentUser;

    try {
      const tokenRes = await secureStorage.getSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN);
      if (tokenRes.success && tokenRes.data && tokenRes.data.startsWith("ey")) {
        // Token JWT tersimpan, verifikasi ke Supabase Auth
        const verifyRes = await fetch(`${this.baseUrl}/auth/v1/user`, {
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${tokenRes.data}`,
          },
        });

        if (verifyRes.ok) {
          const userData = await verifyRes.json();
          this.currentUser = {
            id: userData.id,
            email: userData.email || "",
            fullName: userData.user_metadata?.full_name || "Warga Terdaftar",
            phone: userData.user_metadata?.phone || null,
            role: (userData.user_metadata?.role as any) || "citizen",
            isGuest: false,
            createdAt: userData.created_at,
          };
          this.currentSession = {
            accessToken: tokenRes.data,
            user: this.currentUser,
          };
        }
      }
    } catch {
      // Fail-safe: tetap dalam mode tamu jika jaringan belum tersedia
    }

    this.isInitialized = true;
    this.notifyListeners();
    return this.currentUser;
  }

  getCurrentUser(): AuthUser {
    return this.currentUser;
  }

  isGuest(): boolean {
    return this.currentUser.isGuest;
  }

  /**
   * Pendaftaran akun baru via Supabase Auth
   */
  async signUp(
    email: string,
    pass: string,
    fullName: string,
    phone?: string
  ): Promise<{ success: boolean; error?: string; message?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || cleanEmail.indexOf("@") === -1) {
      return { success: false, error: "Alamat email tidak valid." };
    }
    if (pass.length < 6) {
      return { success: false, error: "Kata sandi minimal 6 karakter." };
    }

    try {
      const res = await fetch(`${this.baseUrl}/auth/v1/signup`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: pass,
          data: {
            full_name: fullName.trim() || "Warga Civic",
            phone: phone?.trim() || null,
            role: "citizen",
          },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        return {
          success: false,
          error: data.msg || data.error_description || "Gagal melakukan pendaftaran akun.",
        };
      }

      return {
        success: true,
        message:
          "Akun berhasil dibuat. Silakan periksa inbox email Anda untuk mengonfirmasi pendaftaran.",
      };
    } catch {
      return { success: false, error: "Koneksi ke server autentikasi gagal." };
    }
  }

  /**
   * Masuk / Login dengan Email & Password
   */
  async signIn(
    email: string,
    pass: string
  ): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: "Masukkan alamat email Anda." };
    }
    if (!pass) {
      return { success: false, error: "Masukkan kata sandi Anda." };
    }

    try {
      const res = await fetch(`${this.baseUrl}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: pass,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error_code === "email_not_confirmed") {
          return {
            success: false,
            error:
              "Email belum dikonfirmasi. Silakan buka tautan verifikasi yang dikirim ke email Anda.",
          };
        }
        return {
          success: false,
          error: data.error_description || data.msg || "Email atau kata sandi tidak cocok.",
        };
      }

      const userData = data.user;
      this.currentUser = {
        id: userData.id,
        email: userData.email || cleanEmail,
        fullName: userData.user_metadata?.full_name || "Warga Terdaftar",
        phone: userData.user_metadata?.phone || null,
        role: (userData.user_metadata?.role as any) || "citizen",
        isGuest: false,
        createdAt: userData.created_at,
      };

      this.currentSession = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        user: this.currentUser,
      };

      // Simpan token sesi aman di Hardware Keystore
      await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, data.access_token);

      this.notifyListeners();
      return { success: true, user: this.currentUser };
    } catch {
      return { success: false, error: "Gagal menyambung ke server autentikasi." };
    }
  }

  /**
   * Keluar / Logout akun dan kembali ke Mode Tamu
   */
  async signOut(): Promise<void> {
    try {
      if (this.currentSession?.accessToken) {
        await fetch(`${this.baseUrl}/auth/v1/logout`, {
          method: "POST",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${this.currentSession.accessToken}`,
          },
        }).catch(() => {});
      }

      await secureStorage.deleteSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN);
    } catch {
      // Fail-safe
    } finally {
      this.currentSession = null;
      this.currentUser = {
        id: "guest",
        email: "",
        fullName: "Warga Tamu",
        role: "guest",
        isGuest: true,
      };
      this.notifyListeners();
    }
  }

  /**
   * Pemulihan kata sandi via email
   */
  async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return { success: false, error: "Masukkan email Anda." };

    try {
      const res = await fetch(`${this.baseUrl}/auth/v1/recover`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: cleanEmail }),
      });

      if (!res.ok) {
        const data = await res.json();
        return { success: false, error: data.msg || "Gagal memproses pemulihan kata sandi." };
      }

      return { success: true };
    } catch {
      return { success: false, error: "Koneksi ke server gagal." };
    }
  }

  /**
   * Pembaruan data profil akun di server Supabase
   */
  async updateProfile(
    fullName: string,
    phone?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (this.currentUser.isGuest) {
      this.currentUser.fullName = fullName.trim() || "Warga Tamu";
      this.currentUser.phone = phone || null;
      this.notifyListeners();
      return { success: true };
    }

    if (!this.currentSession?.accessToken) {
      return { success: false, error: "Sesi tidak ditemukan. Silakan login kembali." };
    }

    try {
      const res = await fetch(`${this.baseUrl}/auth/v1/user`, {
        method: "PUT",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${this.currentSession.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          data: {
            full_name: fullName.trim(),
            phone: phone?.trim() || null,
          },
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        return { success: false, error: data.msg || "Gagal memperbarui profil." };
      }

      this.currentUser.fullName = fullName.trim();
      this.currentUser.phone = phone?.trim() || null;
      this.notifyListeners();
      return { success: true };
    } catch {
      return { success: false, error: "Gagal terhubung ke server." };
    }
  }

  /**
   * Berlangganan perubahan status sesi autentikasi
   */
  onAuthStateChange(listener: AuthStateListener): () => void {
    this.listeners.add(listener);
    listener(this.currentUser);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      try {
        listener(this.currentUser);
      } catch {
        // Proteksi listener
      }
    }
  }
}

export const supabaseAuthService = new SupabaseAuthService();
