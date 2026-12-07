/**
 * Civic Pulse - Modul Dokumen
 * Component: VaultFileItem (Modern Minimalist File Manager Row + Overflow Menu)
 */

import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { THEME } from "../../constants/theme";
import { VaultFileItemProps } from "../../types/components";
import { CivicIcon, CivicImage } from "../common";

export const VaultFileItem = memo(
  function VaultFileItem({ item, onOpen, onOpenMenu, isLast = false }: VaultFileItemProps) {
    const formattedSize = item.sizeBytes
      ? item.sizeBytes < 1024 * 1024
        ? `${(item.sizeBytes / 1024).toFixed(1)} KB`
        : `${(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : "-";

    const formattedDate = new Date(item.createdAt).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const isPhoto = item.category === "photo";
    const a11yLabel = `${item.displayName}, ${formattedSize}, ${formattedDate}`;

    return (
      <View style={[styles.row, !isLast && styles.rowDivider]}>
        <TouchableOpacity
          style={styles.mainTouchable}
          onPress={() => onOpen(item)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
        >
          <View
            style={[
              styles.iconContainer,
              isPhoto ? styles.iconContainerPhoto : styles.iconContainerDoc,
            ]}
          >
            {isPhoto && !item.isMissing ? (
              <CivicImage
                uri={item.localUri}
                fallbackUri={null}
                compact
                style={styles.thumbnail}
                accessibilityLabel={`Pratinjau ${item.displayName}`}
              />
            ) : (
              <CivicIcon
                name={isPhoto ? "image" : "file"}
                size={20}
                color={isPhoto ? THEME.colors.primary : THEME.colors.adminAccent}
              />
            )}
          </View>

          <View style={styles.textCol}>
            <Text style={styles.fileName} numberOfLines={1}>
              {item.displayName}
            </Text>
            <Text style={styles.metaText} numberOfLines={1}>
              {formattedSize} • {formattedDate}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.overflowBtn}
          onPress={() => onOpenMenu(item)}
          activeOpacity={0.65}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`Opsi lainnya untuk ${item.displayName}`}
        >
          <CivicIcon name="more-vertical" size={18} color={THEME.colors.textSecondary} />
        </TouchableOpacity>
      </View>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.item.id === nextProps.item.id &&
      prevProps.item.displayName === nextProps.item.displayName &&
      prevProps.item.sizeBytes === nextProps.item.sizeBytes &&
      prevProps.item.isMissing === nextProps.item.isMissing &&
      prevProps.isLast === nextProps.isLast &&
      prevProps.onOpen === nextProps.onOpen &&
      prevProps.onOpenMenu === nextProps.onOpenMenu
    );
  }
);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: THEME.spacing.md,
    paddingLeft: THEME.spacing.lg,
    paddingRight: THEME.spacing.sm,
    minHeight: 64,
    backgroundColor: THEME.colors.surface,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.divider,
  },
  mainTouchable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: THEME.spacing.md,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flexShrink: 0,
  },
  iconContainerPhoto: {
    backgroundColor: THEME.colors.primaryLight,
  },
  iconContainerDoc: {
    backgroundColor: THEME.colors.adminAccentLight,
  },
  thumbnail: {
    width: "100%",
    height: "100%",
  },
  textCol: {
    flex: 1,
    justifyContent: "center",
  },
  fileName: {
    fontSize: 14.5,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
    marginBottom: 2,
  },
  metaText: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  overflowBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
