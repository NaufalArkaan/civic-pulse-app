/**
 * Civic Pulse - Pertemuan 14
 * Jest Test Setup: Minimal Native & External Boundary Mocks
 *
 * Prinsip:
 * - Mock seminimal mungkin hanya pada boundary native/OS yang tidak tersedia di Node.
 * - Tidak pernah me-mock Subject Under Test (utilities, Zustand stores, atau komponen UI utama).
 * - Blokir panggilan jaringan/Supabase live secara default agar seluruh test deterministik.
 */

import * as mockReact from "react";
import * as mockRN from "react-native";

// 1. Minimal native boundary mocks untuk modul Expo / React Native
jest.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///mock-sandbox/documents/",
  cacheDirectory: "file:///mock-sandbox/cache/",
  getInfoAsync: jest.fn(async () => ({ exists: false, isDirectory: false, size: 0 })),
  makeDirectoryAsync: jest.fn(async () => undefined),
  copyAsync: jest.fn(async () => undefined),
  readAsStringAsync: jest.fn(async () => ""),
  writeAsStringAsync: jest.fn(async () => undefined),
  deleteAsync: jest.fn(async () => undefined),
  EncodingType: { UTF8: "utf8", Base64: "base64" },
}));

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => false),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    __resetMockStore: () => store.clear(),
  };
});

jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
    type: "wifi",
  })),
}));

jest.mock("expo-status-bar", () => ({
  StatusBar: () => null,
}));

jest.mock("expo-image", () => ({
  Image: function MockExpoImage(props: Record<string, unknown>) {
    return mockReact.createElement(mockRN.View, props);
  },
}));

jest.mock("react-native-webview", () => ({
  WebView: mockReact.forwardRef<
    mockReact.ComponentRef<typeof mockRN.View>,
    Record<string, unknown>
  >(function MockWebView(props, ref) {
    return mockReact.createElement(mockRN.View, { ...props, ref });
  }),
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { extra: { hasGoogleMapsApiKey: false } },
    executionEnvironment: "storeClient",
  },
  ExecutionEnvironment: {
    Bare: "bare",
    Standalone: "standalone",
    StoreClient: "storeClient",
  },
}));

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, High: 4, Low: 2 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  getLastKnownPositionAsync: jest.fn(async () => null),
  getCurrentPositionAsync: jest.fn(async () => ({
    coords: { latitude: -7.9826, longitude: 112.6308, accuracy: 12 },
  })),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
}));

jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: jest.fn(async () => ({
    execAsync: jest.fn(async () => undefined),
    runAsync: jest.fn(async () => ({ changes: 0, lastInsertRowId: 0 })),
    getAllAsync: jest.fn(async () => []),
    getFirstAsync: jest.fn(async () => null),
  })),
}));

jest.mock("react-native-safe-area-context", () => {
  const zeroInsets = { top: 0, bottom: 0, left: 0, right: 0 };
  const initialMetrics = {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: zeroInsets,
  };
  return {
    SafeAreaProvider: function MockSafeAreaProvider({
      children,
    }: {
      children: mockReact.ReactNode;
    }) {
      return mockReact.createElement(mockRN.View, null, children);
    },
    SafeAreaView: function MockSafeAreaView({
      children,
      ...props
    }: {
      children: mockReact.ReactNode;
    }) {
      return mockReact.createElement(mockRN.View, props, children);
    },
    useSafeAreaInsets: () => zeroInsets,
    useSafeAreaFrame: () => initialMetrics.frame,
    initialWindowMetrics: initialMetrics,
  };
});

jest.mock("react-native-reanimated", () => {
  const AnimatedView = mockReact.forwardRef<
    mockReact.ComponentRef<typeof mockRN.View>,
    Record<string, unknown>
  >(function AnimatedView(props, ref) {
    return mockReact.createElement(mockRN.View, { ...props, ref });
  });
  const AnimatedText = mockReact.forwardRef<
    mockReact.ComponentRef<typeof mockRN.Text>,
    Record<string, unknown>
  >(function AnimatedText(props, ref) {
    return mockReact.createElement(mockRN.Text, { ...props, ref });
  });
  const AnimatedScrollView = mockReact.forwardRef<
    mockReact.ComponentRef<typeof mockRN.ScrollView>,
    Record<string, unknown>
  >(function AnimatedScrollView(props, ref) {
    return mockReact.createElement(mockRN.ScrollView, { ...props, ref });
  });
  const AnimatedImage = mockReact.forwardRef<
    mockReact.ComponentRef<typeof mockRN.Image>,
    Record<string, unknown>
  >(function AnimatedImage(props, ref) {
    return mockReact.createElement(mockRN.Image, { ...props, ref });
  });
  return {
    __esModule: true,
    default: {
      View: AnimatedView,
      Text: AnimatedText,
      ScrollView: AnimatedScrollView,
      Image: AnimatedImage,
      createAnimatedComponent: (comp: unknown) => comp,
    },
    View: AnimatedView,
    Text: AnimatedText,
    ScrollView: AnimatedScrollView,
    Image: AnimatedImage,
    useSharedValue: (initial: unknown) => ({ value: initial }),
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    withTiming: (toValue: unknown) => toValue,
    withSpring: (toValue: unknown) => toValue,
    withRepeat: (anim: unknown) => anim,
    withSequence: (...anims: unknown[]) => anims[0],
    Easing: {
      inOut: (fn: unknown) => fn,
      ease: (t: number) => t,
      linear: (t: number) => t,
    },
    ReduceMotion: { System: "system", Always: "always", Never: "never" },
  };
});

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => false),
  }),
  usePathname: () => "/reports",
  useLocalSearchParams: () => ({}),
  Link: ({ children }: { children: unknown }) => children,
}));

// 2. Proteksi jaringan deterministik: tolak fetch live tak terduga di unit test
const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = jest.fn(() =>
    Promise.reject(
      new Error(
        "Live network fetch is blocked in unit tests. Mock globalThis.fetch explicitly at the test boundary."
      )
    )
  ) as unknown as typeof fetch;
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});
