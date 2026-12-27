"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { passwordProblem } from "@/lib/signup";
import { tellPasswordChanged } from "@/lib/password-mail";
import { cameFromResetLink, oldPasswordIsRight } from "@/lib/password-check";

export type ResetRequestState = { error: string | null; sent: boolean; email: string };

// Step 1: email a reset link. The answer is the same whether or not the
// email has an account, so the form can't be used to find accounts.
export async function requestReset(_prev: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const { t } = await getT();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: t("Tulis alamat email yang benar.", "Enter a valid email address."), sent: false, email };
  }
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/login/konfirmasi?next=/login/atur-sandi`,
  });
  if (error && (error.status === 429 || /rate limit/i.test(error.message))) {
    return {
      error: t("Terlalu banyak permintaan. Tunggu sekitar satu jam lalu coba lagi.", "Too many requests. Wait about an hour and try again."),
      sent: false,
      email,
    };
  }
  if (error) console.error("resetPasswordForEmail", error.status, error.message);
  // A server/email failure (not "no such account") is safe to show: it says
  // nothing about whether the email has an account, and avoids a false "sent".
  if (error && (error.status ?? 0) >= 500) {
    return {
      error: t(
        "Email belum bisa dikirim karena ada gangguan. Coba lagi beberapa menit lagi, atau hubungi pemilik kos.",
        "The email couldn't be sent because of a problem on our side. Try again in a few minutes, or contact the kos owner.",
      ),
      sent: false,
      email,
    };
  }
  return { error: null, sent: true, email };
}

export type NewPasswordState = { error: string | null };

// Step 3: choose a new password. Arriving from the reset email (a fresh
// recovery session) needs no old password; changing it from the menu while
// signed in does, so an unlocked phone alone can't take over the account.
// Other devices are signed out afterwards.
export async function setNewPassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  const { t } = await getT();
  const weak = passwordProblem(password, t);
  if (weak) return { error: weak };
  if (password !== again) return { error: t("Kedua kata sandi tidak sama.", "The two passwords don't match.") };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return { error: t("Tautan sudah tidak berlaku. Minta tautan baru.", "This link has expired. Ask for a new one.") };
  }
  if ((await supabase.rpc("needs_code")).data === true) redirect("/login/kode?ke=sandi");
  if (!cameFromResetLink(data.claims)) {
    const email = typeof data.claims.email === "string" ? data.claims.email : "";
    const current = String(formData.get("current") ?? "");
    if (!current) return { error: t("Isi kata sandi lama dulu.", "Enter your current password first.") };
    if (!(await oldPasswordIsRight(email, current))) {
      return { error: t("Kata sandi lama salah.", "The current password is wrong.") };
    }
    if (current === password) {
      return { error: t("Kata sandi baru harus berbeda dari yang lama.", "The new password must differ from the old one.") };
    }
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const code = (error as { code?: string }).code;
    return {
      error:
        code === "same_password"
          ? t("Kata sandi baru harus berbeda dari yang lama.", "The new password must differ from the old one.")
          : code === "weak_password"
            ? t("Kata sandi terlalu lemah atau pernah bocor di internet. Pilih yang lain.", "That password is too weak or has appeared in a leak. Choose another.")
            : t("Kata sandi belum tersimpan. Coba lagi.", "The password wasn't saved. Try again."),
    };
  }
  await supabase.auth.signOut({ scope: "others" });
  await tellPasswordChanged(typeof data.claims.email === "string" ? data.claims.email : "", t);
  redirect("/?sandi=baru");
}
