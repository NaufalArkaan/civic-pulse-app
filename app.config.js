/**
 * Civic Pulse — Dynamic Expo Configuration
 *
 * Mewarisi seluruh konfigurasi dasar dari `app.json` (termasuk `extra.eas.projectId`
 * yang dikelola otomatis oleh `eas init`) sambil menyuntikkan konfigurasi native
 * sensitif (seperti Google Maps API Key untuk Android standalone APK) secara aman
 * dari environment variable / EAS Environment tanpa hardcoding di repository.
 */

module.exports = ({ config }) => {
  const googleMapsApiKey = (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ""
  ).trim();

  const existingPlugins = Array.isArray(config.plugins) ? [...config.plugins] : [];
  const hasMapsPlugin = existingPlugins.some((plugin) =>
    Array.isArray(plugin) ? plugin[0] === "react-native-maps" : plugin === "react-native-maps"
  );
  const hasBuildPropertiesPlugin = existingPlugins.some((plugin) =>
    Array.isArray(plugin)
      ? plugin[0] === "expo-build-properties"
      : plugin === "expo-build-properties"
  );

  if (googleMapsApiKey && !hasMapsPlugin) {
    existingPlugins.push([
      "react-native-maps",
      {
        androidGoogleMapsApiKey: googleMapsApiKey,
      },
    ]);
  }

  if (!hasBuildPropertiesPlugin) {
    existingPlugins.push([
      "expo-build-properties",
      {
        android: {
          // Nonaktifkan R8 minification pada build release/preview agar mencegah
          // startup crash akibat penghapusan constructor refleksi di Expo SDK 58 / AGP 9
          // (seperti androidx.work.impl.WorkDatabase_Impl pada expo-background-task).
          enableMinifyInReleaseBuilds: false,
          enableShrinkResourcesInReleaseBuilds: false,
          extraProguardRules: [
            "# Keep Room & WorkManager reflective constructors for Expo SDK 58 / AGP 9",
            "-keep public class * extends androidx.room.RoomDatabase { public <init>(); }",
            "-keep public class androidx.work.impl.WorkDatabase_Impl { public <init>(); }",
            "-keep public class * extends androidx.work.InputMerger { public <init>(); }",
          ].join("\n"),
        },
      },
    ]);
  }

  return {
    ...config,
    extra: {
      ...(config.extra || {}),
      hasGoogleMapsApiKey: Boolean(googleMapsApiKey),
    },
    android: {
      ...config.android,
      ...(googleMapsApiKey
        ? {
            config: {
              ...(config.android?.config || {}),
              googleMaps: {
                ...(config.android?.config?.googleMaps || {}),
                apiKey: googleMapsApiKey,
              },
            },
          }
        : {}),
    },
    plugins: existingPlugins,
  };
};
