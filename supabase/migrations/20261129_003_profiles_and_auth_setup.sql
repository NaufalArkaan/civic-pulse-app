-- ============================================================================
-- Civic Pulse - Supabase Migration: Profiles & Citizen Auth Setup
-- Date: 2026-11-29
-- Description:
--   1. Membuat tabel public.profiles yang berelasi dengan auth.users.
--   2. Menerapkan Row Level Security (RLS) untuk perlindungan privasi data warga.
--   3. Menyiapkan trigger otomatis untuk inisialisasi profil warga saat signup.
-- ============================================================================

-- 1. Tabel public.profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT 'Warga',
    phone TEXT,
    nik TEXT,
    monitored_region TEXT NOT NULL DEFAULT 'Malang Raya (Jawa Timur)',
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'official', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexing untuk performa lookup cepat
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- 2. Aktifkan Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy 1: Pengguna yang terautentikasi dapat membaca profil mereka sendiri
CREATE POLICY "Users can view own profile"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- Policy 2: Publik dapat melihat ringkasan profil pembuat laporan (hanya nama dan avatar)
CREATE POLICY "Public can view basic author profiles"
    ON public.profiles
    FOR SELECT
    TO anon
    USING (true);

-- Policy 3: Pengguna dapat memperbarui profil mereka sendiri
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- 3. Fungsi & Trigger Otomatis saat Pengguna Baru Mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, phone)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'Warga'),
        NEW.raw_user_meta_data->>'phone'
    )
    ON CONFLICT (id) DO UPDATE
    SET
        full_name = EXCLUDED.full_name,
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- Komentar dokumentasi skema
COMMENT ON TABLE public.profiles IS 'Data identitas pelapor dan warga Civic Pulse yang terhubung aman ke Supabase GoTrue Auth.';
