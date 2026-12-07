/**
 * Civic Pulse - Modul Dokumen
 * Screen: VaultScreen (Modern Minimalist Mobile File Manager)
 *
 * Fitur & Desain:
 * - Header "Dokumen" + icon button refresh + tombol Tambah (khusus pengguna berwenang).
 * - Summary strip compact: Berkas, Terpakai, Status (berdasarkan kondisi aktual).
 * - Guest Mode: compact inline banner dengan lock icon + aksi "Masuk", menyembunyikan
 *   berkas pribadi pengguna lain dan mencegah tombol tambah aktif bagi tamu.
 * - Daftar berkas modern dengan overflow menu, pencarian & filter adaptif, serta
 *   detail keamanan penyimpanan dalam bottom sheet.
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

import { AuthModal } from "../components/auth/AuthModal";
import {
  CivicIcon,
  FeedbackToast,
  FloatingNavBar,
  SettingsRow,
  SettingsSection,
  StatusBadge,
} from "../components/common";
import {
  VaultEmptyState,
  VaultFileList,
  VaultFilePreviewModal,
  VaultHeader,
  VaultJitModal,
} from "../components/vault";
import { THEME } from "../constants/theme";
import { useDocumentVault } from "../hooks/useDocumentVault";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import { AuthUser, supabaseAuthService } from "../services/supabase/supabaseAuthService";
import { VaultFile, VaultFileCategory } from "../types/vault";

const SIZE_PRESETS_MB = [
  { label: "1.8 MB (PDF Standar)", value: 1.8 },
  { label: "4.5 MB (Foto High-Res)", value: 4.5 },
  { label: "12.4 MB (Paket Geospasial)", value: 12.4 },
  { label: "28.5 MB (Arsip Bukti)", value: 28.5 },
];

export default function VaultScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { centeredContainerStyle } = useResponsiveLayout();

  // Status autentikasi pengguna
  const [authUser, setAuthUser] = useState<AuthUser>(() =>
    supabaseAuthService.getCurrentUser()
  );
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);

  useEffect(() => {
    void supabaseAuthService.init();
    const unsub = supabaseAuthService.subscribe((u: AuthUser) => {
      setAuthUser(u);
    });
    return unsub;
  }, []);

  const isGuest = authUser.isGuest;

  // Pratinjau & overflow menu berkas
  const [selectedFile, setSelectedFile] = useState<VaultFile | null>(null);
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);
  const [menuFile, setMenuFile] = useState<VaultFile | null>(null);

  // Modal tambah berkas, JIT permission, buat dokumen kustom, & info keamanan
  const [isAddOptionsVisible, setIsAddOptionsVisible] = useState<boolean>(false);
  const [isJitModalVisible, setIsJitModalVisible] = useState<boolean>(false);
  const [jitActionType, setJitActionType] = useState<"import" | "gallery" | "camera">("import");
  const [isSecuritySheetVisible, setIsSecuritySheetVisible] = useState<boolean>(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(false);
  const [docTitle, setDocTitle] = useState<string>("Laporan_Inspeksi_Infrastruktur");
  const [docNotes, setDocNotes] = useState<string>(
    "Hasil pemeriksaan teknis kerusakan struktur jalan dan drainase oleh tim lapangan."
  );
  const [docCategory, setDocCategory] = useState<VaultFileCategory>("document");
  const [docSizeMb, setDocSizeMb] = useState<number>(4.5);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error" | "info">("success");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (msg: string, type: "success" | "error" | "info" = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToastType(type);
      setToastMessage(msg);
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        setToastMessage(null);
      }, 3600);
    },
    []
  );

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

  // Pastikan tamu tidak melihat dokumen pribadi pengguna lain
  const visibleFiles = useMemo(() => (isGuest ? [] : files), [files, isGuest]);

  const totalSizeBytes = useMemo(() => {
    return visibleFiles.reduce((acc, f) => acc + (f.sizeBytes || 0), 0);
  }, [visibleFiles]);

  // Guard akses autentikasi bila aksi dipicu dalam Mode Tamu
  const requireAuth = useCallback((): boolean => {
    if (supabaseAuthService.getCurrentUser().isGuest) {
      setIsAuthModalVisible(true);
      return false;
    }
    return true;
  }, []);

  const handleOpenFile = useCallback((file: VaultFile) => {
    setSelectedFile(file);
    setIsPreviewVisible(true);
  }, []);

  const handleClosePreview = useCallback(() => {
    setIsPreviewVisible(false);
    setSelectedFile(null);
  }, []);

  const handleOpenAddOptions = useCallback(() => {
    if (!requireAuth()) return;
    setIsAddOptionsVisible(true);
  }, [requireAuth]);

  const handleTriggerImport = useCallback(() => {
    if (!requireAuth()) return;
    setJitActionType("import");
    setIsJitModalVisible(true);
  }, [requireAuth]);

  const handleTriggerImportImage = useCallback(() => {
    if (!requireAuth()) return;
    setJitActionType("gallery");
    setIsJitModalVisible(true);
  }, [requireAuth]);

  const handleTriggerTakePhoto = useCallback(() => {
    if (!requireAuth()) return;
    setJitActionType("camera");
    setIsJitModalVisible(true);
  }, [requireAuth]);

  const handleConfirmImport = useCallback(async () => {
    setIsJitModalVisible(false);
    if (!requireAuth()) return;

    let success = false;
    if (jitActionType === "camera") {
      success = await takeCameraPhoto();
    } else if (jitActionType === "gallery") {
      success = await importImage();
    } else {
      success = await importDocument();
    }
    if (success) {
      showToast("Berkas berhasil disimpan.", "success");
    }
  }, [
    jitActionType,
    importDocument,
    importImage,
    takeCameraPhoto,
    showToast,
    requireAuth,
  ]);

  const handleOpenCreateModal = useCallback(() => {
    if (!requireAuth()) return;
    setIsCreateModalVisible(true);
  }, [requireAuth]);

  const handleSubmitCreateDocument = useCallback(async () => {
    setIsCreateModalVisible(false);
    if (!requireAuth()) return;

    const cleanTitle = docTitle.trim() || `Dokumen_Bukti_${Date.now()}`;
    const timestamp = new Date().toLocaleString("id-ID");
    const structuredContent = `DOKUMEN BUKTI LAPANGAN CIVIC PULSE
Judul Dokumen: ${cleanTitle}
Waktu Pencatatan: ${timestamp}
Kategori Berkas: ${docCategory === "photo" ? "Foto Resolusi Tinggi" : "Dokumen PDF"}
Kapasitas: ${docSizeMb.toFixed(2)} MB
Catatan:
${docNotes.trim() || "-"}`;

    const success = await addDemoReport(
      cleanTitle,
      structuredContent,
      docCategory,
      docSizeMb
    );

    if (success) {
      showToast(`Dokumen "${cleanTitle}" berhasil disimpan.`, "success");
    }
  }, [docTitle, docNotes, docCategory, docSizeMb, addDemoReport, showToast, requireAuth]);

  const handleDeleteFile = useCallback(
    async (id: string) => {
      if (!requireAuth()) return;
      const success = await deleteFile(id);
      if (success) {
        showToast("Berkas berhasil dihapus.", "success");
      }
    },
    [deleteFile, showToast, requireAuth]
  );

  const handleConfirmDeleteFile = useCallback(
    (file: VaultFile) => {
      Alert.alert(
        "Hapus Berkas",
        `Hapus "${file.displayName}" dari penyimpanan dokumen?`,
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Hapus",
            style: "destructive",
            onPress: () => void handleDeleteFile(file.id),
          },
        ]
      );
    },
    [handleDeleteFile]
  );

  const handleUseAsReportEvidence = useCallback(
    (file: VaultFile) => {
      if (!requireAuth()) return;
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
    [router, requireAuth]
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />

      <View style={[styles.contentWrapper, centeredContainerStyle]}>
        {/* Header Minimalis + Summary Strip */}
        <VaultHeader
          onRefresh={refreshFiles}
          onAddFile={handleOpenAddOptions}
          canAddFile={!isGuest}
          isRefreshing={loading}
          isImporting={isImporting}
          totalFiles={visibleFiles.length}
          totalSizeBytes={totalSizeBytes}
          storageStatusLabel={isGuest ? "Terbatas" : "Aman"}
          storageStatusTone={isGuest ? "warning" : "success"}
        />

        <FeedbackToast
          message={toastMessage || error}
          type={error && !toastMessage ? "error" : toastType}
          onDismiss={() => setToastMessage(null)}
        />

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={refreshFiles}
              tintColor={THEME.colors.primary}
              colors={[THEME.colors.primary]}
            />
          }
        >
          {/* Compact Guest Inline Banner (Menggantikan Warning Card Kuning Besar) */}
          {isGuest && (
            <View style={styles.guestInlineBanner}>
              <CivicIcon name="lock" size={16} color={THEME.colors.warning} />
              <Text style={styles.guestInlineText} numberOfLines={2}>
                Akses terbatas. Masuk untuk menambah berkas.
              </Text>
              <TouchableOpacity
                onPress={() => setIsAuthModalVisible(true)}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Masuk"
              >
                <Text style={styles.guestInlineAction}>Masuk</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Daftar Berkas atau Empty State Minimalis */}
          {visibleFiles.length === 0 && !loading ? (
            <VaultEmptyState
              onAddFile={handleOpenAddOptions}
              onPressLogin={() => setIsAuthModalVisible(true)}
              isGuest={isGuest}
              isImporting={isImporting}
            />
          ) : (
            <VaultFileList
              files={visibleFiles}
              onOpenFile={handleOpenFile}
              onOpenFileMenu={(file) => setMenuFile(file)}
            />
          )}

          {/* Ringkasan Keamanan Penyimpanan (Compact Menu, Detail di Bottom Sheet) */}
          <View style={styles.securityMenuWrap}>
            <SettingsSection>
              <SettingsRow
                icon="lock"
                iconColor={THEME.colors.success}
                iconBg={THEME.colors.successBg}
                label="Keamanan Penyimpanan"
                badgeLabel="Aman"
                badgeTone="success"
                showChevron
                isLast
                onPress={() => setIsSecuritySheetVisible(true)}
              />
            </SettingsSection>
          </View>
        </ScrollView>
      </View>

      {/* Overflow Menu Bottom Sheet untuk Item Berkas */}
      <Modal
        visible={menuFile !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuFile(null)}
      >
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setMenuFile(null)}
        >
          <View style={styles.sheetCard} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {menuFile?.displayName}
              </Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setMenuFile(null)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <CivicIcon name="close" size={16} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.sheetList}>
              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  const target = menuFile;
                  setMenuFile(null);
                  if (target) handleOpenFile(target);
                }}
              >
                <View style={[styles.optionIcon, { backgroundColor: THEME.colors.primaryLight }]}>
                  <CivicIcon name="eye" size={18} color={THEME.colors.primary} />
                </View>
                <Text style={styles.optionLabel}>Lihat Berkas</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  const target = menuFile;
                  setMenuFile(null);
                  if (target) handleUseAsReportEvidence(target);
                }}
              >
                <View style={[styles.optionIcon, { backgroundColor: THEME.colors.surfaceMuted }]}>
                  <CivicIcon name="report" size={18} color={THEME.colors.textPrimary} />
                </View>
                <Text style={styles.optionLabel}>Gunakan di Laporan</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  const target = menuFile;
                  setMenuFile(null);
                  if (target) handleConfirmDeleteFile(target);
                }}
              >
                <View style={[styles.optionIcon, { backgroundColor: THEME.colors.dangerBg }]}>
                  <CivicIcon name="trash" size={18} color={THEME.colors.danger} />
                </View>
                <Text style={[styles.optionLabel, { color: THEME.colors.danger }]}>
                  Hapus Berkas
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Bottom Sheet: Tambah Berkas */}
      <Modal
        visible={isAddOptionsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsAddOptionsVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setIsAddOptionsVisible(false)}
        >
          <View style={styles.sheetCard} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Tambah Berkas</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setIsAddOptionsVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <CivicIcon name="close" size={16} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.sheetList}>
              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleTriggerTakePhoto();
                }}
              >
                <View style={[styles.optionIcon, { backgroundColor: THEME.colors.primaryLight }]}>
                  <CivicIcon name="camera" size={18} color={THEME.colors.primary} />
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionLabel}>Ambil Foto</Text>
                  <Text style={styles.optionSub}>Buka kamera perangkat</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleTriggerImportImage();
                }}
              >
                <View style={[styles.optionIcon, { backgroundColor: THEME.colors.successBg }]}>
                  <CivicIcon name="image" size={18} color={THEME.colors.success} />
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionLabel}>Pilih dari Galeri</Text>
                  <Text style={styles.optionSub}>Impor gambar dari perangkat</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleTriggerImport();
                }}
              >
                <View
                  style={[styles.optionIcon, { backgroundColor: THEME.colors.adminAccentLight }]}
                >
                  <CivicIcon name="file" size={18} color={THEME.colors.adminAccent} />
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionLabel}>Pilih Dokumen PDF</Text>
                  <Text style={styles.optionSub}>Impor berkas laporan atau arsip</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                activeOpacity={0.7}
                onPress={() => {
                  setIsAddOptionsVisible(false);
                  handleOpenCreateModal();
                }}
              >
                <View style={[styles.optionIcon, { backgroundColor: THEME.colors.surfaceMuted }]}>
                  <CivicIcon name="edit" size={18} color={THEME.colors.textSecondary} />
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionLabel}>Catatan Bukti</Text>
                  <Text style={styles.optionSub}>Buat berkas catatan lapangan baru</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Bottom Sheet: Detail Keamanan Penyimpanan */}
      <Modal
        visible={isSecuritySheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsSecuritySheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setIsSecuritySheetVisible(false)}
        >
          <View style={styles.sheetCard} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Keamanan Penyimpanan</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setIsSecuritySheetVisible(false)}
              >
                <CivicIcon name="close" size={16} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.securityDetailStatus}>
              <Text style={styles.securityDetailLabel}>Isolasi Berkas</Text>
              <StatusBadge label="Aktif & Terisolasi" tone="success" />
            </View>
            <Text style={styles.securityDetailParagraph}>
              Seluruh berkas bukti yang diimpor disimpan di dalam ruang penyimpanan privat aplikasi
              (Scoped Storage / App Sandbox) sehingga tidak mudah diakses aplikasi lain.
            </Text>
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

      {/* Modal JIT Permission */}
      <VaultJitModal
        visible={isJitModalVisible}
        onConfirm={handleConfirmImport}
        onCancel={() => setIsJitModalVisible(false)}
        actionType={jitActionType}
      />

      {/* Modal Form Buat Catatan Bukti */}
      <Modal
        visible={isCreateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCreateModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Buat Catatan Bukti</Text>
              <TouchableOpacity
                onPress={() => setIsCreateModalVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <CivicIcon name="close" size={16} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Nama dokumen</Text>
              <TextInput
                style={styles.textInput}
                value={docTitle}
                onChangeText={setDocTitle}
                placeholder="Contoh: Bukti_Banjir_Soekarno_Hatta"
                placeholderTextColor={THEME.colors.textTertiary}
              />

              <Text style={styles.fieldLabel}>Kategori</Text>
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
                    Dokumen PDF
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.choicePill, docCategory === "photo" && styles.choicePillActive]}
                  onPress={() => setDocCategory("photo")}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      docCategory === "photo" && styles.choicePillTextActive,
                    ]}
                  >
                    Foto Bukti
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.fieldLabel}>Ukuran berkas</Text>
              <View style={styles.sizeGrid}>
                {SIZE_PRESETS_MB.map((preset) => {
                  const active = docSizeMb === preset.value;
                  return (
                    <TouchableOpacity
                      key={preset.value}
                      style={[styles.sizeChip, active && styles.sizeChipActive]}
                      onPress={() => setDocSizeMb(preset.value)}
                    >
                      <Text style={[styles.sizeChipText, active && styles.sizeChipTextActive]}>
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Catatan</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={docNotes}
                onChangeText={setDocNotes}
                multiline
                numberOfLines={3}
                placeholder="Rincian lokasi dan kondisi..."
                placeholderTextColor={THEME.colors.textTertiary}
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
                onPress={() => void handleSubmitCreateDocument()}
              >
                <Text style={styles.submitModalBtnText}>
                  Simpan ({docSizeMb.toFixed(1)} MB)
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Autentikasi Langsung untuk Tamu */}
      <AuthModal
        visible={isAuthModalVisible}
        initialMode="login"
        onClose={() => setIsAuthModalVisible(false)}
      />

      {/* Bottom Navigation */}
      <FloatingNavBar currentTab="vault" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  contentWrapper: {
    flex: 1,
    width: "100%",
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.screen,
    paddingTop: THEME.spacing.xs,
  },
  guestInlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 11,
    gap: THEME.spacing.sm,
    marginBottom: THEME.spacing.lg,
  },
  guestInlineText: {
    flex: 1,
    fontSize: 13,
    color: "#92400E",
    lineHeight: 18,
  },
  guestInlineAction: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.colors.primary,
    paddingHorizontal: 4,
  },
  securityMenuWrap: {
    marginTop: THEME.spacing.xl,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
    padding: THEME.spacing.lg,
  },
  sheetCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.screen,
    marginBottom: THEME.spacing.sm,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: THEME.spacing.md,
    gap: THEME.spacing.sm,
  },
  sheetTitle: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: THEME.colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetList: {
    gap: THEME.spacing.sm,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: THEME.spacing.md,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.background,
    minHeight: 52,
    gap: THEME.spacing.md,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  optionTextCol: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 14.5,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
  },
  optionSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  securityDetailStatus: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: THEME.colors.background,
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 10,
    marginBottom: THEME.spacing.md,
  },
  securityDetailLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
  },
  securityDetailParagraph: {
    fontSize: 13.5,
    lineHeight: 20,
    color: THEME.colors.textSecondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: THEME.spacing.screen,
  },
  modalCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.screen,
    width: "100%",
    maxWidth: 440,
    maxHeight: "86%",
  },
  modalBody: {
    marginBottom: THEME.spacing.lg,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
    marginBottom: 6,
    marginTop: THEME.spacing.sm,
  },
  textInput: {
    backgroundColor: THEME.colors.background,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: THEME.colors.textPrimary,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  pillRow: {
    flexDirection: "row",
    gap: THEME.spacing.sm,
    marginBottom: THEME.spacing.xs,
  },
  choicePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.background,
    alignItems: "center",
  },
  choicePillActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  choicePillText: {
    fontSize: 13,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
  },
  choicePillTextActive: {
    color: THEME.colors.primary,
    fontWeight: "600",
  },
  sizeGrid: {
    gap: 6,
    marginBottom: THEME.spacing.xs,
  },
  sizeChip: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.background,
  },
  sizeChipActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  sizeChipText: {
    fontSize: 13,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
  },
  sizeChipTextActive: {
    color: THEME.colors.primary,
    fontWeight: "600",
  },
  modalFooter: {
    flexDirection: "row",
    gap: THEME.spacing.md,
  },
  cancelModalBtn: {
    flex: 1,
    backgroundColor: THEME.colors.surfaceMuted,
    minHeight: 44,
    borderRadius: THEME.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelModalBtnText: {
    color: THEME.colors.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
  submitModalBtn: {
    flex: 1.4,
    backgroundColor: THEME.colors.primary,
    minHeight: 44,
    borderRadius: THEME.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  submitModalBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
