/**
 * Civic Pulse - Splash Screen
 * Component: CivicSplashScreen
 *
 * Fitur & Desain:
 * - Tampilan bersih dominan putih (#FFFFFF) dengan aksen biru muda & biru Civic Pulse.
 * - Aksen gelombang lembut pada pojok kanan atas yang menyatu dengan latar putih.
 * - Logo Civic Pulse (pin lokasi biru, simbol peringatan, gelombang sinyal, peta grid),
 *   wordmark "Civic Pulse" (navy + biru), dan tagline 2 baris di bagian tengah atas.
 * - Ilustrasi flat-vector kota, pegunungan, gunung berapi, pepohonan, sungai,
 *   smartphone peta digital 4 marker bahaya, serta gelombang biru pemisah di bagian bawah.
 * - Circular loading indicator biru berputar halus + teks "Menyiapkan Civic Pulse...".
 * - Animasi ringan di native thread (Reanimated): fade-in logo, slide-up ilustrasi,
 *   rotasi kontinu loading indicator, dan fade-out transisi saat inisialisasi selesai.
 * - Responsif terhadap berbagai resolusi Android & menghormati safe area insets.
 */

import React, { memo, useCallback, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const SPLASH_LOGO_SOURCE = require("../../../assets/images/splash-logo.png");
const SPLASH_ILLUSTRATION_SOURCE = require("../../../assets/images/splash-illustration.png");

// Rasio aspek asli aset splash-illustration.png (1080 x 806)
const ILLUSTRATION_ASPECT_RATIO = 1080 / 806;

export type CivicSplashScreenProps = {
  /** Bernilai true setelah proses inisialisasi aplikasi & sesi selesai */
  isReady: boolean;
  /** Dipanggil setelah animasi fade-out selesai agar splash dapat di-unmount */
  onFadeOutComplete: () => void;
  /** Callback opsional saat layout root siap (untuk menyembunyikan native splash OS) */
  onLayoutReady?: () => void;
};

/**
 * Circular loading ring ringan berwarna biru yang berputar kontinu di UI thread
 */
const BlueSpinner = memo(function BlueSpinner({ size = 34 }: { size?: number }) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, {
        duration: 1050,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.System,
      }),
      -1,
      false
    );
  }, [rotation]);

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const borderWidth = Math.max(3, Math.round(size * 0.105));

  return (
    <View
      style={[
        styles.spinnerWrapper,
        { width: size, height: size },
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel="Memuat aplikasi Civic Pulse"
    >
      {/* Ring dasar biru muda lembut */}
      <View
        style={[
          styles.spinnerTrack,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth,
          },
        ]}
      />
      {/* Busur aktif biru Civic Pulse yang berputar */}
      <Animated.View
        style={[
          styles.spinnerArc,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth,
          },
          spinnerStyle,
        ]}
      />
    </View>
  );
});

export const CivicSplashScreen = memo(function CivicSplashScreen({
  isReady,
  onFadeOutComplete,
  onLayoutReady,
}: CivicSplashScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  // Shared values untuk animasi ringan
  const containerOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.96);
  const illustrationOpacity = useSharedValue(0);
  const illustrationTranslateY = useSharedValue(22);
  const footerOpacity = useSharedValue(0);

  // Animasi masuk saat splash pertama kali tampil
  useEffect(() => {
    logoOpacity.value = withTiming(1, {
      duration: 460,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
    logoScale.value = withTiming(1, {
      duration: 480,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });

    illustrationOpacity.value = withDelay(
      80,
      withTiming(1, {
        duration: 540,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      })
    );
    illustrationTranslateY.value = withDelay(
      80,
      withTiming(0, {
        duration: 560,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      })
    );

    footerOpacity.value = withDelay(
      140,
      withTiming(1, {
        duration: 420,
        easing: Easing.out(Easing.quad),
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [
    footerOpacity,
    illustrationOpacity,
    illustrationTranslateY,
    logoOpacity,
    logoScale,
  ]);

  // Guard agar callback onFadeOutComplete pasti terpanggil tepat satu kali
  const hasCompletedFadeOutRef = useRef(false);
  const completeFadeOutOnce = useCallback(() => {
    if (hasCompletedFadeOutRef.current) return;
    hasCompletedFadeOutRef.current = true;
    onFadeOutComplete();
  }, [onFadeOutComplete]);

  // Transisi fade-out halus menuju halaman utama setelah inisialisasi selesai
  // Menggunakan timer JS setelah durasi withTiming selesai agar aman dari
  // bentrok worklet runOnJS pada Reanimated 4 + React Compiler di build release.
  useEffect(() => {
    if (!isReady) return;

    const completeTimer = setTimeout(() => {
      completeFadeOutOnce();
    }, 400);

    containerOpacity.value = withTiming(0, {
      duration: 380,
      easing: Easing.out(Easing.quad),
      reduceMotion: ReduceMotion.System,
    });

    return () => {
      clearTimeout(completeTimer);
    };
  }, [completeFadeOutOnce, containerOpacity, isReady]);

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const illustrationAnimatedStyle = useAnimatedStyle(() => ({
    opacity: illustrationOpacity.value,
    transform: [{ translateY: illustrationTranslateY.value }],
  }));

  const footerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  // Perhitungan dimensi responsif agar seimbang di semua ukuran layar Android
  const usableHeight = Math.max(480, height - insets.top - insets.bottom);
  const isCompactHeight = usableHeight < 660;
  const isLandscape = width > height;

  const logoSize = Math.round(
    Math.min(
      154,
      Math.max(96, Math.min(width * 0.36, usableHeight * (isCompactHeight ? 0.165 : 0.185)))
    )
  );

  const brandFontSize = Math.round(
    Math.min(38, Math.max(28, width * 0.092))
  );

  const taglineFontSize = Math.round(
    Math.min(15, Math.max(12.5, width * 0.0365))
  );

  // Ilustrasi memenuhi lebar layar secara penuh di portrait, tanpa memicu overflow di layar pendek
  const maxIllustrationHeight = usableHeight * (isLandscape ? 0.36 : isCompactHeight ? 0.39 : 0.42);
  const naturalHeightAtFullWidth = width / ILLUSTRATION_ASPECT_RATIO;
  const illustrationHeight = Math.min(naturalHeightAtFullWidth, maxIllustrationHeight);
  const illustrationWidth =
    naturalHeightAtFullWidth <= maxIllustrationHeight
      ? width
      : Math.min(width, illustrationHeight * ILLUSTRATION_ASPECT_RATIO);

  return (
    <Animated.View
      style={[
        styles.overlayRoot,
        {
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 16),
        },
        containerAnimatedStyle,
      ]}
      onLayout={onLayoutReady}
      pointerEvents={isReady ? "none" : "auto"}
    >
      <StatusBar style="dark" />

      {/* Aksen gelombang biru muda lembut di pojok kanan atas (sesuai referensi) */}
      <View style={styles.topRightDecorContainer} pointerEvents="none">
        <View style={styles.topWaveOuter} />
        <View style={styles.topWaveInner} />
      </View>

      {/* Bagian Atas-Tengah: Logo, Brand Name, dan Tagline */}
      <Animated.View
        style={[
          styles.brandSection,
          {
            paddingTop: isCompactHeight ? 18 : Math.min(48, usableHeight * 0.055),
          },
          logoAnimatedStyle,
        ]}
      >
        <Image
          source={SPLASH_LOGO_SOURCE}
          style={{
            width: logoSize,
            height: logoSize,
          }}
          contentFit="contain"
          priority="high"
          cachePolicy="memory"
          accessibilityLabel="Logo Civic Pulse"
        />

        <Text
          style={[
            styles.brandTitle,
            {
              fontSize: brandFontSize,
              lineHeight: Math.round(brandFontSize * 1.18),
              marginTop: isCompactHeight ? 6 : 10,
            },
          ]}
          maxFontSizeMultiplier={1.15}
        >
          <Text style={styles.brandCivic}>Civic </Text>
          <Text style={styles.brandPulse}>Pulse</Text>
        </Text>

        <Text
          style={[
            styles.tagline,
            {
              fontSize: taglineFontSize,
              lineHeight: Math.round(taglineFontSize * 1.42),
              marginTop: isCompactHeight ? 6 : 10,
            },
          ]}
          numberOfLines={2}
          maxFontSizeMultiplier={1.15}
        >
          {"Pelaporan Cepat, Tanggap Bersama\nuntuk Lingkungan yang Lebih Aman"}
        </Text>
      </Animated.View>

      {/* Bagian Bawah: Ilustrasi Landscape Kota, Gunung, Peta Digital & Gelombang Biru */}
      <View style={styles.bottomSection}>
        <Animated.View
          style={[
            styles.illustrationWrapper,
            illustrationAnimatedStyle,
          ]}
        >
          <Image
            source={SPLASH_ILLUSTRATION_SOURCE}
            style={{
              width: illustrationWidth,
              height: illustrationHeight,
            }}
            contentFit="contain"
            priority="high"
            cachePolicy="memory"
            accessibilityLabel="Ilustrasi lingkungan kota, pegunungan, dan peta digital pelaporan bencana Civic Pulse"
          />
        </Animated.View>

        {/* Area Loading Indicator di bagian paling bawah */}
        <Animated.View
          style={[
            styles.loadingSection,
            {
              paddingTop: isCompactHeight ? 8 : 14,
              paddingBottom: isCompactHeight ? 10 : 18,
            },
            footerAnimatedStyle,
          ]}
        >
          <BlueSpinner size={isCompactHeight ? 30 : 34} />
          <Text
            style={[
              styles.loadingText,
              { marginTop: isCompactHeight ? 8 : 12 },
            ]}
            maxFontSizeMultiplier={1.15}
          >
            Menyiapkan Civic Pulse...
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  overlayRoot: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    backgroundColor: "#FFFFFF",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  topRightDecorContainer: {
    position: "absolute",
    top: -54,
    right: -68,
    width: 260,
    height: 190,
    overflow: "visible",
  },
  topWaveOuter: {
    position: "absolute",
    top: 16,
    right: -12,
    width: 250,
    height: 126,
    borderRadius: 90,
    backgroundColor: "#EEF6FF",
    transform: [{ rotate: "16deg" }],
  },
  topWaveInner: {
    position: "absolute",
    top: -8,
    right: -16,
    width: 218,
    height: 108,
    borderRadius: 80,
    backgroundColor: "#D6EBFF",
    opacity: 0.72,
    transform: [{ rotate: "14deg" }],
  },
  brandSection: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    zIndex: 2,
  },
  brandTitle: {
    fontFamily: Platform.select({
      ios: "System",
      android: "sans-serif",
      default: "Inter, system-ui, sans-serif",
    }),
    fontWeight: "800",
    letterSpacing: -0.7,
    textAlign: "center",
  },
  brandCivic: {
    color: "#0C2340",
    fontWeight: "800",
  },
  brandPulse: {
    color: "#1570EF",
    fontWeight: "800",
  },
  tagline: {
    fontFamily: Platform.select({
      ios: "System",
      android: "sans-serif-medium",
      default: "Inter, system-ui, sans-serif",
    }),
    fontWeight: "500",
    color: "#3B526B",
    textAlign: "center",
    maxWidth: 320,
    letterSpacing: -0.1,
  },
  bottomSection: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  illustrationWrapper: {
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  loadingSection: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },
  spinnerWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  spinnerTrack: {
    position: "absolute",
    borderColor: "#CBE3FA",
  },
  spinnerArc: {
    borderColor: "transparent",
    borderTopColor: "#1570EF",
    borderLeftColor: "#0B5ED7",
  },
  loadingText: {
    fontFamily: Platform.select({
      ios: "System",
      android: "sans-serif-medium",
      default: "Inter, system-ui, sans-serif",
    }),
    fontSize: 13.5,
    fontWeight: "500",
    color: "#4A607A",
    textAlign: "center",
    letterSpacing: 0.1,
  },
});
