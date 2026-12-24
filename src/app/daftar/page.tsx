import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/app/login/shell";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { signupAllowed } from "@/lib/signup";
import { PLANS } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { SignUpForm } from "./form";

export const generateMetadata = () => titled("Daftar", "Sign up");

export default function SignUpPage() {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const supabase = await createClient();
  const [{ data }, lang] = await Promise.all([supabase.auth.getClaims(), getLang()]);
  if (data?.claims) redirect("/");
  const t = makeT(lang);
  const days = PLANS.find((p) => p.trialDays)?.trialDays ?? 7;
  const back = { href: "/login", label: t("Sudah punya akun? Masuk", "Already have an account? Sign in") };
  if (!(await signupAllowed())) {
    return (
      <AuthShell lang={lang} back={back} title={t("Pendaftaran segera dibuka", "Sign-up opens soon")} intro={t("Tinggalkan email Anda, kami kabari begitu dibuka.", "Leave your email and we'll tell you when it opens.")}>
        <Link href="/landing#kontak" className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover">
          {t("Gabung daftar tunggu", "Join the waitlist")}
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      lang={lang}
      back={back}
      title={t("Buat akun Kozin", "Create your Kozin account")}
      intro={t(`Gratis untuk kos sampai 10 kamar, atau coba Basic ${days} hari. Tanpa kartu kredit.`, `Free for a kos of up to 10 rooms, or try Basic for ${days} days. No credit card.`)}
    >
      <SignUpForm />
    </AuthShell>
  );
}
