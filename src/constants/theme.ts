/**
 * Civic Pulse - Centralized Design System Tokens
 * Modern Minimalist Civic Tech (Material Design 3 inspired)
 */

export const THEME = {
  colors: {
    // Brand & Semantic Palette
    primary: "#2563EB",
    primaryDark: "#1D4ED8",
    primaryLight: "#EFF6FF",

    adminAccent: "#4338CA",
    adminAccentLight: "#EEF2FF",

    // Surfaces & Neutrals
    background: "#F8FAFC",
    surface: "#FFFFFF",
    surfaceMuted: "#F1F5F9",
    border: "#E2E8F0",
    divider: "#F1F5F9",

    // Typography Colors
    textPrimary: "#0F172A",
    textSecondary: "#64748B",
    textTertiary: "#94A3B8",
    textMuted: "#94A3B8",

    // Status Colors
    success: "#059669",
    successBg: "#ECFDF5",
    warning: "#D97706",
    warningBg: "#FFFBEB",
    danger: "#DC2626",
    dangerBg: "#FEF2F2",
    info: "#2563EB",
    infoBg: "#EFF6FF",

    // Backward-compatible aliases (dipertahankan untuk komponen & unit test yang ada)
    backgroundDark: "#0F172A",
    surfaceDark: "#1E293B",
    surfaceBorderDark: "#334155",
    backgroundLight: "#F8FAFC",
    surfaceLight: "#FFFFFF",
    surfaceBorderLight: "#E2E8F0",
    textDark: "#0F172A",
    textMutedDark: "#64748B",
    textLight: "#F8FAFC",
    textMutedLight: "#94A3B8",

    // Skeleton shimmer base & highlight
    skeletonBase: "#E2E8F0",
    skeletonHighlight: "#F1F5F9",
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    screen: 20,
    xl: 24,
    xxl: 32,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  typography: {
    pageTitle: {
      fontSize: 26,
      fontWeight: "700" as const,
      lineHeight: 32,
      letterSpacing: -0.4,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "600" as const,
      lineHeight: 22,
    },
    title: {
      fontSize: 20,
      fontWeight: "700" as const,
      lineHeight: 28,
    },
    subtitle: {
      fontSize: 14,
      fontWeight: "500" as const,
      lineHeight: 20,
    },
    body: {
      fontSize: 14,
      fontWeight: "400" as const,
      lineHeight: 20,
    },
    supporting: {
      fontSize: 12.5,
      fontWeight: "400" as const,
      lineHeight: 18,
    },
    caption: {
      fontSize: 12,
      fontWeight: "400" as const,
      lineHeight: 16,
    },
    badge: {
      fontSize: 11,
      fontWeight: "600" as const,
      lineHeight: 14,
    },
  },
} as const;
