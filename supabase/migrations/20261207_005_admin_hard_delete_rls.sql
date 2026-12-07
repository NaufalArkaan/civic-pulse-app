-- ============================================================================
-- CIVIC PULSE / CAREFAM — Secure Admin HARD DELETE & RLS Migration
-- File: supabase/migrations/20261207_005_admin_hard_delete_rls.sql
-- ============================================================================
-- Tujuan:
--   1. Mengganti mekanisme soft-delete (UPDATE deleted_at) menjadi HARD DELETE
--      (SQL DELETE permanen) pada tabel `public.reports`.
--   2. Mempertahankan Row-Level Security (RLS) tetap AKTIF & FORCE pada seluruh tabel.
--   3. Membangun otorisasi Admin anti-manipulasi:
--      - Membuat tabel `public.admin_users` yang hanya dapat dikelola oleh server/SQL Editor.
--      - Fungsi `public.is_verified_admin()` HANYA memeriksa `auth.uid()` terautentikasi
--        terhadap `app_metadata.role` (immutable dari client) atau tabel `public.admin_users`.
--      - TIDAK PERNAH mempercayai `user_metadata` yang bisa dimanipulasi user via API client.
--   4. Menambahkan policy `FOR DELETE` khusus Admin pada:
--      - `public.reports` (`reports_delete_admin_only`)
--      - `storage.objects` untuk bucket `civic-reports-media` (`Admin can delete report media`)
--   5. Memeriksa relasi database:
--      - `public.reports.reporter_id` merujuk ke `auth.users(id) ON DELETE SET NULL`,
--        sehingga menghapus laporan TIDAK menghapus akun pengguna atau profil warga.
--      - Tidak ada tabel anak dengan FK yang merujuk ke `public.reports(id)`.
--
-- Cara Menjalankan:
--   1. Buka Supabase Dashboard -> Project Anda -> menu "SQL Editor".
--   2. Klik "New Query", tempel seluruh isi file ini, lalu klik "Run".
--   3. Pastikan akun Admin (mis. admin@civicpulse.id atau email admin Anda) sudah
--      terdaftar di Authentication -> Users, lalu jalankan perintah promosi di bagian bawah
--      jika email admin Anda berbeda dari daftar default.
-- ============================================================================

BEGIN;

-- 1. Hapus fungsi RPC soft-delete lama agar tidak tersisa jalur UPDATE deleted_at
DROP FUNCTION IF EXISTS public.admin_soft_delete_report(TEXT, TIMESTAMPTZ);

-- 2. Buat tabel registry Admin yang terkunci (server-managed, tidak bisa ditulis user biasa)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'coordinator_admin', 'official')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users FORCE ROW LEVEL SECURITY;

-- User terautentikasi hanya boleh membaca baris status admin milik dirinya sendiri.
-- Sengaja TIDAK dibuat policy INSERT/UPDATE/DELETE untuk anon/authenticated agar user
-- biasa mustahil mengangkat dirinya sendiri menjadi Admin.
DROP POLICY IF EXISTS "admin_users_select_self" ON public.admin_users;
CREATE POLICY "admin_users_select_self"
ON public.admin_users
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- 3. Fungsi otoritatif pemeriksa hak akses Admin (anti-manipulasi user_metadata)
CREATE OR REPLACE FUNCTION public.is_verified_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', ''))
        IN ('admin', 'coordinator_admin', 'official')
      OR EXISTS (
        SELECT 1
        FROM public.admin_users au
        WHERE au.user_id = auth.uid()
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_verified_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_verified_admin() TO authenticated;

-- 4. Pastikan RLS tetap aktif dan dipaksakan pada tabel public.reports
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports FORCE ROW LEVEL SECURITY;

-- Policy HARD DELETE khusus Admin terverifikasi pada public.reports
-- (Tidak ada konflik dengan policy SELECT karena DELETE tidak menghasilkan baris baru)
DROP POLICY IF EXISTS "reports_delete_admin_only" ON public.reports;
CREATE POLICY "reports_delete_admin_only"
ON public.reports
FOR DELETE
TO authenticated
USING (public.is_verified_admin());

-- 5. Policy DELETE khusus Admin pada Supabase Storage bucket 'civic-reports-media'
DROP POLICY IF EXISTS "Admin can delete report media" ON storage.objects;
CREATE POLICY "Admin can delete report media"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'civic-reports-media'
  AND public.is_verified_admin()
);

-- 6. Promosikan akun Admin resmi yang sudah terdaftar di auth.users ke app_metadata & admin_users
UPDATE auth.users
SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
WHERE lower(email) IN (
  'admin@civicpulse.id',
  'petugas@civicpulse.id',
  'bpbd@civicpulse.id'
);

INSERT INTO public.admin_users (user_id, email, role)
SELECT id, lower(email), 'admin'
FROM auth.users
WHERE lower(email) IN (
  'admin@civicpulse.id',
  'petugas@civicpulse.id',
  'bpbd@civicpulse.id'
)
ON CONFLICT (user_id) DO UPDATE
SET role = EXCLUDED.role, email = EXCLUDED.email;

-- 7. Bersihkan record lama yang sebelumnya ter-soft-delete atau baris diagnostik sementara
DELETE FROM public.reports
WHERE deleted_at IS NOT NULL
   OR id LIKE 'rep_diag_del_%';

COMMIT;

-- ============================================================================
-- CATATAN OPSIONAL: Mempromosikan Email Admin Tambahan (Jalankan manual bila perlu)
-- Ganti 'email_admin_anda@gmail.com' dengan email akun yang sudah terdaftar di Auth Users:
--
-- UPDATE auth.users
-- SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- WHERE lower(email) = 'email_admin_anda@gmail.com';
--
-- INSERT INTO public.admin_users (user_id, email, role)
-- SELECT id, lower(email), 'admin'
-- FROM auth.users
-- WHERE lower(email) = 'email_admin_anda@gmail.com'
-- ON CONFLICT (user_id) DO NOTHING;
-- ============================================================================
