"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n";

export type LoginState = { error: string | null; email: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const chosen = formData.get("role") === "staff" ? "staff" : "owner";
  const { t } = await getT();

  if (!email || !password) {
    return { error: t("Isi email dan kata sandi.", "Enter your email and password."), email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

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

  // The Pemilik / Staf choice must match the account's role. Without a
  // profile the account isn't activated yet; the app explains that itself.
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profile && profile.role !== chosen) {
    // Only this browser: other phones and computers stay signed in.
    await supabase.auth.signOut({ scope: "local" });
    return {
      error:
        profile.role === "owner"
          ? t("Ini akun pemilik. Pilih \u201cPemilik\u201d di atas lalu masuk lagi.", "This is an owner account. Choose \u201cOwner\u201d above and sign in again.")
          : t("Ini akun staf. Pilih \u201cStaf\u201d di atas lalu masuk lagi.", "This is a staff account. Choose \u201cStaff\u201d above and sign in again."),
      email,
    };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  // Only this device. The default ("global") would sign the same account out
  // on every phone and computer at once.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
