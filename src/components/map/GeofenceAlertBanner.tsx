/**
 * Civic Pulse - Modul LBS & Geofencing
 * Component: GeofenceAlertBanner
 * Banner Peringatan Dini ringkas bebas emoji saat pengguna memasuki radius zona bahaya.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DisasterHazardZone } from "../../types/geofence";
import { getHazardLevelBadge } from "../../utils/geofence";
import { THEME } from "../../constants/theme";
import { CivicIcon } from "../common/CivicIcon";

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
  const insets = useSafeAreaInsets();
  if (!zone) return null;

  const badge = getHazardLevelBadge(zone.hazardLevel);
  const topPosition = Math.max(insets.top, 12) + 52;

  return (
    <View style={[styles.outerContainer, { top: topPosition }]} pointerEvents="box-none">
      <View style={[styles.bannerCard, { borderColor: badge.borderColor }]}>
        <View style={styles.topRow}>
          <View style={styles.headerLeft}>
            <View style={[styles.iconCircle, { backgroundColor: badge.bgColor }]}>
              <CivicIcon name="alert" size={16} color={badge.color} strokeWidth={2} />
            </View>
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
            accessibilityRole="button"
            accessibilityLabel="Tutup peringatan zona"
          >
            <CivicIcon name="close" size={14} color={THEME.colors.textSecondary} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.descriptionText} numberOfLines={1}>
            {zone.description}
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => onViewDetails(zone)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Lihat protokol mitigasi zona"
          >
            <CivicIcon name="shield" size={12} color="#FFFFFF" strokeWidth={2} />
            <Text style={styles.primaryBtnText}>Protokol</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    position: "absolute",
    left: 14,
    right: 14,
    zIndex: 99,
  },
  bannerCard: {
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    gap: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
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
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  levelBadgeText: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  radiusText: {
    color: THEME.colors.textSecondary,
    fontSize: 10.5,
    fontWeight: "600",
  },
  zoneName: {
    color: THEME.colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  descriptionText: {
    flex: 1,
    color: THEME.colors.textSecondary,
    fontSize: 11.5,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#DC2626",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 5,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "600",
  },
});
