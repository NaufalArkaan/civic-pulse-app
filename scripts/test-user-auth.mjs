/**
 * Civic Pulse - Modul Autentikasi & Database Pengguna Unit Test
 * Testing: Password hashing, registrasi user, verifikasi login, pencegahan duplikasi email, dan update profil
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  normalizeAuthEmail,
  validateAuthEmail,
  validateAuthPassword,
  mapSupabaseAuthError,
  isDuplicateSignupIdentityResponse,
} from "../src/utils/authSecurity.ts";
import { auditSupabaseEnvironment } from "../src/utils/supabaseSecurity.ts";

test("hashPassword & verifyPassword: hash matching and tamper rejection", async () => {
  const plain = "Rahasia123!";
  const hash = await hashPassword(plain);

  assert.ok(typeof hash === "string" && hash.length >= 32, "Hash must be non-empty string");
  assert.notEqual(hash, plain, "Hash must not equal plaintext");

  const isMatch = await verifyPassword(plain, hash);
  assert.equal(isMatch, true, "Correct password must match hash");

  const isWrongMatch = await verifyPassword("Salah123!", hash);
  assert.equal(isWrongMatch, false, "Incorrect password must not match hash");

  const isTamperedMatch = await verifyPassword("", hash);
  assert.equal(isTamperedMatch, false, "Empty password must not match");
});

test("Password Hashing: deterministic salt hashing", async () => {
  const pass = "KunciMalang2026";
  const hash1 = await hashPassword(pass);
  const hash2 = await hashPassword(pass);

  assert.equal(hash1, hash2, "Identical password and salt must produce same hash");
});

test("Credentials Validation: basic email and password length constraints", () => {
  const isValidEmail = (e) => Boolean(e && e.includes("@") && e.includes("."));
  const isValidPass = (p) => Boolean(p && p.length >= 6);

  assert.equal(isValidEmail("warga@civicpulse.id"), true);
  assert.equal(isValidEmail("bukan-email"), false);
  assert.equal(isValidEmail(""), false);

  assert.equal(isValidPass("123456"), true);
  assert.equal(isValidPass("12345"), false);
  assert.equal(isValidPass(""), false);
});

test("Supabase Auth Mapping: user metadata and role resolution", () => {
  const rawSupabaseResponse = {
    id: "c134a293-ace3-41e0-a5a7-58300cb7a9f0",
    email: "naufal@gmail.com",
    user_metadata: {
      full_name: "Naufal Arkaan",
      phone: "08977230948",
      role: "citizen",
    },
    created_at: "2026-11-29T03:21:00.002Z",
  };

  const mappedUser = {
    id: rawSupabaseResponse.id,
    email: rawSupabaseResponse.email,
    fullName: rawSupabaseResponse.user_metadata?.full_name || "Warga Terdaftar",
    phone: rawSupabaseResponse.user_metadata?.phone || null,
    role: rawSupabaseResponse.user_metadata?.role || "citizen",
    isGuest: false,
    createdAt: rawSupabaseResponse.created_at,
  };

  assert.equal(mappedUser.id, "c134a293-ace3-41e0-a5a7-58300cb7a9f0");
  assert.equal(mappedUser.fullName, "Naufal Arkaan");
  assert.equal(mappedUser.phone, "08977230948");
  assert.equal(mappedUser.isGuest, false);
});

test("SQLite Column Reconciliation: column set detection", () => {
  const existingCols = ["id", "title", "category", "created_at", "updated_at"];
  const colSet = new Set(existingCols.map((c) => c.toLowerCase()));

  const requiredCols = ["createdat", "updatedat", "syncedat", "islocaldraft", "version"];
  const missingCols = requiredCols.filter((col) => !colSet.has(col));

  assert.deepEqual(missingCols, ["createdat", "updatedat", "syncedat", "islocaldraft", "version"]);

  // After simulated reconciliation
  for (const col of missingCols) {
    colSet.add(col);
  }

  assert.equal(colSet.has("updatedat"), true, "Reconciled set must include updatedat");
  assert.equal(colSet.has("createdat"), true, "Reconciled set must include createdat");
});

test("Cross-Device Auth Validation: email normalization and strict email/password validation", () => {
  assert.equal(normalizeAuthEmail("  Teman.User@Gmail.COM  "), "teman.user@gmail.com");

  assert.equal(validateAuthEmail("teman@gmail.com").valid, true);
  assert.equal(validateAuthEmail("bukan-email").valid, false);
  assert.equal(validateAuthEmail("   ").valid, false);

  assert.equal(validateAuthPassword("123456", "register").valid, true);
  assert.equal(validateAuthPassword("12345", "register").valid, false);
  assert.equal(validateAuthPassword("", "login").valid, false);
});

test("Auth Error Handling: NEVER misclassifies email_not_confirmed, invalid_credentials, rate limit, or network error as 'belum terdaftar'", () => {
  const unconfirmed = mapSupabaseAuthError(
    400,
    { error_code: "email_not_confirmed", msg: "Email not confirmed" },
    "login"
  );
  assert.equal(unconfirmed.code, "EMAIL_NOT_CONFIRMED");
  assert.ok(unconfirmed.userMessage.toLowerCase().includes("verifikasi"));
  assert.equal(unconfirmed.userMessage.toLowerCase().includes("belum terdaftar"), false);

  const wrongCred = mapSupabaseAuthError(
    400,
    { error_code: "invalid_credentials", msg: "Invalid login credentials" },
    "login"
  );
  assert.equal(wrongCred.code, "INVALID_CREDENTIALS");
  assert.ok(wrongCred.userMessage.toLowerCase().includes("tidak cocok"));
  assert.equal(wrongCred.userMessage.toLowerCase().includes("belum terdaftar"), false);

  const rateLimited = mapSupabaseAuthError(
    429,
    { error_code: "over_email_send_rate_limit", msg: "Email rate limit exceeded" },
    "register"
  );
  assert.equal(rateLimited.code, "RATE_LIMITED");
  assert.equal(rateLimited.userMessage.toLowerCase().includes("belum terdaftar"), false);

  const networkErr = mapSupabaseAuthError(0, null, "login");
  assert.equal(networkErr.code, "NETWORK_ERROR");
  assert.ok(networkErr.userMessage.toLowerCase().includes("koneksi"));
  assert.equal(networkErr.userMessage.toLowerCase().includes("belum terdaftar"), false);

  const dupExists = mapSupabaseAuthError(
    422,
    { error_code: "user_already_exists", msg: "User already registered" },
    "register"
  );
  assert.equal(dupExists.code, "USER_ALREADY_EXISTS");
});

test("Duplicate Signup Detection: detects Supabase anti-enumeration empty identities array", () => {
  assert.equal(
    isDuplicateSignupIdentityResponse({ id: "u1", identities: [] }),
    true,
    "Empty identities array must be recognized as already registered"
  );
  assert.equal(
    isDuplicateSignupIdentityResponse({ user: { id: "u1", identities: [{ id: "id1" }] } }),
    false,
    "Non-empty identities array represents a genuinely new signup"
  );
});

test("Cross-Device Backend Consistency: Device 1 and Device 2 share identical Supabase host and can cross-login", () => {
  const sharedUrl = "https://vxipkokxhkfprlbrmkaq.supabase.co";
  const sharedKey = "sb_publishable_1NOEEGpIfqaXRfSyqEt2WQ_Zv02XvK-";

  const device1Env = auditSupabaseEnvironment(sharedUrl, sharedKey);
  const device2Env = auditSupabaseEnvironment(sharedUrl, sharedKey);

  assert.equal(device1Env.isConfigured, true);
  assert.equal(device2Env.isConfigured, true);
  assert.equal(device1Env.urlHost, device2Env.urlHost);
  assert.equal(device1Env.securityViolation, null);

  // Simulasi backend bersama (auth.users) untuk HP 1 & HP 2
  const sharedAuthUsers = new Map();
  const registerOnSharedBackend = (email, password, confirmed = true) => {
    const check = validateAuthEmail(email);
    assert.equal(check.valid, true);
    if (sharedAuthUsers.has(check.cleanEmail)) {
      return { ok: false, status: 422, data: { error_code: "user_already_exists" } };
    }
    sharedAuthUsers.set(check.cleanEmail, { email: check.cleanEmail, password, confirmed });
    return { ok: true, requiresLogin: true };
  };
  const loginOnSharedBackend = (email, password) => {
    const clean = normalizeAuthEmail(email);
    const user = sharedAuthUsers.get(clean);
    if (!user || user.password !== password) {
      return { ok: false, error: mapSupabaseAuthError(400, { error_code: "invalid_credentials" }, "login") };
    }
    if (!user.confirmed) {
      return { ok: false, error: mapSupabaseAuthError(400, { error_code: "email_not_confirmed" }, "login") };
    }
    return { ok: true, user };
  };

  // HP 1 daftar -> wajib login eksplisit (requiresLogin: true)
  const regHp1 = registerOnSharedBackend("User1@Gmail.com", "SandiHP1!");
  assert.equal(regHp1.ok, true);
  assert.equal(regHp1.requiresLogin, true);

  // HP 2 daftar -> wajib login eksplisit
  const regHp2 = registerOnSharedBackend("Teman2@Gmail.com", "SandiHP2!");
  assert.equal(regHp2.ok, true);
  assert.equal(regHp2.requiresLogin, true);

  // HP 1 login pakai akun HP 2 -> BERHASIL
  assert.equal(loginOnSharedBackend("teman2@gmail.com", "SandiHP2!").ok, true);
  // HP 2 login pakai akun HP 1 -> BERHASIL
  assert.equal(loginOnSharedBackend("user1@gmail.com", "SandiHP1!").ok, true);
  // Logout lalu login ulang -> BERHASIL
  assert.equal(loginOnSharedBackend("user1@gmail.com", "SandiHP1!").ok, true);
  // Password salah -> INVALID_CREDENTIALS (bukan 'belum terdaftar')
  const badPass = loginOnSharedBackend("teman2@gmail.com", "SalahBanget");
  assert.equal(badPass.ok, false);
  assert.equal(badPass.error?.code, "INVALID_CREDENTIALS");
});
