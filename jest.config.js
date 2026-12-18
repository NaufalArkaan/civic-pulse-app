/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testMatch: ["<rootDir>/__tests__/**/*.test.[jt]s?(x)"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@/assets/(.*)$": "<rootDir>/assets/$1",
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|react-native-maps|react-native-reanimated|react-native-worklets|react-native-gesture-handler|zustand)",
  ],
  testPathIgnorePatterns: ["/node_modules/", "/example/", "/.expo/"],
  collectCoverageFrom: [
    "src/utils/**/*.{ts,tsx}",
    "src/stores/**/*.{ts,tsx}",
    "!src/**/index.ts",
  ],
  clearMocks: true,
  testTimeout: 15000,
};
