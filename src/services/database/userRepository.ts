/**
 * Civic Pulse - Modul Database Lokal
 * Repository: UserRepository (Manajemen Akun Terdaftar di SQLite)
 * Role: Anggota 1 (Lead System Architect) & Anggota 3 (Lead Offline Storage)
 */

import { databaseManager } from "./database";
import { getDatabase as getSqliteDb } from "./sqliteDatabase";
import { hashPassword, verifyPassword } from "../../utils/authSecurity";
import { normalizeAppRole } from "../../utils/adminAuth";
import { generateUUID } from "../../utils/syncUtils";
import { AuthUser } from "../supabase/supabaseAuthService";

export interface LocalUserRecord {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone: string | null;
  role: "citizen" | "officer" | "admin";
  created_at: string;
  synced_at: string | null;
}

export class UserRepository {
  /**
   * Mendapatkan koneksi database lokal dengan proteksi fail-safe
   */
  private async getDb() {
    try {
      const db = await databaseManager.getDatabase();
      return db;
    } catch {
      return await getSqliteDb();
    }
  }

  /**
   * Mendaftarkan akun baru ke database lokal SQLite
   */
  async createUser(input: {
    id?: string;
    email: string;
    password: string;
    fullName: string;
    phone?: string | null;
    role?: "citizen" | "officer" | "admin";
    syncedAt?: string | null;
  }): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanName = input.fullName.trim() || "Warga Terdaftar";
    const cleanPhone = input.phone?.trim() || null;
    const role = normalizeAppRole(input.role, cleanEmail);

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { success: false, error: "Alamat email tidak valid." };
    }
    if (!input.password || input.password.length < 6) {
      return { success: false, error: "Kata sandi minimal 6 karakter." };
    }

    try {
      const db = await this.getDb();

      // Cek apakah email sudah terdaftar
      const existing = await db.getFirstAsync<LocalUserRecord>(
        "SELECT id, email, password_hash, full_name, phone, role, created_at FROM local_users WHERE LOWER(email) = ? LIMIT 1",
        [cleanEmail]
      );

      if (existing) {
        // Cek jika kredensial cocok (misal registrasi ulang akun sendiri)
        const isMatch = await verifyPassword(input.password, existing.password_hash);
        if (isMatch) {
          const authUser: AuthUser = {
            id: existing.id,
            email: existing.email,
            fullName: existing.full_name,
            phone: existing.phone,
            role: normalizeAppRole(existing.role, existing.email),
            isGuest: false,
            createdAt: existing.created_at,
          };
          return { success: true, user: authUser };
        }

        return {
          success: false,
          error: "Email ini sudah terdaftar. Silakan gunakan menu Masuk.",
        };
      }

      const id = input.id || generateUUID();
      const passwordHash = await hashPassword(input.password);
      const createdAt = new Date().toISOString();
      const syncedAt = input.syncedAt || null;

      await db.runAsync(
        `INSERT INTO local_users (id, email, password_hash, full_name, phone, role, created_at, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, cleanEmail, passwordHash, cleanName, cleanPhone, role, createdAt, syncedAt]
      );

      const authUser: AuthUser = {
        id,
        email: cleanEmail,
        fullName: cleanName,
        phone: cleanPhone,
        role,
        isGuest: false,
        createdAt,
      };

      return { success: true, user: authUser };
    } catch (err: any) {
      return {
        success: false,
        error: "Gagal menyimpan akun ke database lokal: " + (err?.message || "Kesalahan database"),
      };
    }
  }

  /**
   * Menyimpan atau memperbarui data akun dari Supabase ke database lokal
   */
  async upsertUser(input: {
    id: string;
    email: string;
    password?: string;
    passwordHash?: string;
    fullName: string;
    phone?: string | null;
    role?: "citizen" | "officer" | "admin";
    syncedAt?: string | null;
  }): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanName = input.fullName.trim() || "Warga Terdaftar";
    const cleanPhone = input.phone?.trim() || null;
    const role = normalizeAppRole(input.role, cleanEmail);
    const now = new Date().toISOString();

    try {
      const db = await this.getDb();
      const existing = await db.getFirstAsync<LocalUserRecord>(
        "SELECT id, password_hash FROM local_users WHERE LOWER(email) = ? OR id = ? LIMIT 1",
        [cleanEmail, input.id]
      );

      let finalHash = existing?.password_hash || "";
      if (input.password) {
        finalHash = await hashPassword(input.password);
      } else if (input.passwordHash) {
        finalHash = input.passwordHash;
      }

      if (existing) {
        await db.runAsync(
          `UPDATE local_users 
           SET id = ?, full_name = ?, phone = ?, role = ?, password_hash = COALESCE(NULLIF(?, ''), password_hash), synced_at = ?
           WHERE id = ? OR LOWER(email) = ?`,
          [input.id, cleanName, cleanPhone, role, finalHash, input.syncedAt || now, existing.id, cleanEmail]
        );
      } else {
        await db.runAsync(
          `INSERT INTO local_users (id, email, password_hash, full_name, phone, role, created_at, synced_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.id, cleanEmail, finalHash, cleanName, cleanPhone, role, now, input.syncedAt || now]
        );
      }

      const authUser: AuthUser = {
        id: input.id,
        email: cleanEmail,
        fullName: cleanName,
        phone: cleanPhone,
        role,
        isGuest: false,
        createdAt: now,
      };

      return { success: true, user: authUser };
    } catch (err: any) {
      return {
        success: false,
        error: "Gagal menyelaraskan akun ke database lokal: " + (err?.message || "Kesalahan database"),
      };
    }
  }

  /**
   * Menandai akun lokal telah tersinkronisasi ke server Supabase
   */
  async markUserSynced(localIdOrEmail: string, supabaseId: string): Promise<boolean> {
    try {
      const db = await this.getDb();
      await db.runAsync(
        "UPDATE local_users SET id = ?, synced_at = ? WHERE id = ? OR LOWER(email) = LOWER(?)",
        [supabaseId, new Date().toISOString(), localIdOrEmail, localIdOrEmail]
      );
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Memverifikasi email dan kata sandi pengguna
   */
  async authenticateUser(
    email: string,
    password: string
  ): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { success: false, error: "Email dan kata sandi wajib diisi." };
    }

    try {
      const db = await this.getDb();

      const userRecord = await db.getFirstAsync<LocalUserRecord>(
        "SELECT * FROM local_users WHERE LOWER(email) = ? LIMIT 1",
        [cleanEmail]
      );

      if (!userRecord) {
        return {
          success: false,
          error:
            "Data akun belum tersimpan di cache offline perangkat ini. Hubungkan ke internet untuk masuk melalui server.",
        };
      }

      const isMatch = await verifyPassword(password, userRecord.password_hash);
      if (!isMatch) {
        return {
          success: false,
          error: "Kata sandi tidak cocok. Harap periksa kembali kata sandi Anda.",
        };
      }

      const authUser: AuthUser = {
        id: userRecord.id,
        email: userRecord.email,
        fullName: userRecord.full_name,
        phone: userRecord.phone,
        role: normalizeAppRole(userRecord.role, userRecord.email),
        isGuest: false,
        createdAt: userRecord.created_at,
      };

      return { success: true, user: authUser };
    } catch (err: any) {
      return {
        success: false,
        error: "Gagal memverifikasi akun di database: " + (err?.message || "Kesalahan database"),
      };
    }
  }

  /**
   * Memeriksa apakah terdapat akun lokal warisan (belum pernah tersinkronisasi ke Supabase,
   * yakni synced_at IS NULL) yang kata sandinya cocok, untuk migrasi otomatis ke Supabase Auth
   * tanpa menghapus akun pengguna yang sudah pernah dibuat sebelumnya.
   */
  async authenticateUnsyncedLegacyUser(
    email: string,
    password: string
  ): Promise<AuthUser | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return null;

    try {
      const db = await this.getDb();
      const row = await db.getFirstAsync<LocalUserRecord>(
        "SELECT * FROM local_users WHERE LOWER(email) = ? AND synced_at IS NULL LIMIT 1",
        [cleanEmail]
      );
      if (!row) return null;

      const isMatch = await verifyPassword(password, row.password_hash);
      if (!isMatch) return null;

      return {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        role: normalizeAppRole(row.role, row.email),
        isGuest: false,
        createdAt: row.created_at,
        isSyncedWithServer: false,
      };
    } catch {
      return null;
    }
  }

  /**
   * Mengambil data akun berdasarkan ID
   */
  async getUserById(id: string): Promise<AuthUser | null> {
    try {
      const db = await databaseManager.getDatabase();
      const row = await db.getFirstAsync<LocalUserRecord>(
        "SELECT * FROM local_users WHERE id = ? LIMIT 1",
        [id]
      );
      if (!row) return null;

      return {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        role: normalizeAppRole(row.role, row.email),
        isGuest: false,
        createdAt: row.created_at,
      };
    } catch {
      return null;
    }
  }

  /**
   * Mengambil data akun berdasarkan email
   */
  async getUserByEmail(email: string): Promise<AuthUser | null> {
    try {
      const db = await databaseManager.getDatabase();
      const row = await db.getFirstAsync<LocalUserRecord>(
        "SELECT * FROM local_users WHERE LOWER(email) = ? LIMIT 1",
        [email.trim().toLowerCase()]
      );
      if (!row) return null;

      return {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        role: normalizeAppRole(row.role, row.email),
        isGuest: false,
        createdAt: row.created_at,
      };
    } catch {
      return null;
    }
  }

  /**
   * Memperbarui nama dan nomor telepon akun
   */
  async updateProfile(id: string, fullName: string, phone?: string | null): Promise<boolean> {
    try {
      const db = await databaseManager.getDatabase();
      await db.runAsync(
        "UPDATE local_users SET full_name = ?, phone = ? WHERE id = ?",
        [fullName.trim(), phone?.trim() || null, id]
      );
      return true;
    } catch {
      return false;
    }
  }
}

export const userRepository = new UserRepository();
