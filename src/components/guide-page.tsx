import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/json-ld";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { GUIDES, type Guide } from "@/lib/guides";
import { getLang, titled } from "@/lib/i18n";
import { makeT, type T } from "@/lib/i18n-shared";
import { signupOpen } from "@/lib/signup";
import { SITE_URL } from "@/lib/site-url";

// The title and description Google shows are in Indonesian, like the searches.
export const guideMeta = async (href: Guide["href"], title: string, description: string): Promise<Metadata> => ({
  ...(await titled(title, title)),
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: SITE_URL + href },
});

// The look of a free guide: one readable column, the way in at the end.
export async function GuidePage({ href, title, intro, children, cta, wide, perk }: { wide?: boolean; perk?: [string, string]; href: Guide["href"]; title: [string, string]; intro: [string, string]; children: (t: T) => ReactNode; cta: [string, string] }) {
  const lang = await getLang();
  const t = makeT(lang);
  const open = signupOpen();
  const others = GUIDES.filter((g) => g.href !== href);
  return (
    <LangProvider lang={lang}>
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Kozin", item: `${SITE_URL}/` }, { "@type": "ListItem", position: 2, name: title[0], item: SITE_URL + href }] }} />
      <div className="flex flex-1 flex-col bg-page">
        <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
          <div className={"mx-auto flex items-center justify-between gap-4 rounded-2xl bg-air-bar/90 py-2.5 pl-3.5 pr-3 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.4)] ring-1 ring-air-ink/10 backdrop-blur-md " + (wide ? "max-w-6xl" : "max-w-3xl")}>
            <Link href="/" aria-label="Kozin"><Logo tone="auto" /></Link>
            <LangSwitch tone="dark" />
          </div>
        </header>
        <main className="flex-1 px-3 pb-14 pt-5 sm:px-6 sm:pt-8">
          <article className={"slab mx-auto rounded-3xl bg-white px-4 py-7 sm:px-10 sm:py-12 " + (wide ? "max-w-6xl" : "max-w-3xl")}>
            <h1 className="text-balance text-3xl text-stone-900 sm:text-4xl">{t(...title)}</h1>
            <p className="mt-4 text-lg leading-relaxed text-stone-700">{t(...intro)}</p>
            <div className="mt-8 space-y-10 leading-relaxed text-stone-700 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:text-stone-900">{children(t)}</div>
            <section className="mt-12 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200 sm:p-6">
              <p className="font-display text-lg font-bold text-stone-900">{t(...cta)}</p>
              <p className="mt-1 text-sm text-stone-700">{perk && t(...perk) + " "}{t("Kozin gratis sampai 10 kamar atau rumah, tanpa kartu kredit.", "Kozin is free for up to 10 rooms or houses, no credit card.")}</p>
              <a href={open ? "/daftar" : "/#kontak"} className="key key-gold mt-4 inline-flex min-h-12 items-center rounded-xl px-6 font-semibold">{open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}</a>
            </section>
            <nav aria-label={t("Alat gratis lainnya", "More free tools")} className="mt-8">
              <p className="font-semibold text-stone-900">{t("Alat gratis lainnya", "More free tools")}</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {others.map((g) => (
                  <li key={g.href}><Link href={g.href} className="key key-plain key-small flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 text-sm font-semibold">{t(g.id, g.en)}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link></li>
                ))}
              </ul>
            </nav>
          </article>
        </main>
      </div>
      <SiteFooter t={t} />
    </LangProvider>
  );
}
