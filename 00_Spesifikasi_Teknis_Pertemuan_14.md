# Spesifikasi Teknis — Civic Pulse
## Pertemuan 14: Milestone 6 — Automated Testing & Standalone EAS Build Generation

**Sub-CPMK 12:** Mahasiswa mampu melakukan pengujian perangkat lunak terautomasi dan menghasilkan paket instalasi aplikasi seluler.

## 1. Tujuan dan deliverables
Milestone ini memverifikasi kualitas implementasi Civic Pulse melalui automated testing dan menghasilkan artefak Android untuk pengujian internal. Deliverables:
1. Unit test untuk fungsi utilitas/kalkulasi spasial yang benar-benar digunakan aplikasi.
2. Unit test untuk Zustand store.
3. Integration test untuk komponen UI dan alur pengguna prioritas.
4. EAS preview build Android berupa APK yang dapat dipasang, atau status build preview yang terdokumentasi.
5. Laporan hasil test, bukti build, keterbatasan, dan blocker.

## 2. Prinsip wajib
- Audit repository, `package.json`, lockfile, konfigurasi Expo, source, store, hooks, dan EAS sebelum coding.
- Jangan mengasumsikan versi Expo, React Native, Jest, jest-expo, React Native Testing Library, Zustand, Node, atau EAS CLI. Verifikasi versi aktual dan kompatibilitasnya.
- Pertahankan arsitektur, konvensi, dan perilaku aplikasi. Hindari rewrite besar.
- Pilih test runner yang kompatibel; Jest + jest-expo + React Native Testing Library dapat dipertimbangkan setelah audit.
- Jangan mengubah perilaku produksi hanya agar test lulus.
- Jangan gunakan kredensial Supabase live, token, secret, atau data pribadi dalam test/log.
- Jangan klaim test/build berhasil tanpa benar-benar menjalankannya dan memeriksa hasil.
- APK untuk pengujian internal bukan publikasi Play Store. Jangan menyamakan APK dengan AAB.

## 3. Tahap A — Audit testability
Catat versi Node/package manager, Expo SDK, React Native, TypeScript, Zustand, dependency testing, scripts, konfigurasi Babel/Metro/TypeScript/Jest, `app.json`/`app.config.*`, `eas.json`, dan lockfile. Petakan:
- Fungsi utilitas dan kalkulasi spasial.
- Zustand store, initial state, actions, selectors, reset.
- Komponen/screen dan alur UI penting.
- Native/external dependencies yang perlu mock (Supabase, Realtime, Location, Map, SecureStore, FileSystem, NetInfo, media, dan lainnya yang memang digunakan).
Buat baseline, risiko, serta rencana perubahan minimum sebelum implementasi.

## 4. Tahap B — Unit test utilities & spatial calculations
Uji fungsi aktual dalam repository, misalnya helper Haversine/distance, validasi koordinat, radius/geofence, formatter, validator, atau mapper yang memang dipakai aplikasi.
Cakupan minimal:
- Kasus normal/representatif.
- Batas minimum/maksimum dan edge case.
- Input invalid/tidak lengkap sesuai kontrak.
- Nilai null/undefined/kosong bila diizinkan kontrak.
Untuk fungsi spasial, pastikan satuan dan kontrak jelas. Uji titik identik, jarak yang dapat diverifikasi, rentang latitude/longitude, dan input di luar rentang. Jangan mengubah satuan/toleransi tanpa dasar.

## 5. Tahap C — Unit test Zustand
Cakupan minimal:
- Initial state.
- Setiap action penting dan perubahan state.
- Reset/clear bila tersedia.
- Data kosong/invalid sesuai kontrak.
- Rangkaian beberapa action dan konsistensi state.
- Loading/error/success/sync status jika memang dimodelkan.
Isolasi test dengan reset store yang benar. Jangan biarkan state bocor antartest. Mock dependency eksternal pada boundary; jangan mock store yang sedang diuji. Assertion harus memeriksa state/hasil, bukan sekadar memastikan action dipanggil.

## 6. Tahap D — UI integration testing
Gunakan React Native Testing Library atau alternatif kompatibel yang sudah diverifikasi. Pilih 2–4 alur prioritas yang memang ada, misalnya:
- Daftar laporan: loading, data, empty, error.
- Pencarian/filter laporan.
- Form pelaporan: input, validasi, submit.
- Detail laporan atau status offline/sinkronisasi.
Uji perilaku yang terlihat pengguna: render, teks/role/label, press, input, validasi, dan perubahan state. Mock navigation, native modules, lokasi, jaringan, dan backend seperlunya pada boundary. Jangan bergantung pada Supabase live atau akun nyata. Jangan hanya mengandalkan snapshot besar.

## 7. Tahap E — Test configuration & quality gate
Konfigurasikan script terdokumentasi (mis. `test`, `test:watch`, `test:coverage` bila sesuai), setup matcher/mock minimal, alias/module/asset handling yang benar, dan test deterministik tanpa jaringan/data eksternal yang berubah.
Quality gate:
1. Test target dapat dijalankan dengan perintah terdokumentasi.
2. Tidak ada kegagalan yang disamarkan sebagai skipped.
3. Test penting memiliki assertion bermakna.
4. Kegagalan dicatat dan diperbaiki atau dinyatakan blocker.
5. Jalankan typecheck/lint bila tersedia dan relevan.
Coverage adalah alat bantu, bukan satu-satunya ukuran kualitas.

## 8. Tahap F — EAS Standalone Android Build
Audit konfigurasi sebelum mengubah:
- `eas.json` dan profile yang sudah ada.
- `app.json`/`app.config.*`, Android package identifier, app name, version.
- EAS project link/projectId dan environment variables.
- Native modules/config plugins.
Siapkan profile `preview` untuk internal distribution. Jika target instalasi langsung, pastikan Android menghasilkan **APK** (misalnya `android.buildType: "apk"` pada profile yang sesuai). Jika profile menghasilkan AAB, jangan menyebutnya APK; buat profile APK terpisah bila diperlukan. Pertahankan profile development/production. Jangan hardcode secret atau commit `.env` sensitif; gunakan EAS environment/secrets.
Workflow:
1. Verifikasi autentikasi dan project EAS.
2. Validasi dependency dan konfigurasi.
3. Jalankan pemeriksaan konfigurasi yang didukung versi tool.
4. Jalankan Android build dengan profile preview.
5. Catat command, status, profile, platform, jenis artefak, URL build, versi/commit sumber.
6. Jika gagal, catat error aktual dan langkah reproduksi; jangan klaim artefak tersedia.
7. Unduh dan instal APK hanya jika artefak tersedia dan akses memungkinkan; lakukan smoke test pada perangkat/emulator.
EAS Build membutuhkan akun/proyek terhubung. Jangan mengarang URL atau status build.

## 9. Pembagian tanggung jawab
### Naufal — Lead System Architect & Security Engineer
- Fondasi test runner/configuration dan quality gate.
- Unit test utilities/kalkulasi spasial dan Zustand store.
- Audit secrets/environment serta keamanan konfigurasi.
- Review dan integrasi seluruh perubahan.

### Syahril — Lead Frontend & Performance Specialist
- UI integration test 2–4 alur prioritas.
- Test loading/empty/error/offline, validasi form, dan interaksi.
- Mock boundary UI/native serta accessibility contract.
- Dokumentasi hasil dan keterbatasan test UI.

### Robi — Lead Device, Network & Reliability Engineer
- Audit Expo/EAS dan konfigurasi Android.
- Profile preview APK, validasi, dan eksekusi build.
- Uji instalasi/smoke test jika artefak tersedia.
- Regression check permission, lokasi, media, jaringan, offline/reconnect.

Kepemilikan ini adalah pembagian utama; perubahan lintas area harus dikoordinasikan dan direview bersama.

## 10. Urutan pengerjaan
1. Audit repo dan tooling aktual.
2. Naufal menyiapkan test infrastructure dan unit test.
3. Syahril membuat UI integration test berdasarkan kontrak komponen.
4. Robi menyiapkan EAS preview APK.
5. Integrasikan bertahap dan jalankan seluruh test.
6. Jalankan typecheck/lint yang tersedia.
7. Jalankan EAS build, lalu instalasi dan smoke test bila memungkinkan.
8. Susun laporan hasil dan blocker.

## 11. Matriks pengujian minimum

| Area | Skenario | Bukti |
|---|---|---|
| Utility | normal, edge, invalid | assertion dan hasil test |
| Spatial | titik sama, jarak, batas koordinat | hasil dan satuan |
| Zustand | initial, action, reset, action berurutan | state sebelum/sesudah |
| UI | render, interaksi, validasi, error/empty | integration test |
| Mock | backend/native boundary | setup dan alasan |
| EAS config | profile preview dan APK | konfigurasi tervalidasi |
| EAS build | berhasil/gagal | URL, status, log |
| Device | install, launch, navigasi, alur utama | perangkat/OS dan hasil |

## 12. Definition of Done
- [ ] Unit test utility/kalkulasi spasial tersedia dan dijalankan.
- [ ] Unit test Zustand tersedia dan dijalankan.
- [ ] UI integration test mencakup alur prioritas.
- [ ] Script test terdokumentasi dan dapat dijalankan.
- [ ] Mock tidak menyembunyikan bug atau menggantikan subject under test.
- [ ] EAS preview profile tervalidasi.
- [ ] APK dihasilkan, atau kegagalan build terdokumentasi jujur.
- [ ] Instalasi/smoke test dilakukan jika artefak tersedia.
- [ ] Tidak ada secret di repository, fixture, atau log.
- [ ] Laporan berisi bukti, hasil, blocker, dan tindak lanjut.

## 13. Format laporan akhir
1. Ringkasan perubahan.
2. Versi tooling yang diverifikasi.
3. Daftar unit test utility/spatial dan hasil.
4. Daftar unit test Zustand dan hasil.
5. Daftar UI integration test dan hasil.
6. Perintah test serta pass/fail/skipped.
7. Konfigurasi EAS profile dan jenis artefak.
8. URL/status build dan bukti APK bila tersedia.
9. Hasil instalasi/smoke test (perangkat dan OS).
10. Known issues, blocker, risiko, dan rekomendasi.

Pilih satu status akhir:
- `TESTS PASS — BUILD VERIFIED`
- `TESTS PASS — BUILD BLOCKED`
- `TESTS WITH FAILURES — BUILD VERIFIED`
- `NOT READY`

Jangan menyatakan aplikasi siap produksi hanya berdasarkan test dan satu build preview. Milestone ini menghasilkan bukti kualitas dan artefak untuk pengujian internal.
