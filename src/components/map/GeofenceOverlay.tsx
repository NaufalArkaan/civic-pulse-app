/**
 * Civic Pulse - Modul LBS & Geofencing
 * Component: GeofenceOverlay
 * Merender Lingkaran Batas Radius Bahaya (<Circle />) dengan opacity lembut
 * dan label marker ringkas tanpa emoji agar peta tetap mudah dibaca.
 */

import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Circle, Marker } from "react-native-maps";
import { DisasterHazardZone } from "../../types/geofence";
import { THEME } from "../../constants/theme";

interface GeofenceOverlayProps {
  zones: DisasterHazardZone[];
  visible?: boolean;
  onSelectZone: (zone: DisasterHazardZone) => void;
}

/**
 * Melembutkan alpha warna rgba(...) pada lingkaran geofence agar tidak menutupi jalan & bangunan peta.
 */
function softenFillColor(color: string, maxAlpha = 0.13): string {
  const match = color.match(
    /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i
  );
  if (!match) return color;
  const [, r, g, b, rawAlpha] = match;
  const parsed = Number.parseFloat(rawAlpha);
  const clamped = Number.isFinite(parsed) ? Math.min(parsed, maxAlpha) : maxAlpha;
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

export const GeofenceOverlay = memo(function GeofenceOverlay({
  zones,
  visible = true,
  onSelectZone,
}: GeofenceOverlayProps) {
  if (!visible) return null;

  return (
    <>
      {zones.map((zone) => {
        const isDynamic = zone.id.startsWith("report_zone_");
        const shortName = zone.name
          .replace(/Zona (Rawan|Bahaya|Waspada)\s*:?\s*/i, "")
          .trim();

        return (
          <React.Fragment key={zone.id}>
            {/* Lingkaran Radius Bahaya Geofence dengan fill lembut */}
            <Circle
              center={zone.center}
              radius={zone.radiusMeters}
              fillColor={softenFillColor(zone.fillColor, 0.13)}
              strokeColor={zone.strokeColor}
              strokeWidth={1.5}
              zIndex={1}
            />

            {/* Label Ringkas Pusat Zona (bebas emoji, maks 1 baris) */}
            <Marker
              coordinate={zone.center}
              onPress={() => onSelectZone(zone)}
              tracksViewChanges={false}
              centerOffset={isDynamic ? { x: 0, y: -30 } : undefined}
              zIndex={isDynamic ? 12 : 2}
            >
              <View style={[styles.markerBadge, { borderColor: `${zone.strokeColor}66` }]}>
                <View style={[styles.categoryDot, { backgroundColor: zone.strokeColor }]} />
                <Text style={styles.markerText} numberOfLines={1} ellipsizeMode="tail">
                  {shortName}
                </Text>
              </View>
            </Marker>
          </React.Fragment>
        );
      })}
    </>
  );
});

const styles = StyleSheet.create({
  markerBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
    maxWidth: 148,
    gap: 5,
  },
  categoryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  markerText: {
    color: THEME.colors.textPrimary,
    fontSize: 10.5,
    fontWeight: "600",
    flexShrink: 1,
  },
});
