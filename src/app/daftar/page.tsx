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
import { googleOn } from "@/lib/google-login";
import { GoogleButton } from "@/app/login/google-button";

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
  const days = PLANS.find((p) => p.trialDays)?.trialDays ?? 14;
  const back = { href: "/login", label: t("Sudah punya akun? Masuk", "Already have an account? Sign in") };
  if (!(await signupAllowed())) {
    return (
      <AuthShell home lang={lang} back={back} title={t("Pendaftaran segera dibuka", "Sign-up opens soon")} intro={t("Tinggalkan email Anda, kami kabari begitu dibuka.", "Leave your email and we'll tell you when it opens.")}>
        <Link href="/landing#kontak" className="key key-teal flex min-h-12 items-center justify-center rounded-xl px-5 font-semibold">
          {t("Gabung daftar tunggu", "Join the waitlist")}
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      home
      lang={lang}
      back={back}
      title={t("Buat akun Kozin", "Create your Kozin account")}
      intro={t(`Gratis sampai 10 kamar atau rumah, atau coba Pro ${days} hari. Tanpa kartu kredit. Siapkan propertinya dulu, lalu akses dibuka dalam 1–3 hari kerja.`, `Free for up to 10 rooms or houses, or try Pro for ${days} days. No credit card. Set up first; you get access within 1–3 working days.`)}
    >
      <SignUpForm />
      {(await googleOn()) && <GoogleButton />}
    </AuthShell>
  );
}
