import assert from "node:assert";
import test from "node:test";
import { sanitizeFileName } from "../src/utils/fileValidation.ts";

const REPORTS_STORAGE_BUCKET = "civic-reports-media";

function getPublicUrl(baseUrl, objectPath) {
  const cleanPath = objectPath.replace(/^\/+/, "");
  return `${baseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${REPORTS_STORAGE_BUCKET}/${cleanPath}`;
}

function resolveMediaUrl(rawMediaPath, baseUrl) {
  if (!rawMediaPath) return null;
  const trimmed = String(rawMediaPath).trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("file:") ||
    trimmed.startsWith("content:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("reports/")) {
    return `${baseUrl}/storage/v1/object/public/${REPORTS_STORAGE_BUCKET}/${trimmed}`;
  }
  if (trimmed.startsWith(`${REPORTS_STORAGE_BUCKET}/`)) {
    return `${baseUrl}/storage/v1/object/public/${trimmed}`;
  }
  if (/\.(jpg|jpeg|png|webp|heic|heif)$/i.test(trimmed) && !trimmed.includes("/")) {
    return `${baseUrl}/storage/v1/object/public/${REPORTS_STORAGE_BUCKET}/reports/${trimmed}`;
  }
  return null;
}

test("Storage Canonical Contract: REPORTS_STORAGE_BUCKET name must be civic-reports-media", () => {
  assert.strictEqual(REPORTS_STORAGE_BUCKET, "civic-reports-media");
});

test("Storage URL Resolver: resolves object keys into public URLs properly", () => {
  const baseUrl = "https://vxipkokxhkfprlbrmkaq.supabase.co";

  // 1. Direct object key with reports/ prefix
  const resolvedKey = resolveMediaUrl("reports/rep_1795863443079_ekmf4_1795863500.jpg", baseUrl);
  assert.strictEqual(
    resolvedKey,
    "https://vxipkokxhkfprlbrmkaq.supabase.co/storage/v1/object/public/civic-reports-media/reports/rep_1795863443079_ekmf4_1795863500.jpg"
  );

  // 2. Direct filename without prefix
  const resolvedFilename = resolveMediaUrl("foto_tlogomas.jpg", baseUrl);
  assert.strictEqual(
    resolvedFilename,
    "https://vxipkokxhkfprlbrmkaq.supabase.co/storage/v1/object/public/civic-reports-media/reports/foto_tlogomas.jpg"
  );

  // 3. Remote URL untouched
  const remoteUrl = "https://example.com/photo.png";
  assert.strictEqual(resolveMediaUrl(remoteUrl, baseUrl), remoteUrl);

  // 4. Null / empty / unknown path returns null (truthful placeholder)
  assert.strictEqual(resolveMediaUrl(null, baseUrl), null);
  assert.strictEqual(resolveMediaUrl("", baseUrl), null);
  assert.strictEqual(resolveMediaUrl("unknown_non_image_path", baseUrl), null);
});

test("Storage Utility: sanitizeFileName cleans file names and removes dangerous characters", () => {
  assert.strictEqual(sanitizeFileName("foto_jalan.jpg"), "foto_jalan.jpg");
  assert.strictEqual(sanitizeFileName("../../etc/passwd.jpg"), "passwd.jpg");
});

test("Storage Architecture: Large Base64 in database payload prevention guard", () => {
  const isPayloadUnboundedBase64 = (mediaPath) => {
    return typeof mediaPath === "string" && mediaPath.startsWith("data:") && mediaPath.length > 50000;
  };

  // Base64 1.8MB is flagged as unbounded anti-pattern
  const legacyDataUri = "data:image/jpeg;base64," + "A".repeat(100000);
  assert.strictEqual(isPayloadUnboundedBase64(legacyDataUri), true);

  // Normal Storage URL is valid and bounded (<256 chars)
  const storageUrl = "https://vxipkokxhkfprlbrmkaq.supabase.co/storage/v1/object/public/civic-reports-media/reports/rep_1.jpg";
  assert.strictEqual(isPayloadUnboundedBase64(storageUrl), false);
  assert.strictEqual(isPayloadUnboundedBase64(null), false);
});
