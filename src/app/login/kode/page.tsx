import { Suspense } from "react";
import { redirect } from "next/navigation";
import { logout } from "../actions";
import { AuthShell } from "../shell";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { CodeForm } from "./form";

export const generateMetadata = () => titled("Kode masuk", "Sign-in code");

export default function CodePage(props: PageProps<"/login/kode">) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body searchParams={props.searchParams} />
    </Suspense>
  );
}

// After the password, for accounts with two-step sign-in. ?ke=sandi: on the
// way to a new password (the reset email).
async function Body({ searchParams }: Pick<PageProps<"/login/kode">, "searchParams">) {
  const supabase = await createClient();
  const [{ data }, { data: needed }, lang, { ke }] = await Promise.all([supabase.auth.getClaims(), supabase.rpc("needs_code"), getLang(), searchParams]);
  if (!data?.claims) redirect("/login");
  const toPassword = ke === "sandi";
  if (needed !== true) redirect(toPassword ? "/login/atur-sandi" : "/");
  const t = makeT(lang);
  return (
    <AuthShell lang={lang} title={t("Satu langkah lagi", "One more step")} intro={t("Buka aplikasi autentikator di HP Anda, lalu ketik kode untuk Kozin.", "Open the authenticator app on your phone and type the code for Kozin.")}>
      <CodeForm toPassword={toPassword} />
      <p className="mt-4 text-sm text-stone-600">
        {t("HP hilang? Pakai HP cadangan Anda, atau tulis ke ", "Lost your phone? Use your spare one, or write to ")}
        <a href={`mailto:${SITE.email}`} className="font-semibold text-emerald-800 hover:underline">{SITE.email}</a>.
      </p>
      <form action={logout}>
        <button type="submit" className="mt-2 min-h-11 text-sm font-semibold text-stone-700 hover:underline">{t("Masuk dengan akun lain", "Use another account")}</button>
      </form>
    </AuthShell>
  );
}
