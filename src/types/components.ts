/**
 * Civic Pulse - Modul LBS & Document Vault
 * Architectural Contracts: Component Props for UI Layer (Anggota 2 - Syahril)
 * Role: Anggota 1 (Lead System Architect) & Anggota 2 (Lead Frontend & Performance Specialist)
 */

import React from "react";
import { EdgeInsets } from "react-native-safe-area-context";
import { Coordinate, LocationStatus, MapRegion, TrackingMode } from "./location";
import { CivicReport } from "./report";
import { VaultFile } from "./vault";
import { DisasterHazardZone } from "./geofence";

/* =========================================================================
 * Pertemuan 9: Modul LBS & Interactive Mapping Components
 * ========================================================================= */

export type CivicMapProps = {
  region: MapRegion;
  userLocation: Coordinate | null;
  reports: CivicReport[];
  selectedReportId: string | null;
  onSelectReport: (report: CivicReport) => void;
  onMapPress?: () => void;
  mapRef: React.RefObject<any>;
  trackingMode?: TrackingMode;
  accuracy?: number | null;
  hazardZones?: DisasterHazardZone[];
  isGeofenceVisible?: boolean;
  onSelectHazardZone?: (zone: DisasterHazardZone) => void;
  children?: React.ReactNode;
};

export type UserMarkerProps = {
  coordinate: Coordinate;
  accuracy?: number | null;
  trackingMode: TrackingMode;
};

export type ReportMarkerProps = {
  report: CivicReport;
  isSelected: boolean;
  onPress: (report: CivicReport) => void;
};

export type SelectedReportCardProps = {
  report: CivicReport;
  userLocation: Coordinate | null;
  distanceFormatted: string;
  onClose: () => void;
  onFocusReport?: (report: CivicReport) => void;
  onReportSimilar?: (report: CivicReport) => void;
  insets?: EdgeInsets;
  hazardZone?: DisasterHazardZone | null;
  onViewHazardZone?: (zone: DisasterHazardZone) => void;
};

export type MapControlsProps = {
  mode: TrackingMode;
  onModeChange: (mode: TrackingMode) => void;
  onRecenter: () => void;
  isRecenterDisabled: boolean;
  onOpenSettings?: () => void;
  isGeofenceVisible?: boolean;
  onToggleGeofence?: () => void;
};

export type LocationStatusBannerProps = {
  status: LocationStatus;
  error: string | null;
  permissionGranted: boolean;
  onRetry: () => void;
};

/* =========================================================================
 * Pertemuan 10: Modul Document Vault & Scoped Storage Components
 * ========================================================================= */

export type VaultHeaderProps = {
  onBack?: () => void;
  onRefresh?: () => void;
  onAddFile?: () => void;
  canAddFile?: boolean;
  isRefreshing?: boolean;
  isImporting?: boolean;
  totalFiles?: number;
  totalSizeBytes?: number;
  storageStatusLabel?: string;
  storageStatusTone?: "success" | "warning" | "neutral";
};

export type VaultFileItemProps = {
  item: VaultFile;
  onOpen: (file: VaultFile) => void;
  onOpenMenu: (file: VaultFile) => void;
  isLast?: boolean;
};

export type VaultFileListProps = {
  files: VaultFile[];
  onOpenFile: (file: VaultFile) => void;
  onOpenFileMenu: (file: VaultFile) => void;
};

export type VaultEmptyStateProps = {
  onAddFile?: () => void;
  onPressLogin?: () => void;
  isGuest?: boolean;
  isImporting?: boolean;
};

export type VaultFilePreviewModalProps = {
  file: VaultFile | null;
  visible: boolean;
  onClose: () => void;
  onDelete?: (id: string) => void;
  onUseAsReportEvidence?: (file: VaultFile) => void;
};

export type VaultJitModalProps = {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  actionType?: "import" | "camera" | "gallery" | "storage";
};
