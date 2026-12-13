/**
 * Civic Pulse - Modul Otentikasi
 * Component: AuthModal (Dialog Masuk, Daftar & Pemulihan Akun Supabase)
 * Role: Anggota 2 (Lead Frontend & Performance Specialist)
 */

import React, { useEffect, useState, memo } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { supabaseAuthService } from "../../services/supabase/supabaseAuthService";
import { DEFAULT_ADMIN_ACCOUNT } from "../../utils/adminAuth";

export type AuthModalMode = "login" | "register" | "forgot" | "admin_login";

interface AuthModalProps {
  visible: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AuthModal = memo(function AuthModal({
  visible,
  initialMode = "login",
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Sinkronisasi initialMode setiap kali modal dibuka agar tombol Masuk / Daftar / Portal Admin selalu tepat
  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [visible, initialMode]);

  const handleReset = () => {
    setEmail("");
    setPassword("");
    setFullName("");
    setPhone("");
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const res = await supabaseAuthService.signIn(email, password);
        if (res.success) {
          handleClose();
          onSuccess?.();
        } else {
          setErrorMessage(res.error || "Gagal masuk ke akun.");
        }
      } else if (mode === "admin_login") {
        const res = await supabaseAuthService.signInAsAdmin(email, password);
        if (res.success) {
          handleClose();
          onSuccess?.();
        } else {
          setErrorMessage(res.error || "Gagal masuk ke Portal Admin.");
        }
      } else if (mode === "register") {
        const res = await supabaseAuthService.signUp(email, password, fullName, phone);
        if (res.success) {
          const registeredEmail = res.user?.email || email.trim().toLowerCase();
          // Jangan langsung mengarahkan ke Dashboard setelah registrasi:
          // pindahkan ke tab Masuk dengan email terisi agar pengguna login eksplisit via Supabase Auth
          setEmail(registeredEmail);
          setPassword("");
          setFullName("");
          setPhone("");
          setMode("login");
          setSuccessMessage(
            res.message ||
              "Pendaftaran berhasil! Silakan masuk menggunakan email dan kata sandi Anda."
          );
        } else {
          setErrorMessage(res.error || "Gagal mendaftar.");
        }
      } else if (mode === "forgot") {
        const res = await supabaseAuthService.resetPassword(email);
        if (res.success) {
          setSuccessMessage("Instruksi pemulihan kata sandi telah dikirim ke email Anda.");
        } else {
          setErrorMessage(res.error || "Gagal memproses permintaan.");
        }
      }
    } catch {
      setErrorMessage("Terjadi gangguan koneksi jaringan.");
    } finally {
      setLoading(false);
    }
  };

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
          <View style={styles.card}>
            {/* Header Dialog */}
            <View style={styles.header}>
              <View>
                <Text style={styles.modalTitle}>
                  {mode === "login"
                    ? "Masuk Akun"
                    : mode === "register"
                    ? "Daftar Akun Warga"
                    : mode === "admin_login"
                    ? "Portal Petugas BPBD"
                    : "Lupa Kata Sandi"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {mode === "login"
                    ? "Masuk untuk menyinkronkan laporan Anda"
                    : mode === "register"
                    ? "Buat akun untuk identitas pelaporan resmi"
                    : mode === "admin_login"
                    ? "Akses khusus verifikasi bencana & manajemen zona"
                    : "Masukkan email terdaftar untuk reset sandi"}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={handleClose}
                disabled={loading}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Tutup dialog autentikasi"
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Segmented Mode Selector (Hanya untuk Login / Daftar Warga) */}
            {mode !== "forgot" && mode !== "admin_login" && (
              <View style={styles.modeTabs}>
                <TouchableOpacity
                  style={[styles.modeTab, mode === "login" && styles.modeTabActive]}
                  onPress={() => {
                    setMode("login");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Tab Masuk"
                  accessibilityState={{ selected: mode === "login" }}
                >
                  <Text style={[styles.modeTabText, mode === "login" && styles.modeTabTextActive]}>
                    Masuk
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modeTab, mode === "register" && styles.modeTabActive]}
                  onPress={() => {
                    setMode("register");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Tab Daftar Baru"
                  accessibilityState={{ selected: mode === "register" }}
                >
                  <Text
                    style={[styles.modeTabText, mode === "register" && styles.modeTabTextActive]}
                  >
                    Daftar Baru
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <ScrollView
              style={styles.scrollForm}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Feedback Alert */}
              {errorMessage && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              )}

              {successMessage && (
                <View style={styles.successBox}>
                  <Text style={styles.successText}>{successMessage}</Text>
                </View>
              )}

              {/* Panduan Kredensial Portal Admin */}
              {mode === "admin_login" && (
                <View style={styles.adminInfoBox}>
                  <Text style={styles.adminInfoTitle}>Otorisasi Koordinator / Petugas</Text>
                  <Text style={styles.adminInfoText}>
                    Gunakan akun Admin terdaftar atau akun demo koordinator:{" "}
                    {DEFAULT_ADMIN_ACCOUNT.email}
                  </Text>
                  <TouchableOpacity
                    style={styles.adminQuickFillBtn}
                    onPress={() => {
                      setEmail(DEFAULT_ADMIN_ACCOUNT.email);
                      setPassword(DEFAULT_ADMIN_ACCOUNT.password);
                      setErrorMessage(null);
                    }}
                    disabled={loading}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.adminQuickFillText}>
                      Isi Kredensial Demo Petugas
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Form Input Fields */}
              {mode === "register" && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Nama Lengkap Pelapor</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Budi Santoso"
                    placeholderTextColor="#94A3B8"
                    value={fullName}
                    onChangeText={setFullName}
                    editable={!loading}
                    accessibilityLabel="Nama Lengkap Pelapor"
                  />
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="nama@email.com"
                  placeholderTextColor="#94A3B8"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                  accessibilityLabel="Email"
                />
              </View>

              {mode === "register" && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Nomor Telepon (Opsional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="081234567890"
                    placeholderTextColor="#94A3B8"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    editable={!loading}
                    accessibilityLabel="Nomor Telepon"
                  />
                </View>
              )}

              {mode !== "forgot" && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Kata Sandi</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor="#94A3B8"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    editable={!loading}
                    accessibilityLabel="Kata Sandi"
                  />
                </View>
              )}

              {mode === "login" && (
                <TouchableOpacity
                  style={styles.forgotBtn}
                  onPress={() => {
                    setMode("forgot");
                    setErrorMessage(null);
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Lupa kata sandi?"
                >
                  <Text style={styles.forgotBtnText}>Lupa kata sandi?</Text>
                </TouchableOpacity>
              )}

              {mode === "forgot" && (
                <TouchableOpacity
                  style={styles.forgotBtn}
                  onPress={() => {
                    setMode("login");
                    setErrorMessage(null);
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Kembali ke halaman Masuk"
                >
                  <Text style={styles.forgotBtnText}>Kembali ke halaman Masuk</Text>
                </TouchableOpacity>
              )}

              {/* Tombol Submit Utama */}
              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  mode === "admin_login" && styles.submitBtnAdmin,
                  loading && styles.submitBtnDisabled,
                ]}
                onPress={handleSubmit}
                disabled={loading}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ disabled: loading }}
                accessibilityLabel={
                  mode === "login"
                    ? "Masuk Sekarang"
                    : mode === "register"
                    ? "Daftar Akun"
                    : mode === "admin_login"
                    ? "Masuk Panel Admin"
                    : "Kirim Tautan Reset"
                }
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {mode === "login"
                      ? "Masuk Sekarang"
                      : mode === "register"
                      ? "Daftar Akun"
                      : mode === "admin_login"
                      ? "Masuk Panel Admin"
                      : "Kirim Tautan Reset"}
                  </Text>
                )}
              </TouchableOpacity>

              {/* Tautan Pindah ke Portal Admin / Kembali ke Warga */}
              {mode === "login" && (
                <TouchableOpacity
                  style={styles.adminSwitchBtn}
                  onPress={() => {
                    setMode("admin_login");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  disabled={loading}
                  activeOpacity={0.75}
                >
                  <Text style={styles.adminSwitchBtnText}>
                    Masuk sebagai Petugas BPBD
                  </Text>
                </TouchableOpacity>
              )}

              {mode === "admin_login" && (
                <TouchableOpacity
                  style={styles.adminSwitchBtn}
                  onPress={() => {
                    setMode("login");
                    setEmail("");
                    setPassword("");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  disabled={loading}
                  activeOpacity={0.75}
                >
                  <Text style={styles.adminSwitchBtnText}>← Kembali ke Masuk Akun Warga</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  keyboardAvoid: {
    width: "100%",
    maxWidth: 420,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    maxHeight: 560,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    fontSize: 14,
    color: "#64748B",
    fontWeight: "700",
  },
  modeTabs: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: "center",
    borderRadius: 9,
  },
  modeTabActive: {
    backgroundColor: "#FFFFFF",
    elevation: 2,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  modeTabText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#64748B",
  },
  modeTabTextActive: {
    color: "#2563EB",
    fontWeight: "700",
  },
  scrollForm: {
    maxHeight: 380,
  },
  fieldGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 5,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#0F172A",
  },
  forgotBtn: {
    alignSelf: "flex-end",
    marginBottom: 14,
    paddingVertical: 2,
  },
  forgotBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563EB",
  },
  submitBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 8,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorBox: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 12,
    lineHeight: 16,
  },
  successBox: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  successText: {
    color: "#059669",
    fontSize: 12,
    lineHeight: 16,
  },
  adminInfoBox: {
    backgroundColor: "#EEF2FF",
    borderWidth: 1,
    borderColor: "#C7D2FE",
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
  },
  adminInfoTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#312E81",
    marginBottom: 3,
  },
  adminInfoText: {
    fontSize: 11.5,
    color: "#4338CA",
    lineHeight: 16,
  },
  adminQuickFillBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#A5B4FC",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  adminQuickFillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4338CA",
  },
  submitBtnAdmin: {
    backgroundColor: "#312E81",
  },
  adminSwitchBtn: {
    paddingVertical: 8,
    alignItems: "center",
    marginTop: 2,
  },
  adminSwitchBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4338CA",
  },
});
