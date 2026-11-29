/**
 * Civic Pulse - Modul Kamera & Watermark Unit Test
 * Testing metadata formatting, coordinate precision, timestamp WIB, and data integrity
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  formatWatermarkDateTime,
  formatWatermarkCoordinate,
  createWatermarkData,
  isValidWatermarkData,
} from "../src/utils/watermark.ts";

test("formatWatermarkCoordinate: formats valid coordinate correctly", () => {
  const coord = { latitude: -7.9826, longitude: 112.6308 };
  const formatted = formatWatermarkCoordinate(coord);
  assert.equal(formatted, "Lat: -7.982600, Lng: 112.630800");
});

test("formatWatermarkCoordinate: handles null / invalid coordinates gracefully", () => {
  assert.equal(formatWatermarkCoordinate(null), "GPS: Koordinat Tidak Tersedia");
  assert.equal(formatWatermarkCoordinate(undefined), "GPS: Koordinat Tidak Tersedia");
  assert.equal(
    formatWatermarkCoordinate({ latitude: NaN, longitude: 112 }),
    "GPS: Koordinat Tidak Tersedia"
  );
});

test("formatWatermarkDateTime: formats into Indonesian date format (WIB)", () => {
  const testDate = new Date("2026-11-29T08:30:00Z");
  const formatted = formatWatermarkDateTime(testDate);
  assert.ok(formatted.includes("2026"), "Should include year");
  assert.ok(formatted.includes("WIB"), "Should include WIB timezone label");
});

test("createWatermarkData: builds complete verified metadata record", () => {
  const coord = { latitude: -7.9826, longitude: 112.6308 };
  const wm = createWatermarkData(coord, {
    locationName: "Klojen, Kota Malang",
    accuracyMeters: 12.4,
    cameraSource: "camera",
  });

  assert.equal(wm.coordinate?.latitude, -7.9826);
  assert.equal(wm.coordinate?.longitude, 112.6308);
  assert.equal(wm.locationName, "Klojen, Kota Malang");
  assert.equal(wm.accuracyMeters, 12);
  assert.equal(wm.cameraSource, "camera");
  assert.ok(wm.appIdentifier.includes("SDG 11"));
  assert.equal(isValidWatermarkData(wm), true);
});

test("isValidWatermarkData: correctly rejects tampered or incomplete payloads", () => {
  assert.equal(isValidWatermarkData(null), false);
  assert.equal(isValidWatermarkData({}), false);
  assert.equal(
    isValidWatermarkData({
      timestamp: "2026-11-29",
      formattedDate: "29 Nov 2026",
      // missing appIdentifier
    }),
    false
  );
});
