"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { inviteCode, passwordProblem, signupAllowed } from "@/lib/signup";

export type SignUpState = { error: string | null; sent: boolean; email: string };

// Creates the login only. The kos itself is made in /mulai (new owner) or
// joined in /gabung (invited staff), once the person is signed in.
export async function signUp(_prev: SignUpState, form: FormData): Promise<SignUpState> {
  const { t } = await getT(false);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const code = inviteCode(form.get("kode"));
  const fail = (error: string): SignUpState => ({ error, sent: false, email });

  // A valid staff invite works before sign-up opens: an owner made it.
  const invited = async () => Boolean(code && (await (await createClient()).rpc("staff_invite_info", { p_token: code })).data);
  if (!(await signupAllowed()) && !(await invited())) return fail(t("Pendaftaran belum dibuka.", "Sign-up isn't open yet."));
  if (String(form.get("website") ?? "")) return { error: null, sent: true, email }; // bot
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail(t("Tulis alamat email yang benar.", "Enter a valid email address."));
  const weak = passwordProblem(password, t);
  if (weak) return fail(weak);
  if (form.get("setuju") !== "on") return fail(t("Centang persetujuan dulu untuk melanjutkan.", "Tick the agreement to continue."));

  const next = code ? `/gabung?kode=${code}` : "/mulai";
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/login/konfirmasi?next=${encodeURIComponent(next)}`,
      data: { terms: SITE.legal.updated }, // the version they agreed to
    },
  });
  if (error) {
    const c = error.code ?? "";
    if (error.status === 429) return fail(t("Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.", "Too many requests. Wait a little and try again."));
    if (c === "weak_password") return fail(t("Kata sandi terlalu lemah atau pernah bocor di internet. Pilih yang lain.", "That password is too weak or has appeared in a leak. Choose another."));
    // An existing account gets the same answer as a new one, so the form
    // can't be used to find out who has an account.
    if (c !== "user_already_exists" && c !== "email_exists") {
      console.error("signUp", error.status, c);
      return fail(t("Akun belum bisa dibuat. Coba lagi beberapa menit lagi.", "The account couldn't be created. Try again in a few minutes."));
    }
  }
  if (data?.session) redirect(next); // email confirmation is switched off
  return { error: null, sent: true, email };
}
