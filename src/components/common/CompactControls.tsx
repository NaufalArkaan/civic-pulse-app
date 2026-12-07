/**
 * Civic Pulse - Reusable Compact UI Primitives
 * Components: SegmentedTabs, CompactChip, InlineStatusChip
 *
 * Konsisten dengan pendekatan Modern Minimalist Civic Tech (Theme tokens):
 * - Flat surfaces (#FFFFFF / #F1F5F9), border 1px #E2E8F0, tanpa shadow berlebihan.
 * - Tipografi ringkas, touch target mobile-first, dan reusable di Peta & Laporan.
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View, StyleProp, ViewStyle } from "react-native";
import { THEME } from "../../constants/theme";

export interface SegmentedTabOption<T extends string = string> {
  id: T;
  label: string;
  accessibilityLabel?: string;
}

interface SegmentedTabsProps<T extends string = string> {
  options: SegmentedTabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  size?: "sm" | "md";
  style?: StyleProp<ViewStyle>;
}

function SegmentedTabsInner<T extends string = string>({
  options,
  activeId,
  onChange,
  size = "md",
  style,
}: SegmentedTabsProps<T>) {
  const isSmall = size === "sm";

  return (
    <View style={[styles.segmentTrack, isSmall && styles.segmentTrackSm, style]}>
      {options.map((option) => {
        const isActive = option.id === activeId;
        return (
          <TouchableOpacity
            key={option.id}
            style={[
              styles.segmentItem,
              isSmall && styles.segmentItemSm,
              isActive && (isSmall ? styles.segmentItemActiveSm : styles.segmentItemActive),
            ]}
            onPress={() => onChange(option.id)}
            activeOpacity={0.78}
            hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={option.accessibilityLabel || option.label}
          >
            <Text
              style={[
                styles.segmentText,
                isSmall && styles.segmentTextSm,
                isActive && (isSmall ? styles.segmentTextActiveSm : styles.segmentTextActive),
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const SegmentedTabs = memo(SegmentedTabsInner) as typeof SegmentedTabsInner;

export type CompactChipTone = "primary" | "dark" | "danger" | "neutral";

interface CompactChipProps {
  label: string;
  active?: boolean;
  tone?: CompactChipTone;
  onPress: () => void;
  accessibilityLabel?: string;
}

export const CompactChip = memo(function CompactChip({
  label,
  active = false,
  tone = "primary",
  onPress,
  accessibilityLabel,
}: CompactChipProps) {
  const activeStyle =
    tone === "dark"
      ? styles.chipActiveDark
      : tone === "danger"
      ? styles.chipActiveDanger
      : tone === "neutral"
      ? styles.chipActiveNeutral
      : styles.chipActivePrimary;

  const activeTextStyle =
    tone === "neutral" ? styles.chipTextActiveNeutral : styles.chipTextActiveLight;

  return (
    <TouchableOpacity
      style={[styles.chip, active && activeStyle]}
      onPress={onPress}
      activeOpacity={0.75}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel || label}
    >
      <Text style={[styles.chipText, active && activeTextStyle]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
});

export type InlineStatusTone = "success" | "warning" | "danger" | "info" | "neutral";

interface InlineStatusChipProps {
  label: string;
  tone?: InlineStatusTone;
  showDot?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

const TONE_MAP: Record<InlineStatusTone, { bg: string; border: string; text: string; dot: string }> = {
  success: {
    bg: "#ECFDF5",
    border: "#D1FAE5",
    text: "#047857",
    dot: "#10B981",
  },
  warning: {
    bg: "#FFFBEB",
    border: "#FEF3C7",
    text: "#B45309",
    dot: "#F59E0B",
  },
  danger: {
    bg: "#FEF2F2",
    border: "#FEE2E2",
    text: "#B91C1C",
    dot: "#EF4444",
  },
  info: {
    bg: "#EFF6FF",
    border: "#DBEAFE",
    text: "#1D4ED8",
    dot: "#2563EB",
  },
  neutral: {
    bg: "#F1F5F9",
    border: "#E2E8F0",
    text: "#475569",
    dot: "#64748B",
  },
};

export const InlineStatusChip = memo(function InlineStatusChip({
  label,
  tone = "neutral",
  showDot = false,
  onPress,
  accessibilityLabel,
}: InlineStatusChipProps) {
  const palette = TONE_MAP[tone];

  const content = (
    <View
      style={[
        styles.inlineChip,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      {showDot && <View style={[styles.inlineDot, { backgroundColor: palette.dot }]} />}
      <Text style={[styles.inlineChipText, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.72}
        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
});

const styles = StyleSheet.create({
  segmentTrack: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 11,
    padding: 3,
    gap: 3,
  },
  segmentTrackSm: {
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 18,
    padding: 3,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    gap: 2,
  },
  segmentItem: {
    flex: 1,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentItemSm: {
    flex: 0,
    minHeight: 28,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  segmentItemActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentItemActiveSm: {
    backgroundColor: THEME.colors.primary,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
  },
  segmentTextSm: {
    fontSize: 11.5,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
  },
  segmentTextActive: {
    color: THEME.colors.textPrimary,
    fontWeight: "700",
  },
  segmentTextActiveSm: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActivePrimary: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  chipActiveDark: {
    backgroundColor: THEME.colors.textPrimary,
    borderColor: THEME.colors.textPrimary,
  },
  chipActiveDanger: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  chipActiveNeutral: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  chipTextActiveLight: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  chipTextActiveNeutral: {
    color: THEME.colors.primary,
    fontWeight: "700",
  },
  inlineChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
  },
  inlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  inlineChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
});
