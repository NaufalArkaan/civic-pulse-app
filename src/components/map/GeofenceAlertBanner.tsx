/**
 * Civic Pulse - Modul LBS & Geofencing
 * Component: GeofenceAlertBanner
 * Banner Peringatan Dini saat Pengguna Memasuki Radius Zona Bahaya Bencana (SDG 11)
 * Role: Anggota 1 (Lead System Architect) & Anggota 2 (Lead Frontend Specialist)
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { DisasterHazardZone } from "../../types/geofence";
import { getHazardLevelBadge } from "../../utils/geofence";

interface GeofenceAlertBannerProps {
  zone: DisasterHazardZone | null;
  onViewDetails: (zone: DisasterHazardZone) => void;
  onDismiss: (zoneId: string) => void;
}

export const GeofenceAlertBanner: React.FC<GeofenceAlertBannerProps> = ({
  zone,
  onViewDetails,
  onDismiss,
}) => {
  if (!zone) return null;

  const badge = getHazardLevelBadge(zone.hazardLevel);

  return (
    <View style={styles.outerContainer}>
      <View style={[styles.bannerCard, { borderColor: badge.borderColor }]}>
        <View style={styles.topRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.alertIcon}>🚨</Text>
            <View style={styles.titleColumn}>
              <View style={styles.badgeRow}>
                <View style={[styles.levelBadge, { backgroundColor: badge.bgColor }]}>
                  <Text style={[styles.levelBadgeText, { color: badge.color }]}>
                    {badge.label.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.radiusText}>Radius {zone.radiusMeters}m</Text>
              </View>
              <Text style={styles.zoneName} numberOfLines={1}>
                {zone.name}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => onDismiss(zone.id)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.descriptionText} numberOfLines={2}>
          {zone.description}
        </Text>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.primaryBtn]}
            onPress={() => onViewDetails(zone)}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryBtnText}>🛡️ Lihat Protokol Mitigasi</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    position: "absolute",
    top: 60,
    left: 12,
    right: 12,
    zIndex: 99,
  },
  bannerCard: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  alertIcon: {
    fontSize: 22,
    marginRight: 10,
  },
  titleColumn: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  levelBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  levelBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  radiusText: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "600",
  },
  zoneName: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700",
  },
  closeButton: {
    padding: 4,
    marginLeft: 8,
  },
  closeButtonText: {
    color: "#94A3B8",
    fontSize: 14,
    fontWeight: "bold",
  },
  descriptionText: {
    color: "#CBD5E1",
    fontSize: 11,
    lineHeight: 15,
    marginTop: 6,
    marginBottom: 8,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  primaryBtn: {
    backgroundColor: "#DC2626",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
});
