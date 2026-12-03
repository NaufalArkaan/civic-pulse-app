/**
 * Civic Pulse - Modul Manajemen Zona Rawan Bencana (Admin & Map Sync)
 * Service: GeofenceConfigService
 * Mengelola status aktif/nonaktif setiap zona geofencing secara real-time antara Panel Admin dan Peta.
 */

export interface GeofenceConfigSnapshot {
  disabledZoneIds: string[];
  isGlobalLayerVisible: boolean;
}

type ConfigListener = (snapshot: GeofenceConfigSnapshot) => void;

class GeofenceConfigService {
  private disabledZoneIds = new Set<string>();
  private isGlobalLayerVisible = true;
  private listeners = new Set<ConfigListener>();

  getSnapshot(): GeofenceConfigSnapshot {
    return {
      disabledZoneIds: Array.from(this.disabledZoneIds),
      isGlobalLayerVisible: this.isGlobalLayerVisible,
    };
  }

  isZoneEnabled(zoneId: string): boolean {
    return !this.disabledZoneIds.has(zoneId);
  }

  setZoneEnabled(zoneId: string, enabled: boolean): void {
    const wasDisabled = this.disabledZoneIds.has(zoneId);
    if (enabled && wasDisabled) {
      this.disabledZoneIds.delete(zoneId);
      this.notify();
    } else if (!enabled && !wasDisabled) {
      this.disabledZoneIds.add(zoneId);
      this.notify();
    }
  }

  toggleZoneEnabled(zoneId: string): boolean {
    const nextEnabled = this.disabledZoneIds.has(zoneId);
    this.setZoneEnabled(zoneId, nextEnabled);
    return nextEnabled;
  }

  setGlobalLayerVisible(visible: boolean): void {
    if (this.isGlobalLayerVisible !== visible) {
      this.isGlobalLayerVisible = visible;
      this.notify();
    }
  }

  enableAllZones(): void {
    if (this.disabledZoneIds.size > 0) {
      this.disabledZoneIds.clear();
      this.notify();
    }
  }

  subscribe(listener: ConfigListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      try {
        listener(snap);
      } catch {
        // Proteksi listener
      }
    }
  }
}

export const geofenceConfigService = new GeofenceConfigService();
