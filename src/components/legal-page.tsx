import Link from "next/link";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { SiteFooter } from "@/components/site-footer";
import type { Lang, T } from "@/lib/i18n-shared";
import { SITE } from "@/lib/site";

// One heading with paragraphs (strings) and bullet lists (string arrays).
// id: for links straight to it.
export type LegalSection = { id?: string; title: string; body: (string | string[])[] };

// Shared look of the public privacy policy and terms.
export function LegalPage({ lang, t, title, intro, sections }: { lang: Lang; t: T; title: string; intro: string; sections: LegalSection[] }) {
  const updated = new Date(SITE.legal.updated + "T00:00:00Z").toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <LangProvider lang={lang}>
      <ScrollToHash />
      {/* The same floating bar and page colour as the home page. */}
      <div className="flex flex-1 flex-col bg-page">
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 rounded-2xl bg-air-bar/90 py-2.5 pl-3.5 pr-3 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.4)] ring-1 ring-air-ink/10 backdrop-blur-md">
          <Link href="/" aria-label="Kozin">
            <Logo tone="auto" />
          </Link>
          <LangSwitch tone="dark" />
        </div>
      </header>
      <main className="flex-1 px-3 pb-14 pt-5 sm:px-6 sm:pt-8">
        <article className="slab mx-auto max-w-3xl rounded-3xl bg-white px-5 py-8 sm:px-10 sm:py-12">
          <h1 className="text-3xl sm:text-4xl text-stone-900">{title}</h1>
          <p className="mt-2 text-sm text-stone-500">{t(`Versi ${updated}`, `Version of ${updated}`)}</p>
          {!SITE.legal.final && (
            <p role="note" className="mt-5 rounded-xl bg-gold-50 px-4 py-3 text-sm font-medium text-gold-700 ring-1 ring-gold-100">
              {t("Draf. Belum berlaku sampai ditinjau dan disahkan.", "Draft. Not in force until it has been reviewed and approved.")}
            </p>
          )}
          <p className="mt-6 text-lg leading-relaxed text-stone-700">{intro}</p>
          <nav aria-label={t("Isi halaman", "On this page")} className="mt-7 hidden rounded-2xl bg-stone-50 p-2 sm:block">
            <ol className="grid sm:grid-cols-2">
              {sections.map((s, i) => (
                <li key={s.title}>
                  <a href={`#${s.id ?? `s${i + 1}`}`} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-stone-700 hover:bg-emerald-50 hover:text-emerald-800">
                    <span aria-hidden="true" className="w-4 shrink-0 text-right font-display font-semibold tabular-nums text-stone-500">{i + 1}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {sections.map((s, i) => (
            <section key={s.title} id={s.id ?? `s${i + 1}`} className="mt-9 scroll-mt-24">
              <h2 className="text-lg text-stone-900">
                {i + 1}. {s.title}
              </h2>
              {s.body.map((b, j) =>
                typeof b === "string" ? (
                  <p key={j} className="mt-3 leading-relaxed text-stone-700">
                    {b}
                  </p>
                ) : (
                  <ul key={j} className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-stone-700">
                    {b.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}
        </article>
      </main>
      </div>
      <SiteFooter t={t} />
    </LangProvider>
  );
}
