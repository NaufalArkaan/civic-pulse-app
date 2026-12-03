/**
 * Civic Pulse - Modul RBAC Admin, Moderasi Laporan & Manajemen Zona Unit Test
 * Testing: Role resolution, citizen restriction enforcement, KPI computation, and geofence zone toggle
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ADMIN_ACCOUNT,
  isAdminRole,
  isOfficialAdminEmail,
  normalizeAppRole,
  mapAuthRoleToDomainRole,
  computeAdminKpiSummary,
} from "../src/utils/adminAuth.ts";
import { validateStatusTransition } from "../src/utils/supabaseSecurity.ts";
import { geofenceConfigService } from "../src/services/geofence/geofenceConfigService.ts";

test("Admin RBAC: role normalization and official admin recognition", () => {
  assert.equal(isAdminRole("admin"), true);
  assert.equal(isAdminRole("officer"), true);
  assert.equal(isAdminRole("citizen"), false);
  assert.equal(isAdminRole("guest"), false);
  assert.equal(isAdminRole(null), false);

  assert.equal(isOfficialAdminEmail(DEFAULT_ADMIN_ACCOUNT.email), true);
  assert.equal(isOfficialAdminEmail("warga@gmail.com"), false);

  assert.equal(normalizeAppRole("admin", "any@mail.com"), "admin");
  assert.equal(normalizeAppRole("officer", "any@mail.com"), "officer");
  assert.equal(normalizeAppRole("citizen", DEFAULT_ADMIN_ACCOUNT.email), "admin");
  assert.equal(normalizeAppRole("citizen", "naufal@gmail.com"), "citizen");
});

test("Admin RBAC: citizens & guests are strictly blocked from updating disaster status", () => {
  const guestDomainRole = mapAuthRoleToDomainRole("guest", true);
  const citizenDomainRole = mapAuthRoleToDomainRole("citizen", false);
  const adminDomainRole = mapAuthRoleToDomainRole("admin", false);

  assert.equal(guestDomainRole, "citizen_reporter");
  assert.equal(citizenDomainRole, "citizen_reporter");
  assert.equal(adminDomainRole, "coordinator_admin");

  const citizenVerify = validateStatusTransition("submitted", "verified", citizenDomainRole);
  assert.equal(citizenVerify.valid, false, "Verified citizen must NOT verify disaster reports");

  const guestVerify = validateStatusTransition("submitted", "verified", guestDomainRole);
  assert.equal(guestVerify.valid, false, "Guest must NOT verify disaster reports");

  const adminVerify = validateStatusTransition("submitted", "verified", adminDomainRole);
  assert.equal(adminVerify.valid, true, "Admin must be allowed to verify submitted reports");

  const adminReject = validateStatusTransition("submitted", "rejected", adminDomainRole);
  assert.equal(adminReject.valid, true, "Admin must be allowed to reject submitted reports");

  const adminProgress = validateStatusTransition("verified", "in_progress", adminDomainRole);
  assert.equal(adminProgress.valid, true, "Admin must be allowed to move verified -> in_progress");

  const adminResolve = validateStatusTransition("in_progress", "resolved", adminDomainRole);
  assert.equal(adminResolve.valid, true, "Admin must be allowed to resolve in_progress reports");
});

test("Admin KPI Summary: computes counts accurately and excludes soft-deleted spam reports", () => {
  const base = {
    title: "Test",
    category: "flood",
    description: "Desc",
    coordinate: { latitude: -7.95, longitude: 112.61 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isSimulation: false,
  };

  const reports = [
    { ...base, id: "1", status: "submitted", severity: "high" },
    { ...base, id: "2", status: "submitted", severity: "medium" },
    { ...base, id: "3", status: "verified", severity: "high" },
    { ...base, id: "4", status: "in_progress", severity: "low" },
    { ...base, id: "5", status: "resolved", severity: "high" },
    { ...base, id: "6", status: "rejected", severity: "medium" },
    { ...base, id: "7", status: "submitted", severity: "high", deletedAt: new Date().toISOString() },
  ];

  const kpi = computeAdminKpiSummary(reports);
  assert.equal(kpi.total, 6, "Soft-deleted spam report must be excluded from total");
  assert.equal(kpi.pendingVerification, 2);
  assert.equal(kpi.verified, 1);
  assert.equal(kpi.inProgress, 1);
  assert.equal(kpi.activeHandling, 2);
  assert.equal(kpi.criticalActive, 2, "Resolved critical reports must not count as active critical");
  assert.equal(kpi.resolved, 1);
  assert.equal(kpi.rejected, 1);
});

test("GeofenceConfigService: toggles individual hazard zones and global visibility reactively", () => {
  geofenceConfigService.enableAllZones();
  geofenceConfigService.setGlobalLayerVisible(true);

  let latestSnapshot = geofenceConfigService.getSnapshot();
  const unsub = geofenceConfigService.subscribe((snap) => {
    latestSnapshot = snap;
  });

  assert.equal(geofenceConfigService.isZoneEnabled("zone_test_1"), true);

  geofenceConfigService.setZoneEnabled("zone_test_1", false);
  assert.equal(geofenceConfigService.isZoneEnabled("zone_test_1"), false);
  assert.ok(latestSnapshot.disabledZoneIds.includes("zone_test_1"));

  geofenceConfigService.setGlobalLayerVisible(false);
  assert.equal(latestSnapshot.isGlobalLayerVisible, false);

  geofenceConfigService.enableAllZones();
  geofenceConfigService.setGlobalLayerVisible(true);
  assert.equal(latestSnapshot.disabledZoneIds.length, 0);
  assert.equal(latestSnapshot.isGlobalLayerVisible, true);

  unsub();
});
