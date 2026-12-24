import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { T } from "@/lib/i18n-shared";

// SIGNUP_OPEN=1 opens sign-up: /daftar, /mulai, /gabung and the buttons on
// the landing page. Sign-ups must be allowed in Supabase too (docs/SETUP.md).
export const signupOpen = () => process.env.SIGNUP_OPEN === "1";

// Trying sign-up before it opens: /daftar/coba/<SIGNUP_PREVIEW_CODE> leaves
// this cookie, and sign-up then works in that browser only. The landing page
// stays closed for everyone. Codes under 24 characters are ignored.
export const PREVIEW_COOKIE = "kozin-coba";
export function previewCodeOk(given: string | undefined): boolean {
  const code = process.env.SIGNUP_PREVIEW_CODE ?? "";
  if (code.length < 24 || !given) return false;
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(given), h(code));
}
export const signupAllowed = async () => signupOpen() || previewCodeOk((await cookies()).get(PREVIEW_COOKIE)?.value);

// The one password rule, for new accounts and new passwords.
export function passwordProblem(password: string, t: T): string | null {
  if (password.length < 10) return t("Kata sandi minimal 10 karakter.", "Use at least 10 characters.");
  if (!/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return t("Kata sandi harus punya minimal 1 huruf besar dan 1 angka.", "The password needs at least 1 capital letter and 1 number.");
  }
  return null;
}

// Invite codes are 64 hex characters; anything else is not worth asking about.
export const inviteCode = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{64}$/.test(v) ? v : null);
