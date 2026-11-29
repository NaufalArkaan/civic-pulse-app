/**
 * Civic Pulse - Pertemuan 10–13
 * Screen: Document Vault & Secure Storage Screen
 * Role: Anggota 1 (Lead System Architect) & Anggota 2 (Lead Frontend & Performance Specialist)
 *
 * Fitur Utama:
 * - Input & penyimpanan kredensial nyata di Hardware-Backed Keystore (expo-secure-store).
 * - Impor berkas nyata berkapasitas besar (hingga 150 MB) dari perangkat (Scoped Storage).
 * - Pembuatan Dokumen & Paket Bukti Lapangan kustom dengan pilihan kapasitas ukuran MB nyata.
 */

import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Alert,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabaseAuthService, AuthUser } from "../services/supabase/supabaseAuthService";

import {
    VaultEmptyState,
    VaultFileList,
    VaultFilePreviewModal,
    VaultHeader,
    VaultJitModal,
} from "../components/vault";
import { FloatingNavBar } from "../components/common";
import { useDocumentVault } from "../hooks/useDocumentVault";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import { VaultFile, VaultFileCategory } from "../types/vault";

const SIZE_PRESETS_MB = [
  { label: "1.8 MB (PDF Standar)", value: 1.8 },
  { label: "4.5 MB (Foto High-Res)", value: 4.5 },
  { label: "12.4 MB (Paket Geospasial)", value: 12.4 },
  { label: "28.5 MB (Arsip Bukti Lengkap)", value: 28.5 },
];

export default function VaultScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { centeredContainerStyle } = useResponsiveLayout();

  // State untuk Pratinjau Berkas
  const [selectedFile, setSelectedFile] = useState<VaultFile | null>(null);
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);

  // State untuk Modal Opsi Tambah Berkas (Kamera, Galeri, PDF, Catatan Kustom)
  const [isAddOptionsVisible, setIsAddOptionsVisible] = useState<boolean>(false);

  // State untuk Just-In-Time (JIT) Runtime Permission & Scoped Storage Modal
  const [isJitModalVisible, setIsJitModalVisible] = useState<boolean>(false);

  // State untuk Modal Pembuatan Dokumen & Bukti Baru (Input Real Data & Ukuran MB)
  const [isCreateModalVisible, setIsCreateModalVisible] =
    useState<boolean>(false);
  const [docTitle, setDocTitle] = useState<string>(
    "Laporan_Inspeksi_Infrastruktur_Malang",
  );
  const [docNotes, setDocNotes] = useState<string>(
    "Hasil pemeriksaan teknis kerusakan struktur jalan dan drainase oleh tim lapangan.",
  );
  const [docCategory, setDocCategory] = useState<VaultFileCategory>("document");
  const [docSizeMb, setDocSizeMb] = useState<number>(4.5);

  // State feedback toast sukses operasi lokal dengan lifecycle timer cleanup
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showTimedSuccessToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setSuccessMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setSuccessMessage(null);
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const {
    files,
    loading,
    error,
    isImporting,
    refreshFiles,
    importDocument,
    importImage,
    takeCameraPhoto,
    addDemoReport,
    deleteFile,
  } = useDocumentVault();

  // Menghitung akumulasi ukuran berkas di sandbox secara ter-memoize
  const totalSizeBytes = useMemo(() => {
    return files.reduce((acc, f) => acc + (f.sizeBytes || 0), 0);
  }, [files]);

  const handleBackToMap = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }, [router]);

  const handleOpenFile = useCallback((file: VaultFile) => {
    setSelectedFile(file);
    setIsPreviewVisible(true);
  }, []);

  const handleClosePreview = useCallback(() => {
    setIsPreviewVisible(false);
    setSelectedFile(null);
  }, []);

  const [jitActionType, setJitActionType] = useState<"import" | "gallery" | "camera">("import");

  // State pengguna untuk mendeteksi mode tamu (warga belum terverifikasi)
  const [authUser, setAuthUser] = useState(() => supabaseAuthService.getCurrentUser());

  useEffect(() => {
    const unsub = supabaseAuthService.subscribe((u: AuthUser) => {
      setAuthUser(u);
    });
    return unsub;
  }, []);

  // Guard pembatasan akses tambah berkas untuk warga yang belum terverifikasi (Mode Tamu / Read-Only)
  const checkGuestAndWarn = useCallback((): boolean => {
    const user = supabaseAuthService.getCurrentUser();
    if (user.isGuest) {
      Alert.alert(
        "Akses Tambah Dokumen Terbatas (Read-Only)",
        "Warga yang belum terverifikasi hanya dapat melihat berkas (Read-Only).\n\nSilakan masuk atau buat akun terverifikasi di menu Profil untuk dapat menambah dokumen, foto bukti lapangan, atau catatan ke dalam brankas.",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Buka Profil / Masuk",
            onPress: () => router.push("/profile"),
          },
        ]
      );
      return true;
    }
    return false;
  }, [router]);

  const handleOpenAddOptions = useCallback(() => {
    if (checkGuestAndWarn()) return;
    setIsAddOptionsVisible(true);
  }, [checkGuestAndWarn]);

  const handleTriggerImport = useCallback(() => {
    if (checkGuestAndWarn()) return;
    setJitActionType("import");
    setIsJitModalVisible(true);
  }, [checkGuestAndWarn]);

  const handleTriggerImportImage = useCallback(() => {
    if (checkGuestAndWarn()) return;
    setJitActionType("gallery");
    setIsJitModalVisible(true);
  }, [checkGuestAndWarn]);

  const handleTriggerTakePhoto = useCallback(() => {
    if (checkGuestAndWarn()) return;
    setJitActionType("camera");
    setIsJitModalVisible(true);
  }, [checkGuestAndWarn]);

  const handleConfirmImport = useCallback(async () => {
    if (checkGuestAndWarn()) {
      setIsJitModalVisible(false);
      return;
    }
    setIsJitModalVisible(false);
    let success = false;
    if (jitActionType === "camera") {
      success = await takeCameraPhoto();
    } else if (jitActionType === "gallery") {
      success = await importImage();
    } else {
      success = await importDocument();
    }
    if (success) {
      showTimedSuccessToast(
        "Berkas berhasil diamankan di Scoped Storage privat!",
      );
    }
  }, [jitActionType, importDocument, importImage, takeCameraPhoto, showTimedSuccessToast, checkGuestAndWarn]);

  const handleCancelImport = useCallback(() => {
    setIsJitModalVisible(false);
  }, []);

  /**
   * Membuka modal pembuatan dokumen laporan nyata dengan pilihan ukuran MB
   */
  const handleOpenCreateModal = useCallback(() => {
    if (checkGuestAndWarn()) return;
    setIsCreateModalVisible(true);
  }, [checkGuestAndWarn]);

  const handleSubmitCreateDocument = useCallback(async () => {
    if (checkGuestAndWarn()) {
      setIsCreateModalVisible(false);
      return;
    }
    const cleanTitle = docTitle.trim() || `Dokumen_Bukti_${Date.now()}`;
    const timestamp = new Date().toLocaleString("id-ID");
    const structuredContent = `DOKUMEN BUKTI LAPANGAN CIVIC PULSE (SDG 11)
Judul Dokumen: ${cleanTitle}
Waktu Pencatatan: ${timestamp}
Kategori Berkas: ${docCategory === "photo" ? "Lampiran Foto Resolusi Tinggi" : "Dokumen Laporan Mitigasi (PDF)"}
Kapasitas Paket Data: ${docSizeMb.toFixed(2)} MB
Catatan Teknis Lapangan:
${docNotes.trim() || "-"}`;

    setIsCreateModalVisible(false);
    const success = await addDemoReport(
      cleanTitle,
      structuredContent,
      docCategory,
      docSizeMb,
    );

    if (success) {
      showTimedSuccessToast(
        `Dokumen "${cleanTitle}" (${docSizeMb.toFixed(2)} MB) berhasil disimpan di Vault!`,
      );
    }
  }, [
    docTitle,
    docNotes,
    docCategory,
    docSizeMb,
    addDemoReport,
    showTimedSuccessToast,
    checkGuestAndWarn,
  ]);

  const handleDeleteFile = useCallback(
    async (id: string) => {
      const success = await deleteFile(id);
      if (success) {
        showTimedSuccessToast(
          "Berkas fisik dan metadata berhasil dihapus dari vault.",
        );
      }
    },
    [deleteFile, showTimedSuccessToast],
  );

  const handleUseAsReportEvidence = useCallback(
    (file: VaultFile) => {
      const user = supabaseAuthService.getCurrentUser();
      if (user.isGuest) {
        Alert.alert(
          "Akses Pelaporan Terbatas (Read-Only)",
          "Warga yang belum terverifikasi hanya dapat membaca dan memantau laporan bencana (Read-Only).\n\nSilakan masuk atau buat akun terverifikasi di menu Profil untuk dapat melaporkan bencana dengan lampiran berkas ini.",
          [
            { text: "Batal", style: "cancel" },
            {
              text: "Buka Profil / Masuk",
              onPress: () => router.push("/profile"),
            },
          ]
        );
        return;
      }

      setIsPreviewVisible(false);
      router.push({
        pathname: "/reports",
        params: {
          createWithVaultUri: file.localUri,
          createWithVaultName: file.displayName,
          createWithVaultCategory: file.category,
        },
      } as any);
    },
    [router],
  );

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <StatusBar style="dark" />

      <View style={[styles.contentWrapper, centeredContainerStyle]}>
        {/* Header Bar dengan Ringkasan Metrik (KB / MB) */}
        <VaultHeader
          onRefresh={refreshFiles}
          isRefreshing={loading}
          totalFiles={files.length}
          totalSizeBytes={totalSizeBytes}
        />

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={refreshFiles}
              tintColor="#208AEF"
              colors={["#208AEF"]}
            />
          }
        >
          {/* Success Feedback Toast */}
          {successMessage && (
            <View style={styles.successBanner}>
              <Text style={styles.successText}>✅ {successMessage}</Text>
              <TouchableOpacity onPress={() => setSuccessMessage(null)}>
                <Text style={styles.bannerCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Error banner jika ada kegagalan operasi berkas */}
          {error && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          )}

          {/* Banner Peringatan Read-Only untuk Warga Belum Terverifikasi */}
          {authUser.isGuest && (
            <View style={styles.guestReadOnlyCard}>
              <View style={styles.guestBannerContent}>
                <Text style={styles.guestBannerIcon}>🔒</Text>
                <View style={styles.guestBannerTextWrapper}>
                  <Text style={styles.guestBannerTitle}>
                    Mode Tamu: Akses Dokumen Read-Only
                  </Text>
                  <Text style={styles.guestBannerDesc}>
                    Warga yang belum terverifikasi hanya dapat melihat berkas dokumen (Read-Only). Masuk atau daftarkan akun di Profil untuk menambah berkas bukti baru.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.guestBannerActionBtn}
                activeOpacity={0.8}
                onPress={() => router.push("/profile")}
              >
                <Text style={styles.guestBannerActionText}>Buka Profil / Masuk →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Daftar Berkas & Bukti Laporan Lapangan */}
          {files.length === 0 && !loading ? (
            <VaultEmptyState
              onAddFile={handleOpenAddOptions}
              isImporting={isImporting}
            />
          ) : (
            <VaultFileList
              files={files}
              onOpenFile={handleOpenFile}
              onDeleteFile={handleDeleteFile}
              onAddFile={handleOpenAddOptions}
              isImporting={isImporting}
            />
          )}

          {/* Ringkasan Keamanan & Privasi Ringkas di Bagian Bawah */}
          <View style={styles.privacyNoticeCard}>
            <View style={styles.privacyNoticeHeader}>
              <View style={styles.privacyShieldDot} />
              <Text style={styles.privacyNoticeTitle}>Penyimpanan Terisolasi (Scoped Storage)</Text>
            </View>
            <Text style={styles.privacyNoticeDesc}>
              Semua berkas dan dokumen bukti laporan dienkripsi dan diisolasi secara aman di dalam sandbox perangkat. Kredensial akun dilindungi oleh Hardware Keystore yang dapat dikelola melalui tab Profil.
            </Text>
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>
      </View>

      {/* Modal Pilihan Tambah Berkas (Action Sheet Minimalis) */}
      <Modal
        visible={isAddOptionsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsAddOptionsVisible(false)}
      >
        <TouchableOpacity
          style={styles.actionModalBackdrop}
          activeOpacity={1}
          onPress={() => setIsAddOptionsVisible(false)}
        >
          <View style={styles.actionSheetCard}>
            <View style={styles.actionSheetHeader}>
              <Text style={styles.actionSheetTitle}>Tambah Berkas Bukti</Text>
              <Text style={styles.actionSheetSubtitle}>
                Pilih metode penambahan berkas ke dalam penyimpanan dokumen aman
              </Text>
            </View>

            <View style={styles.actionOptionList}>
              <TouchableOpacity
                style={styles.actionOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleTriggerTakePhoto();
                }}
                accessibilityRole="button"
                accessibilityLabel="Ambil Foto Kamera"
              >
                <View style={[styles.actionIconBadge, { backgroundColor: "#EFF6FF" }]}>
                  <Text style={[styles.actionBadgeText, { color: "#2563EB" }]}>CAM</Text>
                </View>
                <View style={styles.actionOptionTextBox}>
                  <Text style={styles.actionOptionTitle}>Ambil Foto (Kamera)</Text>
                  <Text style={styles.actionOptionDesc}>
                    Buka kamera untuk mengambil foto dokumentasi langsung di lokasi
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleTriggerImportImage();
                }}
                accessibilityRole="button"
                accessibilityLabel="Pilih Foto dari Galeri"
              >
                <View style={[styles.actionIconBadge, { backgroundColor: "#F0FDF4" }]}>
                  <Text style={[styles.actionBadgeText, { color: "#16A34A" }]}>IMG</Text>
                </View>
                <View style={styles.actionOptionTextBox}>
                  <Text style={styles.actionOptionTitle}>Pilih dari Galeri</Text>
                  <Text style={styles.actionOptionDesc}>
                    Pilih foto dokumentasi yang tersimpan di galeri perangkat
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleTriggerImport();
                }}
                accessibilityRole="button"
                accessibilityLabel="Pilih Dokumen PDF"
              >
                <View style={[styles.actionIconBadge, { backgroundColor: "#EEF2FF" }]}>
                  <Text style={[styles.actionBadgeText, { color: "#4F46E5" }]}>PDF</Text>
                </View>
                <View style={styles.actionOptionTextBox}>
                  <Text style={styles.actionOptionTitle}>Pilih Dokumen PDF</Text>
                  <Text style={styles.actionOptionDesc}>
                    Impor berkas dokumen berita acara atau laporan teknis
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionOptionItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleOpenCreateModal();
                }}
                accessibilityRole="button"
                accessibilityLabel="Catatan Bukti Kustom"
              >
                <View style={[styles.actionIconBadge, { backgroundColor: "#F8FAFC" }]}>
                  <Text style={[styles.actionBadgeText, { color: "#475569" }]}>DOC</Text>
                </View>
                <View style={styles.actionOptionTextBox}>
                  <Text style={styles.actionOptionTitle}>Catatan Bukti Kustom</Text>
                  <Text style={styles.actionOptionDesc}>
                    Buat catatan bukti tertulis baru dengan simulasi paket data
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.actionCancelBtn}
              activeOpacity={0.8}
              onPress={() => setIsAddOptionsVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="Batal tambah berkas"
            >
              <Text style={styles.actionCancelBtnText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Pratinjau Berkas */}
      {selectedFile && (
        <VaultFilePreviewModal
          file={selectedFile}
          visible={isPreviewVisible}
          onClose={handleClosePreview}
          onDelete={handleDeleteFile}
          onUseAsReportEvidence={handleUseAsReportEvidence}
        />
      )}

      {/* Modal Edukasi Just-In-Time Permission & Scoped Storage */}
      <VaultJitModal
        visible={isJitModalVisible}
        onConfirm={handleConfirmImport}
        onCancel={handleCancelImport}
        actionType={jitActionType}
      />

      {/* Modal Form Buat Dokumen & Paket Bukti Baru (Input Real Data & Ukuran MB) */}
      <Modal
        visible={isCreateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCreateModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                📝 Buat Dokumen & Bukti Baru
              </Text>
              <TouchableOpacity
                onPress={() => setIsCreateModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.fieldLabel}>Nama / Judul Dokumen:</Text>
              <TextInput
                style={styles.textInput}
                value={docTitle}
                onChangeText={setDocTitle}
                placeholder="Contoh: Bukti_Banjir_Soekarno_Hatta"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.fieldLabel}>Kategori Berkas:</Text>
              <View style={styles.pillRow}>
                <TouchableOpacity
                  style={[
                    styles.choicePill,
                    docCategory === "document" && styles.choicePillActive,
                  ]}
                  onPress={() => setDocCategory("document")}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      docCategory === "document" && styles.choicePillTextActive,
                    ]}
                  >
                    📄 Dokumen PDF
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.choicePill,
                    docCategory === "photo" && styles.choicePillActive,
                  ]}
                  onPress={() => setDocCategory("photo")}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      docCategory === "photo" && styles.choicePillTextActive,
                    ]}
                  >
                    📷 Foto Bukti High-Res
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.fieldLabel}>Ukuran Paket Berkas (MB):</Text>
              <View style={styles.sizeGrid}>
                {SIZE_PRESETS_MB.map((preset) => {
                  const active = docSizeMb === preset.value;
                  return (
                    <TouchableOpacity
                      key={preset.value}
                      style={[styles.sizeChip, active && styles.sizeChipActive]}
                      onPress={() => setDocSizeMb(preset.value)}
                    >
                      <Text
                        style={[
                          styles.sizeChipText,
                          active && styles.sizeChipTextActive,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>
                Catatan / Isi Laporan Bukti:
              </Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={docNotes}
                onChangeText={setDocNotes}
                multiline
                numberOfLines={3}
                placeholder="Masukkan rincian lokasi, kondisi kerusakan, dan tindakan..."
                placeholderTextColor="#94A3B8"
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setIsCreateModalVisible(false)}
              >
                <Text style={styles.cancelModalBtnText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitModalBtn}
                onPress={handleSubmitCreateDocument}
              >
                <Text style={styles.submitModalBtnText}>
                  💾 Simpan ({docSizeMb.toFixed(1)} MB)
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Floating Pill Bottom Navigation (Sesuai Desain Referensi) */}
      <FloatingNavBar currentTab="vault" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  contentWrapper: {
    flex: 1,
  },
  scrollArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  scrollContent: {
    paddingBottom: 24,
  },
  successBanner: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  successText: {
    color: "#166534",
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  bannerCloseText: {
    color: "#166534",
    fontSize: 14,
    fontWeight: "bold",
  },
  errorBanner: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: "#991B1B",
    fontSize: 12,
    fontWeight: "600",
  },
  guestReadOnlyCard: {
    backgroundColor: "#FFFBEB",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FDE68A",
    padding: 14,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
  },
  guestBannerContent: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  guestBannerIcon: {
    fontSize: 18,
    marginRight: 10,
    marginTop: 1,
  },
  guestBannerTextWrapper: {
    flex: 1,
  },
  guestBannerTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#92400E",
    marginBottom: 3,
  },
  guestBannerDesc: {
    fontSize: 11.5,
    color: "#B45309",
    lineHeight: 16,
  },
  guestBannerActionBtn: {
    marginTop: 10,
    alignSelf: "flex-start",
    backgroundColor: "#D97706",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  guestBannerActionText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  bottomSpacer: {
    height: 110,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    width: "100%",
    maxWidth: 440,
    maxHeight: "88%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 10,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0F172A",
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCloseText: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#64748B",
  },
  modalBody: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 6,
    marginTop: 6,
  },
  textInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    color: "#0F172A",
    fontWeight: "500",
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  pillRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 6,
  },
  choicePill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
    alignItems: "center",
  },
  choicePillActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#208AEF",
  },
  choicePillText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#475569",
  },
  choicePillTextActive: {
    color: "#1D4ED8",
  },
  sizeGrid: {
    gap: 6,
    marginBottom: 6,
  },
  sizeChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
  sizeChipActive: {
    backgroundColor: "#208AEF",
    borderColor: "#208AEF",
  },
  sizeChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  sizeChipTextActive: {
    color: "#FFFFFF",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 10,
  },
  cancelModalBtn: {
    flex: 0.8,
    backgroundColor: "#F1F5F9",
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelModalBtnText: {
    color: "#475569",
    fontSize: 12.5,
    fontWeight: "700",
  },
  submitModalBtn: {
    flex: 1.4,
    backgroundColor: "#208AEF",
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  submitModalBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800",
  },
  workflowCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  workflowHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 10,
  },
  workflowIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  workflowIcon: {
    fontSize: 18,
  },
  workflowTitleBox: {
    flex: 1,
  },
  workflowTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  workflowSubtitle: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },
  workflowSteps: {
    gap: 10,
    marginBottom: 14,
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  stepNumberBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#208AEF",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepNumberText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  stepDesc: {
    flex: 1,
    fontSize: 11.5,
    color: "#334155",
    lineHeight: 17,
  },
  stepBold: {
    fontWeight: "700",
    color: "#0F172A",
  },
  privacyNoticeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 14,
  },
  privacyNoticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  privacyShieldDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2563EB",
  },
  privacyNoticeTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  privacyNoticeDesc: {
    fontSize: 11.5,
    color: "#64748B",
    lineHeight: 16,
  },
  ctaReportBtn: {
    backgroundColor: "#208AEF",
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaReportBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800",
  },
  actionModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "flex-end",
    alignItems: "center",
    padding: 16,
  },
  actionSheetCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    width: "100%",
    maxWidth: 480,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: 20,
  },
  actionSheetHeader: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 12,
    marginBottom: 8,
  },
  actionSheetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  actionSheetSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  actionOptionList: {
    gap: 8,
    marginVertical: 10,
  },
  actionOptionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 12,
  },
  actionIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  actionOptionTextBox: {
    flex: 1,
  },
  actionOptionTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },
  actionOptionDesc: {
    fontSize: 11.5,
    color: "#64748B",
    lineHeight: 15,
  },
  actionCancelBtn: {
    marginTop: 4,
    backgroundColor: "#F1F5F9",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  actionCancelBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
});
