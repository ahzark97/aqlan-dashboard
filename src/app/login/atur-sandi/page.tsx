import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "../shell";
import { cameFromResetLink } from "@/lib/password-check";
import { NewPasswordForm } from "./form";

export const generateMetadata = () => titled("Kata sandi baru", "New password");

export default function NewPasswordPage() {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body />
    </Suspense>
  );
}

// Reached from the reset email (which signs the person in) or by a
// signed-in user who wants to change their password.
async function Body() {
  const supabase = await createClient();
  const [{ data }, { data: needsCode }, lang] = await Promise.all([supabase.auth.getClaims(), supabase.rpc("needs_code"), getLang()]);
  if (!data?.claims) redirect("/login/lupa?tautan=kedaluwarsa");
  if (needsCode === true) redirect("/login/kode?ke=sandi"); // the email alone isn't enough either
  const t = makeT(lang);
  const email = typeof data.claims.email === "string" ? data.claims.email : "";
  const askCurrent = !cameFromResetLink(data.claims);
  return (
    <AuthShell
      lang={lang}
      title={askCurrent ? t("Ganti kata sandi", "Change password") : t("Buat kata sandi baru", "Set a new password")}
      intro={email ? t(`Untuk akun ${email}.`, `For the account ${email}.`) : t("Untuk akun Anda.", "For your account.")}
    >
      <NewPasswordForm email={email} askCurrent={askCurrent} />
    </AuthShell>
  );
}
