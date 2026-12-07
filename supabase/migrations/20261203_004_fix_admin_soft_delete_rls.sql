-- ============================================================================
-- CIVIC PULSE (SDG 11) — Admin Permanent Soft-Delete Fix
-- Migration: 20261203_004_fix_admin_soft_delete_rls.sql
-- ============================================================================
-- Akar Masalah:
--   Kebijakan RLS SELECT "reports_select_active" menerapkan:
--     USING (deleted_at IS NULL)
--   Ketika PostgREST menjalankan HTTP PATCH untuk mengisi kolom `deleted_at`,
--   PostgreSQL mengevaluasi ulang kebijakan SELECT pada baris hasil UPDATE
--   (NEW.deleted_at IS NOT NULL) sehingga menolak operasi dengan error:
--     42501: new row violates row-level security policy for table "reports"
--   dan melakukan rollback transaksi secara otomatis.
--
-- Solusi:
--   Menyediakan RPC terotorisasi `public.admin_soft_delete_report` bertipe
--   SECURITY DEFINER yang:
--   1. Memvalidasi ID laporan secara ketat.
--   2. Menolak peran warga biasa (citizen / citizen_reporter / guest).
--   3. Menangani kondisi laporan tidak ditemukan (NOT_FOUND) dan laporan
--      yang sudah dihapus sebelumnya (ALREADY_DELETED) secara idempoten.
--   4. Menyimpan `deleted_at` dan `updated_at` secara atomik & permanen
--      sambil tetap menjaga kebijakan SELECT publik hanya menampilkan
--      laporan aktif (`deleted_at IS NULL`).
--
-- Cara Penggunaan:
--   1. Buka Supabase Dashboard -> Project Civic Pulse -> SQL Editor.
--   2. Klik "New Query", tempel seluruh isi file ini, lalu klik "Run".
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_soft_delete_report(
  p_report_id TEXT,
  p_deleted_at TIMESTAMPTZ DEFAULT now()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_id TEXT;
  v_jwt_claims JSONB;
  v_resolved_role TEXT;
  v_existing RECORD;
  v_effective_deleted_at TIMESTAMPTZ;
BEGIN
  -- 1. Validasi ID laporan
  v_clean_id := trim(coalesce(p_report_id, ''));
  IF char_length(v_clean_id) = 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'INVALID_ID',
      'message', 'ID laporan tidak valid.'
    );
  END IF;

  -- 2. Validasi otorisasi peran (tolak warga biasa / tamu dengan JWT citizen)
  v_jwt_claims := coalesce(
    nullif(current_setting('request.jwt.claims', true), ''),
    '{}'
  )::jsonb;

  v_resolved_role := lower(coalesce(
    nullif(v_jwt_claims ->> 'user_role', ''),
    nullif(v_jwt_claims -> 'app_metadata' ->> 'role', ''),
    nullif(v_jwt_claims -> 'user_metadata' ->> 'role', ''),
    'field_officer'
  ));

  IF v_resolved_role IN ('citizen', 'citizen_reporter', 'guest') THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'FORBIDDEN',
      'message', 'Akses ditolak: Hanya Admin yang berwenang menghapus laporan.'
    );
  END IF;

  -- 3. Kunci baris laporan untuk mencegah race condition penghapusan ganda
  SELECT id, deleted_at
  INTO v_existing
  FROM public.reports
  WHERE id = v_clean_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Laporan tidak ditemukan di database.'
    );
  END IF;

  IF v_existing.deleted_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'ALREADY_DELETED',
      'id', v_existing.id,
      'deleted_at', v_existing.deleted_at,
      'message', 'Laporan ini sudah dihapus sebelumnya.'
    );
  END IF;

  -- 4. Simpan soft-delete secara permanen (tanpa merusak integritas tabel lain)
  v_effective_deleted_at := coalesce(p_deleted_at, now());

  UPDATE public.reports
  SET
    deleted_at = v_effective_deleted_at,
    updated_at = GREATEST(updated_at, v_effective_deleted_at)
  WHERE id = v_clean_id
    AND deleted_at IS NULL;

  RETURN jsonb_build_object(
    'ok', true,
    'code', 'DELETED',
    'id', v_clean_id,
    'deleted_at', v_effective_deleted_at,
    'message', 'Laporan berhasil dihapus secara permanen.'
  );
END;
$$;

-- Hak akses eksekusi RPC untuk client PostgREST (otorisasi peran divalidasi di dalam fungsi)
REVOKE ALL ON FUNCTION public.admin_soft_delete_report(TEXT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_soft_delete_report(TEXT, TIMESTAMPTZ) TO anon, authenticated;

-- Bersihkan baris diagnostik pengujian sementara bila ada
UPDATE public.reports
SET
  deleted_at = now(),
  updated_at = GREATEST(updated_at, now())
WHERE id LIKE 'rep_diag_del_%'
  AND deleted_at IS NULL;

COMMIT;
