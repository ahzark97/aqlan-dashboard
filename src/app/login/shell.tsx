import Link from "next/link";
import { AuthBackdrop } from "@/components/auth-backdrop";
import type { ReactNode } from "react";
import { HomeLink } from "@/components/home-link";
import { Logo } from "@/components/logo";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { makeT, type Lang } from "@/lib/i18n-shared";

// The teal sign-in backdrop, shared by the password pages. home: show the way
// back to the intro page (only where nobody is signed in).
export function AuthShell({ lang, title, intro, children, back, home = false }: { lang: Lang; title: string; intro: string; children: ReactNode; back?: { href: string; label: string }; home?: boolean }) {
  return (
    <LangProvider lang={lang}>
      <main className="relative flex min-h-full flex-1 items-center justify-center overflow-clip bg-chrome px-4 py-12">
        <AuthBackdrop />
        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            {home ? <Link href="/"><Logo size="lg" tone="light" /></Link> : <Logo size="lg" tone="light" />}
          </div>
          <div className="slab rounded-2xl bg-white p-6 sm:p-7">
            <h1 className="text-xl text-stone-900">{title}</h1>
            <p className="mt-1.5 text-sm text-stone-600">{intro}</p>
            <div className="mt-5">{children}</div>
          </div>
          {back && (
            <p className="mt-6 text-center text-xs">
              <Link href={back.href} className="font-semibold text-brass-light hover:underline">
                {back.label}
              </Link>
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {home && <HomeLink t={makeT(lang)} />}
            <ThemeSwitch />
            <LangSwitch />
          </div>
        </div>
      </main>
    </LangProvider>
  );
}
