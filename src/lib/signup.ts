import "server-only";
import type { T } from "@/lib/i18n-shared";

// SIGNUP_OPEN=1 opens sign-up: /daftar, /mulai, /gabung and the buttons on
// the landing page. Sign-ups must be allowed in Supabase too (docs/SETUP.md).
export const signupOpen = () => process.env.SIGNUP_OPEN === "1";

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
