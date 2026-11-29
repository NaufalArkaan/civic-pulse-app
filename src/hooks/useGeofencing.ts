/**
 * Civic Pulse - Modul LBS & Geofencing
 * Custom Hook: useGeofencing
 * Memantau posisi pengguna dan mendeteksi pelanggaran batas zona rawan bencana (SDG 11)
 * Role: Anggota 1 (Lead System Architect)
 */

import { useCallback, useMemo, useState } from "react";
import { Coordinate } from "../types/location";
import { DisasterHazardZone, GeofencingState } from "../types/geofence";
import { MALANG_DISASTER_ZONES } from "../constants/disasterZones";
import { findActiveBreaches, findNearestHazardZone } from "../utils/geofence";

interface UseGeofencingOptions {
  userLocation: Coordinate | null | undefined;
  zones?: DisasterHazardZone[];
  initialLayerVisible?: boolean;
}

export function useGeofencing({
  userLocation,
  zones = MALANG_DISASTER_ZONES,
  initialLayerVisible = true,
}: UseGeofencingOptions) {
  const [isLayerVisible, setIsLayerVisible] = useState<boolean>(initialLayerVisible);
  const [dismissedZoneIds, setDismissedZoneIds] = useState<Set<string>>(new Set());

  // Evaluasi zona yang sedang diterobos (pengguna berada di dalam radiusnya)
  const activeBreaches = useMemo(() => {
    return findActiveBreaches(userLocation, zones);
  }, [userLocation, zones]);

  // Evaluasi zona terdekat
  const nearestResult = useMemo(() => {
    return findNearestHazardZone(userLocation, zones);
  }, [userLocation, zones]);

  // Zona aktif yang belum ditutup/dismiss oleh pengguna
  const undismissedBreaches = useMemo(() => {
    return activeBreaches.filter((z) => !dismissedZoneIds.has(z.id));
  }, [activeBreaches, dismissedZoneIds]);

  const toggleLayerVisibility = useCallback(() => {
    setIsLayerVisible((prev) => !prev);
  }, []);

  const dismissZoneAlert = useCallback((zoneId: string) => {
    setDismissedZoneIds((prev) => new Set(prev).add(zoneId));
  }, []);

  const resetDismissedAlerts = useCallback(() => {
    setDismissedZoneIds(new Set());
  }, []);

  const state: GeofencingState = {
    isInsideAnyHazard: activeBreaches.length > 0,
    activeBreachZones: activeBreaches,
    nearestZone: nearestResult?.zone ?? null,
    distanceToNearestMeters: nearestResult?.distanceMeters ?? null,
    isLayerVisible,
  };

  return {
    ...state,
    zones,
    undismissedBreaches,
    currentWarningZone: undismissedBreaches[0] ?? null,
    toggleLayerVisibility,
    dismissZoneAlert,
    resetDismissedAlerts,
  };
}
