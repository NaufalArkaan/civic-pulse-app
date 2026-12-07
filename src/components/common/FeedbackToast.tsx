/**
 * Civic Pulse - Pertemuan 12
 * Component: FeedbackToast
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Micro-Interaction & Notification Safeguards:
 * - Slide-in and fade-in animation using Reanimated `withSpring` & `withTiming`.
 * - Auto-dismiss after 2500ms with callback.
 * - Accessible: `accessibilityLiveRegion="polite"` and `accessibilityRole="alert"`.
 * - Floating banner with distinct visual feedback (success/error/info) without blocking navigation.
 */

import React, { memo, useEffect } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  ReduceMotion,
} from "react-native-reanimated";
import { THEME } from "../../constants/theme";

export type FeedbackToastProps = {
  message: string | null;
  type?: "success" | "error" | "info";
  onDismiss?: () => void;
  durationMs?: number;
};

export const FeedbackToast = memo(function FeedbackToast({
  message,
  type = "success",
  onDismiss,
  durationMs = 3500,
}: FeedbackToastProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-14);

  useEffect(() => {
    let dismissTimer: ReturnType<typeof setTimeout> | null = null;

    if (message) {
      opacity.value = withTiming(1, { duration: 200, reduceMotion: ReduceMotion.System });
      translateY.value = withSpring(0, {
        damping: 16,
        stiffness: 220,
        reduceMotion: ReduceMotion.System,
      });

      const timer = setTimeout(() => {
        opacity.value = withTiming(0, { duration: 220, reduceMotion: ReduceMotion.System });
        translateY.value = withTiming(-14, { duration: 220, reduceMotion: ReduceMotion.System });
        dismissTimer = setTimeout(() => {
          onDismiss?.();
        }, 230);
      }, durationMs);

      return () => {
        clearTimeout(timer);
        if (dismissTimer) {
          clearTimeout(dismissTimer);
        }
      };
    } else {
      opacity.value = 0;
      translateY.value = -14;
    }
  }, [message, durationMs, onDismiss, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!message) return null;

  const isSuccess = type === "success";
  const isError = type === "error";

  const dotColor = isSuccess ? THEME.colors.success : isError ? THEME.colors.danger : THEME.colors.info;
  const bg = isSuccess ? THEME.colors.successBg : isError ? THEME.colors.dangerBg : THEME.colors.infoBg;
  const textColor = isSuccess ? "#065F46" : isError ? "#991B1B" : "#1E40AF";
  const borderColor = isSuccess ? "#A7F3D0" : isError ? "#FECACA" : "#BFDBFE";

  return (
    <Animated.View
      style={[styles.toastContainer, { backgroundColor: bg, borderColor }, animatedStyle]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`Pemberitahuan: ${message}`}
    >
      <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
      <Text style={[styles.toastText, { color: textColor }]} numberOfLines={3}>
        {message}
      </Text>
      {onDismiss && (
        <TouchableOpacity
          onPress={onDismiss}
          style={styles.closeBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Tutup pemberitahuan"
        >
          <Text style={[styles.closeText, { color: textColor }]}>✕</Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  toastContainer: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  toastText: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    flex: 1,
  },
  closeBtn: {
    paddingLeft: 4,
    paddingVertical: 2,
  },
  closeText: {
    fontSize: 13,
    fontWeight: "700",
    opacity: 0.75,
  },
});
