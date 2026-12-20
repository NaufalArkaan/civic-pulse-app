<div align="center">

<img src="./assets/images/splash-logo.png" alt="Civic Pulse Logo" width="120" height="120" />

# Civic Pulse

**Aplikasi Mobile Pelaporan Infrastruktur Publik & Mitigasi Bencana Komunitas (SDG 11)**

[![Expo SDK](https://img.shields.io/badge/Expo_SDK-58.1-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.88-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![Tests](https://img.shields.io/badge/Tests-131%2F131_PASS-16A34A?style=flat-square&logo=jest&logoColor=white)](#pengujian)
[![Release APK](https://img.shields.io/badge/Android_APK-v1.0.0-2563EB?style=flat-square&logo=android&logoColor=white)](https://github.com/NaufalArkaan/civic-pulse-app/releases/tag/v1.0.0)

*Pelaporan Cepat, Tanggap Bersama untuk Lingkungan yang Lebih Aman — Universitas Muhammadiyah Malang (Pemrograman Mobile)*

[Unduh APK Android (v1.0.0)](https://github.com/NaufalArkaan/civic-pulse-app/releases/tag/v1.0.0) • [Arsitektur Sistem](#arsitektur-sistem) • [Panduan Instalasi](#panduan-instalasi) • [Menjalankan Proyek](#menjalankan-proyek) • [Pengujian](#pengujian)

</div>

---

## 📋 Daftar Isi

1. [Tentang Proyek & Fitur Utama](#tentang-proyek)
2. [Arsitektur Sistem](#arsitektur-sistem)
3. [Struktur Direktori](#struktur-direktori)
4. [Tech Stack](#tech-stack)
5. [Panduan Instalasi & Konfigurasi](#panduan-instalasi)
6. [Langkah Menjalankan Proyek](#menjalankan-proyek)
7. [Pengujian Terautomasi & Quality Gate](#pengujian)
8. [Build Standalone APK (Expo EAS) & Rilis](#build-apk)
9. [Protokol Keamanan & Privasi](#keamanan-privasi)
10. [Tim Pengembang & Riwayat Milestone](#tim-pengembang)

---

<a id="tentang-proyek"></a>
## 🌟 Tentang Proyek & Fitur Utama

**Civic Pulse** adalah aplikasi mobile lintas platform berbasis **React Native + Expo (TypeScript)** yang dirancang untuk mendukung **SDG 11 (*Sustainable Cities and Communities*)**. Aplikasi ini menghubungkan warga dan petugas/admin untuk melaporkan kerusakan infrastruktur dan kejadian bencana secara *real-time*, *offline-first*, dan tervalidasi secara spasial.

### Fitur Unggulan
- **🗺️ Peta Interaktif LBS & Geofencing Dinamis:**
  - Pelacakan lokasi *foreground* dengan interval adaptif hemat baterai (`5m` Presisi Tinggi, `20m` Seimbang, `50m` Hemat Daya) dan kalkulasi jarak *Haversine*.
  - Zona radius bahaya geofencing otomatis dari laporan bencana warga + zona rawan referensi Malang Raya, lengkap dengan peringatan otomatis (*breach alert*), protokol mitigasi, dan kontak darurat.
  - Mekanisme *standalone fallback*: menggunakan `react-native-maps` (Google Maps / Apple Maps) saat API key tersedia dan otomatis beralih ke **OpenStreetMap + Leaflet (`OsmFallbackMap`)** pada APK Android tanpa Google Maps API key agar bebas crash.
- **⚡ Feed Laporan Real-Time & Offline-First:**
  - Pipeline pencarian dan penyaringan reaktif berbasis **RxJS** (`debounceTime(300ms)`, `distinctUntilChanged`, `switchMap`).
  - Sinkronisasi dua arah dengan **Supabase Realtime** serta arsitektur **Offline-First** menggunakan cache **SQLite** dan antrean **Outbox** idempoten yang otomatis tersinkronisasi kembali saat jaringan pulih (*NetInfo* + *background task*).
- **📷 Bukti Foto & Watermark GPS Otomatis:**
  - Pengambilan foto bukti langsung dari kamera atau galeri dengan *Just-In-Time (JIT) Runtime Permissions*, penyematan metadata koordinat GPS + stempel waktu, serta unggah aman ke **Supabase Storage**.
- **🔐 Document Vault & Penyimpanan 3-Lapis:**
  - Isolasi dokumen bukti per akun di sandbox privat perangkat (`expo-file-system`), penyimpanan token & kredensial terenkripsi di Hardware Keystore/Keychain (`expo-secure-store`), dan pembatasan mode *Read-Only* bagi warga tamu belum terverifikasi.
- **🛡️ Sistem RBAC & Panel Komando Admin:**
  - Pemisahan hak akses tegas antara **Warga Tamu (Read-Only)**, **Warga Terverifikasi**, dan **Admin**.
  - Dashboard Admin dilengkapi ringkasan KPI *real-time*, antrean moderasi & verifikasi cepat, perubahan tingkat urgensi (*severity override*), kontrol visibilitas zona geofencing, serta penghapusan permanen (*hard delete*) laporan palsu yang diamankan kebijakan **PostgreSQL RLS**.
- **✨ Antarmuka Responsif & Mikro-Animasi:**
  - Tata letak adaptif untuk ponsel kompak, layar besar, tablet, maupun orientasi *landscape* dengan animasi native *thread* (`react-native-reanimated` 4.x).

---

<a id="arsitektur-sistem"></a>
## 🏗️ Arsitektur Sistem

Civic Pulse menerapkan arsitektur berlapis (*Separation of Concerns*) yang memisahkan lapisan presentasi, manajemen state reaktif, layanan domain, penyimpanan lokal 3-lapis, serta integrasi cloud Supabase.

```mermaid
flowchart TB
    subgraph UI["Presentation Layer (Expo Router & React Native)"]
        Screens["Screens: Peta (index), Laporan (reports), Dokumen (vault), Profil (profile), Admin (admin)"]
        Components["Modular UI: CivicMap / OsmFallbackMap, GeofenceOverlay, ReportList, VaultFileList, AuthModal"]
    end

    subgraph State["State & Reactive Pipeline"]
        Zustand["Zustand Stores (useGeofenceStore, useReportFilterStore)"]
        RxJS["RxJS Search & Filter Pipeline (debounceTime 300ms + switchMap)"]
        Hooks["Custom Hooks (useLocationTracking, useGeofencing, useDocumentVault, useRuntimePermissions)"]
    end

    subgraph Domain["Domain Services & Security Layer"]
        Repo["ReportRepository & SyncEngine (Idempotent Outbox + Exponential Backoff)"]
        Auth["SupabaseAuthService (Guest, Citizen, Admin RBAC)"]
        Guards["Security & Spatial Utils (Haversine, Geofence, FileValidation, Watermark, ErrorTaxonomy)"]
    end

    subgraph Local["3-Tier Local Storage (On-Device)"]
        SecureStore["expo-secure-store (JWT Session & Kredensial Terenkripsi)"]
        SQLite["expo-sqlite (cached_reports, outbox_operations, local_users)"]
        SandboxFS["expo-file-system (Scoped Document Vault Privat)"]
    end

    subgraph Cloud["Cloud Backend & Device Hardware"]
        Supabase["Supabase (GoTrue Auth, PostgreSQL + RLS, Realtime, Storage Bucket)"]
        Hardware["Device Sensors (expo-location GPS, Camera/Picker, NetInfo, BackgroundTask)"]
    end

    Screens --> Components
    Screens --> Zustand
    Screens --> RxJS
    Screens --> Hooks
    RxJS --> Repo
    Hooks --> Hardware
    Hooks --> Guards
    Repo --> Auth
    Repo --> SQLite
    Repo --> Supabase
    Auth --> SecureStore
    Auth --> Supabase
    Components --> SandboxFS
```

### Matriks Penyimpanan 3-Lapis (*Offline-First*)

| Lapisan | Teknologi | Data yang Disimpan | Jaminan Keamanan |
| :--- | :--- | :--- | :--- |
| **Tier 1 — Kredensial** | `expo-secure-store` | Access/refresh token sesi Supabase, data identitas sensitif | Hardware-backed **Android Keystore / iOS Keychain**, batas payload ≤ 2 KB, bebas log konsol |
| **Tier 2 — Berkas Privat** | `expo-file-system` | Foto bukti laporan & dokumen mitigasi per akun (`documentDirectory`) | Terisolasi dalam sandbox OS (*Scoped Storage*), sanitasi *path traversal* & whitelist ekstensi |
| **Tier 3 — Data Terstruktur** | `expo-sqlite` | Cache laporan offline (`cached_reports`), antrean `outbox_operations` | Rekonsiliasi konflik otomatis, kunci idempotensi UUID v4, pembersihan data sensitif dari payload |

---

<a id="struktur-direktori"></a>
## 📁 Struktur Direktori

```text
civic-pulse-app/
├── src/
│   ├── app/                        # Halaman Expo Router (file-based routing)
│   │   ├── _layout.tsx             # Root Stack, AppErrorBoundary, CivicSplashScreen & bootstrap
│   │   ├── index.tsx               # Tab Peta Interaktif LBS & Geofencing
│   │   ├── reports.tsx             # Tab Feed Laporan Reaktif (RxJS + Offline Sync)
│   │   ├── vault.tsx               # Tab Document Vault Privat (Scoped Storage)
│   │   ├── profile.tsx             # Tab Profil, Autentikasi Supabase & Info Akun
│   │   └── admin.tsx               # Panel Komando Admin (KPI, Moderasi, Zona, Hard Delete)
│   ├── components/                 # Komponen UI modular per domain
│   │   ├── auth/                   # AuthModal (Masuk, Daftar, Lupa Sandi)
│   │   ├── common/                 # FloatingNavBar, CivicSplashScreen, AnimatedPressable, FeedbackToast, dll.
│   │   ├── map/                    # CivicMap, OsmFallbackMap, GeofenceOverlay, GeofenceZoneModal, MapControls
│   │   ├── reports/                # ReportList, ReportItem, ReportCreateModal, ReportSearchBar, ReportSyncBanner
│   │   └── vault/                  # VaultFileList, VaultFileItem, VaultFilePreviewModal, VaultJitModal
│   ├── constants/                  # Konfigurasi peta, zona bahaya Malang Raya, theme, breakpoints
│   ├── hooks/                      # useLocationTracking, useGeofencing, useDocumentVault, useResponsiveLayout
│   ├── providers/                  # IRealtimeProvider, SupabaseRealtimeProvider, MockRealtimeProvider
│   ├── services/                   # background, database (SQLite), files, geofence, network, permissions, reports, secure, supabase, sync
│   ├── stores/                     # Zustand stores (useGeofenceStore, useReportFilterStore)
│   ├── types/                      # Kontrak TypeScript (location, report, geofence, vault, secure, components)
│   └── utils/                      # haversine, geofence, watermark, fileValidation, supabaseSecurity, adminAuth, errorTaxonomy, syncUtils
├── __tests__/                      # Suite Jest (Unit Test Spatial/Utility, Zustand Stores, & 4 Alur UI Integration)
├── scripts/                        # 13 Suite regresi Node.js lintas milestone (P9–P13)
├── supabase/migrations/            # 6 Skrip migrasi SQL skema tabel, Storage bucket, & kebijakan RLS
├── assets/images/                  # Ikon aplikasi (1024x1024), adaptive icon, logo & ilustrasi splash screen
├── app.json & app.config.js        # Konfigurasi Expo, config plugins & dynamic env injection
├── eas.json                        # Profil EAS Build (development, preview APK, production AAB)
└── jest.config.js & jest.setup.ts  # Konfigurasi test runner & mock boundary minimal
```

---

<a id="tech-stack"></a>
## 🛠️ Tech Stack

| Kategori | Teknologi & Versi Terverifikasi |
| :--- | :--- |
| **Framework & Runtime** | Expo SDK `~58.1.4`, React Native `0.88.2`, React `19.3.0` |
| **Bahasa & Routing** | TypeScript `~6.0.3` (Strict Mode), Expo Router `~58.1.1` (`typedRoutes`, `reactCompiler`) |
| **State & Reaktif** | Zustand `^5.1.0`, RxJS `^7.8.2` |
| **Peta & LBS** | `expo-location ~58.0.24`, `react-native-maps 1.29.11`, `react-native-webview 14.0.1` (OSM/Leaflet Fallback) |
| **Storage & Background** | `expo-sqlite ~58.0.19`, `expo-secure-store ~58.0.4`, `expo-file-system ~58.0.13`, `expo-background-task ~58.0.15`, `@react-native-community/netinfo 12.0.1` |
| **Animasi & Media** | `react-native-reanimated 4.7.1`, `expo-image ~58.0.19`, `expo-image-picker ~58.0.10`, `expo-document-picker ~58.0.5` |
| **Backend Cloud** | Supabase (GoTrue Auth, PostgreSQL + Row Level Security, Realtime, Storage) |
| **Automated Testing** | Jest `~30.5.2`, `jest-expo ~58.0.17`, `@testing-library/react-native ^14.1.1`, Node Test Runner |
| **Build & Distribusi** | Expo Application Services (EAS Build), `expo-build-properties ~58.0.12` |

---

<a id="panduan-instalasi"></a>
## ⚙️ Panduan Instalasi & Konfigurasi

### 1. Prasyarat
- **Node.js** versi `20.x` atau lebih baru (terverifikasi pada `v24.x`) beserta **npm**.
- **Git** untuk manajemen versi.
- **Expo Go** (terpasang di HP Android/iOS) untuk pengujian pengembangan, atau perangkat Android fisik untuk menginstal APK langsung.

### 2. Clone Repository & Pasang Dependensi
```bash
git clone https://github.com/NaufalArkaan/civic-pulse-app.git
cd civic-pulse-app
npm install
```

### 3. Konfigurasi Variabel Lingkungan (`.env`)
Salin berkas template `.env.example` menjadi `.env` di direktori utama proyek:

```bash
cp .env.example .env
```

Kemudian isi nilai proyek Supabase Anda pada `.env`:
```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY

# Opsional: Hanya diperlukan jika ingin mengaktifkan Google Maps native pada Android Standalone APK
# GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_ANDROID_API_KEY
```

> **⚠️ Peringatan Keamanan:** Gunakan hanya `anon` / `publishable` key pada sisi klien. **Jangan pernah** memasukkan kunci `service_role` atau melakukan `git commit` pada berkas `.env` (sudah diblokir otomatis oleh `.gitignore`).

### 4. Setup Database Supabase (Opsional jika Menggunakan Project Supabase Baru)
Jalankan seluruh skrip migrasi di folder `supabase/migrations/` secara berurutan melalui **Supabase SQL Editor**:
1. `20261116000000_create_reports_table.sql` — Skema awal laporan & RLS.
2. `20261125_001_civic_pulse_schema_and_rls.sql` — Skema lengkap Civic Pulse & kebijakan akses.
3. `20261128_002_storage_bucket_setup.sql` — Konfigurasi bucket `civic-reports-media`.
4. `20261129_003_profiles_and_auth_setup.sql` — Tabel `profiles`, trigger auth, dan peran pengguna.
5. `20261203_004_fix_admin_soft_delete_rls.sql` — Kebijakan RLS moderasi & soft delete Admin.
6. `20261207_005_admin_hard_delete_rls.sql` — Kebijakan RLS penghapusan permanen Admin & relasi storage.

---

<a id="menjalankan-proyek"></a>
## 🚀 Langkah Menjalankan Proyek

### Menjalankan Development Server (Expo Go)
```bash
# Mode standar (laptop dan HP dalam satu jaringan Wi-Fi)
npx expo start

# Mode tunnel (jika HP menggunakan jaringan berbeda / kuota seluler — cocok untuk Android & iOS)
npx expo start --tunnel
```
Scan QR Code yang muncul di terminal menggunakan aplikasi **Expo Go** (Android) atau **Kamera bawaan** (iPhone dengan Expo Go terpasang).

### Pintasan Platform Lain
```bash
npm run android   # Membuka langsung di Android Emulator / perangkat terhubung
npm run ios       # Membuka di iOS Simulator (khusus macOS)
npm run web       # Membuka pratinjau versi web di browser
```

### Panduan Menguji Peran Pengguna (*Role-Based Access*)
1. **Warga Tamu (*Default / Read-Only*):** Dapat memantau peta, zona geofencing, dan feed laporan tanpa login; pembuatan laporan & penambahan berkas dokumen dibatasi.
2. **Warga Terverifikasi:** Buka tab **Profil** → pilih **Daftar Baru** atau **Masuk** dengan akun Supabase untuk membuka akses pelaporan bencana, unggah foto watermark GPS, dan Document Vault pribadi.
3. **Admin:** Masuk melalui akun dengan peran `admin` di tab **Profil** untuk mengakses **Panel Komando Admin** (KPI real-time, verifikasi status, ubah urgensi, toggle zona geofencing, dan hapus permanen laporan spam).

---

<a id="pengujian"></a>
## 🧪 Pengujian Terautomasi & Quality Gate

Seluruh pengujian berjalan secara deterministik tanpa bergantung pada kredensial Supabase live:

| Perintah | Cakupan Pengujian | Hasil Terverifikasi |
| :--- | :--- | :--- |
| `npm run test:jest` | 8 suite Jest (Spatial/Geofence, Utilities/Security, 2 Zustand Stores, 4 UI Integration Flows) | **53/53 PASS** |
| `npm run test:legacy` | 13 suite regresi Node.js (P9–P13: Haversine, Security, Offline Sync, RxJS, Responsive, Audit, RBAC, Hard Delete) | **78/78 PASS** |
| `npm test` | Menjalankan keseluruhan `test:jest` + `test:legacy` (21 suite) | **131/131 PASS** |
| `npm run typecheck` | Pemeriksaan tipe statis TypeScript (`tsc --noEmit`) | **0 Error** |
| `npm run lint` | Pemeriksaan kualitas kode ESLint (`expo lint`) | **0 Error** |
| `npx expo-doctor` | 20 pemeriksaan kesehatan proyek & kompatibilitas Expo SDK 58 | **20/20 Passed** |

```bash
# Menjalankan seluruh suite pengujian + validasi kualitas
npm test
npm run typecheck
npx eslint src __tests__ app.config.js
```

---

<a id="build-apk"></a>
## 📦 Build Standalone APK (Expo EAS) & Rilis

### Unduh APK Android Siap Pasang (Tanpa Expo Go)
Versi kompilasi terbaru tersedia secara permanen di **GitHub Releases**:
- **GitHub Release (Permanen):** [Civic Pulse v1.0.0 — Android Preview APK](https://github.com/NaufalArkaan/civic-pulse-app/releases/tag/v1.0.0)
- **Package ID:** `com.civicpulse.app` (`version 1.0.0`, artefak `.apk` standalone)

### Cara Membangun APK Sendiri dengan Expo EAS
Konfigurasi profil build tersedia di `eas.json` (`development` APK, `preview` APK internal, dan `production` AAB).

```bash
# 1. Login ke akun Expo
npx eas-cli@latest login

# 2. (Opsional jika menggunakan akun Expo baru) Hubungkan proyek EAS
npx eas-cli@latest init

# 3. Unggah variabel lingkungan .env ke EAS Environment 'preview'
npx eas-cli@latest env:push preview --path .env --force

# 4. Jalankan Cloud Build Android Preview APK
npx eas-cli@latest build --platform android --profile preview
```

> **Catatan Build Android SDK 58:** `app.config.js` sudah mengonfigurasi `expo-build-properties` (penanganan R8/ProGuard `RoomDatabase`, `WorkDatabase_Impl`, dan `InputMerger`) serta fallback peta OpenStreetMap otomatis apabila `GOOGLE_MAPS_API_KEY` belum disetel pada EAS Environment.

---

<a id="keamanan-privasi"></a>
## 🔒 Protokol Keamanan & Privasi

1. **Foreground Location Only:** Aplikasi hanya meminta izin lokasi saat digunakan (*foreground*) dan menghentikan *watcher* GPS segera saat komponen *unmount* untuk mencegah kebocoran memori dan boros baterai.
2. **Zero Coordinate Persistence:** Lokasi pribadi pengguna hanya diproses di memori (*in-memory*) dan tidak pernah disimpan diam-diam ke storage lokal.
3. **Strict Row Level Security (RLS) & Zero Secret Leakage:** Seluruh mutasi tabel Supabase divalidasi oleh kebijakan RLS; kunci `service_role` diblokir oleh `auditSupabaseEnvironment` dan berkas `.env` dikecualikan dari Git.
4. **Sanitasi Berkas & Redaksi Log:** Nama berkas disanitasi dari serangan *path traversal*, ekstensi dibatasi via whitelist, serta token JWT, NIK, dan koordinat presisi tinggi otomatis disamarkan pada log galat.

---

<a id="tim-pengembang"></a>
## 👥 Tim Pengembang & Riwayat Milestone

Proyek ini dikembangkan secara kolaboratif dengan riwayat commit aktif dari ketiga anggota kelompok:

| Anggota | GitHub | Peran | Kontribusi Utama |
| :--- | :--- | :--- | :--- |
| **Naufal** | `@NaufalArkaan` | Lead System Architect & Security Engineer | Arsitektur sistem & kontrak TypeScript, autentikasi Supabase & isolasi akun, sistem RBAC & Panel Admin, kebijakan SQL RLS, infrastruktur Jest + Zustand stores + unit test utilitas/spasial, perbaikan startup APK SDK 58 & rilis APK Android |
| **Syahril** | `@syahrialfaturr` | Lead Frontend, Reactive UI & Performance Specialist | Desain & komponen UI Peta, Document Vault, Feed Laporan RxJS, animasi `react-native-reanimated`, layout responsif lintas orientasi, komponen form/auth, serta 4 suite UI Integration Test (RNTL) |
| **Robi** | `@mrobi27` | Lead Device, Spatial, Network & Reliability Engineer | Integrasi sensor GPS `expo-location`, kalkulasi Haversine, Scoped Storage Document Vault & JIT permissions, SQLite cache + outbox offline sync, audit keandalan jaringan, konfigurasi EAS Build, dan fallback peta OpenStreetMap (`OsmFallbackMap`) |

### Ringkasan Perkembangan Milestone (Pertemuan 9–14)
| Milestone | Fokus Pengembangan | Status |
| :--- | :--- | :---: |
| **Pertemuan 9 (M1)** | Modul LBS, Peta Interaktif, Adaptive GPS Tracking & Kalkulasi Haversine | ✅ Selesai |
| **Pertemuan 10 (M2)** | Offline-First Storage 3-Lapis (`SecureStore`, Scoped `FileSystem`, JIT Permissions) & Document Vault | ✅ Selesai |
| **Pertemuan 11 (M3)** | Pipeline Pencarian Reaktif RxJS, SQLite Outbox Sync, NetInfo & Supabase Realtime + RLS | ✅ Selesai |
| **Pertemuan 12 (M4)** | UI Polish, Animasi Reanimated 4, Responsive Breakpoints & Aksesibilitas WCAG | ✅ Selesai |
| **Pertemuan 13 (M5)** | Autentikasi Supabase, Watermark GPS, Geofencing Dinamis, RBAC & Dashboard Admin | ✅ Selesai |
| **Pertemuan 14 (M6)** | Automated Testing (131/131 PASS), Zustand Stores, Security Audit & Standalone Android APK v1.0.0 | ✅ Selesai |
