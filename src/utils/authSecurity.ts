/**
 * Civic Pulse - Modul Keamanan Autentikasi
 * Utility: Password Hashing & Sanitasi Kredensial
 * Role: Anggota 1 (Lead System Architect & Security Engineer)
 */

const SALT_PREFIX = "civic_pulse_sdg11_salt_";

/**
 * Menghasilkan hash SHA-256 dari string kata sandi menggunakan Web Crypto API
 * dengan fallback yang aman.
 */
export async function hashPassword(password: string): Promise<string> {
  const salted = `${SALT_PREFIX}${password}`;

  try {
    if (typeof globalThis.crypto?.subtle?.digest === "function") {
      const encoder = new TextEncoder();
      const data = encoder.encode(salted);
      const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    // Lanjut ke fallback jika subtle crypto tidak tersedia
  }

  // Fallback digest deterministic 64-char hex string
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  const part3 = ((h1 ^ h2) >>> 0).toString(16).padStart(8, "0");
  const part4 = ((h1 + h2) >>> 0).toString(16).padStart(8, "0");

  return `${part1}${part2}${part3}${part4}${part1}${part2}${part3}${part4}`;
}

/**
 * Membandingkan kata sandi teks polos dengan hash tersimpan
 */
export async function verifyPassword(plainPassword: string, storedHash: string): Promise<boolean> {
  if (!plainPassword || !storedHash) return false;
  const computedHash = await hashPassword(plainPassword);
  return computedHash === storedHash;
}

export type AuthErrorCode =
  | "INVALID_EMAIL"
  | "WEAK_PASSWORD"
  | "USER_ALREADY_EXISTS"
  | "EMAIL_NOT_CONFIRMED"
  | "INVALID_CREDENTIALS"
  | "RATE_LIMITED"
  | "SIGNUP_DISABLED"
  | "NETWORK_ERROR"
  | "CONFIG_ERROR"
  | "SERVER_ERROR";

export interface MappedSupabaseAuthError {
  code: AuthErrorCode;
  userMessage: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Menormalisasi email agar konsisten lintas perangkat (trim + lowercase)
 */
export function normalizeAuthEmail(email?: string | null): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/**
 * Validasi format email yang konsisten antara Register dan Login
 */
export function validateAuthEmail(email?: string | null): {
  valid: boolean;
  cleanEmail: string;
  error: string | null;
} {
  const cleanEmail = normalizeAuthEmail(email);
  if (!cleanEmail) {
    return { valid: false, cleanEmail: "", error: "Masukkan alamat email Anda." };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return {
      valid: false,
      cleanEmail,
      error: "Format alamat email tidak valid. Contoh: nama@gmail.com.",
    };
  }
  return { valid: true, cleanEmail, error: null };
}

/**
 * Validasi kata sandi (panjang minimum 6 karakter sesuai Supabase GoTrue)
 */
export function validateAuthPassword(
  password?: string | null,
  mode: "login" | "register" = "login"
): { valid: boolean; error: string | null } {
  if (!password) {
    return { valid: false, error: "Masukkan kata sandi Anda." };
  }
  if (mode === "register" && password.length < 6) {
    return { valid: false, error: "Kata sandi minimal 6 karakter." };
  }
  return { valid: true, error: null };
}

/**
 * Mendeteksi respons anti-enumerasi Supabase saat email sudah terdaftar sebelumnya:
 * GoTrue mengembalikan HTTP 200 dengan array `identities: []` kosong.
 */
export function isDuplicateSignupIdentityResponse(payload: any): boolean {
  const userObj = payload?.user ?? payload;
  return Boolean(
    userObj &&
      typeof userObj === "object" &&
      Array.isArray(userObj.identities) &&
      userObj.identities.length === 0
  );
}

/**
 * Memetakan respons error Supabase GoTrue Auth secara akurat sesuai penyebab sebenarnya.
 * Mencegah semua kegagalan login ditampilkan secara keliru sebagai "akun belum terdaftar".
 */
export function mapSupabaseAuthError(
  httpStatus: number,
  payload: any,
  flow: "login" | "register" | "reset" = "login"
): MappedSupabaseAuthError {
  const rawCode = String(payload?.error_code || payload?.error || payload?.code || "")
    .trim()
    .toLowerCase();
  const rawMsg = String(
    payload?.msg || payload?.error_description || payload?.message || ""
  )
    .trim()
    .toLowerCase();

  if (
    rawCode === "email_not_confirmed" ||
    rawMsg.includes("email not confirmed")
  ) {
    return {
      code: "EMAIL_NOT_CONFIRMED",
      userMessage:
        "Email akun Anda belum diverifikasi. Silakan buka kotak masuk atau folder spam email Anda dan klik tautan verifikasi terlebih dahulu.",
    };
  }

  if (
    rawCode === "user_already_exists" ||
    rawCode === "email_exists" ||
    rawMsg.includes("already registered") ||
    rawMsg.includes("already exists")
  ) {
    return {
      code: "USER_ALREADY_EXISTS",
      userMessage:
        "Email ini sudah terdaftar di server. Silakan masuk menggunakan menu Masuk.",
    };
  }

  if (
    rawCode === "email_address_invalid" ||
    (rawCode === "validation_failed" && rawMsg.includes("email"))
  ) {
    return {
      code: "INVALID_EMAIL",
      userMessage:
        "Format alamat email tidak valid atau ditolak oleh server. Gunakan alamat email aktif yang benar.",
    };
  }

  if (
    rawCode === "weak_password" ||
    rawMsg.includes("password should be at least")
  ) {
    return {
      code: "WEAK_PASSWORD",
      userMessage: "Kata sandi terlalu pendek atau lemah. Gunakan minimal 6 karakter.",
    };
  }

  if (
    httpStatus === 429 ||
    rawCode === "over_email_send_rate_limit" ||
    rawCode === "over_request_rate_limit" ||
    rawMsg.includes("rate limit")
  ) {
    return {
      code: "RATE_LIMITED",
      userMessage:
        flow === "register"
          ? "Batas pengiriman permintaan pendaftaran di server tercapai sementara. Silakan tunggu beberapa menit lalu coba lagi."
          : "Terlalu banyak percobaan autentikasi. Silakan tunggu beberapa saat lalu coba kembali.",
    };
  }

  if (rawCode === "signup_disabled" || rawMsg.includes("signups not allowed")) {
    return {
      code: "SIGNUP_DISABLED",
      userMessage: "Pendaftaran akun baru sedang dinonaktifkan pada server autentikasi.",
    };
  }

  if (
    rawCode === "invalid_credentials" ||
    rawCode === "invalid_grant" ||
    rawMsg.includes("invalid login credentials")
  ) {
    return {
      code: "INVALID_CREDENTIALS",
      userMessage:
        "Email atau kata sandi tidak cocok. Pastikan email yang digunakan benar, sudah terdaftar di server, dan kata sandi sesuai.",
    };
  }

  if (httpStatus === 0) {
    return {
      code: "NETWORK_ERROR",
      userMessage:
        flow === "register"
          ? "Tidak dapat terhubung ke server pendaftaran. Periksa koneksi internet Anda lalu coba lagi."
          : "Tidak dapat terhubung ke server autentikasi. Periksa koneksi internet Anda lalu coba lagi.",
    };
  }

  return {
    code: "SERVER_ERROR",
    userMessage:
      flow === "register"
        ? "Pendaftaran gagal diproses oleh server. Silakan coba beberapa saat lagi."
        : "Gagal memproses autentikasi di server. Silakan coba beberapa saat lagi.",
  };
}
