/**
 * Civic Pulse / CareFam - Admin Permanent HARD DELETE & RLS Security Verification Suite
 *
 * Menguji:
 * 1. Validasi ID laporan & otorisasi JWT Supabase (menolak anon key / local session token).
 * 2. Ekstraksi object path Supabase Storage (`civic-reports-media`) vs URL eksternal / file lokal.
 * 3. Audit migrasi SQL `20261207_005_admin_hard_delete_rls.sql`:
 *    - RLS tetap aktif & FORCE (tidak pernah dinonaktifkan).
 *    - Policy `FOR DELETE` hanya untuk `authenticated` via `public.is_verified_admin()`.
 *    - Tidak bergantung pada `user_metadata` yang dapat dimanipulasi oleh User biasa.
 *    - Policy `storage.objects FOR DELETE` hanya untuk Admin pada bucket `civic-reports-media`.
 * 4. Konsistensi KPI Dashboard & zona geofencing peta setelah hard delete.
 * 5. Mode `--live` untuk verifikasi langsung terhadap database Supabase setelah migrasi dijalankan.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  validateDeleteReportId,
  extractReportStorageObjectPath,
  isRlsDeleteError,
  isAuthenticatedSupabaseJwt,
} from "../src/utils/supabaseSecurity.ts";
import { computeAdminKpiSummary, isAdminRole } from "../src/utils/adminAuth.ts";
import { buildHazardZonesFromReports } from "../src/utils/geofence.ts";

const IS_LIVE_MODE = process.argv.includes("--live");

test("Validation & Auth Guard: ID kosong ditolak dan hanya JWT Supabase 3-segmen yang diterima untuk HARD DELETE", () => {
  assert.equal(validateDeleteReportId("").valid, false);
  assert.equal(validateDeleteReportId("   ").valid, false);
  assert.equal(validateDeleteReportId(null).valid, false);
  assert.equal(validateDeleteReportId("rep_valid_001").valid, true);
  assert.equal(validateDeleteReportId("  rep_valid_001  ").cleanId, "rep_valid_001");

  // Anon publishable key & local session token WAJIB ditolak sebagai Admin JWT
  assert.equal(
    isAuthenticatedSupabaseJwt("sb_publishable_1NOEEGpIfqaXRfSyqEt2WQ_Zv02XvK-"),
    false
  );
  assert.equal(
    isAuthenticatedSupabaseJwt("civic_session_admin-bpbd-malang-001_1796314877047"),
    false
  );
  assert.equal(isAuthenticatedSupabaseJwt(null), false);
  assert.equal(isAuthenticatedSupabaseJwt(""), false);

  // JWT Supabase standar 3-segmen valid
  assert.equal(
    isAuthenticatedSupabaseJwt("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.sig"),
    true
  );

  assert.equal(isAdminRole("admin"), true);
  assert.equal(isAdminRole("citizen"), false);
  assert.equal(isAdminRole("guest"), false);
});

test("Storage Relation Safety: hanya mengekstrak object path milik bucket civic-reports-media", () => {
  const pubUrl =
    "https://vxipkokxhkfprlbrmkaq.supabase.co/storage/v1/object/public/civic-reports-media/reports/rep_123_170000.jpg";
  assert.equal(extractReportStorageObjectPath(pubUrl), "reports/rep_123_170000.jpg");

  const relPath = "reports/rep_456.png";
  assert.equal(extractReportStorageObjectPath(relPath), "reports/rep_456.png");

  // URL eksternal, URI lokal perangkat, dan base64 TIDAK BOLEH dianggap file bucket Storage
  assert.equal(
    extractReportStorageObjectPath("https://images.unsplash.com/photo-1547683905?w=800"),
    null
  );
  assert.equal(
    extractReportStorageObjectPath("file:///data/user/0/host.exp.exponent/photo.jpg"),
    null
  );
  assert.equal(extractReportStorageObjectPath("data:image/jpeg;base64,/9j/4AAQ"), null);
  assert.equal(extractReportStorageObjectPath(null), null);

  assert.equal(
    isRlsDeleteError(
      401,
      '{"code":"42501","message":"new row violates row-level security policy for table \\"reports\\""}'
    ),
    true
  );
  assert.equal(isRlsDeleteError(403, ""), true);
  assert.equal(isRlsDeleteError(200, "[]"), false);
});

test("SQL Migration Audit (20261207_005_admin_hard_delete_rls.sql): RLS tetap aktif, HARD DELETE aman, bebas celah user_metadata", () => {
  const migrationPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261207_005_admin_hard_delete_rls.sql"
  );
  assert.equal(fs.existsSync(migrationPath), true, "File migrasi HARD DELETE harus tersedia");
  const sql = fs.readFileSync(migrationPath, "utf8");

  // 1. RLS tetap diaktifkan dan tidak pernah dinonaktifkan
  assert.ok(sql.includes("ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY"));
  assert.ok(sql.includes("ALTER TABLE public.reports FORCE ROW LEVEL SECURITY"));
  assert.equal(sql.toUpperCase().includes("DISABLE ROW LEVEL SECURITY"), false);

  // 2. Fungsi soft-delete lama dibersihkan & policy FOR DELETE khusus authenticated Admin dibuat
  assert.ok(sql.includes("DROP FUNCTION IF EXISTS public.admin_soft_delete_report"));
  assert.ok(sql.includes('CREATE POLICY "reports_delete_admin_only"'));
  assert.ok(sql.includes("FOR DELETE"));
  assert.ok(sql.includes("TO authenticated"));
  assert.ok(sql.includes("public.is_verified_admin()"));

  // 3. Policy Storage DELETE khusus Admin pada bucket civic-reports-media
  assert.ok(sql.includes('CREATE POLICY "Admin can delete report media"'));
  assert.ok(sql.includes("ON storage.objects"));
  assert.ok(sql.includes("bucket_id = 'civic-reports-media'"));

  // 4. Anti-eskalasi hak akses: is_verified_admin() TIDAK BOLEH membaca user_metadata
  const fnStart = sql.indexOf("CREATE OR REPLACE FUNCTION public.is_verified_admin()");
  const fnEnd = sql.indexOf("$$;", fnStart);
  const fnBody = sql.slice(fnStart, fnEnd);
  assert.ok(fnBody.includes("app_metadata"), "Harus memeriksa app_metadata immutable");
  assert.ok(fnBody.includes("public.admin_users"), "Harus memeriksa tabel admin_users server-managed");
  assert.equal(
    fnBody.includes("user_metadata"),
    false,
    "DILARANG bergantung pada user_metadata yang bisa dimanipulasi user biasa"
  );
});

test("Dashboard KPI & Hazard Zones Consistency: data langsung sinkron setelah record dihapus permanen", () => {
  const rep1 = {
    id: "rep_keep",
    title: "Banjir Jl. Soekarno Hatta",
    category: "flood",
    description: "Genangan tinggi 40cm di jalan utama.",
    status: "verified",
    severity: "high",
    coordinate: { latitude: -7.9418, longitude: 112.6165 },
    createdAt: "2026-12-07T10:00:00.000Z",
    updatedAt: "2026-12-07T10:00:00.000Z",
    isSimulation: false,
  };
  const rep2 = {
    id: "rep_remove",
    title: "Laporan Uji Hapus Permanen",
    category: "road-damage",
    description: "Akan dihapus permanen oleh admin.",
    status: "submitted",
    severity: "high",
    coordinate: { latitude: -7.9225, longitude: 112.5982 },
    createdAt: "2026-12-07T09:00:00.000Z",
    updatedAt: "2026-12-07T09:00:00.000Z",
    isSimulation: false,
  };

  assert.equal(computeAdminKpiSummary([rep1, rep2]).total, 2);
  assert.equal(buildHazardZonesFromReports([rep1, rep2]).length, 2);

  // Setelah HARD DELETE (record rep2 benar-benar hilang dari daftar & DB)
  const afterHardDelete = [rep1, rep2].filter((r) => r.id !== "rep_remove");
  const kpiAfter = computeAdminKpiSummary(afterHardDelete);
  assert.equal(kpiAfter.total, 1);
  assert.equal(kpiAfter.pendingVerification, 0);
  assert.equal(kpiAfter.verified, 1);

  const zonesAfter = buildHazardZonesFromReports(afterHardDelete);
  assert.equal(zonesAfter.length, 1);
  assert.equal(zonesAfter[0].reportId, "rep_keep");
});

if (IS_LIVE_MODE) {
  test("LIVE RLS VERIFICATION: Anon/Non-Admin ditolak melakukan HARD DELETE di Supabase", async () => {
    const envPath = path.resolve(process.cwd(), ".env");
    const env = Object.fromEntries(
      fs
        .readFileSync(envPath, "utf8")
        .split(/\r?\n/)
        .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
        .map((l) => {
          const i = l.indexOf("=");
          return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
        })
    );

    const base = env.EXPO_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
    const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

    // Ambil 1 record aktif untuk memastikan anon TIDAK bisa menghapusnya
    const listRes = await fetch(`${base}/rest/v1/reports?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    const list = await listRes.json();
    if (Array.isArray(list) && list.length > 0) {
      const targetId = list[0].id;
      const anonDel = await fetch(
        `${base}/rest/v1/reports?id=eq.${encodeURIComponent(targetId)}`,
        {
          method: "DELETE",
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            Prefer: "return=representation",
          },
        }
      );
      const deletedRows = anonDel.ok ? await anonDel.json() : [];
      assert.equal(
        Array.isArray(deletedRows) ? deletedRows.length : 0,
        0,
        "Anon / non-admin DILARANG KERAS bisa menghapus record laporan"
      );
    }
  });
}
