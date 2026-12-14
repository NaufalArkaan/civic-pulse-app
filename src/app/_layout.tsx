import React, { Component, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { CivicSplashScreen } from "../components/common";
import { registerBackgroundSyncAsync } from "../services/background/backgroundSyncTask";
import { getDatabase } from "../services/database/sqliteDatabase";
import { supabaseAuthService } from "../services/supabase/supabaseAuthService";

// Tahan native splash screen OS agar transisi ke CivicSplashScreen mulus tanpa kedipan
void SplashScreen.preventAutoHideAsync().catch(() => {});

// Durasi minimum singkat agar animasi fade-in & slide-up tampil halus tanpa terasa lambat
const MIN_SPLASH_DISPLAY_MS = 950;
// Batas waktu keamanan agar koneksi lambat saat cek sesi tidak menahan pengguna di splash screen
const MAX_INIT_WAIT_MS = 4000;

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: "" };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : "Terjadi kesalahan tak terduga.",
    };
  }

  componentDidCatch(error: unknown) {
    console.error("[CivicPulse] Uncaught UI error:", error);
    void SplashScreen.hideAsync().catch(() => {});
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorFallback}>
          <Text style={styles.errorTitle}>Civic Pulse mengalami kendala</Text>
          <Text style={styles.errorBody} numberOfLines={4}>
            {this.state.errorMessage}
          </Text>
          <TouchableOpacity
            style={styles.errorRetryBtn}
            onPress={this.handleRetry}
            activeOpacity={0.8}
          >
            <Text style={styles.errorRetryText}>Muat Ulang</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  const [isAppInitialized, setIsAppInitialized] = useState(false);
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const hasHiddenNativeSplashRef = useRef(false);

  const hideNativeSplashOnce = useCallback(() => {
    if (hasHiddenNativeSplashRef.current) return;
    hasHiddenNativeSplashRef.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    let isMounted = true;

    // Fallback keamanan jika onLayout belum terpanggil pada platform tertentu
    const nativeHideFallback = setTimeout(() => {
      hideNativeSplashOnce();
    }, 250);

    async function bootstrapApp() {
      const minDisplayDelay = new Promise<void>((resolve) => {
        setTimeout(resolve, MIN_SPLASH_DISPLAY_MS);
      });

      const initializationWork = Promise.allSettled([
        getDatabase(),
        supabaseAuthService.init(),
        registerBackgroundSyncAsync(),
      ]);

      const timeoutGuard = new Promise<void>((resolve) => {
        setTimeout(resolve, MAX_INIT_WAIT_MS);
      });

      try {
        // Tunggu inisialisasi nyata (DB + Auth Session + Background Sync) dengan batas timeout
        await Promise.all([
          minDisplayDelay,
          Promise.race([initializationWork, timeoutGuard]),
        ]);
      } finally {
        if (isMounted) {
          setIsAppInitialized(true);
        }
      }
    }

    void bootstrapApp();

    return () => {
      isMounted = false;
      clearTimeout(nativeHideFallback);
    };
  }, [hideNativeSplashOnce]);

  const handleSplashFadeOutComplete = useCallback(() => {
    setIsSplashVisible(false);
  }, []);

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <View style={styles.rootContainer}>
          {isAppInitialized && (
            <Stack
              screenOptions={{
                headerShown: false,
              }}
            />
          )}

          {isSplashVisible && (
            <CivicSplashScreen
              isReady={isAppInitialized}
              onFadeOutComplete={handleSplashFadeOutComplete}
              onLayoutReady={hideNativeSplashOnce}
            />
          )}
        </View>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  errorFallback: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  errorBody: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 19,
  },
  errorRetryBtn: {
    marginTop: 8,
    backgroundColor: "#2563EB",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  errorRetryText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "700",
  },
});
