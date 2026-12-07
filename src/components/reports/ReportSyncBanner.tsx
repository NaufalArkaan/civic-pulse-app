/**
 * Civic Pulse - Minimalist Inline Connection & Sync Status Bar
 * Component: ReportSyncBanner
 *
 * Menggantikan kartu koneksi besar dengan bar status inline yang ringkas:
 * - Chip status jaringan (Online / Menyambung / Offline)
 * - Chip status sinkronisasi (Sinkron / Menyinkronkan / Antrean / Gagal)
 * - Tombol kecil untuk simulasi mode Offline / Online tanpa memakan ruang vertikal.
 */

import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { NetworkState, SyncState } from "../../types/sync";
import { networkService } from "../../services/network/networkService";
import { InlineStatusChip, InlineStatusTone } from "../common/CompactControls";

type ReportSyncBannerProps = {
  networkState: NetworkState;
  syncState: SyncState;
  providerName?: string;
  onSimulateRealtime: () => void;
  onProcessOutbox: () => void;
};

export const ReportSyncBanner = memo(function ReportSyncBanner({
  networkState,
  syncState,
  onProcessOutbox,
}: ReportSyncBannerProps) {
  const isOnline = networkState.status === "online";
  const isReconnecting = networkState.status === "reconnecting";

  function handleToggleNetworkSimulation() {
    networkService.simulateNetworkState(isOnline ? "offline" : "online");
  }

  const netTone: InlineStatusTone = isOnline
    ? "success"
    : isReconnecting
    ? "warning"
    : "danger";

  const netLabel = isOnline
    ? "Online"
    : isReconnecting
    ? "Menyambung"
    : "Offline";

  let syncLabel = "Sinkron";
  let syncTone: InlineStatusTone = "info";
  let onPressSync: (() => void) | undefined;

  if (syncState === "pending") {
    syncLabel = "Kirim Antrean";
    syncTone = "warning";
    onPressSync = onProcessOutbox;
  } else if (syncState === "syncing") {
    syncLabel = "Menyinkronkan";
    syncTone = "info";
  } else if (syncState === "failed") {
    syncLabel = "Gagal Sinkron";
    syncTone = "danger";
    onPressSync = onProcessOutbox;
  } else if (!isOnline) {
    syncLabel = "Cache Lokal";
    syncTone = "neutral";
  }

  return (
    <View style={styles.inlineBar}>
      <View style={styles.leftGroup}>
        <InlineStatusChip label={netLabel} tone={netTone} showDot />
        <InlineStatusChip
          label={syncLabel}
          tone={syncTone}
          onPress={onPressSync}
          accessibilityLabel={
            onPressSync ? "Kirim antrean laporan offline sekarang" : `Status sinkronisasi: ${syncLabel}`
          }
        />
      </View>

      <InlineStatusChip
        label={isOnline ? "Offline" : "Online"}
        tone={isOnline ? "neutral" : "info"}
        onPress={handleToggleNetworkSimulation}
        accessibilityLabel={isOnline ? "Aktifkan simulasi mode offline" : "Kembali ke mode online"}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  inlineBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
});
