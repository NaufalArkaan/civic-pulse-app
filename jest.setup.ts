/**
 * Civic Pulse - Pertemuan 14
 * Jest Test Setup: Minimal Native & External Boundary Mocks
 *
 * Prinsip:
 * - Mock seminimal mungkin hanya pada boundary native/OS yang tidak tersedia di Node.
 * - Tidak pernah me-mock Subject Under Test (utilities atau Zustand stores).
 * - Blokir panggilan jaringan/Supabase live secara default agar seluruh test deterministik.
 */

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
