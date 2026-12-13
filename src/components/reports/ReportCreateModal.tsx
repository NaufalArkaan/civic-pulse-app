/**
 * Civic Pulse - Pertemuan 13 (Milestone 5)
 * Component: ReportCreateModal (Form Pelaporan Insiden Berbasis Supabase)
 * Role: Anggota 2 (Syahril - Lead Frontend & Performance Specialist)
 *
 * Desain Minimalis, Bersih & Profesional:
 * - Layout kartu responsif dengan tinggi eksplisit agar ScrollView tidak kolaps pada Android.
 * - Header tetap di atas dan sticky footer di bawah; isi form dapat di-scroll secara mandiri.
 * - Tanpa emoji dekoratif (menggunakan tipografi tegas dan chip/segmented control rapi).
 * - Warna utama biru Civic Pulse (#2563EB) dengan latar off-white (#F8FAFC) dan border konsisten.
 * - Validasi formulir deklaratif inline (Judul 5-160 karakter, Deskripsi 10-2000 karakter).
 * - KeyboardAvoidingView adaptif untuk mencegah tertutupnya input oleh keyboard virtual.
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Report, CivicReportCategory, CivicReportSeverity } from "../../types/report";
import { Coordinate } from "../../types/location";
import { VaultFile } from "../../types/vault";
import { documentVault } from "../../services/files/documentVault";
import { THEME } from "../../constants/theme";
import { CivicImage } from "../common/CivicImage";
import { PhotoWatermarkOverlay } from "../common/PhotoWatermarkOverlay";
import { WatermarkData } from "../../types/watermark";
import { createWatermarkData } from "../../utils/watermark";
import { useResponsiveLayout } from "../../hooks/useResponsiveLayout";
import { supabaseAuthService } from "../../services/supabase/supabaseAuthService";
import { normalizeLocalFileUri } from "../../utils/reportMedia";

export type ReportCreateModalProps = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (
    newReport: Omit<Report, "id" | "createdAt" | "updatedAt">
  ) => Promise<{ success: boolean; error?: string | null; syncOutcome?: string }>;
  defaultCoordinate?: Coordinate;
  initialVaultFileUri?: string | null;
  initialVaultFileName?: string | null;
  initialVaultFileType?: "photo" | "document" | "other" | null;
};

const CATEGORIES: { label: string; value: CivicReportCategory }[] = [
  { label: "Jalan Rusak", value: "road-damage" },
  { label: "Banjir", value: "flood" },
  { label: "Tanah Longsor", value: "landslide" },
  { label: "Lampu PJU", value: "street-light" },
];

const SEVERITIES: { label: string; value: CivicReportSeverity; color: string; activeBg: string }[] = [
  { label: "Rendah", value: "low", color: "#059669", activeBg: "#ECFDF5" },
  { label: "Sedang", value: "medium", color: "#D97706", activeBg: "#FFFBEB" },
  { label: "Kritis", value: "high", color: "#DC2626", activeBg: "#FEF2F2" },
];

const MALANG_LANDMARKS = [
  { label: "Alun-Alun", lat: -7.9826, lng: 112.6308 },
  { label: "Jl. Soehat", lat: -7.9418, lng: 112.6165 },
  { label: "Tlogomas", lat: -7.9225, lng: 112.5982 },
  { label: "Veteran", lat: -7.9541, lng: 112.6142 },
  { label: "Pujon", lat: -7.8655, lng: 112.4968 },
];

const DEFAULT_COORDINATE: Coordinate = { latitude: -7.9826, longitude: 112.6308 };

export const ReportCreateModal = React.memo(function ReportCreateModal({
  visible,
  onClose,
  onSubmit,
  defaultCoordinate = DEFAULT_COORDINATE,
  initialVaultFileUri = null,
  initialVaultFileName = null,
  initialVaultFileType = null,
}: ReportCreateModalProps) {
  const { width, height } = useResponsiveLayout();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CivicReportCategory>("road-damage");
  const [severity, setSeverity] = useState<CivicReportSeverity>("medium");
  const [vaultFiles, setVaultFiles] = useState<VaultFile[]>([]);
  const [selectedVaultFile, setSelectedVaultFile] = useState<string | null>(initialVaultFileUri || null);
  const [selectedVaultFileName, setSelectedVaultFileName] = useState<string | null>(initialVaultFileName || null);
  const [selectedVaultFileType, setSelectedVaultFileType] = useState<string | null>(initialVaultFileType || null);
  const [photoWatermark, setPhotoWatermark] = useState<WatermarkData | null>(null);
  const [latitude, setLatitude] = useState<string>(defaultCoordinate.latitude.toString());
  const [longitude, setLongitude] = useState<string>(defaultCoordinate.longitude.toString());
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isImportingToVault, setIsImportingToVault] = useState(false);
  const [showVaultPicker, setShowVaultPicker] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const prevVisibleRef = useRef(false);

  // Sinkronisasi koordinat awal & berkas tautan HANYA saat modal pertama kali dibuka
  useEffect(() => {
    if (visible && !prevVisibleRef.current) {
      setLatitude(defaultCoordinate.latitude.toString());
      setLongitude(defaultCoordinate.longitude.toString());

      if (initialVaultFileUri) {
        const cleanUri = normalizeLocalFileUri(initialVaultFileUri) || initialVaultFileUri;
        setSelectedVaultFile(cleanUri);
        setSelectedVaultFileName(initialVaultFileName || "Lampiran Berkas");
        setSelectedVaultFileType(initialVaultFileType || "photo");
      }
    }
    prevVisibleRef.current = visible;
  }, [visible, defaultCoordinate, initialVaultFileUri, initialVaultFileName, initialVaultFileType]);

  // Muat berkas dari Document Vault saat modal dibuka
  useEffect(() => {
    if (visible) {
      documentVault.listFiles().then((res) => {
        if (res.success && res.data) {
          setVaultFiles(res.data.filter((f) => !f.isMissing));
        }
      });
    }
  }, [visible]);

  // Handler pengambilan koordinat GPS riil perangkat
  const handleGetGPSLocation = useCallback(async () => {
    setIsLocating(true);
    setErrorMessage(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setErrorMessage("Izin akses lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat atau gunakan titik cepat.");
        return;
      }

      // 1. Ambil posisi terakhir secara instan (<50ms)
      const lastKnown = await Location.getLastKnownPositionAsync({});
      if (lastKnown && lastKnown.coords) {
        setLatitude(lastKnown.coords.latitude.toFixed(6));
        setLongitude(lastKnown.coords.longitude.toFixed(6));
      }

      // 2. Perbarui dengan posisi GPS akurat dengan timeout 5 detik
      try {
        const freshPosition = await Promise.race([
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          new Promise<null>((_, reject) =>
            setTimeout(() => reject(new Error("Timeout deteksi GPS")), 5000)
          ),
        ]);

        if (freshPosition && "coords" in freshPosition) {
          setLatitude(freshPosition.coords.latitude.toFixed(6));
          setLongitude(freshPosition.coords.longitude.toFixed(6));
        }
      } catch {
        if (!lastKnown) {
          throw new Error("Sensor GPS membutuhkan waktu lebih lama. Silakan pilih salah satu Titik Cepat Malang.");
        }
      }
    } catch (locErr: any) {
      setErrorMessage("Gagal mengambil lokasi GPS: " + (locErr?.message || "Pastikan sensor GPS aktif."));
    } finally {
      setIsLocating(false);
    }
  }, []);

  // Ambil Foto dari Kamera Langsung di Lokasi
  const handleTakePhotoWithCamera = useCallback(async () => {
    setIsImportingToVault(true);
    setErrorMessage(null);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        setErrorMessage("Izin kamera diperlukan untuk mengambil foto bukti di lokasi.");
        return;
      }

      const pickerResult = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: false,
        base64: true,
      });

      if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) {
        return;
      }

      const asset = pickerResult.assets[0];
      const fileName = `foto_kamera_${Date.now()}.jpg`;
      const res = await documentVault.importFile(
        asset.uri,
        fileName,
        asset.mimeType || "image/jpeg",
        "photo",
        asset.fileSize,
        asset.base64 || undefined
      );

      if (res.success && res.data) {
        setSelectedVaultFile(res.data.localUri);
        setSelectedVaultFileName(res.data.displayName);
        setSelectedVaultFileType("photo");

        // Bentuk metadata watermark bukti lapangan koordinat & waktu
        const latNum = parseFloat(latitude) || defaultCoordinate.latitude;
        const lngNum = parseFloat(longitude) || defaultCoordinate.longitude;
        const wm = createWatermarkData(
          { latitude: latNum, longitude: lngNum },
          { locationName: "Kota Malang, Jawa Timur", cameraSource: "camera" }
        );
        setPhotoWatermark(wm);

        const listRes = await documentVault.listFiles();
        if (listRes.success && listRes.data) {
          setVaultFiles(listRes.data.filter((f) => !f.isMissing));
        }
      } else {
        setErrorMessage(res.error || "Gagal menyimpan foto kamera ke penyimpanan lokal.");
      }
    } catch (err: any) {
      setErrorMessage("Gagal mengambil foto kamera: " + (err?.message || "Kesalahan tidak diketahui."));
    } finally {
      setIsImportingToVault(false);
    }
  }, [latitude, longitude, defaultCoordinate]);

  // Ambil Foto dari Galeri HP
  const handlePickPhotoToVault = useCallback(async () => {
    setIsImportingToVault(true);
    setErrorMessage(null);
    try {
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: false,
        base64: true,
      });

      if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) {
        return;
      }

      const asset = pickerResult.assets[0];
      const fileName = asset.fileName || `foto_bukti_${Date.now()}.jpg`;
      const res = await documentVault.importFile(
        asset.uri,
        fileName,
        asset.mimeType || "image/jpeg",
        "photo",
        asset.fileSize,
        asset.base64 || undefined
      );

      if (res.success && res.data) {
        setSelectedVaultFile(res.data.localUri);
        setSelectedVaultFileName(res.data.displayName);
        setSelectedVaultFileType("photo");

        // Bentuk metadata watermark bukti lapangan koordinat & waktu
        const latNum = parseFloat(latitude) || defaultCoordinate.latitude;
        const lngNum = parseFloat(longitude) || defaultCoordinate.longitude;
        const wm = createWatermarkData(
          { latitude: latNum, longitude: lngNum },
          { locationName: "Kota Malang, Jawa Timur", cameraSource: "gallery" }
        );
        setPhotoWatermark(wm);

        const listRes = await documentVault.listFiles();
        if (listRes.success && listRes.data) {
          setVaultFiles(listRes.data.filter((f) => !f.isMissing));
        }
      } else {
        setErrorMessage(res.error || "Gagal menyimpan foto ke penyimpanan lokal.");
      }
    } catch (err: any) {
      setErrorMessage("Gagal memilih foto: " + (err?.message || "Kesalahan tidak diketahui."));
    } finally {
      setIsImportingToVault(false);
    }
  }, [latitude, longitude, defaultCoordinate]);

  // Pilih Dokumen PDF dari HP
  const handlePickDocToVault = useCallback(async () => {
    setIsImportingToVault(true);
    setErrorMessage(null);
    try {
      let pickerResult;
      try {
        pickerResult = await DocumentPicker.getDocumentAsync({
          type: "*/*",
          copyToCacheDirectory: true,
        });
      } catch {
        pickerResult = await DocumentPicker.getDocumentAsync({
          type: "*/*",
        });
      }

      if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) {
        return;
      }

      const asset = pickerResult.assets[0];
      const fileName = asset.name || `dokumen_${Date.now()}`;
      const res = await documentVault.importFile(
        asset.uri,
        fileName,
        asset.mimeType || null,
        "document",
        asset.size
      );

      if (res.success && res.data) {
        setSelectedVaultFile(res.data.localUri);
        setSelectedVaultFileName(res.data.displayName);
        setSelectedVaultFileType("document");
        const listRes = await documentVault.listFiles();
        if (listRes.success && listRes.data) {
          setVaultFiles(listRes.data.filter((f) => !f.isMissing));
        }
      } else {
        setErrorMessage(res.error || "Gagal menyimpan dokumen ke penyimpanan lokal.");
      }
    } catch (err: any) {
      setErrorMessage("Gagal memilih dokumen: " + (err?.message || "Kesalahan tidak diketahui."));
    } finally {
      setIsImportingToVault(false);
    }
  }, []);

  // Validasi lokal sebelum pengiriman
  const isTitleValid = title.trim().length >= 5 && title.trim().length <= 160;
  const isDescriptionValid = description.trim().length >= 10 && description.trim().length <= 2000;
  const isFormValid = isTitleValid && isDescriptionValid;

  const handleResetForm = useCallback(() => {
    setTitle("");
    setDescription("");
    setCategory("road-damage");
    setSeverity("medium");
    setSelectedVaultFile(null);
    setSelectedVaultFileName(null);
    setSelectedVaultFileType(null);
    setPhotoWatermark(null);
    setLatitude(defaultCoordinate.latitude.toString());
    setLongitude(defaultCoordinate.longitude.toString());
    setErrorMessage(null);
    setShowVaultPicker(false);
    setIsSubmitting(false);
  }, [defaultCoordinate]);

  const handleClose = useCallback(() => {
    if (!isSubmitting) {
      handleResetForm();
      onClose();
    }
  }, [isSubmitting, handleResetForm, onClose]);

  const handleSubmit = useCallback(async () => {
    if (!isFormValid || isSubmitting) return;

    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (
      isNaN(latNum) ||
      isNaN(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      setErrorMessage(
        "Koordinat tidak valid. Pastikan latitude (-90 s/d 90) dan longitude (-180 s/d 180) diisi dengan benar."
      );
      return;
    }

    const currentUser = supabaseAuthService.getCurrentUser();
    if (currentUser.isGuest) {
      setErrorMessage(
        "Akses Pelaporan Terbatas: Warga belum terverifikasi hanya dapat memantau laporan (Read-Only). Silakan masuk ke akun Anda di menu Profil."
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const payload: Omit<Report, "id" | "createdAt" | "updatedAt"> = {
        title: title.trim(),
        category,
        description: description.trim(),
        status: "submitted",
        coordinate: {
          latitude: latNum,
          longitude: lngNum,
        },
        severity,
        mediaPath: selectedVaultFile || null,
        isSimulation: false,
      };

      const result = await onSubmit(payload);

      if (result.success) {
        handleResetForm();
        onClose();
      } else {
        setErrorMessage(result.error || "Gagal mengirim laporan.");
        setIsSubmitting(false);
      }
    } catch {
      setErrorMessage("Terjadi kesalahan sistem saat mengirim laporan.");
      setIsSubmitting(false);
    }
  }, [
    isFormValid,
    isSubmitting,
    title,
    category,
    description,
    latitude,
    longitude,
    severity,
    selectedVaultFile,
    onSubmit,
    handleResetForm,
    onClose,
  ]);

  // Perhitungan layout responsif yang menjamin ScrollView tidak kolaps
  const modalWidth = Math.min(width - 32, 460);
  const modalHeight = Math.min(Math.max(height * 0.82, 520), 660);

  const titleCharCountColor = title.length > 160 ? THEME.colors.danger : "#94A3B8";
  const descCharCountColor = description.length > 2000 ? THEME.colors.danger : "#94A3B8";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      accessibilityViewIsModal
    >
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardAvoid}
        >
          {/* Card Modal dengan Tinggi Eksplisit agar Anak flex:1 Tampil Sempurna */}
          <View style={[styles.card, { width: modalWidth, height: modalHeight }]}>
            {/* 1. Header Modal Tetap di Atas */}
            <View style={styles.header}>
              <View style={styles.headerTitleBox}>
                <Text style={styles.modalTitle}>Buat Laporan Insiden</Text>
                <Text style={styles.modalSubtitle}>Laporkan kerusakan infrastruktur atau bahaya bencana</Text>
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={handleClose}
                disabled={isSubmitting}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Tutup formulir"
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* 2. Isi Form yang Dapat Di-scroll Secara Mandiri */}
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
            >
              {/* Banner Pesan Error */}
              {errorMessage && (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              )}

              {/* Banner Mode Read-Only untuk Warga Belum Terverifikasi */}
              {supabaseAuthService.getCurrentUser().isGuest && (
                <View style={styles.readOnlyBanner}>
                  <Text style={styles.readOnlyBannerTitle}>🔒 Mode Pantau (Read-Only)</Text>
                  <Text style={styles.readOnlyBannerDesc}>
                    Warga yang belum terverifikasi hanya dapat membaca laporan. Masuk atau buat akun di menu Profil untuk dapat mengirim laporan insiden.
                  </Text>
                </View>
              )}

              {/* 1. Judul Laporan */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>
                    Judul Laporan <Text style={styles.requiredMark}>*</Text>
                  </Text>
                  <Text style={[styles.counterText, { color: titleCharCountColor }]}>
                    {title.length}/160
                  </Text>
                </View>
                <TextInput
                  style={[styles.textInput, title.length > 0 && !isTitleValid && styles.inputError]}
                  placeholder="Contoh: Tanggul Longsor di Dekat Jembatan"
                  placeholderTextColor="#94A3B8"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={160}
                  editable={!isSubmitting}
                  accessibilityLabel="Judul laporan"
                />
                {title.length > 0 && title.trim().length < 5 && (
                  <Text style={styles.inlineError}>Judul laporan minimal 5 karakter</Text>
                )}
              </View>

              {/* 2. Kategori Insiden (Segmented Chips Sederhana & Bersih) */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Kategori Insiden</Text>
                <View style={styles.categoryGrid}>
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat.value;
                    return (
                      <TouchableOpacity
                        key={cat.value}
                        style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                        onPress={() => setCategory(cat.value)}
                        disabled={isSubmitting}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={cat.label}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Text
                          style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}
                          numberOfLines={1}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 3. Tingkat Keparahan (Segmented Control 3 Bagian) */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Tingkat Keparahan</Text>
                <View style={styles.severityRow}>
                  {SEVERITIES.map((sev) => {
                    const isSelected = severity === sev.value;
                    return (
                      <TouchableOpacity
                        key={sev.value}
                        style={[
                          styles.severitySegment,
                          isSelected && { backgroundColor: sev.activeBg, borderColor: sev.color },
                        ]}
                        onPress={() => setSeverity(sev.value)}
                        disabled={isSubmitting}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={sev.label}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Text
                          style={[
                            styles.severityText,
                            { color: isSelected ? sev.color : "#64748B" },
                            isSelected && { fontWeight: "700" },
                          ]}
                        >
                          {sev.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 4. Lokasi & Koordinat GPS */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>
                    Titik Koordinat <Text style={styles.requiredMark}>*</Text>
                  </Text>
                  <TouchableOpacity
                    style={[styles.gpsActionBtn, isLocating && styles.gpsActionBtnDisabled]}
                    onPress={handleGetGPSLocation}
                    disabled={isLocating || isSubmitting}
                    activeOpacity={0.7}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel="Ambil koordinat GPS saat ini"
                  >
                    {isLocating ? (
                      <View style={styles.locatingInline}>
                        <ActivityIndicator size="small" color="#2563EB" />
                        <Text style={styles.gpsActionBtnText}>Mencari...</Text>
                      </View>
                    ) : (
                      <Text style={styles.gpsActionBtnText}>Ambil GPS</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Input Koordinat Sejajar */}
                <View style={styles.coordInputsRow}>
                  <View style={styles.coordCol}>
                    <Text style={styles.coordSubLabel}>Latitude</Text>
                    <View style={styles.latInputWrap}>
                      <TextInput
                        style={[styles.textInput, styles.coordInput, { flex: 1 }]}
                        value={latitude}
                        onChangeText={(val) => setLatitude(val.replace(",", "."))}
                        keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="-7.9826"
                        placeholderTextColor="#94A3B8"
                        editable={!isSubmitting}
                        accessibilityLabel="Koordinat Latitude"
                      />
                      <TouchableOpacity
                        style={styles.negateToggleBtn}
                        onPress={() => {
                          if (latitude.startsWith("-")) {
                            setLatitude(latitude.substring(1));
                          } else if (latitude.length > 0) {
                            setLatitude("-" + latitude);
                          } else {
                            setLatitude("-");
                          }
                        }}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        accessibilityRole="button"
                        accessibilityLabel="Ubah tanda positif atau negatif latitude"
                      >
                        <Text style={styles.negateToggleText}>±</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.coordCol}>
                    <Text style={styles.coordSubLabel}>Longitude</Text>
                    <TextInput
                      style={[styles.textInput, styles.coordInput]}
                      value={longitude}
                      onChangeText={(val) => setLongitude(val.replace(",", "."))}
                      keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="112.6308"
                      placeholderTextColor="#94A3B8"
                      editable={!isSubmitting}
                      accessibilityLabel="Koordinat Longitude"
                    />
                  </View>
                </View>

                {/* Pilihan Cepat Titik Wilayah */}
                <View style={styles.quickLocationsRow}>
                  <Text style={styles.quickLocationsHeading}>Titik Cepat:</Text>
                  {MALANG_LANDMARKS.map((lm) => {
                    const isSelected =
                      latitude === lm.lat.toString() && longitude === lm.lng.toString();
                    return (
                      <TouchableOpacity
                        key={lm.label}
                        style={[styles.quickLocChip, isSelected && styles.quickLocChipActive]}
                        onPress={() => {
                          setLatitude(lm.lat.toString());
                          setLongitude(lm.lng.toString());
                        }}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={`Titik cepat ${lm.label}`}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Text
                          style={[styles.quickLocChipText, isSelected && styles.quickLocChipTextActive]}
                        >
                          {lm.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 5. Deskripsi Laporan */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>
                    Deskripsi Laporan <Text style={styles.requiredMark}>*</Text>
                  </Text>
                  <Text style={[styles.counterText, { color: descCharCountColor }]}>
                    {description.length}/2000
                  </Text>
                </View>
                <TextInput
                  style={[
                    styles.textArea,
                    description.length > 0 && !isDescriptionValid && styles.inputError,
                  ]}
                  placeholder="Deskripsikan kondisi kerusakan atau dampak secara rinci..."
                  placeholderTextColor="#94A3B8"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                  maxLength={2000}
                  textAlignVertical="top"
                  editable={!isSubmitting}
                  accessibilityLabel="Deskripsi laporan"
                />
                {description.length > 0 && description.trim().length < 10 && (
                  <Text style={styles.inlineError}>Deskripsi minimal 10 karakter</Text>
                )}
              </View>

              {/* 6. Lampiran Foto */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>Lampiran Foto</Text>
                  <Text style={styles.optionalNote}>Opsional</Text>
                </View>

                {/* Status Import Sedang Berlangsung */}
                {isImportingToVault && (
                  <View style={styles.importingStatusBox}>
                    <ActivityIndicator size="small" color="#2563EB" />
                    <Text style={styles.importingStatusText}>Menyiapkan berkas foto...</Text>
                  </View>
                )}

                {/* Tampilan Preview Foto yang Dipilih */}
                {selectedVaultFile ? (
                  <View style={styles.photoPreviewCard}>
                    {selectedVaultFileType === "photo" ||
                    selectedVaultFile.endsWith(".jpg") ||
                    selectedVaultFile.endsWith(".jpeg") ||
                    selectedVaultFile.endsWith(".png") ? (
                      <View style={styles.watermarkedPreviewContainer}>
                        <CivicImage
                          uri={selectedVaultFile}
                          fallbackUri={null}
                          category={category}
                          style={styles.watermarkedImage}
                          accessibilityLabel="Pratinjau foto dengan watermark koordinat dan waktu"
                        />
                        <PhotoWatermarkOverlay
                          watermark={photoWatermark}
                          coordinate={{
                            latitude: parseFloat(latitude) || defaultCoordinate.latitude,
                            longitude: parseFloat(longitude) || defaultCoordinate.longitude,
                          }}
                          locationName="Kota Malang, Jawa Timur"
                        />
                      </View>
                    ) : (
                      <View style={styles.previewDocPlaceholder}>
                        <Text style={styles.previewDocText}>DOC</Text>
                      </View>
                    )}
                    <View style={styles.previewMetaStrip}>
                      <View style={styles.previewInfo}>
                        <Text style={styles.previewFilename} numberOfLines={1}>
                          {selectedVaultFileName || "Berkas Foto Terpilih"}
                        </Text>
                        <Text style={styles.previewStatus}>
                          🛡️ Watermark Koordinat & Waktu Tersemat
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.removePhotoBtn}
                        onPress={() => {
                          setSelectedVaultFile(null);
                          setSelectedVaultFileName(null);
                          setSelectedVaultFileType(null);
                          setPhotoWatermark(null);
                        }}
                        disabled={isSubmitting}
                        activeOpacity={0.7}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel="Hapus lampiran foto"
                      >
                        <Text style={styles.removePhotoBtnText}>Ganti / Hapus</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  /* Area Tombol Tambah Foto Sederhana */
                  <View style={styles.photoActionsRow}>
                    <TouchableOpacity
                      style={styles.photoBtn}
                      onPress={handleTakePhotoWithCamera}
                      disabled={isImportingToVault || isSubmitting}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Ambil foto dari kamera"
                    >
                      <Text style={styles.photoBtnText}>Kamera</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.photoBtn}
                      onPress={handlePickPhotoToVault}
                      disabled={isImportingToVault || isSubmitting}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel="Pilih foto dari galeri"
                    >
                      <Text style={styles.photoBtnText}>Galeri</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Akses Opsional ke Dokumen Lokal */}
                {!selectedVaultFile && (
                  <TouchableOpacity
                    style={styles.vaultToggle}
                    onPress={() => setShowVaultPicker((prev) => !prev)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.vaultToggleText}>
                      {showVaultPicker ? "Tutup Pilihan Dokumen" : "Pilih dari Brankas Dokumen..."}
                    </Text>
                  </TouchableOpacity>
                )}

                {/* Picker Brankas Dokumen */}
                {showVaultPicker && !selectedVaultFile && (
                  <View style={styles.vaultPickerContainer}>
                    <TouchableOpacity
                      style={styles.importDocAction}
                      onPress={handlePickDocToVault}
                      disabled={isImportingToVault || isSubmitting}
                    >
                      <Text style={styles.importDocActionText}>+ Impor Berkas PDF</Text>
                    </TouchableOpacity>

                    {vaultFiles.length === 0 ? (
                      <Text style={styles.vaultEmptyLabel}>Belum ada berkas di brankas lokal.</Text>
                    ) : (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.vaultChipsRow}
                      >
                        {vaultFiles.map((file) => {
                          const cleanFileUri = normalizeLocalFileUri(file.localUri) || file.localUri;
                          return (
                            <TouchableOpacity
                              key={file.id}
                              style={styles.vaultDocChip}
                              onPress={() => {
                                setSelectedVaultFile(cleanFileUri);
                                setSelectedVaultFileName(file.displayName);
                                setSelectedVaultFileType(file.category);
                                setShowVaultPicker(false);
                              }}
                              activeOpacity={0.7}
                            >
                              <Text style={styles.vaultDocChipText} numberOfLines={1}>
                                {file.displayName}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>
                )}
              </View>
            </ScrollView>

            {/* 3. Sticky Footer Tetap di Bawah */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleClose}
                disabled={isSubmitting}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Batal"
              >
                <Text style={styles.cancelButtonText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (!isFormValid || isSubmitting || supabaseAuthService.getCurrentUser().isGuest) &&
                    styles.submitButtonDisabled,
                ]}
                onPress={handleSubmit}
                disabled={!isFormValid || isSubmitting || supabaseAuthService.getCurrentUser().isGuest}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Kirim Laporan"
                accessibilityState={{
                  disabled:
                    !isFormValid || isSubmitting || supabaseAuthService.getCurrentUser().isGuest,
                }}
              >
                {isSubmitting ? (
                  <View style={styles.submittingContainer}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Mengirim...</Text>
                  </View>
                ) : supabaseAuthService.getCurrentUser().isGuest ? (
                  <Text style={styles.submitButtonText}>Perlu Akun Terverifikasi (Read-Only)</Text>
                ) : (
                  <Text style={styles.submitButtonText}>Kirim Laporan</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  keyboardAvoid: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
    flexDirection: "column",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    backgroundColor: "#FFFFFF",
  },
  headerTitleBox: {
    flex: 1,
    paddingRight: 12,
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: "700",
    color: "#0F172A",
    letterSpacing: -0.2,
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "700",
  },
  formScroll: {
    flex: 1,
  },
  formScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  errorBanner: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  readOnlyBanner: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  readOnlyBannerTitle: {
    color: "#1E40AF",
    fontSize: 12.5,
    fontWeight: "700",
  },
  readOnlyBannerDesc: {
    color: "#3B82F6",
    fontSize: 11.5,
    lineHeight: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#0F172A",
  },
  requiredMark: {
    color: "#DC2626",
  },
  counterText: {
    fontSize: 11,
  },
  optionalNote: {
    fontSize: 11,
    color: "#94A3B8",
  },
  textInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#0F172A",
  },
  textArea: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#0F172A",
    minHeight: 76,
  },
  inputError: {
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
  },
  inlineError: {
    fontSize: 11,
    color: "#DC2626",
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    flexBasis: "48%",
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  categoryChipActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#475569",
  },
  categoryChipTextActive: {
    color: "#1D4ED8",
    fontWeight: "700",
  },
  severityRow: {
    flexDirection: "row",
    gap: 8,
  },
  severitySegment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  severityText: {
    fontSize: 12,
    fontWeight: "500",
  },
  gpsActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    alignItems: "center",
    justifyContent: "center",
  },
  gpsActionBtnDisabled: {
    opacity: 0.6,
  },
  gpsActionBtnText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2563EB",
  },
  locatingInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  coordInputsRow: {
    flexDirection: "row",
    gap: 8,
  },
  coordCol: {
    flex: 1,
    gap: 3,
  },
  coordSubLabel: {
    fontSize: 10.5,
    color: "#64748B",
  },
  coordInput: {
    paddingVertical: 7,
    fontSize: 12,
  },
  latInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  negateToggleBtn: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  negateToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
  },
  quickLocationsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  quickLocationsHeading: {
    fontSize: 10.5,
    color: "#64748B",
  },
  quickLocChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  quickLocChipActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  quickLocChipText: {
    fontSize: 10.5,
    color: "#475569",
  },
  quickLocChipTextActive: {
    color: "#1D4ED8",
    fontWeight: "600",
  },
  photoActionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  photoBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  photoBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  importingStatusBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 2,
  },
  importingStatusText: {
    fontSize: 11,
    color: "#2563EB",
  },
  photoPreviewCard: {
    flexDirection: "column",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  watermarkedPreviewContainer: {
    width: "100%",
    height: 180,
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#0F172A",
  },
  watermarkedImage: {
    width: "100%",
    height: "100%",
  },
  previewMetaStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 2,
  },
  previewImageThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
  },
  previewDocPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  previewDocText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#475569",
  },
  previewInfo: {
    flex: 1,
  },
  previewFilename: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0F172A",
  },
  previewStatus: {
    fontSize: 10.5,
    color: "#059669",
    marginTop: 2,
  },
  removePhotoBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  removePhotoBtnText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#DC2626",
  },
  vaultToggle: {
    alignSelf: "flex-start",
    marginTop: 2,
  },
  vaultToggleText: {
    fontSize: 11,
    color: "#2563EB",
  },
  vaultPickerContainer: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 8,
    padding: 8,
    gap: 6,
  },
  importDocAction: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  importDocActionText: {
    fontSize: 11,
    fontWeight: "500",
    color: "#334155",
  },
  vaultEmptyLabel: {
    fontSize: 10.5,
    color: "#64748B",
    fontStyle: "italic",
  },
  vaultChipsRow: {
    gap: 6,
    paddingVertical: 2,
  },
  vaultDocChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  vaultDocChipText: {
    fontSize: 10.5,
    color: "#334155",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    backgroundColor: "#FFFFFF",
  },
  cancelButton: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  submitButton: {
    flex: 1.5,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  submitButtonDisabled: {
    backgroundColor: "#94A3B8",
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  submittingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
});
