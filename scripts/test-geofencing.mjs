/**
 * Civic Pulse - Modul LBS & Geofencing Unit Test
 * Testing spatial containment, breach detection, distance calculations, and badge formatting
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateGeofence,
  evaluateAllGeofences,
  findActiveBreaches,
  findNearestHazardZone,
  getHazardLevelBadge,
  convertReportToHazardZone,
  buildHazardZonesFromReports,
} from "../src/utils/geofence.ts";
import { MALANG_DISASTER_ZONES } from "../src/constants/disasterZones.ts";

test("evaluateGeofence: detects coordinate inside hazard zone correctly", () => {
  const jodipanZone = MALANG_DISASTER_ZONES.find((z) => z.id === "zone_das_brantas_jodipan");
  assert.ok(jodipanZone, "Jodipan zone must exist in constants");

  // Koordinat tepat di pusat zona
  const resInside = evaluateGeofence(jodipanZone.center, jodipanZone);
  assert.ok(resInside);
  assert.equal(resInside.isInside, true);
  assert.ok(resInside.distanceMeters < 1);

  // Koordinat jauh di luar zona (Alun-Alun Tugu Malang, ~1.5 km jauhnya)
  const tuguMalang = { latitude: -7.9778, longitude: 112.6343 };
  const resOutside = evaluateGeofence(tuguMalang, jodipanZone);
  assert.ok(resOutside);
  assert.equal(resOutside.isInside, false);
  assert.ok(resOutside.distanceMeters > jodipanZone.radiusMeters);
});

test("evaluateGeofence: returns null for invalid coordinates", () => {
  const zone = MALANG_DISASTER_ZONES[0];
  assert.equal(evaluateGeofence(null, zone), null);
  assert.equal(evaluateGeofence({ latitude: NaN, longitude: 112 }, zone), null);
});

test("findActiveBreaches: identifies all breached hazard zones when inside", () => {
  const pujonZone = MALANG_DISASTER_ZONES.find((z) => z.id === "zone_payung_pujon_longsor");
  assert.ok(pujonZone);

  // Posisi di dalam radius 600m Pujon
  const userInPujon = {
    latitude: pujonZone.center.latitude + 0.001, // ~111 meter dari pusat
    longitude: pujonZone.center.longitude,
  };

  const breaches = findActiveBreaches(userInPujon, MALANG_DISASTER_ZONES);
  assert.ok(breaches.length >= 1, "Should detect at least 1 active breach");
  assert.equal(breaches[0].id, pujonZone.id);
});

test("findNearestHazardZone: accurately finds closest zone", () => {
  const soehatCenter = { latitude: -7.9431, longitude: 112.6158 };
  const nearest = findNearestHazardZone(soehatCenter, MALANG_DISASTER_ZONES);
  assert.ok(nearest);
  assert.equal(nearest.zone.id, "zone_soehat_genangan");
  assert.ok(nearest.distanceMeters < 10);
});

test("getHazardLevelBadge: returns appropriate styling tokens for each hazard level", () => {
  const critical = getHazardLevelBadge("critical");
  assert.equal(critical.label, "Bahaya Kritis");
  assert.equal(critical.color, "#DC2626");

  const high = getHazardLevelBadge("high");
  assert.equal(high.label, "Risiko Tinggi");

  const medium = getHazardLevelBadge("medium");
  assert.equal(medium.label, "Risiko Sedang");
});

test("convertReportToHazardZone & buildHazardZonesFromReports: dynamic geofence from citizen reports", () => {
  const mockFloodReport = {
    id: "rep_flood_123",
    title: "Banjir Luapan Drainase Tlogomas",
    category: "flood",
    description: "Air meluap 40cm merendam aspal",
    status: "submitted",
    coordinate: { latitude: -7.9225, longitude: 112.5982 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    severity: "high",
    isSimulation: false,
  };

  const zone = convertReportToHazardZone(mockFloodReport);
  assert.equal(zone.id, "report_zone_rep_flood_123");
  assert.equal(zone.category, "flood");
  assert.equal(zone.hazardLevel, "critical");
  assert.equal(zone.radiusMeters, 450);
  assert.ok(zone.name.includes("Banjir"));
  assert.equal(zone.center.latitude, -7.9225);
  assert.equal(zone.center.longitude, 112.5982);
  assert.ok(zone.fillColor.startsWith("rgba"));
  assert.ok(zone.strokeColor.startsWith("#"));
  assert.ok(zone.photoUri, "Zone must resolve photoUri for evidence display");
  assert.equal(zone.reportId, "rep_flood_123");
  assert.ok(zone.createdAt);

  const list = buildHazardZonesFromReports([
    mockFloodReport,
    { ...mockFloodReport, id: "resolved_rep", status: "resolved" },
  ]);
  // Resolved reports must be excluded from active hazard zones
  assert.equal(list.length, 1);
  assert.equal(list[0].id, "report_zone_rep_flood_123");
});
