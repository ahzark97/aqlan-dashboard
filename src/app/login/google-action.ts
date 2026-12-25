"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { inviteCode } from "@/lib/signup";
import { createClient } from "@/lib/supabase/server";

// Off to Google, then back to /login/konfirmasi, which signs the person in.
// An existing account with the same email is the same account (Supabase links
// them). Someone new lands on "/", which sends them on to /mulai.
export async function withGoogle(form: FormData) {
  const code = inviteCode(form.get("kode"));
  const next = code ? `/gabung?kode=${code}` : "/";
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/login/konfirmasi?lewat=google&next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect("/login?google=gagal");
  redirect(data.url);
}
