"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null; email: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Isi email dan kata sandi.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const tooMany = error.status === 429 || /rate limit/i.test(error.message);
    return {
      error: tooMany
        ? "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi."
        : // Same message for wrong email and wrong password, so the form
          // doesn't reveal which accounts exist.
          "Email atau kata sandi salah.",
      email,
    };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
