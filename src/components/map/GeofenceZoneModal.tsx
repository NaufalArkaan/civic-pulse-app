/**
 * Civic Pulse - Modul LBS & Geofencing
 * Component: GeofenceZoneModal
 * Modal Detail Informasi Zona Rawan Bencana & Protokol Mitigasi (SDG 11)
 * Role: Anggota 1 (Lead System Architect)
 */

import React from "react";
import {
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from "react-native";
import { DisasterHazardZone } from "../../types/geofence";
import { getHazardLevelBadge } from "../../utils/geofence";

interface GeofenceZoneModalProps {
  zone: DisasterHazardZone | null;
  visible: boolean;
  onClose: () => void;
  onFocusZone?: (zone: DisasterHazardZone) => void;
}

export const GeofenceZoneModal: React.FC<GeofenceZoneModalProps> = ({
  zone,
  visible,
  onClose,
  onFocusZone,
}) => {
  if (!zone) return null;

  const badge = getHazardLevelBadge(zone.hazardLevel);

  const handleCallEmergency = () => {
    const rawNumber = zone.emergencyContact.replace(/[^0-9]/g, "");
    if (rawNumber) {
      Linking.openURL(`tel:${rawNumber}`).catch(() => {});
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={[styles.badge, { backgroundColor: badge.bgColor }]}>
                <Text style={[styles.badgeText, { color: badge.color }]}>
                  {badge.label.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.radiusBadge}>Radius {zone.radiusMeters} Meter</Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{zone.name}</Text>
            <Text style={styles.coordinates}>
              📍 Titik Tengah: {zone.center.latitude.toFixed(6)},{" "}
              {zone.center.longitude.toFixed(6)}
            </Text>

            {/* Deskripsi */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>📋 Deskripsi Ancaman Wilayah</Text>
              <Text style={styles.sectionBody}>{zone.description}</Text>
            </View>

            {/* Protokol Mitigasi SDG 11 */}
            <View style={[styles.section, styles.mitigationBox]}>
              <Text style={styles.mitigationHeader}>🛡️ Protokol Mitigasi SDG 11</Text>
              <Text style={styles.mitigationText}>{zone.mitigationGuideline}</Text>
            </View>

            {/* Kontak Darurat */}
            <View style={styles.emergencyRow}>
              <View style={styles.emergencyInfo}>
                <Text style={styles.emergencyLabel}>Kontak Darurat Terkait:</Text>
                <Text style={styles.emergencyContact}>{zone.emergencyContact}</Text>
              </View>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={handleCallEmergency}
                activeOpacity={0.8}
              >
                <Text style={styles.callBtnText}>📞 Hubungi</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.footerRow}>
            {onFocusZone && (
              <TouchableOpacity
                style={styles.focusBtn}
                onPress={() => {
                  onFocusZone(zone);
                  onClose();
                }}
              >
                <Text style={styles.focusBtnText}>🗺️ Pusatkan Peta</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
              <Text style={styles.doneBtnText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  radiusBadge: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "600",
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 16,
    color: "#64748B",
    fontWeight: "bold",
  },
  scrollBody: {
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  coordinates: {
    fontSize: 11,
    color: "#64748B",
    marginBottom: 14,
    fontVariant: ["tabular-nums"],
  },
  section: {
    marginBottom: 14,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 4,
  },
  sectionBody: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 18,
  },
  mitigationBox: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#86EFAC",
    borderRadius: 10,
    padding: 12,
  },
  mitigationHeader: {
    fontSize: 12,
    fontWeight: "800",
    color: "#166534",
    marginBottom: 4,
  },
  mitigationText: {
    fontSize: 12,
    color: "#15803D",
    lineHeight: 17,
  },
  emergencyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  emergencyInfo: {
    flex: 1,
  },
  emergencyLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#991B1B",
  },
  emergencyContact: {
    fontSize: 12,
    fontWeight: "800",
    color: "#B91C1C",
    marginTop: 2,
  },
  callBtn: {
    backgroundColor: "#DC2626",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginLeft: 10,
  },
  callBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  footerRow: {
    flexDirection: "row",
    gap: 10,
  },
  focusBtn: {
    flex: 1,
    backgroundColor: "#0284C7",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  focusBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  doneBtn: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  doneBtnText: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "700",
  },
});
