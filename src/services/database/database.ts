/**
 * Civic Pulse - Pertemuan 11
 * Service: DatabaseManager (expo-sqlite Database Manager & Migrations)
 * Role: Anggota 3 (Lead Network, Offline Storage & Background Processing Engineer)
 *
 * Security & Reliability Principles:
 * 1. Database relasional lokal untuk data terstruktur (cache laporan & antrean outbox).
 * 2. Skema termigrasi secara otomatis & atomik via schema_migrations.
 * 3. Tidak ada token, NIK, atau kredensial yang disimpan di database lokal ini.
 * 4. Mendukung transaksi (withTransactionAsync) untuk konsistensi data.
 */

import * as SQLite from "expo-sqlite";

const DB_NAME = "civic_pulse.db";
const CURRENT_SCHEMA_VERSION = 2;

export class DatabaseManager {
  private dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
  private isMigrated = false;

  async getDatabase(): Promise<SQLite.SQLiteDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = SQLite.openDatabaseAsync(DB_NAME);
    }
    const db = await this.dbPromise;

    if (!this.isMigrated) {
      await this.runMigrations(db);
      this.isMigrated = true;
    }

    return db;
  }

  private async runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
    // 1. Buat tabel pelacak migrasi & pastikan tabel local_users selalu ada
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        applied_at TEXT NOT NULL
      );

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

      CREATE INDEX IF NOT EXISTS idx_local_users_email 
      ON local_users(email);
    `);

    // 2. Rekonsiliasi kolom cached_reports agar aman terhadap snake_case & camelCase
    try {
      const cols = await db.getAllAsync<{ name: string }>("PRAGMA table_info(cached_reports);");
      if (cols && cols.length > 0) {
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

        // Sinkronkan nilai timestamp jika kolom snake_case ada
        await db.execAsync(`
          UPDATE cached_reports 
          SET updatedAt = updated_at 
          WHERE updatedAt IS NULL AND updated_at IS NOT NULL;
          
          UPDATE cached_reports 
          SET createdAt = created_at 
          WHERE createdAt IS NULL AND created_at IS NOT NULL;
        `);
      }
    } catch {
      // Abaikan jika alter column gagal / sudah ada
    }

    const result = await db.getFirstAsync<{ version: number }>(
      "SELECT MAX(version) as version FROM schema_migrations"
    );
    const currentVersion = result?.version || 0;

    if (currentVersion < CURRENT_SCHEMA_VERSION) {
      await db.withTransactionAsync(async () => {
        if (currentVersion < 1) {
          // Migrasi 1: Tabel cache laporan insiden & outbox queue
          await db.execAsync(`
            CREATE TABLE IF NOT EXISTS cached_reports (
              id TEXT PRIMARY KEY NOT NULL,
              title TEXT NOT NULL,
              category TEXT NOT NULL,
              description TEXT NOT NULL,
              latitude REAL NOT NULL,
              longitude REAL NOT NULL,
              severity TEXT NOT NULL,
              createdAt TEXT NOT NULL,
              updatedAt TEXT NOT NULL,
              syncedAt TEXT,
              isLocalDraft INTEGER NOT NULL DEFAULT 0,
              version INTEGER NOT NULL DEFAULT 1
            );
          `);

          // Buat indeks updatedAt secara aman setelah kolom dipastikan ada
          try {
            await db.execAsync(`
              CREATE INDEX IF NOT EXISTS idx_cached_reports_updatedAt 
              ON cached_reports(updatedAt);
            `);
          } catch {
            // Indeks sudah ada atau fallback
          }

          await db.execAsync(`
            CREATE TABLE IF NOT EXISTS outbox_operations (
              operation_id TEXT PRIMARY KEY NOT NULL,
              entity_type TEXT NOT NULL,
              entity_id TEXT NOT NULL,
              operation_type TEXT NOT NULL,
              payload TEXT NOT NULL,
              created_at TEXT NOT NULL,
              retry_count INTEGER NOT NULL DEFAULT 0,
              next_attempt_at TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'pending',
              last_error TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_outbox_status_next 
            ON outbox_operations(status, next_attempt_at);

            CREATE TABLE IF NOT EXISTS sync_metadata (
              key TEXT PRIMARY KEY NOT NULL,
              value TEXT NOT NULL
            );

            INSERT OR REPLACE INTO schema_migrations (version, applied_at)
            VALUES (1, '${new Date().toISOString()}');
          `);
        }

        if (currentVersion < 2) {
          // Migrasi 2: Tabel akun pengguna lokal (local_users)
          await db.execAsync(`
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

            CREATE INDEX IF NOT EXISTS idx_local_users_email 
            ON local_users(email);

            INSERT OR REPLACE INTO schema_migrations (version, applied_at)
            VALUES (2, '${new Date().toISOString()}');
          `);
        }
      });
    }
  }

  async close(): Promise<void> {
    if (this.dbPromise) {
      const db = await this.dbPromise;
      await db.closeAsync();
      this.dbPromise = null;
      this.isMigrated = false;
    }
  }
}

export const databaseManager = new DatabaseManager();
