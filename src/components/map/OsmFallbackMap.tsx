/**
 * Civic Pulse - Standalone Interactive OpenStreetMap Fallback (Leaflet + WebView)
 * Component: OsmFallbackMap
 *
 * Digunakan otomatis pada Android Standalone APK ketika `GOOGLE_MAPS_API_KEY` belum
 * disuntikkan ke AndroidManifest.xml, sehingga mencegah native crash
 * `java.lang.RuntimeException: API key not found` dari Google Maps SDK (`com.google.android.gms.maps.MapView`).
 *
 * Mempertahankan seluruh fitur peta Civic Pulse:
 * - Tile jalan & fasilitas umum OpenStreetMap (zoom, pan, responsif).
 * - Marker laporan sesuai warna kategori & titik urgensi + halo seleksi.
 * - Lingkaran radius zona bahaya geofencing (fill lembut) + label ringkas.
 * - Marker lokasi GPS pengguna + lingkaran akurasi.
 * - Kompatibilitas imperatif `mapRef.current.animateToRegion(...)` untuk Lokasi Saya,
 *   Pusatkan Laporan, dan "Lihat di Peta" dari Panel Admin.
 */

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import { WebView, WebViewMessageEvent, WebViewProps } from "react-native-webview";
import { Coordinate, MapRegion } from "../../types/location";
import { CivicReport, CivicReportCategory } from "../../types/report";
import { DisasterHazardZone } from "../../types/geofence";
import { THEME } from "../../constants/theme";

const SafeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView | null> }
>;

interface OsmFallbackMapProps {
  region: MapRegion;
  userLocation: Coordinate | null;
  accuracy?: number | null;
  reports: CivicReport[];
  selectedReportId: string | null;
  onSelectReport: (report: CivicReport) => void;
  onMapPress?: () => void;
  mapRef: React.RefObject<any>;
  hazardZones?: DisasterHazardZone[];
  isGeofenceVisible?: boolean;
  onSelectHazardZone?: (zone: DisasterHazardZone) => void;
}

const CATEGORY_COLORS: Record<CivicReportCategory, string> = {
  "road-damage": "#EA580C",
  flood: "#0284C7",
  landslide: "#B45309",
  "street-light": "#CA8A04",
};

const SEVERITY_COLORS: Record<string, string> = {
  high: "#DC2626",
  medium: "#F59E0B",
  low: "#10B981",
};

function deltaToZoom(latitudeDelta?: number): number {
  const delta = latitudeDelta && latitudeDelta > 0 ? latitudeDelta : 0.03;
  const zoom = Math.round(Math.log2(360 / delta));
  return Math.max(5, Math.min(18, zoom));
}

function buildLeafletHtml(initialLat: number, initialLng: number, initialZoom: number): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #EEF2F6;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(255,255,255,0.75) !important;
      padding: 1px 5px !important;
      margin-bottom: 72px !important;
      border-radius: 6px;
    }
    .cp-report-pin {
      position: relative;
      width: 34px;
      height: 40px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
    }
    .cp-report-halo {
      position: absolute;
      top: -5px;
      left: -5px;
      width: 44px;
      height: 44px;
      border-radius: 22px;
      border: 2px solid;
      opacity: 0.35;
      pointer-events: none;
    }
    .cp-report-circle {
      width: 30px;
      height: 30px;
      border-radius: 15px;
      background: #FFFFFF;
      border: 2.5px solid;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.22);
      transition: transform 0.15s ease;
    }
    .cp-report-circle.selected {
      transform: scale(1.16);
      border-width: 3px;
    }
    .cp-report-inner {
      width: 20px;
      height: 20px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 800;
    }
    .cp-report-needle {
      width: 0;
      height: 0;
      border-left: 5px solid transparent;
      border-right: 5px solid transparent;
      border-top: 6px solid;
      margin-top: -1px;
    }
    .cp-severity-dot {
      position: absolute;
      top: 0;
      right: 1px;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      border: 1.5px solid #FFFFFF;
    }
    .cp-zone-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(255, 255, 255, 0.94);
      border: 1px solid rgba(15, 23, 42, 0.16);
      border-radius: 12px;
      padding: 3px 8px;
      font-size: 10.5px;
      font-weight: 600;
      color: #0F172A;
      white-space: nowrap;
      max-width: 148px;
      overflow: hidden;
      text-overflow: ellipsis;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.14);
    }
    .cp-zone-dot {
      width: 6px;
      height: 6px;
      border-radius: 3px;
      flex-shrink: 0;
    }
    .cp-user-dot {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #2563EB;
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.22);
    }
    #offline-banner {
      display: none;
      position: absolute;
      inset: 0;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      padding: 24px;
      text-align: center;
      color: #475569;
      font-size: 13px;
      background: #F1F5F9;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="offline-banner">
    <div style="font-weight:700;color:#0F172A;margin-bottom:6px;">Peta Menunggu Koneksi Internet</div>
    <div>Hubungkan perangkat ke internet untuk memuat peta jalan OpenStreetMap. Fitur Laporan, Dokumen, dan Profil tetap dapat digunakan.</div>
  </div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      function post(payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }

      if (typeof L === "undefined") {
        document.getElementById("offline-banner").style.display = "flex";
        post({ type: "MAP_READY" });
        return;
      }

      var map = L.map("map", {
        center: [${initialLat}, ${initialLng}],
        zoom: ${initialZoom},
        zoomControl: false,
        attributionControl: true
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(map);

      var zonesLayer = L.layerGroup().addTo(map);
      var reportsLayer = L.layerGroup().addTo(map);
      var userLayer = L.layerGroup().addTo(map);

      map.on("click", function () {
        post({ type: "MAP_PRESS" });
      });

      var categoryCodes = {
        "road-damage": "J",
        "flood": "B",
        "landslide": "L",
        "street-light": "P"
      };

      window.__cpUpdateState = function (state) {
        if (!state) return;

        // 1. User GPS location
        userLayer.clearLayers();
        if (state.userLocation && typeof state.userLocation.latitude === "number") {
          var uLat = state.userLocation.latitude;
          var uLng = state.userLocation.longitude;
          if (state.accuracy && state.accuracy > 0) {
            L.circle([uLat, uLng], {
              radius: Math.min(state.accuracy, 200),
              color: "#2563EB",
              weight: 1,
              fillColor: "#2563EB",
              fillOpacity: 0.12,
              interactive: false
            }).addTo(userLayer);
          }
          var userIcon = L.divIcon({
            className: "",
            html: '<div class="cp-user-dot"></div>',
            iconSize: [18, 18],
            iconAnchor: [9, 9]
          });
          L.marker([uLat, uLng], { icon: userIcon, zIndexOffset: 500, interactive: false }).addTo(userLayer);
        }

        // 2. Geofence Hazard Zones
        zonesLayer.clearLayers();
        if (state.isGeofenceVisible && Array.isArray(state.hazardZones)) {
          state.hazardZones.forEach(function (z) {
            if (!z || !z.center) return;
            var circle = L.circle([z.center.latitude, z.center.longitude], {
              radius: z.radiusMeters || 150,
              color: z.strokeColor || "#DC2626",
              weight: 1.5,
              fillColor: z.strokeColor || "#DC2626",
              fillOpacity: 0.13
            }).addTo(zonesLayer);
            circle.on("click", function (ev) {
              L.DomEvent.stopPropagation(ev);
              post({ type: "SELECT_ZONE", zoneId: z.id });
            });

            var safeName = String(z.name || "")
              .replace(/Zona (Rawan|Bahaya|Waspada)\\s*:?\\s*/i, "")
              .replace(/[<>&"]/g, "");
            var pillIcon = L.divIcon({
              className: "",
              html: '<div class="cp-zone-pill" style="border-color:' + (z.strokeColor || "#DC2626") + '66"><span class="cp-zone-dot" style="background:' + (z.strokeColor || "#DC2626") + '"></span><span>' + safeName + '</span></div>',
              iconSize: null,
              iconAnchor: [55, 28]
            });
            var labelMarker = L.marker([z.center.latitude, z.center.longitude], {
              icon: pillIcon,
              zIndexOffset: 100
            }).addTo(zonesLayer);
            labelMarker.on("click", function (ev) {
              L.DomEvent.stopPropagation(ev);
              post({ type: "SELECT_ZONE", zoneId: z.id });
            });
          });
        }

        // 3. Report Markers
        reportsLayer.clearLayers();
        if (Array.isArray(state.reports)) {
          state.reports.forEach(function (r) {
            if (!r || !r.coordinate) return;
            var isSelected = state.selectedReportId === r.id;
            var color = r.color || "#2563EB";
            var sevColor = r.severityColor || "#F59E0B";
            var code = categoryCodes[r.category] || "!";
            var html =
              '<div class="cp-report-pin">' +
                (isSelected ? '<div class="cp-report-halo" style="border-color:' + color + ';background:' + color + '"></div>' : '') +
                '<div class="cp-report-circle ' + (isSelected ? 'selected' : '') + '" style="border-color:' + color + '">' +
                  '<div class="cp-report-inner" style="background:' + color + '">' + code + '</div>' +
                '</div>' +
                '<div class="cp-report-needle" style="border-top-color:' + (isSelected ? '#0F172A' : color) + '"></div>' +
                '<div class="cp-severity-dot" style="background:' + sevColor + '"></div>' +
              '</div>';

            var markerIcon = L.divIcon({
              className: "",
              html: html,
              iconSize: [34, 40],
              iconAnchor: [17, 38]
            });
            var m = L.marker([r.coordinate.latitude, r.coordinate.longitude], {
              icon: markerIcon,
              zIndexOffset: isSelected ? 1000 : 300
            }).addTo(reportsLayer);
            m.on("click", function (ev) {
              L.DomEvent.stopPropagation(ev);
              post({ type: "SELECT_REPORT", reportId: r.id });
            });
          });
        }
      };

      window.__cpAnimateToRegion = function (lat, lng, zoom) {
        map.flyTo([lat, lng], zoom || 15, { duration: 0.45 });
      };

      post({ type: "MAP_READY" });
    })();
  </script>
</body>
</html>`;
}

export const OsmFallbackMap = memo(function OsmFallbackMap({
  region,
  userLocation,
  accuracy,
  reports,
  selectedReportId,
  onSelectReport,
  onMapPress,
  mapRef,
  hazardZones = [],
  isGeofenceVisible = true,
  onSelectHazardZone,
}: OsmFallbackMapProps) {
  const webViewRef = useRef<WebView>(null);
  const [isReady, setIsReady] = useState(false);

  const initialHtml = useMemo(
    () => buildLeafletHtml(region.latitude, region.longitude, deltaToZoom(region.latitudeDelta)),
    // Hanya bentuk HTML awal satu kali agar WebView tidak reload saat props berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Ekspos API imperatif `animateToRegion` yang kompatibel dengan `MapView` react-native-maps
  useEffect(() => {
    if (!mapRef) return;
    mapRef.current = {
      animateToRegion: (targetRegion: MapRegion) => {
        if (!targetRegion) return;
        const zoom = deltaToZoom(targetRegion.latitudeDelta);
        webViewRef.current?.injectJavaScript(
          `window.__cpAnimateToRegion && window.__cpAnimateToRegion(${Number(targetRegion.latitude)}, ${Number(targetRegion.longitude)}, ${zoom}); true;`
        );
      },
    };
    return () => {
      if (mapRef) {
        mapRef.current = null;
      }
    };
  }, [mapRef]);

  // Sinkronkan state laporan, zona bahaya, dan lokasi GPS ke layer Leaflet secara reaktif
  useEffect(() => {
    if (!isReady) return;
    const payload = {
      userLocation,
      accuracy: accuracy ?? null,
      selectedReportId,
      isGeofenceVisible,
      hazardZones: hazardZones.map((z) => ({
        id: z.id,
        name: z.name,
        center: z.center,
        radiusMeters: z.radiusMeters,
        strokeColor: z.strokeColor,
      })),
      reports: reports.map((r) => ({
        id: r.id,
        category: r.category,
        coordinate: r.coordinate,
        color: CATEGORY_COLORS[r.category] || "#2563EB",
        severityColor: SEVERITY_COLORS[r.severity] || "#F59E0B",
      })),
    };
    const serialized = JSON.stringify(payload).replace(/<\/script>/gi, "<\\/script>");
    webViewRef.current?.injectJavaScript(
      `window.__cpUpdateState && window.__cpUpdateState(${serialized}); true;`
    );
  }, [isReady, userLocation, accuracy, reports, selectedReportId, hazardZones, isGeofenceVisible]);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === "MAP_READY") {
          setIsReady(true);
        } else if (msg.type === "MAP_PRESS") {
          onMapPress?.();
        } else if (msg.type === "SELECT_REPORT" && msg.reportId) {
          const match = reports.find((r) => r.id === msg.reportId);
          if (match) onSelectReport(match);
        } else if (msg.type === "SELECT_ZONE" && msg.zoneId) {
          const match = hazardZones.find((z) => z.id === msg.zoneId);
          if (match) onSelectHazardZone?.(match);
        }
      } catch {
        // Abaikan pesan yang tidak valid
      }
    },
    [reports, hazardZones, onMapPress, onSelectReport, onSelectHazardZone]
  );

  return (
    <View style={styles.container}>
      <SafeWebView
        ref={webViewRef}
        source={{ html: initialHtml }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="compatibility"
        overScrollMode="never"
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={handleMessage}
        style={styles.webview}
      />

      {!isReady && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color={THEME.colors.primary} />
          <Text style={styles.loadingText}>Memuat peta...</Text>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#EEF2F6",
  },
  webview: {
    flex: 1,
    backgroundColor: "#EEF2F6",
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(248, 250, 252, 0.85)",
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
  },
});
