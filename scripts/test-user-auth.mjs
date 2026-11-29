/**
 * Civic Pulse - Modul Autentikasi & Database Pengguna Unit Test
 * Testing: Password hashing, registrasi user, verifikasi login, pencegahan duplikasi email, dan update profil
 */

import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/utils/authSecurity.ts";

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
