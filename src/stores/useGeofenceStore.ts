/**
 * Civic Pulse - Modul Manajemen Zona Rawan Bencana & Geofencing (SDG 11)
 * Store: useGeofenceStore (Zustand)
 * Mengelola status aktif/nonaktif zona bahaya, lapisan geofencing global,
 * dan status peringatan/pilihan zona antara Panel Admin dan Peta.
 */

import { create } from "zustand";
import type { DisasterHazardZone } from "../types/geofence";

export interface GeofenceStoreState {
  disabledZoneIds: string[];
  isGlobalLayerVisible: boolean;
  dismissedAlertZoneIds: string[];
  selectedHazardZoneId: string | null;
}

export interface GeofenceStoreActions {
  setZoneEnabled: (zoneId: string, enabled: boolean) => void;
  toggleZoneEnabled: (zoneId: string) => boolean;
  setGlobalLayerVisible: (visible: boolean) => void;
  toggleGlobalLayerVisible: () => void;
  enableAllZones: () => void;
  dismissZoneAlert: (zoneId: string) => void;
  resetDismissedAlerts: () => void;
  selectHazardZone: (zoneId: string | null) => void;
  reset: () => void;
}

export type GeofenceStore = GeofenceStoreState & GeofenceStoreActions;

export const INITIAL_GEOFENCE_STATE: GeofenceStoreState = {
  disabledZoneIds: [],
  isGlobalLayerVisible: true,
  dismissedAlertZoneIds: [],
  selectedHazardZoneId: null,
};

function sanitizeZoneId(zoneId: string | null | undefined): string {
  if (typeof zoneId !== "string") return "";
  return zoneId.trim();
}

export const useGeofenceStore = create<GeofenceStore>((set, get) => ({
  ...INITIAL_GEOFENCE_STATE,

  setZoneEnabled: (zoneId, enabled) => {
    const cleanId = sanitizeZoneId(zoneId);
    if (!cleanId) return;

    const current = get().disabledZoneIds;
    const isCurrentlyDisabled = current.includes(cleanId);

    if (enabled && isCurrentlyDisabled) {
      set({ disabledZoneIds: current.filter((id) => id !== cleanId) });
    } else if (!enabled && !isCurrentlyDisabled) {
      set({ disabledZoneIds: [...current, cleanId] });
    }
  },

  toggleZoneEnabled: (zoneId) => {
    const cleanId = sanitizeZoneId(zoneId);
    if (!cleanId) return true;

    const isCurrentlyDisabled = get().disabledZoneIds.includes(cleanId);
    const nextEnabled = isCurrentlyDisabled;
    get().setZoneEnabled(cleanId, nextEnabled);
    return nextEnabled;
  },

  setGlobalLayerVisible: (visible) => {
    set({ isGlobalLayerVisible: Boolean(visible) });
  },

  toggleGlobalLayerVisible: () => {
    set((state) => ({ isGlobalLayerVisible: !state.isGlobalLayerVisible }));
  },

  enableAllZones: () => {
    if (get().disabledZoneIds.length > 0) {
      set({ disabledZoneIds: [] });
    }
  },

  dismissZoneAlert: (zoneId) => {
    const cleanId = sanitizeZoneId(zoneId);
    if (!cleanId) return;

    const current = get().dismissedAlertZoneIds;
    if (!current.includes(cleanId)) {
      set({ dismissedAlertZoneIds: [...current, cleanId] });
    }
  },

  resetDismissedAlerts: () => {
    if (get().dismissedAlertZoneIds.length > 0) {
      set({ dismissedAlertZoneIds: [] });
    }
  },

  selectHazardZone: (zoneId) => {
    if (zoneId === null) {
      set({ selectedHazardZoneId: null });
      return;
    }
    const cleanId = sanitizeZoneId(zoneId);
    set({ selectedHazardZoneId: cleanId || null });
  },

  reset: () => {
    set({
      disabledZoneIds: [],
      isGlobalLayerVisible: true,
      dismissedAlertZoneIds: [],
      selectedHazardZoneId: null,
    });
  },
}));

/**
 * Selectors deterministik untuk konsistensi pembacaan state di UI & unit test
 */
export const selectIsZoneEnabled =
  (zoneId: string) =>
  (state: GeofenceStoreState): boolean => {
    const cleanId = sanitizeZoneId(zoneId);
    if (!cleanId) return false;
    return !state.disabledZoneIds.includes(cleanId);
  };

export const selectDisabledZoneCount = (state: GeofenceStoreState): number =>
  state.disabledZoneIds.length;

export function selectActiveHazardZones(
  allZones: DisasterHazardZone[],
  state: GeofenceStoreState
): DisasterHazardZone[] {
  if (!Array.isArray(allZones)) return [];
  const disabledSet = new Set(state.disabledZoneIds);
  return allZones.filter((zone) => !disabledSet.has(zone.id));
}
