import Link from "next/link";
import { AuthBackdrop } from "@/components/auth-backdrop";
import { Logo } from "@/components/logo";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";

export const generateMetadata = () => titled("Masuk", "Sign in");

// The saved language is a cookie (request-time), so the page body streams
// in behind <Suspense>; the teal background shows meanwhile.
export default function LoginPage() {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <LoginBody />
    </Suspense>
  );
}

async function LoginBody() {
  const lang = await getLang();
  const t = makeT(lang);
  return (
    <LangProvider lang={lang}>
      <main className="relative flex min-h-full flex-1 items-center justify-center overflow-clip bg-chrome px-4 py-12">
        <AuthBackdrop />

        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <Logo size="lg" tone="light" />
            <p className="mt-6 text-[15px] text-chrome-ink/80">
              {t("Masuk untuk mengelola kos.", "Sign in to manage the kos.")}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-2xl shadow-black/25 sm:p-7">
            <LoginForm />
          </div>
          <p className="mt-6 text-center text-xs">
            <Link href="/" className="font-semibold text-brass-light hover:underline">
              {t("Belum pakai Kozin? Lihat apa itu Kozin", "New to Kozin? See what it does")}
            </Link>
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <ThemeSwitch />
          <LangSwitch />
          </div>
        </div>
      </main>
    </LangProvider>
  );
}
