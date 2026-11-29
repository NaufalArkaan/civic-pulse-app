/**
 * Civic Pulse - Pertemuan 11
 * Database: SQLite Local Storage Initialization
 * Role: Anggota 1 & Anggota 3 (Robi) Integration Baseline
 *
 * Scoped Local Database:
 * Menyimpan cache laporan terstruktur dan antrean outbox offline.
 * Tidak menyimpan kredensial atau NIK di SQLite (kredensial tetap di SecureStore).
 */

import * as SQLite from "expo-sqlite";

let dbInstance: SQLite.SQLiteDatabase | null = null;
let isInitializing = false;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (isInitializing) {
    // Tunggu jika sedang diinisialisasi
    await new Promise((resolve) => setTimeout(resolve, 100));
    return getDatabase();
  }

  isInitializing = true;
  try {
    const db = await SQLite.openDatabaseAsync("civic_pulse.db");

    // Inisialisasi schema tabel idempotent
    await db.execAsync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS cached_reports (
        id TEXT PRIMARY KEY NOT NULL,
        reporter_id TEXT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        media_path TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        severity TEXT NOT NULL,
        is_simulation INTEGER NOT NULL DEFAULT 1
      );

      CREATE INDEX IF NOT EXISTS idx_reports_category ON cached_reports(category);
      CREATE INDEX IF NOT EXISTS idx_reports_status ON cached_reports(status);
      CREATE INDEX IF NOT EXISTS idx_reports_updated_at ON cached_reports(updated_at);

      CREATE TABLE IF NOT EXISTS outbox_operations (
        operation_id TEXT PRIMARY KEY NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_operations(status);

      CREATE TABLE IF NOT EXISTS local_users (
        id TEXT PRIMARY KEY NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        phone TEXT,
        role TEXT NOT NULL DEFAULT 'citizen',
        created_at TEXT NOT NULL,
        synced_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_local_users_email ON local_users(email);
    `);

    // Rekonsiliasi kolom cached_reports agar kompatibel dengan camelCase dan snake_case
    try {
      const cols = await db.getAllAsync<{ name: string }>("PRAGMA table_info(cached_reports);");
      const colSet = new Set(cols.map((c) => c.name.toLowerCase()));

      if (!colSet.has("createdat")) {
        await db.execAsync("ALTER TABLE cached_reports ADD COLUMN createdAt TEXT;");
      }
      if (!colSet.has("updatedat")) {
        await db.execAsync("ALTER TABLE cached_reports ADD COLUMN updatedAt TEXT;");
      }
      if (!colSet.has("syncedat")) {
        await db.execAsync("ALTER TABLE cached_reports ADD COLUMN syncedAt TEXT;");
      }
      if (!colSet.has("islocaldraft")) {
        await db.execAsync("ALTER TABLE cached_reports ADD COLUMN isLocalDraft INTEGER NOT NULL DEFAULT 0;");
      }
      if (!colSet.has("version")) {
        await db.execAsync("ALTER TABLE cached_reports ADD COLUMN version INTEGER NOT NULL DEFAULT 1;");
      }

      // Sinkronkan nilai timestamp jika kolom baru ditambahkan
      await db.execAsync(`
        UPDATE cached_reports 
        SET updatedAt = updated_at 
        WHERE updatedAt IS NULL AND updated_at IS NOT NULL;
        
        UPDATE cached_reports 
        SET createdAt = created_at 
        WHERE createdAt IS NULL AND created_at IS NOT NULL;
      `);
    } catch {
      // Abaikan jika alter column sudah dilakukan
    }

    dbInstance = db;
    return db;
  } finally {
    isInitializing = false;
  }
}
