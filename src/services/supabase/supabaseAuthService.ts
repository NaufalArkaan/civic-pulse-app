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
import { userRepository } from "../database/userRepository";
import {
  DEFAULT_ADMIN_ACCOUNT,
  isAdminRole,
  isOfficialAdminEmail,
  mapAuthRoleToDomainRole,
  normalizeAppRole,
} from "../../utils/adminAuth";
import type { UserRole } from "../../utils/supabaseSecurity";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: "guest" | "citizen" | "officer" | "admin";
  isGuest: boolean;
  createdAt?: string;
  isSyncedWithServer?: boolean;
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
      if (tokenRes.success && tokenRes.data) {
        const token = tokenRes.data;

        // 1. Periksa sesi lokal Civic Pulse (civic_session_<userId>_<timestamp>)
        if (token.startsWith("civic_session_")) {
          const rawBody = token.slice("civic_session_".length);
          const lastUnderscore = rawBody.lastIndexOf("_");
          const userId = lastUnderscore > 0 ? rawBody.slice(0, lastUnderscore) : rawBody;
          if (userId) {
            const localUser = await userRepository.getUserById(userId);
            if (localUser) {
              this.currentUser = localUser;
              this.currentSession = {
                accessToken: token,
                user: localUser,
              };
              this.isInitialized = true;
              this.notifyListeners();
              return this.currentUser;
            }
            // Fallback deterministik untuk sesi Admin bawaan jika SQLite belum menyimpan barisnya
            if (userId === DEFAULT_ADMIN_ACCOUNT.id) {
              const adminUser: AuthUser = {
                id: DEFAULT_ADMIN_ACCOUNT.id,
                email: DEFAULT_ADMIN_ACCOUNT.email,
                fullName: DEFAULT_ADMIN_ACCOUNT.fullName,
                phone: DEFAULT_ADMIN_ACCOUNT.phone,
                role: "admin",
                isGuest: false,
                createdAt: new Date().toISOString(),
              };
              this.currentUser = adminUser;
              this.currentSession = {
                accessToken: token,
                user: adminUser,
              };
              this.isInitialized = true;
              this.notifyListeners();
              return this.currentUser;
            }
          }
        }

        // 2. Jika token JWT Supabase tersimpan, verifikasi ke Supabase Auth
        if (token.startsWith("ey")) {
          const verifyRes = await fetch(`${this.baseUrl}/auth/v1/user`, {
            headers: {
              apikey: this.anonKey,
              Authorization: `Bearer ${token}`,
            },
          });

          if (verifyRes.ok) {
            const userData = await verifyRes.json();
            const resolvedRole = normalizeAppRole(userData.user_metadata?.role, userData.email);
            this.currentUser = {
              id: userData.id,
              email: userData.email || "",
              fullName:
                userData.user_metadata?.full_name ||
                (resolvedRole === "admin" ? DEFAULT_ADMIN_ACCOUNT.fullName : "Warga Terdaftar"),
              phone: userData.user_metadata?.phone || null,
              role: resolvedRole,
              isGuest: false,
              createdAt: userData.created_at,
            };
            this.currentSession = {
              accessToken: token,
              user: this.currentUser,
            };
          }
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
   * Memeriksa apakah akun aktif memiliki otorisasi Admin / Petugas BPBD
   */
  isAdmin(): boolean {
    return !this.currentUser.isGuest && isAdminRole(this.currentUser.role);
  }

  /**
   * Memeriksa apakah akun aktif diizinkan memverifikasi / mengubah status / moderasi laporan
   */
  canManageReports(): boolean {
    return this.isAdmin();
  }

  /**
   * Memetakan sesi aktif ke domain UserRole untuk state machine laporan
   */
  getDomainRole(): UserRole {
    return mapAuthRoleToDomainRole(this.currentUser.role, this.currentUser.isGuest);
  }

  /**
   * Pendaftaran akun baru: Tersimpan di database Supabase (auth.users) & database lokal SQLite
   */
  async signUp(
    email: string,
    pass: string,
    fullName: string,
    phone?: string
  ): Promise<{ success: boolean; user?: AuthUser; error?: string; message?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim() || "Warga Terdaftar";
    const cleanPhone = phone?.trim() || null;

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { success: false, error: "Alamat email tidak valid." };
    }
    if (!pass || pass.length < 6) {
      return { success: false, error: "Kata sandi minimal 6 karakter." };
    }

    let supabaseUserId: string | null = null;
    let isServerSynced = false;

    // 1. Simpan dan daftarkan akun ke database Supabase via GoTrue Auth
    try {
      const resp = await fetch(`${this.baseUrl}/auth/v1/signup`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: pass,
          data: {
            full_name: cleanName,
            phone: cleanPhone,
            role: "citizen",
          },
        }),
      });

      const data = await resp.json();

      if (resp.ok && data) {
        // Akun berhasil terdaftar dan tersimpan di database Supabase
        if (data.id) {
          supabaseUserId = data.id;
          isServerSynced = true;
        } else if (data.user?.id) {
          supabaseUserId = data.user.id;
          isServerSynced = true;
        }
      } else if (data) {
        const errorMsg = (data.msg || data.error_description || data.message || "").toLowerCase();
        const errorCode = data.error_code || data.code || "";

        if (errorCode === "over_email_send_rate_limit" || resp.status === 429) {
          console.warn("[SupabaseAuth] Rate limit email Supabase tercapai (3 email/jam).");
        }

        if (
          errorMsg.includes("already registered") ||
          errorMsg.includes("already exists") ||
          errorCode === "user_already_exists"
        ) {
          return {
            success: false,
            error: "Email ini sudah terdaftar di database Supabase. Silakan pilih menu Masuk.",
          };
        }

        if (errorCode === "email_address_invalid") {
          return {
            success: false,
            error: "Format alamat email tidak dapat diterima oleh server verifikasi Supabase.",
          };
        }
      }
    } catch {
      // Abaikan kegagalan jaringan saat offline, pendaftaran tetap diamankan ke SQLite lokal
    }

    // 2. Simpan akun ke database lokal SQLite dengan UUID Supabase jika tersedia
    const localRes = await userRepository.createUser({
      id: supabaseUserId || undefined,
      email: cleanEmail,
      password: pass,
      fullName: cleanName,
      phone: cleanPhone,
      role: "citizen",
      syncedAt: isServerSynced ? new Date().toISOString() : null,
    });

    if (!localRes.success || !localRes.user) {
      return {
        success: false,
        error: localRes.error || "Gagal menyimpan akun ke database lokal.",
      };
    }

    const newUser = localRes.user;

    // 3. Aktifkan sesi pengguna secara instan & simpan token ke Hardware Keystore
    const sessionToken = `civic_session_${newUser.id}_${Date.now()}`;
    this.currentUser = newUser;
    this.currentSession = {
      accessToken: sessionToken,
      user: newUser,
    };

    await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, sessionToken);

    this.notifyListeners();

    const detailMsg = isServerSynced
      ? `Selamat datang, ${cleanName}! Akun Anda berhasil terdaftar di database Supabase dan aktif.`
      : `Selamat datang, ${cleanName}! Akun Anda aktif dan tersimpan aman di database lokal.`;

    return {
      success: true,
      user: this.currentUser,
      message: detailMsg,
    };
  }

  /**
   * Masuk / Login dengan Email & Password: Cek Supabase & database lokal SQLite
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

    // 1. Coba autentikasi ke database Supabase server terlebih dahulu jika online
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

      if (res.ok && (data.user || data.access_token)) {
        const userData = data.user || {};
        const resolvedRole = normalizeAppRole(userData.user_metadata?.role, userData.email || cleanEmail);
        const authUser: AuthUser = {
          id: userData.id || userData.user_metadata?.sub || "user_" + Date.now(),
          email: userData.email || cleanEmail,
          fullName:
            userData.user_metadata?.full_name ||
            (resolvedRole === "admin" ? DEFAULT_ADMIN_ACCOUNT.fullName : "Warga Terdaftar"),
          phone: userData.user_metadata?.phone || null,
          role: resolvedRole,
          isGuest: false,
          createdAt: userData.created_at || new Date().toISOString(),
        };

        // Simpan / selaraskan juga ke database lokal SQLite
        await userRepository.upsertUser({
          id: authUser.id,
          email: cleanEmail,
          password: pass,
          fullName: authUser.fullName,
          phone: authUser.phone,
          role: resolvedRole,
          syncedAt: new Date().toISOString(),
        }).catch(() => {});

        this.currentUser = authUser;
        this.currentSession = {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          user: this.currentUser,
        };

        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, data.access_token);
        this.notifyListeners();
        return { success: true, user: this.currentUser };
      }

      // Jika Supabase mengembalikan error spesifik "email_not_confirmed":
      // Validasi kredensial pengguna terhadap database lokal terenkripsi
      if (data.error_code === "email_not_confirmed") {
        const localAuth = await userRepository.authenticateUser(cleanEmail, pass);
        if (localAuth.success && localAuth.user) {
          const authUser = localAuth.user;
          const sessionToken = `civic_session_${authUser.id}_${Date.now()}`;

          this.currentUser = authUser;
          this.currentSession = {
            accessToken: sessionToken,
            user: authUser,
          };

          await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, sessionToken);
          this.notifyListeners();
          return { success: true, user: this.currentUser };
        } else {
          return {
            success: false,
            error:
              localAuth.error ||
              "Kata sandi salah atau akun belum terverifikasi. Harap cek kata sandi Anda.",
          };
        }
      }
    } catch {
      // Abaikan kesalahan jaringan dan lanjutkan ke database lokal
    }

    // 2. Fallback / Offline / Lokal: Verifikasi terhadap database lokal SQLite
    const localAuth = await userRepository.authenticateUser(cleanEmail, pass);
    if (localAuth.success && localAuth.user) {
      const authUser = localAuth.user;
      const sessionToken = `civic_session_${authUser.id}_${Date.now()}`;

      this.currentUser = authUser;
      this.currentSession = {
        accessToken: sessionToken,
        user: authUser,
      };

      await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, sessionToken);
      this.notifyListeners();
      return { success: true, user: this.currentUser };
    }

    // 3. Cek kredensial resmi Admin bawaan jika login lewat form utama
    if (
      cleanEmail === DEFAULT_ADMIN_ACCOUNT.email &&
      pass === DEFAULT_ADMIN_ACCOUNT.password
    ) {
      return this.activateBuiltInAdminSession();
    }

    return {
      success: false,
      error: localAuth.error || "Email atau kata sandi tidak cocok. Harap periksa kembali.",
    };
  }

  /**
   * Aktivasi sesi Admin Koordinator BPBD bawaan secara aman di SQLite & Hardware Keystore
   */
  private async activateBuiltInAdminSession(): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    const now = new Date().toISOString();
    const adminUser: AuthUser = {
      id: DEFAULT_ADMIN_ACCOUNT.id,
      email: DEFAULT_ADMIN_ACCOUNT.email,
      fullName: DEFAULT_ADMIN_ACCOUNT.fullName,
      phone: DEFAULT_ADMIN_ACCOUNT.phone,
      role: "admin",
      isGuest: false,
      createdAt: now,
      isSyncedWithServer: true,
    };

    // Simpan ke SQLite lokal agar konsisten saat aplikasi dibuka kembali (tanpa menyentuh data warga)
    await userRepository
      .upsertUser({
        id: adminUser.id,
        email: adminUser.email,
        password: DEFAULT_ADMIN_ACCOUNT.password,
        fullName: adminUser.fullName,
        phone: adminUser.phone,
        role: "admin",
        syncedAt: now,
      })
      .catch(() => {});

    const sessionToken = `civic_session_${adminUser.id}_${Date.now()}`;
    this.currentUser = adminUser;
    this.currentSession = {
      accessToken: sessionToken,
      user: adminUser,
    };

    await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, sessionToken);
    this.notifyListeners();
    return { success: true, user: this.currentUser };
  }

  /**
   * Login khusus Portal Admin / Petugas BPBD.
   * Menolak akun warga biasa agar batas hak akses (RBAC) tetap ketat.
   */
  async signInAsAdmin(
    email: string,
    pass: string
  ): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { success: false, error: "Masukkan email Admin resmi." };
    }
    if (!pass) {
      return { success: false, error: "Masukkan kata sandi Admin." };
    }

    // 1. Coba verifikasi ke Supabase GoTrue Auth terlebih dahulu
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
      if (res.ok && (data.user || data.access_token)) {
        const userData = data.user || {};
        const rawRole = userData.user_metadata?.role;
        if (!isAdminRole(rawRole) && !isOfficialAdminEmail(userData.email || cleanEmail)) {
          return {
            success: false,
            error:
              "Akun ini terdaftar sebagai Warga biasa dan tidak memiliki hak akses Admin. Silakan masuk melalui tab Masuk Warga.",
          };
        }

        const resolvedRole = normalizeAppRole(rawRole || "admin", userData.email || cleanEmail);
        const authUser: AuthUser = {
          id: userData.id || DEFAULT_ADMIN_ACCOUNT.id,
          email: userData.email || cleanEmail,
          fullName: userData.user_metadata?.full_name || DEFAULT_ADMIN_ACCOUNT.fullName,
          phone: userData.user_metadata?.phone || DEFAULT_ADMIN_ACCOUNT.phone,
          role: resolvedRole,
          isGuest: false,
          createdAt: userData.created_at || new Date().toISOString(),
          isSyncedWithServer: true,
        };

        await userRepository
          .upsertUser({
            id: authUser.id,
            email: cleanEmail,
            password: pass,
            fullName: authUser.fullName,
            phone: authUser.phone,
            role: resolvedRole,
            syncedAt: new Date().toISOString(),
          })
          .catch(() => {});

        this.currentUser = authUser;
        this.currentSession = {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          user: authUser,
        };

        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, data.access_token);
        this.notifyListeners();
        return { success: true, user: this.currentUser };
      }
    } catch {
      // Lanjut ke verifikasi Admin lokal
    }

    // 2. Cek kredensial Admin Koordinator BPBD bawaan
    if (
      cleanEmail === DEFAULT_ADMIN_ACCOUNT.email &&
      pass === DEFAULT_ADMIN_ACCOUNT.password
    ) {
      return this.activateBuiltInAdminSession();
    }

    // 3. Cek database lokal jika ada akun officer/admin tersimpan
    const localAuth = await userRepository.authenticateUser(cleanEmail, pass);
    if (localAuth.success && localAuth.user) {
      if (!isAdminRole(localAuth.user.role)) {
        return {
          success: false,
          error:
            "Akun ini terdaftar sebagai Warga biasa dan tidak memiliki otorisasi Admin.",
        };
      }

      const sessionToken = `civic_session_${localAuth.user.id}_${Date.now()}`;
      this.currentUser = localAuth.user;
      this.currentSession = {
        accessToken: sessionToken,
        user: localAuth.user,
      };
      await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, sessionToken);
      this.notifyListeners();
      return { success: true, user: this.currentUser };
    }

    return {
      success: false,
      error: "Kredensial Admin tidak valid. Periksa kembali email dan kata sandi Admin.",
    };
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
   * Pembaruan data profil akun di server Supabase & database lokal
   */
  async updateProfile(
    fullName: string,
    phone?: string
  ): Promise<{ success: boolean; error?: string }> {
    const cleanName = fullName.trim() || "Warga Terdaftar";
    const cleanPhone = phone?.trim() || null;

    if (this.currentUser.isGuest) {
      this.currentUser.fullName = cleanName;
      this.currentUser.phone = cleanPhone;
      this.notifyListeners();
      return { success: true };
    }

    // 1. Simpan pembaruan ke database lokal SQLite
    await userRepository.updateProfile(this.currentUser.id, cleanName, cleanPhone);

    this.currentUser.fullName = cleanName;
    this.currentUser.phone = cleanPhone;

    // 2. Coba perbarui juga ke Supabase jika ada token JWT
    if (this.currentSession?.accessToken && this.currentSession.accessToken.startsWith("ey")) {
      try {
        await fetch(`${this.baseUrl}/auth/v1/user`, {
          method: "PUT",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${this.currentSession.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            data: {
              full_name: cleanName,
              phone: cleanPhone,
            },
          }),
        });
      } catch {
        // Abaikan kegagalan jaringan eksternal
      }
    }

    this.notifyListeners();
    return { success: true };
  }

  /**
   * Menyelaraskan akun lokal ke database Supabase jika sebelumnya tertunda (misal karena rate limit / offline)
   */
  async syncAccountToSupabase(password?: string): Promise<{ success: boolean; error?: string }> {
    if (this.currentUser.isGuest) {
      return { success: false, error: "Tidak dapat menyinkronkan Mode Tamu." };
    }

    try {
      const resp = await fetch(`${this.baseUrl}/auth/v1/signup`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: this.currentUser.email,
          password: password || "CivicPulse2026!",
          data: {
            full_name: this.currentUser.fullName,
            phone: this.currentUser.phone,
            role: this.currentUser.role,
          },
        }),
      });

      const data = await resp.json();

      if (resp.ok && (data.id || data.user?.id)) {
        const supId = data.id || data.user?.id;
        await userRepository.markUserSynced(this.currentUser.id, supId);
        this.currentUser.id = supId;
        this.currentUser.isSyncedWithServer = true;
        this.notifyListeners();
        return { success: true };
      }

      if (resp.status === 429) {
        return {
          success: false,
          error:
            "Batas pengiriman email Supabase tercapai (3 email/jam). Buka Supabase Dashboard > Authentication > Sign In / Providers > Email, lalu matikan 'Confirm email' agar pendaftaran tidak dibatasi.",
        };
      }

      const errMsg = (data.msg || data.error_description || data.message || "").toLowerCase();
      if (errMsg.includes("already registered") || errMsg.includes("already exists")) {
        this.currentUser.isSyncedWithServer = true;
        this.notifyListeners();
        return { success: true };
      }

      return {
        success: false,
        error: data.msg || data.error_description || "Gagal menyelaraskan akun ke Supabase.",
      };
    } catch (err: any) {
      return { success: false, error: err?.message || "Gagal menyambung ke Supabase." };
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

  subscribe(listener: AuthStateListener): () => void {
    return this.onAuthStateChange(listener);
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
