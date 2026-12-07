/**
 * Civic Pulse - Modul Navigasi Utama
 * Component: FloatingNavBar (Sleek Minimalist Bottom Navigation)
 *
 * Menu Warga (4 tab): Peta, Laporan, Dokumen, Profil
 * Menu Admin (5 tab): Peta, Laporan, Dokumen, Admin, Profil
 *
 * Desain Modern Minimalist Civic Tech:
 * - Outline icons seragam (CivicIcon) untuk inactive state (#64748B).
 * - Warna primer (#2563EB) & soft pill indicator (#EFF6FF) untuk menu aktif
 *   (serta aksen indigo #4338CA / #EEF2FF khusus tab Admin).
 * - Ramping, ringan, bayangan halus, responsif untuk layar Android kecil (360dp+),
 *   dan menghormati safe area & system navigation bar Android.
 */

import React, { memo, useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { THEME } from "../../constants/theme";
import { supabaseAuthService } from "../../services/supabase/supabaseAuthService";
import { isAdminRole } from "../../utils/adminAuth";
import { CivicIcon, CivicIconName } from "./CivicIcon";

export type NavTabId = "map" | "reports" | "vault" | "admin" | "profile";

interface NavItem {
  id: NavTabId;
  label: string;
  route: string;
  icon: CivicIconName;
  a11yLabel: string;
}

const CITIZEN_NAV_ITEMS: NavItem[] = [
  {
    id: "map",
    label: "Peta",
    route: "/",
    icon: "map",
    a11yLabel: "Buka Peta",
  },
  {
    id: "reports",
    label: "Laporan",
    route: "/reports",
    icon: "report",
    a11yLabel: "Buka Laporan",
  },
  {
    id: "vault",
    label: "Dokumen",
    route: "/vault",
    icon: "folder",
    a11yLabel: "Buka Dokumen",
  },
  {
    id: "profile",
    label: "Profil",
    route: "/profile",
    icon: "user",
    a11yLabel: "Buka Profil",
  },
];

const ADMIN_NAV_ITEM: NavItem = {
  id: "admin",
  label: "Admin",
  route: "/admin",
  icon: "admin",
  a11yLabel: "Buka Panel Admin",
};

interface FloatingNavBarProps {
  currentTab?: NavTabId;
}

export const FloatingNavBar = memo(function FloatingNavBar({
  currentTab,
}: FloatingNavBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [isAdmin, setIsAdmin] = useState<boolean>(() => supabaseAuthService.isAdmin());

  useEffect(() => {
    const unsub = supabaseAuthService.onAuthStateChange((user) => {
      setIsAdmin(!user.isGuest && isAdminRole(user.role));
    });
    return unsub;
  }, []);

  const visibleItems = isAdmin
    ? [...CITIZEN_NAV_ITEMS.slice(0, 3), ADMIN_NAV_ITEM, CITIZEN_NAV_ITEMS[3]]
    : CITIZEN_NAV_ITEMS;

  const getActiveTab = (): NavTabId => {
    if (currentTab) return currentTab;
    if (pathname === "/reports") return "reports";
    if (pathname === "/vault") return "vault";
    if (pathname === "/admin") return "admin";
    if (pathname === "/profile") return "profile";
    return "map";
  };

  const activeTab = getActiveTab();
  const isNarrowScreen = width < 380;

  const handleNavigate = (item: NavItem) => {
    if (item.route === pathname) return;
    router.replace(item.route as any);
  };

  const bottomOffset = Math.max(insets.bottom, 10) + 6;
  const maxCapsuleWidth = Math.min(width - 24, isAdmin ? 420 : 372);

  return (
    <View
      style={[styles.floatingContainer, { bottom: bottomOffset }]}
      pointerEvents="box-none"
    >
      <View style={[styles.capsule, { width: maxCapsuleWidth }]}>
        {visibleItems.map((item) => {
          const isActive = activeTab === item.id;
          const isAdminTab = item.id === "admin";
          const activeColor = isAdminTab ? THEME.colors.adminAccent : THEME.colors.primary;
          const iconColor = isActive ? activeColor : THEME.colors.textSecondary;

          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.navTab,
                isActive && (isAdminTab ? styles.navTabActiveAdmin : styles.navTabActive),
              ]}
              onPress={() => handleNavigate(item)}
              activeOpacity={0.75}
              hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.a11yLabel}
            >
              <CivicIcon
                name={item.icon}
                size={isNarrowScreen && isAdmin ? 19 : 20}
                color={iconColor}
                active={isActive}
                strokeWidth={isActive ? 1.9 : 1.65}
              />
              <Text
                style={[
                  styles.navLabel,
                  isNarrowScreen && isAdmin && styles.navLabelCompact,
                  isActive && { color: activeColor, fontWeight: "600" },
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

const styles = StyleSheet.create({
  floatingContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  capsule: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    borderRadius: 22,
    paddingVertical: 5,
    paddingHorizontal: 6,
    gap: 2,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 4,
  },
  navTab: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderRadius: 16,
    minHeight: 46,
  },
  navTabActive: {
    backgroundColor: THEME.colors.primaryLight,
  },
  navTabActiveAdmin: {
    backgroundColor: THEME.colors.adminAccentLight,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
    marginTop: 3,
    letterSpacing: -0.1,
  },
  navLabelCompact: {
    fontSize: 10,
  },
});
