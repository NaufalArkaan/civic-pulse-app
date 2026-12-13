/**
 * Civic Pulse - Pertemuan 14 (Fase 4)
 * Unit Test: Zustand Store — useGeofenceStore
 * Menguji initial state, setiap action, selectors, reset/isolasi antar-test,
 * input kosong/invalid, serta rangkaian action dan konsistensi state.
 */

import {
  INITIAL_GEOFENCE_STATE,
  selectActiveHazardZones,
  selectDisabledZoneCount,
  selectIsZoneEnabled,
  useGeofenceStore,
} from "@/stores/useGeofenceStore";
import { MALANG_DISASTER_ZONES } from "@/constants/disasterZones";

describe("Zustand Store — useGeofenceStore", () => {
  beforeEach(() => {
    useGeofenceStore.getState().reset();
  });

  it("memiliki initial state yang bersih dan konsisten", () => {
    const state = useGeofenceStore.getState();

    expect(state.disabledZoneIds).toEqual(INITIAL_GEOFENCE_STATE.disabledZoneIds);
    expect(state.isGlobalLayerVisible).toBe(true);
    expect(state.dismissedAlertZoneIds).toEqual([]);
    expect(state.selectedHazardZoneId).toBeNull();
    expect(selectDisabledZoneCount(state)).toBe(0);
  });

  it("menonaktifkan dan mengaktifkan kembali zona secara idempotent via setZoneEnabled & toggleZoneEnabled", () => {
    const store = useGeofenceStore.getState();

    // Nonaktifkan zona
    store.setZoneEnabled("zone_das_brantas_jodipan", false);
    // Panggilan duplikat tidak boleh menggandakan ID
    store.setZoneEnabled("zone_das_brantas_jodipan", false);

    let current = useGeofenceStore.getState();
    expect(current.disabledZoneIds).toEqual(["zone_das_brantas_jodipan"]);
    expect(selectIsZoneEnabled("zone_das_brantas_jodipan")(current)).toBe(false);
    expect(selectIsZoneEnabled("zone_payung_pujon_longsor")(current)).toBe(true);

    // Toggle kembali ke aktif
    const toggledResult = store.toggleZoneEnabled("zone_das_brantas_jodipan");
    expect(toggledResult).toBe(true);
    current = useGeofenceStore.getState();
    expect(current.disabledZoneIds).toEqual([]);
    expect(selectIsZoneEnabled("zone_das_brantas_jodipan")(current)).toBe(true);

    // Toggle ke nonaktif
    const toggledOff = store.toggleZoneEnabled("zone_soehat_genangan");
    expect(toggledOff).toBe(false);
    expect(useGeofenceStore.getState().disabledZoneIds).toEqual(["zone_soehat_genangan"]);
  });

  it("mengabaikan zoneId kosong atau whitespace tanpa merusak state", () => {
    const store = useGeofenceStore.getState();

    store.setZoneEnabled("", false);
    store.setZoneEnabled("   ", false);
    store.dismissZoneAlert("");
    store.dismissZoneAlert("   ");
    store.selectHazardZone("   ");

    const state = useGeofenceStore.getState();
    expect(state.disabledZoneIds).toEqual([]);
    expect(state.dismissedAlertZoneIds).toEqual([]);
    expect(state.selectedHazardZoneId).toBeNull();
    expect(selectIsZoneEnabled("")(state)).toBe(false);
  });

  it("mengelola visibilitas lapisan global, dismiss peringatan, dan pemilihan zona", () => {
    const store = useGeofenceStore.getState();

    store.setGlobalLayerVisible(false);
    expect(useGeofenceStore.getState().isGlobalLayerVisible).toBe(false);

    store.toggleGlobalLayerVisible();
    expect(useGeofenceStore.getState().isGlobalLayerVisible).toBe(true);

    store.dismissZoneAlert("zone_tlogomas_erosi");
    store.dismissZoneAlert("zone_tlogomas_erosi"); // idempotent
    expect(useGeofenceStore.getState().dismissedAlertZoneIds).toEqual(["zone_tlogomas_erosi"]);

    store.resetDismissedAlerts();
    expect(useGeofenceStore.getState().dismissedAlertZoneIds).toEqual([]);

    store.selectHazardZone("  zone_tlogomas_erosi  ");
    expect(useGeofenceStore.getState().selectedHazardZoneId).toBe("zone_tlogomas_erosi");

    store.selectHazardZone(null);
    expect(useGeofenceStore.getState().selectedHazardZoneId).toBeNull();
  });

  it("menjaga konsistensi state pada rangkaian beberapa action dan menyaring daftar zona aktif", () => {
    const store = useGeofenceStore.getState();
    const totalStaticZones = MALANG_DISASTER_ZONES.length;

    // Rangkaian action simulasi Admin mematikan 2 zona dan memilih 1 zona lain
    store.setZoneEnabled("zone_das_brantas_jodipan", false);
    store.setZoneEnabled("zone_soehat_genangan", false);
    store.dismissZoneAlert("zone_payung_pujon_longsor");
    store.selectHazardZone("zone_payung_pujon_longsor");
    store.setGlobalLayerVisible(true);

    const midState = useGeofenceStore.getState();
    const activeZones = selectActiveHazardZones(MALANG_DISASTER_ZONES, midState);

    expect(selectDisabledZoneCount(midState)).toBe(2);
    expect(activeZones).toHaveLength(totalStaticZones - 2);
    expect(activeZones.some((z) => z.id === "zone_das_brantas_jodipan")).toBe(false);
    expect(activeZones.some((z) => z.id === "zone_soehat_genangan")).toBe(false);
    expect(activeZones.some((z) => z.id === "zone_payung_pujon_longsor")).toBe(true);

    // enableAllZones hanya mengaktifkan kembali seluruh zona tanpa menghapus selectedHazardZoneId
    store.enableAllZones();
    const afterEnableAll = useGeofenceStore.getState();
    expect(afterEnableAll.disabledZoneIds).toEqual([]);
    expect(afterEnableAll.selectedHazardZoneId).toBe("zone_payung_pujon_longsor");
    expect(selectActiveHazardZones(MALANG_DISASTER_ZONES, afterEnableAll)).toHaveLength(
      totalStaticZones
    );

    // reset mengembalikan seluruh field ke kondisi awal
    store.reset();
    const finalState = useGeofenceStore.getState();
    expect(finalState.disabledZoneIds).toEqual([]);
    expect(finalState.dismissedAlertZoneIds).toEqual([]);
    expect(finalState.selectedHazardZoneId).toBeNull();
    expect(finalState.isGlobalLayerVisible).toBe(true);
  });
});
