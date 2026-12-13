/**
 * Civic Pulse - Pertemuan 14 (Fase 3)
 * Unit Test: Kalkulasi Spasial, Validasi Koordinat, Formatter Jarak & Geofencing
 * Menguji fungsi aktual dalam repository (src/utils/haversine.ts, formatDistance.ts, geofence.ts)
 */

import { haversineDistance, isValidCoordinate } from "@/utils/haversine";
import { formatDistance } from "@/utils/formatDistance";
import {
  buildHazardZonesFromReports,
  convertReportToHazardZone,
  evaluateAllGeofences,
  evaluateGeofence,
  findActiveBreaches,
  findNearestHazardZone,
  getHazardLevelBadge,
} from "@/utils/geofence";
import { MALANG_DISASTER_ZONES } from "@/constants/disasterZones";
import type { Coordinate } from "@/types/location";
import type { CivicReport } from "@/types/report";

describe("Spatial Utility — isValidCoordinate", () => {
  it("menerima koordinat valid normal dan tepat pada batas ekstrem [-90..90, -180..180]", () => {
    expect(isValidCoordinate({ latitude: -7.9213, longitude: 112.5994 })).toBe(true);
    expect(isValidCoordinate({ latitude: 0, longitude: 0 })).toBe(true);
    expect(isValidCoordinate({ latitude: -90, longitude: -180 })).toBe(true);
    expect(isValidCoordinate({ latitude: 90, longitude: 180 })).toBe(true);
  });

  it("menolak koordinat di luar rentang geografis", () => {
    expect(isValidCoordinate({ latitude: 90.0001, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: -90.0001, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: 0, longitude: 180.0001 })).toBe(false);
    expect(isValidCoordinate({ latitude: 0, longitude: -180.0001 })).toBe(false);
  });

  it("menolak null, undefined, NaN, Infinity, dan tipe non-number", () => {
    expect(isValidCoordinate(null)).toBe(false);
    expect(isValidCoordinate(undefined)).toBe(false);
    expect(isValidCoordinate({ latitude: Number.NaN, longitude: 112.6 })).toBe(false);
    expect(isValidCoordinate({ latitude: -7.9, longitude: Number.NaN })).toBe(false);
    expect(isValidCoordinate({ latitude: Number.POSITIVE_INFINITY, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: 0, longitude: Number.NEGATIVE_INFINITY })).toBe(false);
    expect(isValidCoordinate({ latitude: "-7.9" as unknown as number, longitude: 112.6 })).toBe(
      false
    );
  });
});

describe("Spatial Utility — haversineDistance (satuan: meter, R = 6.371.000 m)", () => {
  it("menghasilkan tepat 0 meter untuk dua titik koordinat yang identik", () => {
    const umm: Coordinate = { latitude: -7.9213, longitude: 112.5994 };
    expect(haversineDistance(umm, umm)).toBe(0);
    expect(haversineDistance({ latitude: 90, longitude: 0 }, { latitude: 90, longitude: 0 })).toBe(
      0
    );
    expect(
      haversineDistance({ latitude: 0, longitude: -180 }, { latitude: 0, longitude: -180 })
    ).toBe(0);
  });

  it("menghitung jarak terverifikasi dalam meter dengan akurat dan simetris", () => {
    // 1. 1 derajat lintang di ekuator = (pi / 180) * 6_371_000 ≈ 111,194.93 m
    const oneDegLat = haversineDistance(
      { latitude: 0, longitude: 0 },
      { latitude: 1, longitude: 0 }
    );
    expect(oneDegLat).not.toBeNull();
    expect(oneDegLat!).toBeCloseTo(111194.93, 1);

    // 2. Kampus III UMM ke Jl. Raya Tlogomas ≈ 187.8 m
    const umm: Coordinate = { latitude: -7.9213, longitude: 112.5994 };
    const tlogomas: Coordinate = { latitude: -7.9225, longitude: 112.5982 };
    const dAB = haversineDistance(umm, tlogomas);
    const dBA = haversineDistance(tlogomas, umm);

    expect(dAB).not.toBeNull();
    expect(dBA).not.toBeNull();
    expect(dAB!).toBeGreaterThan(180);
    expect(dAB!).toBeLessThan(195);
    expect(dAB!).toBeCloseTo(dBA!, 6);
  });

  it("menghitung jarak seperempat keliling bumi (ekuator-kutub) dan antipodal tanpa NaN", () => {
    const equatorToPole = haversineDistance(
      { latitude: 0, longitude: 0 },
      { latitude: 90, longitude: 0 }
    );
    const expectedQuarterCircumference = (Math.PI / 2) * 6_371_000;
    expect(equatorToPole).not.toBeNull();
    expect(equatorToPole!).toBeCloseTo(expectedQuarterCircumference, 1);

    // Titik antipodal: setengah keliling bumi = pi * 6_371_000
    const antipodal = haversineDistance(
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 180 }
    );
    expect(antipodal).not.toBeNull();
    expect(Number.isFinite(antipodal!)).toBe(true);
    expect(antipodal!).toBeCloseTo(Math.PI * 6_371_000, 1);
  });

  it("mengembalikan null untuk input invalid atau di luar rentang tanpa melempar error", () => {
    const valid: Coordinate = { latitude: -7.9213, longitude: 112.5994 };
    expect(haversineDistance(null, valid)).toBeNull();
    expect(haversineDistance(valid, undefined)).toBeNull();
    expect(haversineDistance({ latitude: 91, longitude: 112 }, valid)).toBeNull();
    expect(haversineDistance(valid, { latitude: -7.9, longitude: 181 })).toBeNull();
    expect(haversineDistance({ latitude: Number.NaN, longitude: 0 }, valid)).toBeNull();
  });
});

describe("Spatial Presentation — formatDistance", () => {
  it("mengembalikan 'Menunggu lokasi' untuk null, undefined, NaN, atau jarak negatif", () => {
    expect(formatDistance(null)).toBe("Menunggu lokasi");
    expect(formatDistance(undefined)).toBe("Menunggu lokasi");
    expect(formatDistance(Number.NaN)).toBe("Menunggu lokasi");
    expect(formatDistance(-0.5)).toBe("Menunggu lokasi");
    expect(formatDistance(-250)).toBe("Menunggu lokasi");
  });

  it("memformat jarak < 1000 m ke bilangan bulat meter dan >= 1000 m ke km dengan koma lokal", () => {
    expect(formatDistance(0)).toBe("0 m");
    expect(formatDistance(188.4)).toBe("188 m");
    expect(formatDistance(349.6)).toBe("350 m");
    expect(formatDistance(999.4)).toBe("999 m");
    expect(formatDistance(1000)).toBe("1,00 km");
    expect(formatDistance(1254)).toBe("1,25 km");
    expect(formatDistance(10500)).toBe("10,50 km");
  });
});

describe("Spatial Geofencing — geofence.ts", () => {
  const jodipanZone = MALANG_DISASTER_ZONES.find((z) => z.id === "zone_das_brantas_jodipan")!;

  it("mendeteksi posisi di dalam pusat zona, di luar zona, dan mengembalikan null bila koordinat invalid", () => {
    const inside = evaluateGeofence(jodipanZone.center, jodipanZone);
    expect(inside).not.toBeNull();
    expect(inside!.isInside).toBe(true);
    expect(inside!.distanceMeters).toBe(0);

    // Sekitar ~1.5 km jauhnya
    const outside = evaluateGeofence({ latitude: -7.9778, longitude: 112.6343 }, jodipanZone);
    expect(outside).not.toBeNull();
    expect(outside!.isInside).toBe(false);
    expect(outside!.distanceMeters).toBeGreaterThan(jodipanZone.radiusMeters);

    expect(evaluateGeofence(null, jodipanZone)).toBeNull();
    expect(evaluateGeofence({ latitude: -95, longitude: 112 }, jodipanZone)).toBeNull();
  });

  it("mengurutkan pelanggaran zona aktif (findActiveBreaches) dari yang terdekat dan menemukan zona terdekat", () => {
    const pujon = MALANG_DISASTER_ZONES.find((z) => z.id === "zone_payung_pujon_longsor")!;
    const nearPujon: Coordinate = {
      latitude: pujon.center.latitude + 0.001, // ~111 m di dalam radius 600 m
      longitude: pujon.center.longitude,
    };

    const breaches = findActiveBreaches(nearPujon, MALANG_DISASTER_ZONES);
    expect(breaches.length).toBeGreaterThanOrEqual(1);
    expect(breaches[0].id).toBe(pujon.id);

    const nearest = findNearestHazardZone(nearPujon, MALANG_DISASTER_ZONES);
    expect(nearest).not.toBeNull();
    expect(nearest!.zone.id).toBe(pujon.id);
    expect(nearest!.distanceMeters).toBeGreaterThan(100);
    expect(nearest!.distanceMeters).toBeLessThan(125);

    expect(evaluateAllGeofences(null, MALANG_DISASTER_ZONES)).toEqual([]);
    expect(findNearestHazardZone(nearPujon, [])).toBeNull();
  });

  it("mengonversi laporan warga menjadi zona bahaya dinamis dengan radius sesuai kategori/severity dan menyaring status final", () => {
    const baseReport: CivicReport = {
      id: "rep_001",
      title: "Longsor Lereng Pujon",
      category: "landslide",
      description: "Material batu menutup separuh jalan",
      status: "submitted",
      coordinate: { latitude: -7.8655, longitude: 112.4968 },
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-01T08:00:00.000Z",
      severity: "high",
      isSimulation: false,
    };

    const landslideHigh = convertReportToHazardZone(baseReport);
    expect(landslideHigh.id).toBe("report_zone_rep_001");
    expect(landslideHigh.radiusMeters).toBe(500);
    expect(landslideHigh.hazardLevel).toBe("critical");
    expect(landslideHigh.reportId).toBe("rep_001");

    const lightLow = convertReportToHazardZone({
      ...baseReport,
      id: "rep_002",
      category: "street-light",
      severity: "low",
    });
    expect(lightLow.radiusMeters).toBe(120);
    expect(lightLow.hazardLevel).toBe("medium");

    const activeZones = buildHazardZonesFromReports([
      baseReport,
      { ...baseReport, id: "rep_resolved", status: "resolved" },
      { ...baseReport, id: "rep_rejected", status: "rejected" },
      { ...baseReport, id: "rep_bad_coord", coordinate: { latitude: Number.NaN, longitude: 112 } },
    ]);

    expect(activeZones).toHaveLength(1);
    expect(activeZones[0].id).toBe("report_zone_rep_001");
  });

  it("menyediakan token badge untuk setiap tingkat bahaya", () => {
    expect(getHazardLevelBadge("critical").label).toBe("Bahaya Kritis");
    expect(getHazardLevelBadge("high").label).toBe("Risiko Tinggi");
    expect(getHazardLevelBadge("medium").label).toBe("Risiko Sedang");
    expect(getHazardLevelBadge("low").label).toBe("Waspada Ringan");
  });
});
