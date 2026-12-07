import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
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
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
});
