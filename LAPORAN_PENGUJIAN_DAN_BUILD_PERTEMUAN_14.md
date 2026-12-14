# LAPORAN HASIL PENGUJIAN TERAUTOMASI & STANDALONE EAS BUILD — PERTEMUAN 14
## Milestone 6: Automated Testing & Standalone Android Preview APK Generation

**Mata Kuliah:** Pemrograman Mobile (Sub-CPMK 12)  
**Aplikasi:** Civic Pulse & Community Disaster Management (SDG 11: Sustainable Cities and Communities)  
**Tim Pengembang:**
- **Naufal (Anggota 1)** — Lead System Architect & Security Engineer (Fondasi Jest, Unit Test Utility/Spatial & Zustand, Audit Secrets)
- **Syahril (Anggota 2)** — Lead Frontend & Performance Specialist (UI Integration Test 4 Alur Prioritas & Mock Boundary)
- **Robi (Anggota 3)** — Lead Device, Network & Reliability Engineer (Audit Expo/EAS, Profile Preview APK, Validasi & Eksekusi Cloud Build, Reliability Check)

**Tanggal Laporan:** 14 Desember 2026  
**Commit Basis Sumber:** `0433bd7` (`feat: add UI integration tests and report creation and authentication components`)  
**Status Akhir Milestone 6:** **`TESTS PASS — BUILD VERIFIED`**  
**Status Build EAS:** **`BUILD VERIFIED`** *(APK standalone `.apk` selesai di Expo Cloud)*  
**Status Instalasi Perangkat:** **`INSTALL NOT VERIFIED`** *(belum ada perangkat Android/emulator terhubung saat verifikasi lokal; siap diinstal dari tautan resmi)*

> **Catatan Integritas Engineering:** Laporan ini tidak menyatakan aplikasi siap rilis produksi Play Store. Milestone 6 menghasilkan bukti kualitas pengujian terautomasi dan artefak Android **APK** untuk pengujian internal tim. Seluruh kredensial/API key disembunyikan dan tidak ada secret yang di-commit ke repository.

---

## 1. Ringkasan Perubahan

1. **Konfigurasi EAS Build & Profile Preview APK ([eas.json](file:///d:/civic-pulse-app/eas.json)):**
   - Menambahkan konfigurasi EAS CLI (`version >= 12.0.0`, `appVersionSource: "remote"`).
   - Menyiapkan profile `development` (`developmentClient: true`, `distribution: "internal"`, `android.buildType: "apk"`), `preview` (`distribution: "internal"`, `environment: "preview"`, `android.buildType: "apk"`), dan `production` (`autoIncrement: true`, `android.buildType: "app-bundle"` — terpisah dan tidak dipublikasikan ke Play Store).
2. **Konfigurasi Android Standalone & Config Plugins ([app.json](file:///d:/civic-pulse-app/app.json), [app.config.js](file:///d:/civic-pulse-app/app.config.js), [.env.example](file:///d:/civic-pulse-app/.env.example)):**
   - Menetapkan `expo.android.package` = `com.civicpulse.app` (dengan persetujuan), menghubungkan proyek ke akun EAS `@roby7/civic-pulse-app` (`extra.eas.projectId: "b300ba3e-34de-403c-ac16-a18bccd92561"`).
   - Menambahkan config plugin `expo-image-picker` (izin kamera & galeri dengan `microphonePermission: false` agar tidak meminta izin `RECORD_AUDIO` yang tidak dibutuhkan) serta plugin SDK 58 (`expo-image`, `expo-status-bar`, `expo-web-browser`).
   - Menambahkan [app.config.js](file:///d:/civic-pulse-app/app.config.js) dinamis yang mewarisi [app.json](file:///d:/civic-pulse-app/app.json) dan siap menyuntikkan `GOOGLE_MAPS_API_KEY` dari EAS Environment ke `android.config.googleMaps.apiKey` serta plugin `react-native-maps` tanpa hardcoding di repository.
3. **Penyelarasan Dependencies & Quality Gate ([package.json](file:///d:/civic-pulse-app/package.json), [package-lock.json](file:///d:/civic-pulse-app/package-lock.json)):**
   - Memindahkan 4 paket testing (`@testing-library/react-native`, `@types/jest`, `jest`, `jest-expo`) dari `dependencies` agar hanya berada di `devDependencies`.
   - Menyelaraskan 22 paket minor/patch Expo SDK 58 melalui `npx expo install --fix` sehingga `expo-doctor` meningkat dari **19/20** menjadi **20/20 checks passed**.
4. **Provisioning Environment Supabase pada EAS Preview:**
   - Mengunggah `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` ke **EAS Environment `preview`** menggunakan `npx eas-cli@latest env:push preview --path .env --force` (tanpa mengekspos nilai kredensial).
5. **Eksekusi EAS Cloud Build Android (`preview`) & Perbaikan Startup Crash Standalone:**
   - Build #1 (`364f5d4c-6b07-422b-9a4c-110398d87af5`) teridentifikasi mengalami force close saat membuka tab Peta pada APK standalone karena `com.google.android.geo.API_KEY` belum ada di `AndroidManifest.xml` (dibuktikan melalui `aapt2 dump xmltree` & inspeksi `com.rnmaps.maps.MapView.java`).
   - Memasang `react-native-webview` versi SDK 58 (`npx expo install react-native-webview`), menambahkan flag `extra.hasGoogleMapsApiKey` di [app.config.js](file:///d:/civic-pulse-app/app.config.js), membuat [OsmFallbackMap.tsx](file:///d:/civic-pulse-app/src/components/map/OsmFallbackMap.tsx) (OpenStreetMap + Leaflet interaktif lengkap dengan marker laporan, zona geofencing, GPS, dan `animateToRegion`) pada [CivicMap.tsx](file:///d:/civic-pulse-app/src/components/map/CivicMap.tsx), serta menambahkan `AppErrorBoundary` di [_layout.tsx](file:///d:/civic-pulse-app/src/app/_layout.tsx) & guard `try/catch` di [backgroundSyncTask.ts](file:///d:/civic-pulse-app/src/services/background/backgroundSyncTask.ts).
   - Rebuild APK #2 (`482bb172-57f4-4006-88f9-6fb7a4e2d420`) berhasil selesai (`FINISHED`) dan siap diuji langsung di HP Android tanpa Expo Go maupun laptop.

---

## 2. Versi Tooling yang Diverifikasi

| Tool / Library | Versi Aktual Terverifikasi | Catatan |
|---|---|---|
| **Node.js / npm** | `v24.21.0` / `11.19.0` | Package manager `npm` dengan [package-lock.json](file:///d:/civic-pulse-app/package-lock.json) |
| **Expo SDK** | `~58.1.3` (`sdkVersion: 58.0.0`) | Diselaraskan dari `~58.0.23`; `typedRoutes: true`, `reactCompiler: true` |
| **React / React Native** | `19.3.0` / `0.88.2` | Diselaraskan dari `0.88.1` |
| **Expo Router** | `~58.1.0` | Diselaraskan dari `~58.0.30` |
| **TypeScript** | `~6.0.3` | Strict mode aktif (`npm run typecheck` → `0` error) |
| **Zustand** | `^5.1.0` | State management store teruji unit test |
| **RxJS** | `^7.8.2` | Pipeline pencarian reaktif (debounce 300ms + switchMap) |
| **Jest / jest-expo / RNTL** | `jest ~30.5.2`, `jest-expo ~58.0.16`, `@testing-library/react-native ^14.1.1` | Konfigurasi di [jest.config.js](file:///d:/civic-pulse-app/jest.config.js) & [jest.setup.ts](file:///d:/civic-pulse-app/jest.setup.ts) |
| **EAS CLI** | `eas-cli/28.3.1 win32-x64` (`npx eas-cli@latest`) | Login terverifikasi sebagai `@roby7` |
| **Expo Doctor** | `expo-doctor@1.21.9` | **20/20 checks passed. No issues detected!** |
| **ADB Lokal** | `D:\AndroidSDK\platform-tools\adb.exe` | `adb devices -l` → 0 perangkat/emulator terhubung |

---

## 3. Daftar Unit Test Utility & Kalkulasi Spasial

### 3.1 Jest — Spatial & Geofencing ([`__tests__/utils/spatial.test.ts`](file:///d:/civic-pulse-app/__tests__/utils/spatial.test.ts) — 13/13 PASS)
- `isValidCoordinate`:
  1. Menerima koordinat valid normal dan batas ekstrem `[-90..90, -180..180]`.
  2. Menolak koordinat di luar rentang geografis.
  3. Menolak `null`, `undefined`, `NaN`, `Infinity`, dan tipe non-number.
- `haversineDistance` (satuan: meter, $R = 6.371.000\text{ m}$):
  4. Menghasilkan tepat `0` meter untuk dua titik identik.
  5. Menghitung jarak terverifikasi dalam meter secara akurat dan simetris.
  6. Menghitung jarak seperempat keliling bumi (ekuator–kutub) dan antipodal tanpa `NaN`.
  7. Mengembalikan `null` untuk input invalid/di luar rentang tanpa crash.
- `formatDistance`:
  8. Mengembalikan `"Menunggu lokasi"` untuk `null`, `undefined`, `NaN`, atau jarak negatif.
  9. Memformat jarak `< 1000 m` ke bilangan bulat meter dan `>= 1000 m` ke km dengan koma lokal.
- `geofence.ts`:
  10. Mendeteksi posisi di dalam pusat zona, di luar zona, dan `null` bila koordinat invalid.
  11. Mengurutkan pelanggaran zona aktif (`findActiveBreaches`) dari terdekat dan menemukan zona terdekat.
  12. Mengonversi laporan warga menjadi zona bahaya dinamis dengan radius sesuai kategori/severity serta menyaring status final.
  13. Menyediakan token badge untuk setiap tingkat bahaya.

### 3.2 Jest — Utilities & Security ([`__tests__/utils/utilities.test.ts`](file:///d:/civic-pulse-app/__tests__/utils/utilities.test.ts) — 11/11 PASS)
- `fileValidation.ts` (4 test): sanitasi path traversal, whitelist media/dokumen & penolakan executable, klasifikasi kategori/batas ukuran, penyamaran NIK & token.
- `watermark.ts` (2 test): format koordinat 6 desimal + fallback aman, pembentukan & validasi `WatermarkData` deterministik.
- `supabaseSecurity.ts` & `errorTaxonomy.ts` (3 test): pemblokiran `sb_secret_` & JWT `service_role` di client, state machine status laporan & pagination clamping, klasifikasi 9 kategori error & redaksi log sensitif.
- `adminAuth.ts` (2 test): pemetaan domain role RBAC dan perhitungan KPI summary dengan mengabaikan laporan terhapus.

---

## 4. Daftar Unit Test Zustand Store

### 4.1 [`__tests__/stores/useReportFilterStore.test.ts`](file:///d:/civic-pulse-app/__tests__/stores/useReportFilterStore.test.ts) — 5/5 PASS
1. Initial state default deterministik.
2. Pembaruan `query`, kategori, status, lingkup (`all`/`my`), urutan, dan penghitungan jumlah filter aktif.
3. Penolakan nilai kategori/status/scope/sort yang tidak valid sambil menjaga konsistensi state.
4. Transisi status sinkronisasi (`pending → syncing → failed → synced`) dan penanganan error.
5. Pemisahan `resetFilters` (hanya kriteria filter) vs `reset` penuh (seluruh state store).

### 4.2 [`__tests__/stores/useGeofenceStore.test.ts`](file:///d:/civic-pulse-app/__tests__/stores/useGeofenceStore.test.ts) — 5/5 PASS
1. Initial state bersih dan konsisten.
2. Menonaktifkan & mengaktifkan kembali zona secara idempotent (`setZoneEnabled` & `toggleZoneEnabled`).
3. Mengabaikan `zoneId` kosong/whitespace tanpa merusak state.
4. Mengelola visibilitas lapisan global, dismiss peringatan, dan pemilihan zona aktif.
5. Konsistensi state pada rangkaian beberapa action berurutan serta penyaringan daftar zona aktif.

---

## 5. Daftar UI Integration Test (React Native Testing Library)

Seluruh 4 alur prioritas diuji dengan mock boundary native/backend ([`jest.setup.ts`](file:///d:/civic-pulse-app/jest.setup.ts)) tanpa bergantung pada Supabase live atau akun nyata:

| Suite Integration Test | Alur yang Diuji | Jumlah Test | Hasil |
|---|---|---|---|
| [`__tests__/ui/ReportFeedStates.integration.test.tsx`](file:///d:/civic-pulse-app/__tests__/ui/ReportFeedStates.integration.test.tsx) | **Alur 1 — Daftar Laporan & Status Offline/Sinkronisasi:** skeleton initial loading, render daftar + interaksi kartu/aksi status, empty state + Reset Filter, retensi cache offline saat refreshing, status `ReportSyncBanner` (online, offline cache, pending outbox, gagal sinkron) | 5 | **5/5 PASS** |
| [`__tests__/ui/ReportsScreenSearchFilter.integration.test.tsx`](file:///d:/civic-pulse-app/__tests__/ui/ReportsScreenSearchFilter.integration.test.tsx) | **Alur 2 — Pencarian, Filter, Detail & Error State (`ReportsScreen`):** pencarian teks RxJS (debounce 300ms) & clear, filter kategori cepat + filter bottom sheet status/urutan + reset, modal detail laporan, error state + tombol Coba Lagi, tab Laporan Saya & guard mode tamu | 5 | **5/5 PASS** |
| [`__tests__/ui/ReportCreateModal.integration.test.tsx`](file:///d:/civic-pulse-app/__tests__/ui/ReportCreateModal.integration.test.tsx) | **Alur 3 — Form Pelaporan Insiden (`ReportCreateModal`):** validasi inline judul/deskripsi & disabled submit, validasi rentang koordinat invalid, submit payload lengkap sesuai kategori/keparahan/titik cepat, retensi input saat submit gagal, banner Mode Pantau (Read-Only) untuk tamu | 5 | **5/5 PASS** |
| [`__tests__/ui/AuthModal.integration.test.tsx`](file:///d:/civic-pulse-app/__tests__/ui/AuthModal.integration.test.tsx) | **Alur 4 — Dialog Autentikasi (`AuthModal`):** login warga + callback `onSuccess`/`onClose`, error saat kredensial ditolak, pindah tab Daftar Baru & konfirmasi registrasi, alur Lupa Kata Sandi (`resetPassword`) | 4 | **4/4 PASS** |

---

## 6. Perintah Pengujian & Ringkasan Quality Gate

| Perintah | Cakupan | Pass | Fail | Skipped | Status |
|---|---|---|---|---|---|
| `npm run test:jest` | 8 suite Jest (Utility/Spatial, Zustand, 4 Alur UI Integration) | **53** | 0 | 0 | **PASS** (12.0s) |
| `npm run test:legacy` | 13 suite Node regression (`test-haversine`, `p10-security`, `p11-offline-sync`, `p11-reactive`, `p12-responsive`, `p13-audit`, `p13-reliability`, `p13-storage-sync`, `watermark`, `geofencing`, `user-auth`, `admin-rbac`, `admin-permanent-delete`) | **78** | 0 | 0 | **PASS** |
| `npm test` | Gabungan `test:jest && test:legacy` (21 suite) | **131** | 0 | 0 | **PASS** (23s) |
| `npm run typecheck` | `tsc --noEmit` | 0 error | 0 | — | **PASS** |
| `npx expo-doctor --verbose` | 20 pemeriksaan kesehatan proyek Expo/SDK 58 | **20/20** | 0 | — | **PASS** |
| `npx eas-cli@latest config --platform android --profile preview` | Validasi config resolved + env EAS preview | Valid | 0 | — | **PASS** |

---

## 7. Konfigurasi EAS Profile & Klasifikasi Artefak

Terverifikasi melalui `npx eas-cli@latest config --platform android --profile preview` dari [eas.json](file:///d:/civic-pulse-app/eas.json):

| Profile | Distribution | Environment EAS | Android `buildType` | Klasifikasi Artefak | Kegunaan |
|---|---|---|---|---|---|
| `development` | `internal` | — | `apk` | **APK** (Dev Client) | Debugging native lokal |
| **`preview`** | **`internal`** | **`preview`** | **`apk`** | **APK Standalone (`.apk`)** | **Instalasi langsung pengujian internal tim (tanpa Play Store & tanpa Expo Go)** |
| `production` | default | `production` | `app-bundle` | **AAB (`.aab`)** | Dipertahankan untuk rilis store di masa depan (tidak dipublikasikan) |

---

## 8. URL, Command & Bukti Build Android APK

- **Command Eksekusi:**
  ```powershell
  npx eas-cli@latest build --platform android --profile preview --non-interactive --json -m "Fix Android standalone startup crash: OpenStreetMap fallback when Google Maps API key absent"
  ```
- **Build ID (Terbaru — Perbaikan Startup Crash):** `482bb172-57f4-4006-88f9-6fb7a4e2d420` *(menggantikan Build #1 `364f5d4c-6b07-422b-9a4c-110398d87af5`)*
- **Status Build:** **`FINISHED`** (**`BUILD VERIFIED`**)
- **Platform / Profile:** `ANDROID` / `preview` (`INTERNAL`)
- **Android Application ID:** `com.civicpulse.app` (`version: 1.0.0`, `versionCode: 1`)
- **Jenis Artefak:** **APK** (`.apk` standalone — **bukan** AAB)
- **Durasi Cloud Build:** 17 menit 9 detik (`1029472 ms`), menggunakan managed Android Keystore di Expo Cloud (`credentialsSource: "remote"`)
- **Environment Termuat:** `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (dari EAS Environment `preview`), `extra.hasGoogleMapsApiKey: false` (mengaktifkan fallback peta OpenStreetMap otomatis)
- **Commit Sumber:** `0433bd71977d238c8cc937db459890dd488b60d2` (+ perbaikan konfigurasi build & fallback OpenStreetMap lokal)
- **Direct APK Download URL Terbaru (berlaku s.d. 28 Des 2026):**  
  https://expo.dev/artifacts/eas/tpfBxGtYmRGXwXLjCVnN6ZruY78KCOI45z0n2yenpBY.apk
- **EAS Build Dashboard & QR Code URL:**  
  https://expo.dev/accounts/roby7/projects/civic-pulse-app/builds/482bb172-57f4-4006-88f9-6fb7a4e2d420

---

## 9. Hasil Instalasi & Device Smoke Test

- **Perangkat / Emulator Terdeteksi (`adb devices -l`):** Tidak ada perangkat Android fisik maupun emulator terhubung pada mesin build.
- **Status Instalasi:** **`INSTALL NOT VERIFIED`** — instalasi APK dan pengujian langsung di perangkat nyata belum dijalankan oleh agent.

### Checklist Smoke Test Perangkat (Untuk Diisi Setelah Instalasi di HP Android)

| Skenario Uji | Status | Catatan / Bukti Perangkat |
|---|---|---|
| Model Perangkat & Versi Android | `[ ] Belum diisi` | Contoh: Samsung / Xiaomi / Pixel — Android 13/14 |
| Instalasi `.apk` dari tautan resmi EAS | `[ ] Belum diuji` | Tanpa Expo Go & tanpa server Metro/laptop |
| Cold Launch, Splash Screen & Navigasi 4 Tab (Peta, Laporan, Dokumen, Profil) | `[ ] Belum diuji` | Pastikan tidak crash & safe area rapi |
| Izin Runtime JIT Lokasi (`Lokasi Saya` / GPS form) | `[ ] Belum diuji` | Uji `Allow` dan `Deny` (graceful fallback) |
| Izin Runtime Kamera & Galeri (`expo-image-picker`) | `[ ] Belum diuji` | Ambil foto bukti & unggah ke Supabase Storage |
| Autentikasi Supabase & Sinkronisasi Antarperangkat | `[ ] Belum diuji` | Login, kirim laporan, cek muncul di HP tim lain |
| Mode Offline, Cache SQLite & Reconnect Sync | `[ ] Belum diuji` | Airplane mode → baca cache → kirim laporan → online ulang |
| Tampilan Peta (`react-native-maps`) | `[ ] Belum diuji` | Verifikasi tile peta (lihat Known Issue #1 di bawah) |

---

## 10. Known Issues, Risiko & Rekomendasi

1. **Google Maps API Key pada Android Standalone APK (Risiko Sedang — Siap Disuntikkan):**
   - [CivicMap.tsx](file:///d:/civic-pulse-app/src/components/map/CivicMap.tsx) menggunakan `react-native-maps` (`PROVIDER_DEFAULT` = Google Maps SDK for Android). Build `preview` #1 dijalankan sebelum `GOOGLE_MAPS_API_KEY` diisi (sesuai keputusan saat ini).
   - **Dampak:** Jika tile Google Maps tampil kosong/abu-abu di HP Android, aktifkan **Maps SDK for Android** di Google Cloud Console (batasi dengan package `com.civicpulse.app` dan SHA-1 dari `npx eas-cli@latest credentials -p android`), simpan key via `npx eas-cli@latest env:create --environment preview --name GOOGLE_MAPS_API_KEY --value "<KEY>" --visibility sensitive`, lalu jalankan 1x rebuild. [app.config.js](file:///d:/civic-pulse-app/app.config.js) akan otomatis menyuntikkannya ke `AndroidManifest.xml`.
2. **Cold-Start Timeout 5000 ms pada Jest UI Integration di Windows (Risiko Rendah):**
   - Pada eksekusi *cold cache* (tepat setelah perubahan `node_modules` atau saat beban CPU paralel tinggi), test pertama di suite UI integration (`AuthModal`, `ReportCreateModal`, `ReportsScreenSearchFilter`) sempat melewati batas default Jest `5000 ms` (5–7 detik untuk inisialisasi transformasi RNTL), namun lulus penuh (**53/53 PASS dalam 12.0s**) saat cache Jest sudah terbentuk.
   - **Rekomendasi (Koordinasi Naufal & Syahril):** Pertimbangkan menambahkan `testTimeout: 15000` di [jest.config.js](file:///d:/civic-pulse-app/jest.config.js) agar deterministik di mesin lambat maupun CI cold-start.
3. **Hardcoded Fallback URL/Publishable Key di `supabaseAuthService.ts` (Risiko Kebersihan Konfigurasi):**
   - [supabaseAuthService.ts](file:///d:/civic-pulse-app/src/services/supabase/supabaseAuthService.ts#L80-L88) masih memiliki nilai fallback hardcoded untuk URL dan publishable/anon key (bukan `service_role`).
   - **Rekomendasi (Koordinasi Naufal):** Hapus fallback hardcoded tersebut di iterasi berikutnya karena EAS Environment `preview` kini sudah terkonfigurasi resmi.
4. **Masa Berlaku Tautan Artefak Expo (14 Hari):**
   - Tautan unduh APK EAS berlaku hingga **28 Desember 2026**. Simpan salinan file `.apk` di arsip internal tim untuk kebutuhan demo/pengujian lanjutan, dan commit perubahan konfigurasi build ([eas.json](file:///d:/civic-pulse-app/eas.json), [app.json](file:///d:/civic-pulse-app/app.json), [app.config.js](file:///d:/civic-pulse-app/app.config.js), [package.json](file:///d:/civic-pulse-app/package.json), [package-lock.json](file:///d:/civic-pulse-app/package-lock.json), [.env.example](file:///d:/civic-pulse-app/.env.example)) ke Git setelah direview tim.

---

## Ringkasan Status Akhir

| Indikator | Status Aktual |
|---|---|
| **Status Milestone 6 (Pertemuan 14)** | **`TESTS PASS — BUILD VERIFIED`** |
| **Status EAS Android Preview Build** | **`BUILD VERIFIED`** (APK `.apk` siap unduh) |
| **Status Instalasi Perangkat** | **`INSTALL NOT VERIFIED`** (menunggu pengujian di HP Android) |
| **Automated Tests (`npm test`)** | **21/21 suite — 131/131 test PASS** (0 fail, 0 skipped) |
| **Typecheck & Expo Doctor** | **0 TS error** & **20/20 Expo Doctor checks passed** |
