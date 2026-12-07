/**
 * Civic Pulse - Reusable Grouped Settings & Compact Badge Primitives
 * Modern Minimalist Material Design 3 inspired layout blocks
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { THEME } from "../../constants/theme";
import { CivicIcon, CivicIconName } from "./CivicIcon";

export type BadgeTone = "primary" | "success" | "warning" | "danger" | "admin" | "neutral";

const BADGE_PALETTE: Record<BadgeTone, { bg: string; text: string; dot: string }> = {
  primary: { bg: THEME.colors.primaryLight, text: THEME.colors.primary, dot: THEME.colors.primary },
  success: { bg: THEME.colors.successBg, text: THEME.colors.success, dot: THEME.colors.success },
  warning: { bg: THEME.colors.warningBg, text: THEME.colors.warning, dot: THEME.colors.warning },
  danger: { bg: THEME.colors.dangerBg, text: THEME.colors.danger, dot: THEME.colors.danger },
  admin: { bg: THEME.colors.adminAccentLight, text: THEME.colors.adminAccent, dot: THEME.colors.adminAccent },
  neutral: { bg: THEME.colors.surfaceMuted, text: THEME.colors.textSecondary, dot: THEME.colors.textSecondary },
};

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  showDot?: boolean;
}

export const StatusBadge = memo(function StatusBadge({
  label,
  tone = "neutral",
  showDot = false,
}: StatusBadgeProps) {
  const palette = BADGE_PALETTE[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {showDot && <View style={[styles.badgeDot, { backgroundColor: palette.dot }]} />}
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
});

export interface SettingsSectionProps {
  title?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  children: React.ReactNode;
}

export const SettingsSection = memo(function SettingsSection({
  title,
  actionLabel,
  onActionPress,
  children,
}: SettingsSectionProps) {
  return (
    <View style={styles.sectionWrapper}>
      {(title || actionLabel) && (
        <View style={styles.sectionHeader}>
          {title ? <Text style={styles.sectionTitle}>{title}</Text> : <View />}
          {actionLabel && onActionPress && (
            <TouchableOpacity
              onPress={onActionPress}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={actionLabel}
            >
              <Text style={styles.sectionAction}>{actionLabel}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      <View style={styles.groupSurface}>{children}</View>
    </View>
  );
});

export interface SettingsRowProps {
  icon: CivicIconName;
  iconColor?: string;
  iconBg?: string;
  label: string;
  value?: string;
  valueMuted?: boolean;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
  showChevron?: boolean;
  isLast?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

export const SettingsRow = memo(function SettingsRow({
  icon,
  iconColor = THEME.colors.textSecondary,
  iconBg = THEME.colors.surfaceMuted,
  label,
  value,
  valueMuted = false,
  badgeLabel,
  badgeTone = "neutral",
  showChevron = false,
  isLast = false,
  onPress,
  disabled = false,
  destructive = false,
}: SettingsRowProps) {
  const content = (
    <View style={[styles.row, !isLast && styles.rowDivider]}>
      <View style={[styles.rowIconWrap, { backgroundColor: iconBg }]}>
        <CivicIcon
          name={icon}
          size={18}
          color={destructive ? THEME.colors.danger : iconColor}
        />
      </View>

      <View style={styles.rowBody}>
        <Text
          style={[
            styles.rowLabel,
            destructive && { color: THEME.colors.danger },
            value ? styles.rowLabelSmall : null,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {value !== undefined && (
          <Text
            style={[styles.rowValue, valueMuted && styles.rowValueMuted]}
            numberOfLines={1}
          >
            {value}
          </Text>
        )}
      </View>

      <View style={styles.rowTrailing}>
        {badgeLabel && <StatusBadge label={badgeLabel} tone={badgeTone} />}
        {showChevron && (
          <CivicIcon name="chevron-right" size={16} color={THEME.colors.textTertiary} />
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.7}
        style={disabled ? styles.rowDisabled : undefined}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return content;
});

const styles = StyleSheet.create({
  sectionWrapper: {
    marginBottom: THEME.spacing.xl,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: THEME.spacing.sm,
    paddingHorizontal: THEME.spacing.xs,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
    letterSpacing: 0.2,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.colors.primary,
  },
  groupSurface: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    minHeight: 54,
    gap: THEME.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.divider,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  rowIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  rowBody: {
    flex: 1,
    justifyContent: "center",
  },
  rowLabel: {
    fontSize: 14.5,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
  },
  rowLabelSmall: {
    fontSize: 12,
    fontWeight: "400",
    color: THEME.colors.textSecondary,
    marginBottom: 1,
  },
  rowValue: {
    fontSize: 14.5,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
  },
  rowValueMuted: {
    color: THEME.colors.textSecondary,
    fontWeight: "400",
  },
  rowTrailing: {
    flexDirection: "row",
    alignItems: "center",
    gap: THEME.spacing.sm,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    gap: 5,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: "600",
  },
});
