import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/alerts";
import { P, kozinMail } from "@/lib/email-look";
import type { T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// Signing in with a second step: a 6-digit code from an authenticator app
// (Google Authenticator, Bitwarden…). Supabase keeps the devices and checks
// the codes; the database refuses everything until the code is given (0075).
export const MAX_DEVICES = 3; // the phone, and spares in case it's lost

export type Device = { id: string; name: string; since: string };
export async function devices(supabase: SupabaseClient): Promise<Device[]> {
  const { data } = await supabase.auth.mfa.listFactors();
  return (data?.totp ?? []).map((f) => ({ id: f.id, name: f.friendly_name ?? "HP", since: f.created_at.slice(0, 10) }));
}

export const readCode = (v: FormDataEntryValue | null): string | null => {
  const code = String(v ?? "").replace(/\D/g, "");
  return code.length === 6 ? code : null;
};

// Tries the code on each device: nobody should have to say which phone it is.
export async function giveCode(supabase: SupabaseClient, ids: string[], code: string, t: T): Promise<string | null> {
  let tooMany = false;
  for (const factorId of ids) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (!error) return null;
    if (error.status === 429) tooMany = true;
    else if (error.code !== "mfa_verification_failed") console.error("second step", error.status, error.code);
  }
  return tooMany
    ? t("Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.", "Too many attempts. Wait a few minutes and try again.")
    : t("Kodenya salah atau sudah lewat. Ketik kode yang tampil sekarang.", "That code is wrong or has expired. Type the one showing now.");
}

// Someone else turning it off is worth knowing at once. Never holds the person up.
export async function tellSecondStep(email: string, change: "on" | "added" | "removed" | "off", t: T): Promise<void> {
  if (!email || !process.env.RESEND_API_KEY) return;
  const title = {
    on: t("Login dua langkah menyala", "Two-step sign-in is on"),
    added: t("HP baru ditambahkan ke akun Anda", "A new phone was added to your account"),
    removed: t("Satu HP dihapus dari akun Anda", "A phone was removed from your account"),
    off: t("Login dua langkah dimatikan", "Two-step sign-in was turned off"),
  }[change];
  const you = t("Kalau ini Anda, tidak perlu melakukan apa-apa.", "If this was you, there is nothing to do.");
  const not = t(`Bukan Anda? Segera ganti kata sandi dan tulis ke ${SITE.email}.`, `Wasn't you? Change your password right away and write to ${SITE.email}.`);
  const mail = {
    subject: title,
    text: [title + ".", "", you, "", not].join("\n"),
    html: kozinMail({ lang: t("id", "en"), pic: "shield", title, preview: you, body: P(you) + P(`<b>${not}</b>`), foot: t("Email keamanan, selalu dikirim saat pengaman akun berubah.", "A security email, always sent when your account's protection changes.") }),
  };
  const slow = new Promise<string>((done) => setTimeout(() => done("timed out"), 5000));
  const problem = await Promise.race([sendEmail([email], mail), slow]).catch((e: unknown) => String(e));
  if (problem) console.error("second step email", problem);
}
