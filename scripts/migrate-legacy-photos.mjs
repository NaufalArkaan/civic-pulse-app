/**
 * Civic Pulse - Script Migrasi Foto Base64 Lama ke Supabase Storage
 * Menemukan laporan dengan media_path Base64 besar (seperti Testing 10 dan Kontrakan),
 * mengunggah berkas biner ke Supabase Storage bucket 'civic-reports-media',
 * dan memperbarui kolom media_path menjadi path publik resmi 'reports/<report_id>.jpg'.
 */

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || "https://vxipkokxhkfprlbrmkaq.supabase.co").replace(/\/+$/, "");
const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_1NOEEGpIfqaXRfSyqEt2WQ_Zv02XvK-";

async function runMigration() {
  console.log("=== Memulai Pemeriksaan dan Migrasi Foto Laporan Lama ===");

  // 1. Ambil laporan yang media_path-nya masih berupa data:image
  const res = await fetch(`${SUPABASE_URL}/rest/v1/reports?media_path=like.data%3Aimage*&select=id,title,media_path`, {
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${ANON_KEY}`,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    console.error(`Gagal mengambil laporan (HTTP ${res.status}):`, await res.text());
    return;
  }

  const reports = await res.json();
  console.log(`Ditemukan ${reports.length} laporan dengan Base64 Data URI di database.`);

  for (const r of reports) {
    console.log(`\nMemproses [${r.id}] "${r.title}"...`);
    const dataUri = r.media_path;
    const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      console.warn(`Format Base64 tidak valid untuk ${r.id}, dilewati.`);
      continue;
    }

    const mimeType = match[1] || "image/jpeg";
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, "base64");
    console.log(`Ukuran berkas biner: ${(buffer.length / 1024).toFixed(1)} KB`);

    const ext = mimeType.includes("png") ? "png" : "jpg";
    const objectPath = `reports/${r.id}.${ext}`;
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/civic-reports-media/${objectPath}`;

    // Upload ke Storage
    const uploadRes = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": mimeType,
        "x-upsert": "true",
      },
      body: buffer,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      console.error(`Gagal upload ke Storage untuk ${r.id} (HTTP ${uploadRes.status}):`, errText);
      console.log("Tips: Pastikan SQL policy INSERT pada storage.objects telah diaktifkan di Supabase Dashboard!");
      continue;
    }

    console.log(`✅ Berhasil diunggah ke Storage: ${objectPath}`);

    // Update media_path di tabel reports
    const patchRes = await fetch(`${SUPABASE_URL}/rest/v1/reports?id=eq.${r.id}`, {
      method: "PATCH",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        media_path: objectPath,
        updated_at: new Date().toISOString(),
      }),
    });

    if (!patchRes.ok) {
      console.error(`Gagal update database untuk ${r.id} (HTTP ${patchRes.status}):`, await patchRes.text());
    } else {
      console.log(`✅ Database berhasil diperbarui! media_path sekarang: ${objectPath}`);
    }
  }

  console.log("\n=== Migrasi Selesai ===");
}

runMigration().catch(console.error);
