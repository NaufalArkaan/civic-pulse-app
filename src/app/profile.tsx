/**
 * Civic Pulse - Modul Profil Pengguna & Autentikasi
 * Screen: ProfileScreen (Manajemen Akun Supabase & Identitas Pelapor)
 * Role: Anggota 1 (Lead System Architect) & Anggota 2 (Lead Frontend Specialist)
 *
 * Desain Minimalis & Ramah Pengguna:
 * - Struktur A: Informasi Akun (Avatar, Nama, Email, Status Tamu/Terdaftar).
 *   Jika belum login: tombol "Masuk" dan "Buat Akun".
 *   Jika login: tombol "Keluar".
 * - Struktur B: Identitas Pelapor (Nama Pelapor, Nomor Telepon, Wilayah Pantau).
 *   NIK opsional dan tersamarkan (masked) demi privasi.
 * - Struktur C: Keamanan & Privasi (Ringkasan sederhana status enkripsi & sinkronisasi).
 * - Struktur D: Pengaturan Akun (Ubah Profil, Keluar / Reset).
 */

import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FloatingNavBar } from "../components/common";
import { AuthModal, AuthModalMode } from "../components/auth/AuthModal";
import { useResponsiveLayout } from "../hooks/useResponsiveLayout";
import { supabaseAuthService, AuthUser } from "../services/supabase/supabaseAuthService";
import { secureStorage } from "../services/secure/secureStorage";
import { SECURE_STORAGE_KEYS } from "../types/secure";
import { maskNIK } from "../utils/fileValidation";
import { isAdminRole } from "../utils/adminAuth";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { centeredContainerStyle } = useResponsiveLayout();

  const [authUser, setAuthUser] = useState<AuthUser>(supabaseAuthService.getCurrentUser());
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  const isAdmin = !authUser.isGuest && isAdminRole(authUser.role);

  // Identitas Pelapor Lokal
  const [storedNIK, setStoredNIK] = useState<string | null>(null);
  const [reporterName, setReporterName] = useState<string>("Warga Civic Pulse");
  const [reporterPhone, setReporterPhone] = useState<string>("");
  const [isEditingReporter, setIsEditingReporter] = useState<boolean>(false);
  const [inputName, setInputName] = useState<string>("");
  const [inputPhone, setInputPhone] = useState<string>("");
  const [inputNIK, setInputNIK] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState<boolean>(false);

  const handleSyncToSupabase = async () => {
    setIsSyncingSupabase(true);
    const res = await supabaseAuthService.syncAccountToSupabase();
    setIsSyncingSupabase(false);

    if (res.success) {
      Alert.alert(
        "Sinkronisasi Berhasil",
        "Akun Anda berhasil disinkronkan ke server Supabase Authentication (Users)!"
      );
    } else {
      Alert.alert(
        "Info Sinkronisasi Supabase",
        res.error || "Gagal menyambung ke server Supabase."
      );
    }
  };

  // Berlangganan perubahan status autentikasi Supabase
  useEffect(() => {
    void supabaseAuthService.init();
    const unsubscribe = supabaseAuthService.onAuthStateChange((user) => {
      setAuthUser(user);
      if (!user.isGuest && user.fullName) {
        setReporterName(user.fullName);
        setInputName(user.fullName);
      }
      if (user.phone) {
        setReporterPhone(user.phone);
        setInputPhone(user.phone);
      }
    });

    return () => unsubscribe();
  }, []);

  // Muat NIK terdaftar dari Hardware Keystore
  useEffect(() => {
    async function loadStoredNIK() {
      const res = await secureStorage.getSensitiveItem(SECURE_STORAGE_KEYS.USER_NIK);
      if (res.success && res.data) {
        setStoredNIK(res.data);
        setInputNIK(res.data);
      }
    }
    void loadStoredNIK();
  }, []);

  const handleOpenAuth = (mode: AuthModalMode) => {
    setAuthModalMode(mode);
    setIsAuthModalVisible(true);
  };

  const handleSaveReporter = async () => {
    const cleanName = inputName.trim() || authUser.fullName || "Warga Civic";
    const cleanPhone = inputPhone.trim();
    const cleanNik = inputNIK.trim();

    if (cleanNik.length > 0 && cleanNik.length < 10) {
      Alert.alert("Validasi NIK", "Jika diisi, NIK / ID Pelapor minimal 10-16 digit angka.");
      return;
    }

    setLoading(true);
    try {
      if (cleanNik.length > 0) {
        await secureStorage.setSensitiveItem(SECURE_STORAGE_KEYS.USER_NIK, cleanNik);
        setStoredNIK(cleanNik);
      }

      await supabaseAuthService.updateProfile(cleanName, cleanPhone);
      setReporterName(cleanName);
      setReporterPhone(cleanPhone);
      setIsEditingReporter(false);
      Alert.alert("Sukses", "Identitas pelapor berhasil diperbarui.");
    } catch {
      Alert.alert("Gagal", "Terjadi kesalahan saat menyimpan data identitas.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Konfirmasi Keluar", "Apakah Anda yakin ingin keluar dari akun ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Keluar",
        style: "destructive",
        onPress: async () => {
          setLoading(true);
          await supabaseAuthService.signOut();
          setLoading(false);
          Alert.alert("Selesai", "Anda sekarang berada dalam Mode Tamu.");
        },
      },
    ]);
  };

  const displayNIK = storedNIK ? maskNIK(storedNIK) : "Belum diisi (Opsional)";
  const initialLetters = (authUser.fullName || "Warga")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="dark" />

      <View style={[styles.contentWrapper, centeredContainerStyle]}>
        {/* Header Bersih */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profil</Text>
          <Text style={styles.headerSubtitle}>Kelola akun dan identitas pelaporan</Text>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* A. Kartu Informasi Akun */}
          <View style={styles.accountCard}>
            <View style={styles.avatarRow}>
              <View
                style={[
                  styles.avatarCircle,
                  authUser.isGuest && styles.avatarGuest,
                  isAdmin && styles.avatarAdmin,
                ]}
              >
                <Text style={styles.avatarText}>
                  {authUser.isGuest ? "G" : isAdmin ? "🛡️" : initialLetters}
                </Text>
              </View>

              <View style={styles.accountMeta}>
                <Text style={styles.accountName} numberOfLines={1}>
                  {authUser.fullName}
                </Text>
                <Text style={styles.accountEmail} numberOfLines={1}>
                  {authUser.isGuest ? "Mode Tamu (Tanpa Akun)" : authUser.email}
                </Text>
                <View
                  style={[
                    styles.accountStatusBadge,
                    authUser.isGuest
                      ? styles.statusBadgeGuest
                      : isAdmin
                      ? styles.statusBadgeAdmin
                      : styles.statusBadgeRegistered,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: authUser.isGuest
                          ? "#D97706"
                          : isAdmin
                          ? "#4338CA"
                          : "#059669",
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color: authUser.isGuest
                          ? "#D97706"
                          : isAdmin
                          ? "#4338CA"
                          : "#059669",
                      },
                    ]}
                  >
                    {authUser.isGuest
                      ? "Tamu (Read-Only)"
                      : isAdmin
                      ? "Admin / Koordinator BPBD"
                      : "Warga Terverifikasi"}
                  </Text>
                </View>
              </View>
            </View>

            {/* Opsi Auth Masuk / Daftar jika Mode Tamu */}
            {authUser.isGuest ? (
              <View style={styles.guestCtaBox}>
                <Text style={styles.guestCtaDesc}>
                  Masuk atau buat akun untuk menautkan laporan dan menyimpan identitas secara permanen.
                </Text>
                <View style={styles.guestBtnRow}>
                  <TouchableOpacity
                    style={styles.guestLoginBtn}
                    onPress={() => handleOpenAuth("login")}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.guestLoginBtnText}>Masuk Akun</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.guestRegisterBtn}
                    onPress={() => handleOpenAuth("register")}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.guestRegisterBtnText}>Buat Akun</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.adminPortalLinkBtn}
                  onPress={() => handleOpenAuth("admin_login")}
                  activeOpacity={0.8}
                >
                  <Text style={styles.adminPortalLinkText}>
                    🛡️ Masuk Portal Admin / Petugas BPBD
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                {isAdmin && (
                  <TouchableOpacity
                    style={styles.openAdminPanelBtn}
                    onPress={() => router.push("/admin" as any)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.openAdminPanelBtnText}>
                      🛡️ Buka Panel Admin & Moderasi Bencana →
                    </Text>
                  </TouchableOpacity>
                )}

                <View style={styles.syncCardRow}>
                  <TouchableOpacity
                    style={styles.syncSupabaseBtn}
                    onPress={handleSyncToSupabase}
                    disabled={isSyncingSupabase}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.syncSupabaseBtnText}>
                      {isSyncingSupabase ? "Menyelaraskan..." : "☁️ Sinkronkan ke Supabase"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.signOutHeaderBtn}
                    onPress={handleLogout}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.signOutHeaderBtnText}>Keluar Akun</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* B. Identitas Pelapor */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Identitas Pelapor</Text>
                <Text style={styles.sectionDesc}>Informasi yang dicantumkan saat membuat laporan</Text>
              </View>
              {!isEditingReporter && (
                <TouchableOpacity
                  onPress={() => {
                    setInputName(reporterName);
                    setInputPhone(reporterPhone);
                    setInputNIK(storedNIK || "");
                    setIsEditingReporter(true);
                  }}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.editLink}>Ubah</Text>
                </TouchableOpacity>
              )}
            </View>

            {isEditingReporter ? (
              <View style={styles.editForm}>
                <Text style={styles.inputLabel}>Nama Pelapor</Text>
                <TextInput
                  style={styles.textInput}
                  value={inputName}
                  onChangeText={setInputName}
                  placeholder="Nama pelapor..."
                  placeholderTextColor="#94A3B8"
                  editable={!loading}
                />

                <Text style={styles.inputLabel}>Nomor Telepon</Text>
                <TextInput
                  style={styles.textInput}
                  value={inputPhone}
                  onChangeText={setInputPhone}
                  placeholder="081234567890"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  editable={!loading}
                />

                <Text style={styles.inputLabel}>NIK / ID Petugas (Opsional)</Text>
                <TextInput
                  style={styles.textInput}
                  value={inputNIK}
                  onChangeText={setInputNIK}
                  placeholder="3507123456780001"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  maxLength={16}
                  editable={!loading}
                />

                <View style={styles.editActionsRow}>
                  <TouchableOpacity
                    style={styles.cancelActionBtn}
                    onPress={() => setIsEditingReporter(false)}
                    disabled={loading}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cancelActionBtnText}>Batal</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.saveActionBtn}
                    onPress={handleSaveReporter}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveActionBtnText}>Simpan</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.identityList}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nama Pelapor</Text>
                  <Text style={styles.infoValue}>{reporterName}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Nomor Kontak</Text>
                  <Text style={styles.infoValue}>{reporterPhone || "Belum diisi"}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Wilayah Pantau</Text>
                  <Text style={styles.infoValue}>Malang Raya, Jawa Timur</Text>
                </View>

                <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.infoLabel}>NIK Terdaftar</Text>
                  <Text style={styles.infoValueMuted}>{displayNIK}</Text>
                </View>
              </View>
            )}
          </View>

          {/* C. Keamanan & Privasi Ringkas */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Keamanan & Privasi</Text>
            <Text style={styles.sectionDesc}>Perlindungan data dan status sinkronisasi</Text>

            <View style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <Text style={styles.settingTitle}>Penyimpanan Berkas</Text>
                <Text style={styles.settingSubtitle}>Dokumen bukti diisolasi dalam sandbox perangkat</Text>
              </View>
              <View style={styles.badgeActive}>
                <Text style={styles.badgeActiveText}>Aman</Text>
              </View>
            </View>

            <View style={[styles.settingItem, { borderBottomWidth: 0 }]}>
              <View style={styles.settingLeft}>
                <Text style={styles.settingTitle}>Sinkronisasi Cloud</Text>
                <Text style={styles.settingSubtitle}>Terkoneksi ke Supabase Database & Realtime</Text>
              </View>
              <View style={styles.badgeActive}>
                <Text style={styles.badgeActiveText}>Aktif</Text>
              </View>
            </View>
          </View>

          <Text style={styles.appFooterText}>Civic Pulse v1.0.0 • SDG 11 Tanggap Bencana</Text>
        </ScrollView>
      </View>

      {/* Modal Dialog Masuk / Daftar */}
      <AuthModal
        visible={isAuthModalVisible}
        initialMode={authModalMode}
        onClose={() => setIsAuthModalVisible(false)}
        onSuccess={() => {
          Alert.alert("Berhasil", "Sesi autentikasi Anda telah aktif.");
        }}
      />

      {/* Floating Bottom Navigation Bar (4 Tab) */}
      <FloatingNavBar currentTab="profile" />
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
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
  },
  accountCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarGuest: {
    backgroundColor: "#64748B",
  },
  avatarAdmin: {
    backgroundColor: "#312E81",
  },
  avatarText: {
    fontSize: 19,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  accountMeta: {
    flex: 1,
  },
  accountName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  accountEmail: {
    fontSize: 12.5,
    color: "#64748B",
    marginTop: 1,
  },
  accountStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 6,
    gap: 5,
  },
  statusBadgeGuest: {
    backgroundColor: "#FEF3C7",
  },
  statusBadgeRegistered: {
    backgroundColor: "#ECFDF5",
  },
  statusBadgeAdmin: {
    backgroundColor: "#EEF2FF",
  },
  adminPortalLinkBtn: {
    marginTop: 10,
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  adminPortalLinkText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#312E81",
  },
  openAdminPanelBtn: {
    marginTop: 14,
    backgroundColor: "#312E81",
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  openAdminPanelBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  guestCtaBox: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  guestCtaDesc: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 16,
    marginBottom: 10,
  },
  guestBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
  guestLoginBtn: {
    flex: 1,
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  guestLoginBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  guestRegisterBtn: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  guestRegisterBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2563EB",
  },
  signOutHeaderBtn: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    alignItems: "center",
  },
  signOutHeaderBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#DC2626",
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  sectionDesc: {
    fontSize: 11.5,
    color: "#94A3B8",
    marginTop: 1,
  },
  editLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2563EB",
    marginTop: 2,
  },
  identityList: {
    marginTop: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  infoLabel: {
    fontSize: 12.5,
    color: "#64748B",
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },
  infoValueMuted: {
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "500",
  },
  editForm: {
    marginTop: 6,
    gap: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: -4,
  },
  textInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: "#0F172A",
  },
  editActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  cancelActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
  },
  cancelActionBtnText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#475569",
  },
  saveActionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#2563EB",
  },
  saveActionBtnText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  settingItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  settingLeft: {
    flex: 1,
    marginRight: 10,
  },
  settingTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1E293B",
  },
  settingSubtitle: {
    fontSize: 11.5,
    color: "#94A3B8",
    marginTop: 2,
  },
  badgeActive: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeActiveText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#059669",
  },
  appFooterText: {
    textAlign: "center",
    fontSize: 11.5,
    color: "#94A3B8",
    marginTop: 6,
    marginBottom: 12,
  },
  syncCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    gap: 8,
  },
  syncSupabaseBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    backgroundColor: "#F0FDF4",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#BBF7D0",
    alignItems: "center",
  },
  syncSupabaseBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#16A34A",
  },
});
