import Link from "next/link";
import { AuthBackdrop } from "@/components/auth-backdrop";
import { HomeLink } from "@/components/home-link";
import { Logo } from "@/components/logo";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { signupOpen } from "@/lib/signup";
import { googleOn } from "@/lib/google-login";
import { GoogleButton } from "./google-button";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";

export const generateMetadata = () => titled("Masuk", "Sign in");

// The saved language is a cookie (request-time), so the page body streams
// in behind <Suspense>; the teal background shows meanwhile.
type Search = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <LoginBody searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginBody({ searchParams }: { searchParams: Search }) {
  const [lang, { email, google }, withGoogle] = await Promise.all([getLang(), searchParams, googleOn()]);
  const t = makeT(lang);
  return (
    <LangProvider lang={lang}>
      <main className="relative flex min-h-full flex-1 items-center justify-center overflow-clip bg-chrome px-4 py-12">
        <AuthBackdrop />

        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <Link href="/"><Logo size="lg" tone="light" /></Link>
            <p className="mt-6 text-sm text-chrome-ink/80">
              {t("Masuk untuk mengelola kos.", "Sign in to manage the kos.")}
            </p>
          </div>
          <div className="slab rounded-2xl bg-white p-6 sm:p-7">
            {email === "terkonfirmasi" && (
              <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200">
                {t("Tautannya sudah dibuka. Masuk dengan email dan kata sandi yang Anda buat. Diundang sebagai staf? Setelah masuk, buka lagi tautan undangannya.", "The link has been opened. Sign in with the email and password you chose. Invited as staff? Open the invite link again after signing in.")}
              </p>
            )}
            {(google === "gagal" || google === "belum") && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {google === "belum"
                  ? t("Akun Google itu belum terdaftar di Kozin, dan pendaftaran belum dibuka.", "That Google account isn't registered with Kozin, and sign-up isn't open yet.")
                  : t("Belum berhasil masuk lewat Google. Coba lagi, atau pakai email dan kata sandi.", "Signing in with Google didn't work. Try again, or use your email and password.")}
              </p>
            )}
            <LoginForm />
            {withGoogle && <GoogleButton />}
          </div>
          <p className="mt-6 text-center text-xs text-chrome-ink/80">
            {t("Pemilik dan staf masuk di sini. Penghuni? Hubungi pengelola kos lewat WhatsApp.", "Owners and staff sign in here. A tenant? Contact the kos manager on WhatsApp.")}
          </p>
          <p className="mt-3 text-center text-xs">
            <Link href={signupOpen() ? "/daftar" : "/"} className="font-semibold text-brass-light hover:underline">
              {signupOpen() ? t("Belum punya akun? Daftar", "No account yet? Sign up") : t("Belum pakai Kozin? Lihat apa itu Kozin", "New to Kozin? See what it does")}
            </Link>
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <HomeLink t={t} />
            <ThemeSwitch />
            <LangSwitch />
          </div>
        </div>
      </main>
    </LangProvider>
  );
}
