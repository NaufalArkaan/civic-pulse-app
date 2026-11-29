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
