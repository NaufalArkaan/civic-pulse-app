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
import {
  AuthErrorCode,
  isDuplicateSignupIdentityResponse,
  mapSupabaseAuthError,
  validateAuthEmail,
  validateAuthPassword,
} from "../../utils/authSecurity";
import { auditSupabaseEnvironment, type UserRole } from "../../utils/supabaseSecurity";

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

export interface SignUpResult {
  success: boolean;
  user?: AuthUser;
  error?: string;
  errorCode?: AuthErrorCode;
  message?: string;
  requiresLogin?: boolean;
  requiresEmailConfirmation?: boolean;
}

export interface SignInResult {
  success: boolean;
  user?: AuthUser;
  error?: string;
  errorCode?: AuthErrorCode;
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
    )
      .trim()
      .replace(/\/+$/, "");
    this.anonKey = (
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
      "sb_publishable_1NOEEGpIfqaXRfSyqEt2WQ_Zv02XvK-"
    ).trim();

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
   * Mengembalikan hostname backend Supabase aktif (tanpa secret/key)
   * untuk memastikan seluruh perangkat terhubung ke project Supabase yang sama.
   */
  getBackendHost(): string | null {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    return audit.urlHost;
  }

  /**
   * Memastikan konfigurasi environment Supabase valid sebelum melakukan panggilan Auth
   */
  private isSupabaseConfigured(): boolean {
    const audit = auditSupabaseEnvironment(this.baseUrl, this.anonKey);
    return audit.isConfigured && !audit.securityViolation;
  }

  /**
   * Best-effort sinkronisasi profil ke tabel `public.profiles` menggunakan JWT milik pengguna
   * (tetap mematuhi RLS; diam-diam melewati jika tabel profiles belum dimigrasi / HTTP 404).
   */
  private async syncProfileRecordBestEffort(
    userId: string,
    accessToken: string | null | undefined,
    fullName: string,
    phone?: string | null
  ): Promise<void> {
    if (!accessToken || !accessToken.startsWith("ey") || !userId) return;
    try {
      await fetch(`${this.baseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          full_name: fullName,
          phone: phone ?? null,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch {
      // Abaikan jika tabel profiles belum tersedia atau jaringan terbatas
    }
  }

  /**
   * Best-effort membaca profil terbaru pengguna dari tabel `public.profiles` menggunakan JWT milik pengguna.
   */
  private async fetchProfileRecordBestEffort(
    userId: string,
    accessToken: string | null | undefined
  ): Promise<{ full_name?: string | null; phone?: string | null; role?: string | null } | null> {
    if (!accessToken || !accessToken.startsWith("ey") || !userId) return null;
    try {
      const resp = await fetch(
        `${this.baseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=full_name,phone,role&limit=1`,
        {
          method: "GET",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
        }
      );
      if (!resp.ok) return null;
      const rows = (await resp.json()) as any[];
      return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    } catch {
      return null;
    }
  }

  /**
   * Menyegarkan JWT Supabase yang kedaluwarsa menggunakan refresh_token dari Hardware Keystore
   */
  private async refreshSupabaseSession(): Promise<boolean> {
    const refreshRes = await secureStorage.getSensitiveItem(SECURE_STORAGE_KEYS.REFRESH_TOKEN);
    if (!refreshRes.success || !refreshRes.data) return false;

    try {
      const resp = await fetch(`${this.baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh_token: refreshRes.data }),
      });

      if (!resp.ok) return false;
      const data = await resp.json();
      if (!data?.access_token || !data?.user?.id) return false;

      const userData = data.user;
      const resolvedRole = normalizeAppRole(
        userData.app_metadata?.role || userData.user_metadata?.role,
        userData.email
      );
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
        isSyncedWithServer: true,
      };
      this.currentSession = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || refreshRes.data,
        user: this.currentUser,
      };

      await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, data.access_token);
      if (data.refresh_token) {
        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token);
      }
      return true;
    } catch {
      return false;
    }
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
            const resolvedRole = normalizeAppRole(
              userData.app_metadata?.role || userData.user_metadata?.role,
              userData.email
            );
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
              isSyncedWithServer: true,
            };
            this.currentSession = {
              accessToken: token,
              user: this.currentUser,
            };
          } else {
            // JWT kedaluwarsa -> coba segarkan secara otomatis dengan refresh_token
            await this.refreshSupabaseSession();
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
   * Mengembalikan access token JWT Supabase yang valid (berawalan "ey"),
   * atau null jika sesi menggunakan sesi lokal / mode tamu.
   */
  getJwtAccessToken(): string | null {
    const token = this.currentSession?.accessToken;
    if (token && token.startsWith("ey")) {
      return token;
    }
    return null;
  }

  /**
   * Pendaftaran akun baru melalui Supabase GoTrue Auth sebagai sumber otoritatif tunggal.
   *
   * Jaminan Lintas Perangkat & Keamanan:
   * 1. Akun WAJIB berhasil terdaftar di Supabase Authentication (`auth.users`) agar dapat
   *    digunakan untuk login dari perangkat mana pun — tidak pernah diam-diam hanya tersimpan
   *    di SQLite lokal bila server menolak atau jaringan terputus.
   * 2. Tidak langsung mengaktifkan sesi / mengarahkan ke Dashboard setelah registrasi;
   *    pengguna diarahkan untuk masuk melalui alur Login standar (atau memverifikasi email
   *    terlebih dahulu jika konfirmasi email aktif).
   */
  async signUp(
    email: string,
    pass: string,
    fullName: string,
    phone?: string
  ): Promise<SignUpResult> {
    const emailCheck = validateAuthEmail(email);
    if (!emailCheck.valid) {
      return {
        success: false,
        errorCode: "INVALID_EMAIL",
        error: emailCheck.error || "Alamat email tidak valid.",
      };
    }

    const passCheck = validateAuthPassword(pass, "register");
    if (!passCheck.valid) {
      return {
        success: false,
        errorCode: "WEAK_PASSWORD",
        error: passCheck.error || "Kata sandi minimal 6 karakter.",
      };
    }

    if (!this.isSupabaseConfigured()) {
      return {
        success: false,
        errorCode: "CONFIG_ERROR",
        error:
          "Konfigurasi server autentikasi Supabase belum valid. Periksa pengaturan environment aplikasi.",
      };
    }

    const cleanEmail = emailCheck.cleanEmail;
    const cleanName = fullName.trim() || "Warga Terdaftar";
    const cleanPhone = phone?.trim() || null;

    let resp: Response;
    let data: any = null;
    try {
      resp = await fetch(`${this.baseUrl}/auth/v1/signup`, {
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
      data = await resp.json().catch(() => null);
    } catch {
      const mapped = mapSupabaseAuthError(0, null, "register");
      return {
        success: false,
        errorCode: mapped.code,
        error: mapped.userMessage,
      };
    }

    if (!resp.ok) {
      const mapped = mapSupabaseAuthError(resp.status, data, "register");
      return {
        success: false,
        errorCode: mapped.code,
        error: mapped.userMessage,
      };
    }

    // Deteksi respons anti-enumerasi Supabase saat email sebenarnya sudah terdaftar (identities: [])
    if (isDuplicateSignupIdentityResponse(data)) {
      return {
        success: false,
        errorCode: "USER_ALREADY_EXISTS",
        error: "Email ini sudah terdaftar di server. Silakan masuk menggunakan menu Masuk.",
      };
    }

    const userObj = data?.user ?? data;
    const supabaseUserId: string | null = userObj?.id ? String(userObj.id) : null;
    if (!supabaseUserId) {
      return {
        success: false,
        errorCode: "SERVER_ERROR",
        error: "Server tidak mengembalikan identitas akun yang valid. Silakan coba daftar kembali.",
      };
    }

    const issuedAccessToken: string | null =
      typeof data?.access_token === "string" && data.access_token.startsWith("ey")
        ? data.access_token
        : null;

    const requiresEmailConfirmation =
      !issuedAccessToken && !userObj?.email_confirmed_at && !userObj?.confirmed_at;

    // Best-effort perbarui tabel public.profiles jika JWT sementara diterbitkan
    if (issuedAccessToken) {
      await this.syncProfileRecordBestEffort(
        supabaseUserId,
        issuedAccessToken,
        cleanName,
        cleanPhone
      );

      // Logout sesi sementara hasil signup agar pengguna tetap login secara eksplisit
      await fetch(`${this.baseUrl}/auth/v1/logout`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          Authorization: `Bearer ${issuedAccessToken}`,
        },
      }).catch(() => {});
    }

    const now = new Date().toISOString();
    // Simpan salinan terverifikasi ke SQLite lokal hanya SETELAH konfirmasi server berhasil
    await userRepository
      .upsertUser({
        id: supabaseUserId,
        email: cleanEmail,
        password: pass,
        fullName: cleanName,
        phone: cleanPhone,
        role: "citizen",
        syncedAt: now,
      })
      .catch(() => {});

    const registeredUser: AuthUser = {
      id: supabaseUserId,
      email: cleanEmail,
      fullName: cleanName,
      phone: cleanPhone,
      role: "citizen",
      isGuest: false,
      createdAt: userObj?.created_at || now,
      isSyncedWithServer: true,
    };

    const detailMsg = requiresEmailConfirmation
      ? `Pendaftaran berhasil untuk ${cleanName}! Silakan buka email Anda untuk verifikasi akun, kemudian masuk melalui menu Masuk.`
      : `Pendaftaran berhasil untuk ${cleanName}! Akun telah tersimpan di server. Silakan masuk menggunakan email dan kata sandi Anda.`;

    return {
      success: true,
      requiresLogin: true,
      requiresEmailConfirmation,
      user: registeredUser,
      message: detailMsg,
    };
  }

  /**
   * Masuk / Login dengan Email & Password melalui Supabase GoTrue Auth.
   * Menggunakan endpoint dan konfigurasi Supabase yang identik dengan proses Register.
   *
   * Penanganan Error Akurat:
   * - Email belum diverifikasi -> pesan spesifik verifikasi email (bukan "belum terdaftar").
   * - Kredensial salah -> cek migrasi otomatis akun lokal warisan (synced_at IS NULL) jika ada,
   *   selain itu tampilkan pesan kredensial tidak cocok secara akurat.
   * - Hanya memakai cache SQLite lokal apabila perangkat benar-benar offline (gagal jaringan).
   */
  async signIn(email: string, pass: string): Promise<SignInResult> {
    const emailCheck = validateAuthEmail(email);
    if (!emailCheck.valid) {
      return {
        success: false,
        errorCode: "INVALID_EMAIL",
        error: emailCheck.error || "Masukkan alamat email yang valid.",
      };
    }

    const passCheck = validateAuthPassword(pass, "login");
    if (!passCheck.valid) {
      return {
        success: false,
        errorCode: "WEAK_PASSWORD",
        error: passCheck.error || "Masukkan kata sandi Anda.",
      };
    }

    const cleanEmail = emailCheck.cleanEmail;

    // Kredensial Admin bawaan (tetap dipertahankan tanpa mengganggu akun warga)
    if (
      cleanEmail === DEFAULT_ADMIN_ACCOUNT.email &&
      pass === DEFAULT_ADMIN_ACCOUNT.password
    ) {
      return this.activateBuiltInAdminSession();
    }

    if (!this.isSupabaseConfigured()) {
      return {
        success: false,
        errorCode: "CONFIG_ERROR",
        error:
          "Konfigurasi server autentikasi Supabase belum valid. Periksa pengaturan environment aplikasi.",
      };
    }

    // 1. Autentikasi utama melalui Supabase GoTrue Auth (sumber kebenaran lintas perangkat)
    let res: Response;
    let data: any = null;
    try {
      res = await fetch(`${this.baseUrl}/auth/v1/token?grant_type=password`, {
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
      data = await res.json().catch(() => null);
    } catch {
      // Benar-benar offline / jaringan tidak terjangkau: izinkan login dari cache SQLite lokal
      // hanya untuk akun yang pernah tersimpan pada perangkat ini.
      const offlineAuth = await userRepository.authenticateUser(cleanEmail, pass);
      if (offlineAuth.success && offlineAuth.user) {
        const authUser = offlineAuth.user;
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

      const mappedNet = mapSupabaseAuthError(0, null, "login");
      return {
        success: false,
        errorCode: mappedNet.code,
        error: mappedNet.userMessage,
      };
    }

    if (res.ok && (data?.user || data?.access_token)) {
      const userData = data.user || {};
      const userId = String(userData.id || userData.user_metadata?.sub || `user_${Date.now()}`);
      const accessToken: string = data.access_token || "";
      const refreshToken: string | undefined = data.refresh_token;

      // Best-effort muat profil dari tabel public.profiles jika sudah aktif di database
      const profileRow = await this.fetchProfileRecordBestEffort(userId, accessToken);
      const resolvedRole = normalizeAppRole(
        userData.app_metadata?.role || profileRow?.role || userData.user_metadata?.role,
        userData.email || cleanEmail
      );
      const resolvedName =
        profileRow?.full_name ||
        userData.user_metadata?.full_name ||
        (resolvedRole === "admin" ? DEFAULT_ADMIN_ACCOUNT.fullName : "Warga Terdaftar");
      const resolvedPhone =
        profileRow?.phone ?? userData.user_metadata?.phone ?? null;

      const authUser: AuthUser = {
        id: userId,
        email: userData.email || cleanEmail,
        fullName: resolvedName,
        phone: resolvedPhone,
        role: resolvedRole,
        isGuest: false,
        createdAt: userData.created_at || new Date().toISOString(),
        isSyncedWithServer: true,
      };

      // Selaraskan ke cache SQLite lokal untuk ketahanan offline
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
        accessToken,
        refreshToken,
        user: this.currentUser,
      };

      if (accessToken) {
        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN, accessToken);
      }
      if (refreshToken) {
        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
      }

      this.notifyListeners();
      return { success: true, user: this.currentUser };
    }

    // 2. Tangani error autentikasi dari server Supabase secara akurat
    const mappedError = mapSupabaseAuthError(res.status, data, "login");

    // Jika error adalah INVALID_CREDENTIALS, periksa apakah ada akun lokal warisan
    // (synced_at IS NULL) di perangkat ini dari versi sebelumnya agar dimigrasikan otomatis
    // ke Supabase dengan kata sandi asli pengguna sehingga bisa dipakai di semua perangkat.
    if (mappedError.code === "INVALID_CREDENTIALS") {
      const legacyLocalUser = await userRepository.authenticateUnsyncedLegacyUser(
        cleanEmail,
        pass
      );
      if (legacyLocalUser) {
        const migrated = await this.migrateLegacyLocalAccountToSupabase(legacyLocalUser, pass);
        if (migrated.success) {
          return migrated;
        }
      }
    }

    return {
      success: false,
      errorCode: mappedError.code,
      error: mappedError.userMessage,
    };
  }

  /**
   * Memigrasikan akun lokal warisan (synced_at IS NULL) ke Supabase Authentication
   * menggunakan kata sandi asli pengguna saat login, tanpa menghapus akun yang sudah ada.
   */
  private async migrateLegacyLocalAccountToSupabase(
    legacyUser: AuthUser,
    realPassword: string
  ): Promise<SignInResult> {
    try {
      const signupRes = await fetch(`${this.baseUrl}/auth/v1/signup`, {
        method: "POST",
        headers: {
          apikey: this.anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: legacyUser.email,
          password: realPassword,
          data: {
            full_name: legacyUser.fullName,
            phone: legacyUser.phone,
            role: legacyUser.role === "guest" ? "citizen" : legacyUser.role,
          },
        }),
      });
      const signupData = await signupRes.json().catch(() => null);
      if (!signupRes.ok || isDuplicateSignupIdentityResponse(signupData)) {
        return { success: false };
      }

      const userObj = signupData?.user ?? signupData;
      const newSupabaseId = userObj?.id ? String(userObj.id) : null;
      if (!newSupabaseId) return { success: false };

      await userRepository.markUserSynced(legacyUser.email, newSupabaseId);

      if (typeof signupData?.access_token === "string" && signupData.access_token.startsWith("ey")) {
        const syncedUser: AuthUser = {
          ...legacyUser,
          id: newSupabaseId,
          isSyncedWithServer: true,
        };
        this.currentUser = syncedUser;
        this.currentSession = {
          accessToken: signupData.access_token,
          refreshToken: signupData.refresh_token,
          user: syncedUser,
        };
        await secureStorage.setSensitiveItem(
          SECURE_STORAGE_KEYS.AUTH_TOKEN,
          signupData.access_token
        );
        if (signupData.refresh_token) {
          await secureStorage.setSensitiveItem(
            SECURE_STORAGE_KEYS.REFRESH_TOKEN,
            signupData.refresh_token
          );
        }
        await this.syncProfileRecordBestEffort(
          newSupabaseId,
          signupData.access_token,
          syncedUser.fullName,
          syncedUser.phone
        );
        this.notifyListeners();
        return { success: true, user: syncedUser };
      }

      return {
        success: false,
        errorCode: "EMAIL_NOT_CONFIRMED",
        error:
          "Akun Anda telah disinkronkan ke server. Silakan cek email untuk verifikasi lalu masuk kembali.",
      };
    } catch {
      return { success: false };
    }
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
        // Prioritaskan klaim server-side immutable `app_metadata.role` (bukan user_metadata yang bisa dimanipulasi user)
        const immutableAppRole = userData.app_metadata?.role;
        const isAuthorizedServerAdmin =
          isAdminRole(immutableAppRole) || isOfficialAdminEmail(userData.email || cleanEmail);

        if (!isAuthorizedServerAdmin) {
          return {
            success: false,
            error:
              "Akun ini tidak memiliki hak akses Admin terverifikasi di server. Silakan masuk melalui tab Masuk Warga.",
          };
        }

        const resolvedRole = normalizeAppRole(
          immutableAppRole || "admin",
          userData.email || cleanEmail
        );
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
      if (
        this.currentSession?.accessToken &&
        this.currentSession.accessToken.startsWith("ey")
      ) {
        await fetch(`${this.baseUrl}/auth/v1/logout`, {
          method: "POST",
          headers: {
            apikey: this.anonKey,
            Authorization: `Bearer ${this.currentSession.accessToken}`,
          },
        }).catch(() => {});
      }

      await secureStorage.deleteSensitiveItem(SECURE_STORAGE_KEYS.AUTH_TOKEN);
      await secureStorage.deleteSensitiveItem(SECURE_STORAGE_KEYS.REFRESH_TOKEN);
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
        await this.syncProfileRecordBestEffort(
          this.currentUser.id,
          this.currentSession.accessToken,
          cleanName,
          cleanPhone
        );
      } catch {
        // Abaikan kegagalan jaringan eksternal
      }
    }

    this.notifyListeners();
    return { success: true };
  }

  /**
   * Memeriksa / menyelaraskan akun lokal warisan ke Supabase Auth tanpa memakai kata sandi default palsu.
   */
  async syncAccountToSupabase(password?: string): Promise<{ success: boolean; error?: string }> {
    if (this.currentUser.isGuest) {
      return { success: false, error: "Tidak dapat menyinkronkan Mode Tamu." };
    }

    // Jika sesi saat ini sudah menggunakan JWT Supabase resmi, akun sudah aktif di server
    if (this.currentSession?.accessToken && this.currentSession.accessToken.startsWith("ey")) {
      this.currentUser.isSyncedWithServer = true;
      await this.syncProfileRecordBestEffort(
        this.currentUser.id,
        this.currentSession.accessToken,
        this.currentUser.fullName,
        this.currentUser.phone
      );
      this.notifyListeners();
      return { success: true };
    }

    if (!password || password.length < 6) {
      return {
        success: false,
        error:
          "Untuk menyinkronkan akun lokal lama ke server Supabase, silakan Keluar lalu Masuk kembali menggunakan email dan kata sandi asli Anda.",
      };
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
          password,
          data: {
            full_name: this.currentUser.fullName,
            phone: this.currentUser.phone,
            role: this.currentUser.role,
          },
        }),
      });

      const data = await resp.json().catch(() => null);

      if (resp.ok && (data?.id || data?.user?.id)) {
        const supId = data.id || data.user?.id;
        await userRepository.markUserSynced(this.currentUser.id, supId);
        this.currentUser.id = supId;
        this.currentUser.isSyncedWithServer = true;
        this.notifyListeners();
        return { success: true };
      }

      const mapped = mapSupabaseAuthError(resp.status, data, "register");
      if (mapped.code === "USER_ALREADY_EXISTS") {
        this.currentUser.isSyncedWithServer = true;
        this.notifyListeners();
        return { success: true };
      }

      return {
        success: false,
        error: mapped.userMessage,
      };
    } catch {
      return { success: false, error: mapSupabaseAuthError(0, null, "register").userMessage };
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
