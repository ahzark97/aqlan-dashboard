import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import type { Lang } from "@/lib/i18n-shared";

// The teal sign-in backdrop, shared by the password pages.
export function AuthShell({ lang, title, intro, children, back }: { lang: Lang; title: string; intro: string; children: ReactNode; back?: { href: string; label: string } }) {
  return (
    <LangProvider lang={lang}>
      <main className="relative flex min-h-full flex-1 items-center justify-center overflow-clip bg-chrome px-4 py-12">
        <svg aria-hidden="true" viewBox="0 0 200 100" className="pointer-events-none absolute -top-10 left-1/2 w-[900px] max-w-none -translate-x-1/2 text-gold-400/15">
          <path d="M10 95 L100 20 L190 95" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="relative w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <Logo size="lg" tone="light" />
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-2xl shadow-black/25 sm:p-7">
            <h1 className="font-display text-xl font-extrabold text-stone-900">{title}</h1>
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
          <div className="mt-4 flex justify-center gap-2">
            <ThemeSwitch />
            <LangSwitch />
          </div>
        </div>
      </main>
    </LangProvider>
  );
}
