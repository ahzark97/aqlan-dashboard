"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
  redirect("/login");
}
