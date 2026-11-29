/**
 * Civic Pulse - Modul LBS & Geofencing
 * Component: GeofenceOverlay
 * Merender Lingkaran Batas Radius Bahaya (<Circle />) dan Marker Pusat Zona Rawan
 * Role: Anggota 1 (Lead System Architect) & Anggota 2 (Lead Frontend Specialist)
 */

import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Circle, Marker } from "react-native-maps";
import { DisasterHazardZone } from "../../types/geofence";

interface GeofenceOverlayProps {
  zones: DisasterHazardZone[];
  visible?: boolean;
  onSelectZone: (zone: DisasterHazardZone) => void;
}

const getCategoryIcon = (category: DisasterHazardZone["category"]): string => {
  switch (category) {
    case "flood":
      return "🌊";
    case "landslide":
      return "⛰️";
    case "road_subsidence":
      return "🚧";
    case "fallen_tree":
      return "🌳";
    case "infrastructure_collapse":
      return "⚠️";
    default:
      return "🚨";
  }
};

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

        return (
          <React.Fragment key={zone.id}>
            {/* Lingkaran Radius Bahaya Geofence */}
            <Circle
              center={zone.center}
              radius={zone.radiusMeters}
              fillColor={zone.fillColor}
              strokeColor={zone.strokeColor}
              strokeWidth={2}
              zIndex={1}
            />

            {/* Marker Pusat Zona Rawan Bencana */}
            <Marker
              coordinate={zone.center}
              onPress={() => onSelectZone(zone)}
              tracksViewChanges={false}
              centerOffset={isDynamic ? { x: 0, y: -28 } : undefined}
              zIndex={isDynamic ? 12 : 2}
            >
              <View style={[styles.markerBadge, { borderColor: zone.strokeColor }]}>
                <Text style={styles.markerIcon}>{getCategoryIcon(zone.category)}</Text>
                <Text style={styles.markerText} numberOfLines={1}>
                  {zone.name.replace(/Zona (Rawan|Bahaya|Waspada)\s*:?\s*/i, "")}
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
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
    maxWidth: 180,
  },
  markerIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  markerText: {
    color: "#F8FAFC",
    fontSize: 10,
    fontWeight: "700",
  },
});
