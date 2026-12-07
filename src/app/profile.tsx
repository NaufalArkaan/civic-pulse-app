/**
 * Civic Pulse - Modul Profil Pengguna & Pengaturan Akun
 * Screen: ProfileScreen (Modern Minimalist Civic Tech Redesign)
 *
 * Konsisten lintas peran:
 * - Guest Mode: Header ringkas, Masuk / Daftar, Masuk sebagai Petugas (shield icon),
 *   menu Identitas Pelapor, dan pengaturan Keamanan & Privasi.
 * - Warga Terverifikasi: Header compact dengan badge "Terverifikasi" + icon button edit,
 *   daftar Identitas Pelapor terkelompok, menu Keamanan & Sinkronisasi Data, dan Keluar Akun.
 * - Admin BPBD: Struktur identik dengan aksen indigo (#4338CA), shield avatar,
 *   badge "Admin BPBD", dan menu ringkas "Panel Admin".
 */

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthModal, AuthModalMode } from "../components/auth/AuthModal";
import {
  CivicIcon,
  FloatingNavBar,
  SettingsRow,
  SettingsSection,
  StatusBadge,
} from "../components/common";
import { THEME } from "../constants/theme";
import { useNetworkState } from "../hooks/useNetworkState";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import { secureStorage } from "../services/secure/secureStorage";
import { AuthUser, supabaseAuthService } from "../services/supabase/supabaseAuthService";
import { SECURE_STORAGE_KEYS } from "../types/secure";
import { isAdminRole } from "../utils/adminAuth";
import { maskNIK } from "../utils/fileValidation";

type DetailSheetTopic = "storage" | "sync" | "privacy" | null;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { centeredContainerStyle } = useResponsiveLayout();
  const { isConnected } = useNetworkState();

  const [authUser, setAuthUser] = useState<AuthUser>(() =>
    supabaseAuthService.getCurrentUser()
  );
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  // Identitas pelapor
  const [storedNIK, setStoredNIK] = useState<string | null>(null);
  const [reporterName, setReporterName] = useState<string>("Warga Civic Pulse");
  const [reporterPhone, setReporterPhone] = useState<string>("");
  const [isEditModalVisible, setIsEditModalVisible] = useState<boolean>(false);
  const [inputName, setInputName] = useState<string>("");
  const [inputPhone, setInputPhone] = useState<string>("");
  const [inputNIK, setInputNIK] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [detailTopic, setDetailTopic] = useState<DetailSheetTopic>(null);

  const isGuest = authUser.isGuest;
  const isAdmin = !isGuest && isAdminRole(authUser.role);
  const hasServerJwt = Boolean(supabaseAuthService.getJwtAccessToken());
  const isAccountSynced = !isGuest && (hasServerJwt || Boolean(authUser.isSyncedWithServer));

  useEffect(() => {
    void supabaseAuthService.init();
    const unsubscribe = supabaseAuthService.onAuthStateChange((user) => {
      setAuthUser(user);
      if (!user.isGuest && user.fullName) {
        setReporterName(user.fullName);
      }
      if (user.phone !== undefined) {
        setReporterPhone(user.phone || "");
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    async function loadStoredNIK() {
      const res = await secureStorage.getSensitiveItem(SECURE_STORAGE_KEYS.USER_NIK);
      if (res.success && res.data) {
        setStoredNIK(res.data);
      }
    }
    void loadStoredNIK();
  }, []);

  const handleOpenAuth = (mode: AuthModalMode) => {
    setAuthModalMode(mode);
    setIsAuthModalVisible(true);
  };

  const handleOpenEditSheet = () => {
    if (isGuest) {
      handleOpenAuth("login");
      return;
    }
    setInputName(reporterName || authUser.fullName || "");
    setInputPhone(reporterPhone || authUser.phone || "");
    setInputNIK(storedNIK || "");
    setIsEditModalVisible(true);
  };

  const handleSaveReporter = async () => {
    const cleanName = inputName.trim() || authUser.fullName || "Warga";
    const cleanPhone = inputPhone.trim();
    const cleanNik = inputNIK.trim();

    if (cleanNik.length > 0 && cleanNik.length < 10) {
      Alert.alert("Validasi NIK", "Jika diisi, NIK minimal 10–16 digit angka.");
      return;
    }

    setSaving(true);
    try {
      if (cleanNik.length > 0) {
        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.USER_NIK, cleanNik);
        setStoredNIK(cleanNik);
      } else if (storedNIK) {
        await secureStorage.deleteSensitiveItem(SECURE_STORAGE_KEYS.USER_NIK);
        setStoredNIK(null);
      }

      await supabaseAuthService.updateProfile(cleanName, cleanPhone);
      setReporterName(cleanName);
      setReporterPhone(cleanPhone);
      setIsEditModalVisible(false);
    } catch {
      Alert.alert("Gagal", "Tidak dapat menyimpan perubahan profil.");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncData = async () => {
    if (isGuest) {
      handleOpenAuth("login");
      return;
    }
    if (!isConnected) {
      Alert.alert("Sedang Offline", "Hubungkan ke internet untuk menyinkronkan data akun.");
      return;
    }

    setIsSyncing(true);
    try {
      const res = await supabaseAuthService.syncAccountToSupabase();
      if (res.success) {
        Alert.alert("Sinkronisasi Berhasil", "Data akun Anda telah tersinkron dengan server.");
      } else {
        Alert.alert(
          "Sinkronisasi Data",
          res.error || "Gagal menyinkronkan data akun saat ini."
        );
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Keluar Akun", "Anda yakin ingin keluar dari akun ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Keluar",
        style: "destructive",
        onPress: async () => {
          setSaving(true);
          await supabaseAuthService.signOut();
          setSaving(false);
        },
      },
    ]);
  };

  const initialLetters = (authUser.fullName || "Warga")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Status sinkronisasi aktual berdasarkan kondisi jaringan & sesi nyata
  const syncStatusLabel = isSyncing
    ? "Menyinkronkan..."
    : isGuest
    ? "Perlu Masuk"
    : !isConnected
    ? "Offline"
    : isAccountSynced
    ? "Tersinkron"
    : "Lokal";

  const syncStatusTone = isSyncing
    ? "primary"
    : isGuest || !isConnected
    ? "warning"
    : isAccountSynced
    ? "success"
    : "warning";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />

      <View style={[styles.contentWrapper, centeredContainerStyle]}>
        {/* Header Minimalis Tanpa Subjudul Berlebihan */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Profil</Text>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* A. Profile Header Card — Compact & Konsisten antar Guest / Citizen / Admin */}
          <View style={styles.profileSurface}>
            <View style={styles.profileHeaderRow}>
              <View
                style={[
                  styles.avatar,
                  isGuest
                    ? styles.avatarGuest
                    : isAdmin
                    ? styles.avatarAdmin
                    : styles.avatarCitizen,
                ]}
              >
                {isGuest ? (
                  <CivicIcon name="user" size={22} color={THEME.colors.textSecondary} />
                ) : isAdmin ? (
                  <CivicIcon name="shield" size={22} color="#FFFFFF" />
                ) : (
                  <Text style={styles.avatarInitials}>{initialLetters}</Text>
                )}
              </View>

              <View style={styles.profileIdentity}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {isGuest ? "Warga Tamu" : authUser.fullName}
                </Text>
                {!isGuest && (
                  <Text style={styles.profileEmail} numberOfLines={1}>
                    {authUser.email}
                  </Text>
                )}
                <View style={styles.badgeRow}>
                  <StatusBadge
                    label={isGuest ? "Mode Tamu" : isAdmin ? "Admin BPBD" : "Terverifikasi"}
                    tone={isGuest ? "warning" : isAdmin ? "admin" : "success"}
                    showDot
                  />
                </View>
              </View>

              {!isGuest && (
                <TouchableOpacity
                  style={styles.iconEditBtn}
                  onPress={handleOpenEditSheet}
                  activeOpacity={0.7}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel="Ubah profil"
                >
                  <CivicIcon name="edit" size={18} color={THEME.colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Guest Actions: Ringkas & Langsung */}
            {isGuest && (
              <View style={styles.guestActionsBlock}>
                <Text style={styles.guestHintText}>Masuk untuk mengakses seluruh fitur.</Text>

                <View style={styles.guestBtnRow}>
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => handleOpenAuth("login")}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel="Masuk"
                  >
                    <Text style={styles.primaryBtnText}>Masuk</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => handleOpenAuth("register")}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Daftar"
                  >
                    <Text style={styles.secondaryBtnText}>Daftar</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.officerTextBtn}
                  onPress={() => handleOpenAuth("admin_login")}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Masuk sebagai Petugas"
                >
                  <CivicIcon name="shield" size={16} color={THEME.colors.adminAccent} />
                  <Text style={styles.officerTextBtnLabel}>Masuk sebagai Petugas</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Akses Khusus Admin BPBD (Ringkas & Konsisten dengan Grouped Menu) */}
          {isAdmin && (
            <SettingsSection>
              <SettingsRow
                icon="dashboard"
                iconColor={THEME.colors.adminAccent}
                iconBg={THEME.colors.adminAccentLight}
                label="Panel Admin"
                badgeLabel="BPBD"
                badgeTone="admin"
                showChevron
                isLast
                onPress={() => router.push("/admin" as any)}
              />
            </SettingsSection>
          )}

          {/* B. Identitas Pelapor */}
          {isGuest ? (
            <SettingsSection title="Akun">
              <SettingsRow
                icon="user"
                iconColor={THEME.colors.textSecondary}
                iconBg={THEME.colors.surfaceMuted}
                label="Identitas Pelapor"
                badgeLabel="Perlu Masuk"
                badgeTone="neutral"
                showChevron
                isLast
                onPress={() => handleOpenAuth("login")}
              />
            </SettingsSection>
          ) : (
            <SettingsSection
              title="Identitas Pelapor"
              actionLabel="Ubah"
              onActionPress={handleOpenEditSheet}
            >
              <SettingsRow
                icon="user"
                iconColor={isAdmin ? THEME.colors.adminAccent : THEME.colors.primary}
                iconBg={isAdmin ? THEME.colors.adminAccentLight : THEME.colors.primaryLight}
                label="Nama lengkap"
                value={reporterName || authUser.fullName}
              />
              <SettingsRow
                icon="phone"
                iconColor={THEME.colors.textSecondary}
                iconBg={THEME.colors.surfaceMuted}
                label="Nomor kontak"
                value={reporterPhone || "Belum diisi"}
                valueMuted={!reporterPhone}
              />
              <SettingsRow
                icon="map-pin"
                iconColor={THEME.colors.textSecondary}
                iconBg={THEME.colors.surfaceMuted}
                label="Wilayah pantau"
                value="Malang Raya, Jawa Timur"
              />
              <SettingsRow
                icon="id-card"
                iconColor={THEME.colors.textSecondary}
                iconBg={THEME.colors.surfaceMuted}
                label="NIK (opsional)"
                value={storedNIK ? maskNIK(storedNIK) : "Belum diisi"}
                valueMuted={!storedNIK}
                isLast
              />
            </SettingsSection>
          )}

          {/* C. Keamanan & Privasi (Grouped Settings Ringkas, Detail di Bottom Sheet) */}
          <SettingsSection title="Keamanan & Privasi">
            <SettingsRow
              icon="lock"
              iconColor={THEME.colors.success}
              iconBg={THEME.colors.successBg}
              label="Penyimpanan & Keamanan"
              badgeLabel="Aman"
              badgeTone="success"
              showChevron
              onPress={() => setDetailTopic("storage")}
            />
            <SettingsRow
              icon="cloud"
              iconColor={THEME.colors.primary}
              iconBg={THEME.colors.primaryLight}
              label="Sinkronisasi Data"
              badgeLabel={syncStatusLabel}
              badgeTone={syncStatusTone}
              showChevron
              disabled={isSyncing}
              onPress={() => {
                if (isGuest) {
                  setDetailTopic("sync");
                } else {
                  void handleSyncData();
                }
              }}
            />
            <SettingsRow
              icon="shield"
              iconColor={THEME.colors.textSecondary}
              iconBg={THEME.colors.surfaceMuted}
              label="Privasi Akun"
              badgeLabel={storedNIK ? "Tersamarkan" : "Aktif"}
              badgeTone="neutral"
              showChevron
              isLast
              onPress={() => setDetailTopic("privacy")}
            />
          </SettingsSection>

          {/* D. Tombol Keluar Akun di Bagian Bawah (Hanya untuk User Terautentikasi) */}
          {!isGuest && (
            <TouchableOpacity
              style={[styles.logoutBtn, saving && styles.btnDisabled]}
              onPress={handleLogout}
              disabled={saving}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Keluar Akun"
            >
              <CivicIcon name="logout" size={18} color={THEME.colors.danger} />
              <Text style={styles.logoutBtnText}>Keluar Akun</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.versionFooter}>Civic Pulse v1.0</Text>
        </ScrollView>
      </View>

      {/* Bottom Sheet: Ubah Identitas Pelapor */}
      <Modal
        visible={isEditModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.sheetBackdrop}
        >
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Ubah Identitas</Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setIsEditModalVisible(false)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <CivicIcon name="close" size={16} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Nama lengkap</Text>
              <TextInput
                style={styles.textInput}
                value={inputName}
                onChangeText={setInputName}
                placeholder="Nama lengkap"
                placeholderTextColor={THEME.colors.textTertiary}
                editable={!saving}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Nomor kontak</Text>
              <TextInput
                style={styles.textInput}
                value={inputPhone}
                onChangeText={setInputPhone}
                placeholder="081234567890"
                placeholderTextColor={THEME.colors.textTertiary}
                keyboardType="phone-pad"
                editable={!saving}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>NIK (opsional)</Text>
              <TextInput
                style={styles.textInput}
                value={inputNIK}
                onChangeText={setInputNIK}
                placeholder="16 digit NIK"
                placeholderTextColor={THEME.colors.textTertiary}
                keyboardType="numeric"
                maxLength={16}
                editable={!saving}
              />
            </View>

            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={styles.sheetCancelBtn}
                onPress={() => setIsEditModalVisible(false)}
                disabled={saving}
                activeOpacity={0.75}
              >
                <Text style={styles.sheetCancelText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.sheetSaveBtn, saving && styles.btnDisabled]}
                onPress={() => void handleSaveReporter()}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetSaveText}>Simpan</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Bottom Sheet: Detail Teknis Keamanan, Penyimpanan, & Privasi */}
      <Modal
        visible={detailTopic !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTopic(null)}
      >
        <TouchableOpacity
          style={styles.sheetBackdrop}
          activeOpacity={1}
          onPress={() => setDetailTopic(null)}
        >
          <View style={styles.sheetCard} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {detailTopic === "storage"
                  ? "Penyimpanan & Keamanan"
                  : detailTopic === "sync"
                  ? "Sinkronisasi Data"
                  : "Privasi Akun"}
              </Text>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setDetailTopic(null)}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <CivicIcon name="close" size={16} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {detailTopic === "storage" && (
              <View style={styles.detailBody}>
                <View style={styles.detailStatusRow}>
                  <Text style={styles.detailStatusLabel}>Status Penyimpanan</Text>
                  <StatusBadge label="Terisolasi & Aman" tone="success" />
                </View>
                <Text style={styles.detailParagraph}>
                  Berkas bukti laporan disimpan pada direktori privat perangkat (Scoped Storage /
                  App Sandbox) yang tidak dapat diakses langsung oleh aplikasi lain. Token sesi dan
                  data sensitif seperti NIK dilindungi oleh penyimpanan terenkripsi perangkat
                  (Hardware Keystore).
                </Text>
              </View>
            )}

            {detailTopic === "sync" && (
              <View style={styles.detailBody}>
                <View style={styles.detailStatusRow}>
                  <Text style={styles.detailStatusLabel}>Status Koneksi</Text>
                  <StatusBadge
                    label={isConnected ? "Online" : "Offline"}
                    tone={isConnected ? "success" : "warning"}
                  />
                </View>
                <Text style={styles.detailParagraph}>
                  Masuk ke akun Anda untuk menyinkronkan profil dan laporan secara otomatis antar
                  perangkat saat koneksi internet tersedia.
                </Text>
                {isGuest && (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => {
                      setDetailTopic(null);
                      handleOpenAuth("login");
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.primaryBtnText}>Masuk Sekarang</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {detailTopic === "privacy" && (
              <View style={styles.detailBody}>
                <View style={styles.detailStatusRow}>
                  <Text style={styles.detailStatusLabel}>Perlindungan NIK</Text>
                  <StatusBadge
                    label={storedNIK ? "Tersamarkan" : "Tidak Disimpan"}
                    tone={storedNIK ? "success" : "neutral"}
                  />
                </View>
                <Text style={styles.detailParagraph}>
                  NIK bersifat opsional, hanya disimpan secara terenkripsi di perangkat Anda, dan
                  selalu disamarkan pada tampilan layar. Data pribadi tidak dibagikan ke publik.
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal Autentikasi */}
      <AuthModal
        visible={isAuthModalVisible}
        initialMode={authModalMode}
        onClose={() => setIsAuthModalVisible(false)}
      />

      {/* Bottom Navigation */}
      <FloatingNavBar currentTab="profile" />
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
  header: {
    paddingHorizontal: THEME.spacing.screen,
    paddingTop: THEME.spacing.lg,
    paddingBottom: THEME.spacing.md,
  },
  pageTitle: {
    fontSize: THEME.typography.pageTitle.fontSize,
    fontWeight: THEME.typography.pageTitle.fontWeight,
    lineHeight: THEME.typography.pageTitle.lineHeight,
    letterSpacing: THEME.typography.pageTitle.letterSpacing,
    color: THEME.colors.textPrimary,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.screen,
    paddingTop: THEME.spacing.xs,
  },
  profileSurface: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: THEME.spacing.xl,
  },
  profileHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: THEME.spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarGuest: {
    backgroundColor: THEME.colors.surfaceMuted,
  },
  avatarCitizen: {
    backgroundColor: THEME.colors.primary,
  },
  avatarAdmin: {
    backgroundColor: THEME.colors.adminAccent,
  },
  avatarInitials: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  profileIdentity: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: "600",
    color: THEME.colors.textPrimary,
  },
  profileEmail: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    marginTop: 6,
    alignItems: "flex-start",
  },
  iconEditBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.colors.background,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  guestActionsBlock: {
    marginTop: THEME.spacing.lg,
    paddingTop: THEME.spacing.md,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.divider,
  },
  guestHintText: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    marginBottom: THEME.spacing.md,
  },
  guestBtnRow: {
    flexDirection: "row",
    gap: THEME.spacing.md,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: THEME.spacing.lg,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: THEME.colors.primaryLight,
    borderRadius: THEME.radius.md,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: THEME.spacing.lg,
  },
  secondaryBtnText: {
    color: THEME.colors.primary,
    fontSize: 14,
    fontWeight: "600",
  },
  officerTextBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: THEME.spacing.sm,
    marginTop: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
    minHeight: 40,
  },
  officerTextBtnLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    color: THEME.colors.adminAccent,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: THEME.spacing.sm,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: THEME.radius.md,
    minHeight: 48,
    marginBottom: THEME.spacing.lg,
  },
  logoutBtnText: {
    fontSize: 14.5,
    fontWeight: "600",
    color: THEME.colors.danger,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  versionFooter: {
    textAlign: "center",
    fontSize: 12,
    color: THEME.colors.textTertiary,
    marginBottom: THEME.spacing.sm,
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
    marginBottom: THEME.spacing.lg,
  },
  sheetTitle: {
    fontSize: 17,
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
  fieldGroup: {
    marginBottom: THEME.spacing.md,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: THEME.colors.textSecondary,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: THEME.colors.background,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: THEME.colors.textPrimary,
  },
  sheetActions: {
    flexDirection: "row",
    gap: THEME.spacing.md,
    marginTop: THEME.spacing.sm,
  },
  sheetCancelBtn: {
    flex: 1,
    backgroundColor: THEME.colors.surfaceMuted,
    borderRadius: THEME.radius.md,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetCancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: THEME.colors.textSecondary,
  },
  sheetSaveBtn: {
    flex: 1.4,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetSaveText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  detailBody: {
    gap: THEME.spacing.md,
  },
  detailStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: THEME.spacing.sm,
    paddingHorizontal: THEME.spacing.md,
    backgroundColor: THEME.colors.background,
    borderRadius: THEME.radius.md,
  },
  detailStatusLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    color: THEME.colors.textPrimary,
  },
  detailParagraph: {
    fontSize: 13.5,
    lineHeight: 20,
    color: THEME.colors.textSecondary,
  },
});
