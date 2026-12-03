/**
 * Civic Pulse - Modul Navigasi Utama
 * Component: FloatingNavBar (Modern Minimalist 4-Tab Floating Pill Navigation)
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * 4 Menu Utama Intuitif & Ramah Pengguna:
 * 1. Peta (/) - Lokasi & interaksi geografis
 * 2. Laporan (/reports) - Feed real-time kerusakan & bencana
 * 3. Dokumen (/vault) - Bukti & berkas laporan lapangan
 * 4. Profil (/profile) - Informasi akun & identitas pelapor
 *
 * Karakteristik Desain:
 * - Floating pill dengan background putih bersih (#FFFFFF), rounded corner penuh, dan soft shadow.
 * - Menampilkan ikon dan label teks secara langsung tanpa tooltip.
 * - Indikator menu aktif berupa warna biru Civic Pulse (#2563EB) dengan latar kapsul halus (#EFF6FF).
 * - Menu tidak aktif menggunakan warna netral (#64748B) yang kontras dan nyaman di mata.
 * - Tombol '+ Lapor' telah dipisahkan dari navigasi bawah sesuai arahan arsitektur UI baru.
 * - Memperhitungkan safe area insets agar tidak bertabrakan dengan navigation bar Android.
 */

import React, { memo, useEffect, useState } from "react";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { useRouter, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabaseAuthService } from "../../services/supabase/supabaseAuthService";
import { isAdminRole } from "../../utils/adminAuth";

export type NavTabId = "map" | "reports" | "vault" | "admin" | "profile";

interface NavItem {
  id: NavTabId;
  label: string;
  route: string;
  a11yLabel: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "map",
    label: "Peta",
    route: "/",
    a11yLabel: "Buka Peta Interaktif Mitigasi Bencana",
  },
  {
    id: "reports",
    label: "Laporan",
    route: "/reports",
    a11yLabel: "Buka Feed Real-Time Laporan Warga",
  },
  {
    id: "vault",
    label: "Dokumen",
    route: "/vault",
    a11yLabel: "Buka Dokumen dan Brankas Berkas Lapangan",
  },
  {
    id: "profile",
    label: "Profil",
    route: "/profile",
    a11yLabel: "Buka Profil Pengguna dan Pengaturan Akun",
  },
];

const ADMIN_NAV_ITEM: NavItem = {
  id: "admin",
  label: "Admin",
  route: "/admin",
  a11yLabel: "Buka Panel Admin Moderasi Bencana dan Zona Bahaya",
};

interface FloatingNavBarProps {
  currentTab?: NavTabId;
}

/**
 * Minimalist Outline Icon Components (Pure Vector Views — 100% Cross-Platform)
 */

function MapOutlineIcon({ color, active }: { color: string; active?: boolean }) {
  return (
    <View style={iconStyles.iconBox}>
      {/* Pin head circle */}
      <View
        style={[
          iconStyles.pinHead,
          {
            borderColor: color,
            backgroundColor: active ? "rgba(37, 99, 235, 0.12)" : "transparent",
          },
        ]}
      />
      {/* Pin needle stem */}
      <View style={[iconStyles.pinStem, { backgroundColor: color }]} />
    </View>
  );
}

function ReportOutlineIcon({ color, active }: { color: string; active?: boolean }) {
  return (
    <View style={iconStyles.iconBox}>
      <View
        style={[
          iconStyles.docBody,
          {
            borderColor: color,
            backgroundColor: active ? "rgba(37, 99, 235, 0.12)" : "transparent",
          },
        ]}
      >
        <View style={[iconStyles.docLine, { backgroundColor: color, width: 8 }]} />
        <View style={[iconStyles.docLine, { backgroundColor: color, width: 5 }]} />
      </View>
    </View>
  );
}

function VaultOutlineIcon({ color, active }: { color: string; active?: boolean }) {
  return (
    <View style={iconStyles.iconBox}>
      <View
        style={[
          iconStyles.vaultShield,
          {
            borderColor: color,
            backgroundColor: active ? "rgba(37, 99, 235, 0.12)" : "transparent",
          },
        ]}
      >
        <View style={[iconStyles.vaultKeyhole, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

function ProfileOutlineIcon({ color, active }: { color: string; active?: boolean }) {
  return (
    <View style={iconStyles.iconBox}>
      {/* Head circle */}
      <View
        style={[
          iconStyles.profileHead,
          {
            borderColor: color,
            backgroundColor: active ? "rgba(37, 99, 235, 0.12)" : "transparent",
          },
        ]}
      />
      {/* Shoulders arc */}
      <View style={[iconStyles.profileShoulders, { borderColor: color }]} />
    </View>
  );
}

function AdminOutlineIcon({ color, active }: { color: string; active?: boolean }) {
  return (
    <View style={iconStyles.iconBox}>
      <View
        style={[
          iconStyles.adminBadgeOuter,
          {
            borderColor: color,
            backgroundColor: active ? "rgba(67, 56, 202, 0.14)" : "transparent",
          },
        ]}
      >
        <View style={[iconStyles.adminCheckBar, { backgroundColor: color }]} />
        <View style={[iconStyles.adminCheckDot, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

export const FloatingNavBar = memo(function FloatingNavBar({
  currentTab,
}: FloatingNavBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [isAdmin, setIsAdmin] = useState<boolean>(() => supabaseAuthService.isAdmin());

  useEffect(() => {
    const unsub = supabaseAuthService.onAuthStateChange((user) => {
      setIsAdmin(!user.isGuest && isAdminRole(user.role));
    });
    return unsub;
  }, []);

  const visibleItems = isAdmin
    ? [...NAV_ITEMS.slice(0, 3), ADMIN_NAV_ITEM, NAV_ITEMS[3]]
    : NAV_ITEMS;

  const getActiveTab = (): NavTabId => {
    if (currentTab) return currentTab;
    if (pathname === "/reports") return "reports";
    if (pathname === "/vault") return "vault";
    if (pathname === "/admin") return "admin";
    if (pathname === "/profile") return "profile";
    return "map";
  };

  const activeTab = getActiveTab();

  const handleNavigate = (item: NavItem) => {
    if (item.route === pathname) return;
    router.replace(item.route as any);
  };

  const renderIcon = (id: NavTabId, active: boolean) => {
    const iconColor = active ? (id === "admin" ? "#4338CA" : "#2563EB") : "#64748B";
    switch (id) {
      case "map":
        return <MapOutlineIcon color={iconColor} active={active} />;
      case "reports":
        return <ReportOutlineIcon color={iconColor} active={active} />;
      case "vault":
        return <VaultOutlineIcon color={iconColor} active={active} />;
      case "admin":
        return <AdminOutlineIcon color={iconColor} active={active} />;
      case "profile":
        return <ProfileOutlineIcon color={iconColor} active={active} />;
    }
  };

  const bottomOffset = Math.max(insets.bottom, 12) + 6;

  return (
    <View style={[styles.floatingContainer, { bottom: bottomOffset }]} pointerEvents="box-none">
      <View style={[styles.pillCapsule, isAdmin && styles.pillCapsuleCompact]}>
        {visibleItems.map((item) => {
          const isActive = activeTab === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.navTab,
                isAdmin && styles.navTabCompact,
                isActive && (item.id === "admin" ? styles.navTabActiveAdmin : styles.navTabActive),
              ]}
              onPress={() => handleNavigate(item)}
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.a11yLabel}
            >
              <View style={styles.iconContainer}>
                {renderIcon(item.id, isActive)}
              </View>
              <Text
                style={[
                  styles.navLabel,
                  isActive && (item.id === "admin" ? styles.navLabelActiveAdmin : styles.navLabelActive),
                ]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const iconStyles = StyleSheet.create({
  iconBox: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  pinHead: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.8,
  },
  pinStem: {
    width: 1.8,
    height: 4,
    borderRadius: 0.9,
    marginTop: -1,
  },
  docBody: {
    width: 13,
    height: 15,
    borderRadius: 2.5,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingTop: 1,
  },
  docLine: {
    height: 1.4,
    borderRadius: 0.7,
  },
  vaultShield: {
    width: 13,
    height: 15,
    borderTopLeftRadius: 2.5,
    borderTopRightRadius: 2.5,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
  },
  vaultKeyhole: {
    width: 3,
    height: 4,
    borderRadius: 1.5,
  },
  profileHead: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.6,
    marginBottom: 1,
  },
  profileShoulders: {
    width: 14,
    height: 6,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderTopWidth: 1.6,
    borderLeftWidth: 1.6,
    borderRightWidth: 1.6,
  },
  adminBadgeOuter: {
    width: 15,
    height: 15,
    borderRadius: 4,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  adminCheckBar: {
    width: 7,
    height: 2,
    borderRadius: 1,
  },
  adminCheckDot: {
    width: 4,
    height: 2,
    borderRadius: 1,
  },
});

const styles = StyleSheet.create({
  floatingContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  pillCapsule: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.98)", // White floating pill
    borderRadius: 28,
    paddingVertical: 5,
    paddingHorizontal: 8,
    gap: 2,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  pillCapsuleCompact: {
    paddingHorizontal: 6,
    gap: 1,
  },
  navTab: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    minWidth: 54,
  },
  navTabCompact: {
    paddingHorizontal: 9,
    minWidth: 50,
  },
  navTabActive: {
    backgroundColor: "#EFF6FF", // Soft light blue pill
  },
  navTabActiveAdmin: {
    backgroundColor: "#EEF2FF",
  },
  iconContainer: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  navLabel: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 2,
    letterSpacing: -0.1,
  },
  navLabelActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  navLabelActiveAdmin: {
    color: "#4338CA",
    fontWeight: "700",
  },
});
