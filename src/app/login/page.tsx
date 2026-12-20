import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { getLang } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";

export const metadata: Metadata = { title: "Masuk · Aqlan Residence" };

// The saved language is a cookie (request-time), so the page body streams
// in behind <Suspense>; the teal background shows meanwhile.
export default function LoginPage() {
  return (
    <Suspense fallback={<main className="flex-1 bg-emerald-800" />}>
      <LoginBody />
    </Suspense>
  );
}

async function LoginBody() {
  const lang = await getLang();
  const t = makeT(lang);
  return (
    <LangProvider lang={lang}>
      <main className="relative flex min-h-full flex-1 items-center justify-center overflow-hidden bg-emerald-800 px-4 py-12">
        {/* a large roof line from the logo, as the one decorative element */}
        <svg
          aria-hidden="true"
          viewBox="0 0 200 100"
          className="pointer-events-none absolute -top-10 left-1/2 w-[900px] max-w-none -translate-x-1/2 text-gold-400/15"
        >
          <path
            d="M10 95 L100 20 L190 95"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <Logo size="lg" tone="light" />
            <p className="mt-6 text-[15px] text-emerald-100/80">
              {t("Masuk untuk mengelola kos.", "Sign in to manage the kos.")}
            </p>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-2xl shadow-black/25 sm:p-7">
            <LoginForm />
          </div>
          <p className="mt-6 text-center text-xs text-emerald-100/60">
            {t(
              "Akun dibuat oleh pemilik. Tidak ada pendaftaran umum.",
              "Accounts are created by the owner. There is no public sign-up.",
            )}
          </p>
          <div className="mt-4 flex justify-center">
            <LangSwitch />
          </div>
        </div>
      </main>
    </LangProvider>
  );
}
