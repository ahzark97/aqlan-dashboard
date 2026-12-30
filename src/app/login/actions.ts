"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PROPERTY_COOKIE } from "@/lib/properties";
import { getT } from "@/lib/i18n";

export type LoginState = { error: string | null; email: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const { t } = await getT();

  if (!email || !password) {
    return { error: t("Isi email dan kata sandi.", "Enter your email and password."), email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  // The right password, but the link in the sign-up email wasn't opened yet
  // (Supabase checks the password first, so this gives nothing away). Send the
  // link again; within a minute of the last one that is refused.
  if (error?.code === "email_not_confirmed") {
    const h = await headers();
    const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const { error: again } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${origin}/login/konfirmasi?next=%2Fmulai` } });
    return {
      error:
        t("Email Anda belum dikonfirmasi. Buka email dari Kozin dan ketuk tautannya, lalu masuk lagi. Cek juga folder Spam.", "Your email isn't confirmed yet. Open the email from Kozin and tap the link, then sign in again. Check Spam too.") +
        (again ? "" : t(" Tautan baru sudah kami kirim.", " We've sent a new link.")),
      email,
    };
  }

  if (error) {
    const tooMany = error.status === 429 || /rate limit/i.test(error.message);
    return {
      error: tooMany
        ? t("Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.", "Too many attempts. Wait a few minutes and try again.")
        : // Same message for wrong email and wrong password, so the form
          // doesn't reveal which accounts exist.
          t("Email atau kata sandi salah.", "Wrong email or password."),
      email,
    };
  }

  // Owner or staff comes from the account itself, so nobody has to choose.
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  // Only this device. The default ("global") would sign the same account out
  // on every phone and computer at once.
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(PROPERTY_COOKIE); // the next person has their own properties
  redirect("/login");
}
