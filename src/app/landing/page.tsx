import { FreeTools } from "./free-tools";
import { RevealOnScroll } from "./reveal";
import Link from "next/link";
import Script from "next/script";
import { SITE_URL } from "@/lib/site-url";
import { Suspense, type CSSProperties } from "react";
import { MovingStreet } from "@/components/moving-street";
import { SiteFooter } from "@/components/site-footer";
import { Logo, LogoMark } from "@/components/logo";
import { Pic } from "@/components/pic";
import { LangProvider } from "@/components/lang-provider";
import { getLang, titled } from "@/lib/i18n";
import { makeT, type Lang, type T } from "@/lib/i18n-shared";
import { signupOpen } from "@/lib/signup";
import { PLANS, SITE } from "@/lib/site";
import { JsonLd } from "@/components/json-ld";

import { DemoHouse } from "./demo";
import { DemoScreens } from "./demo-screens";
import { SECTION, SectionHead, Words } from "./section-head";
import { Glow } from "./decor";
import { HeaderActions } from "./header-actions";
import { SectionNav } from "./section-nav";
import { WindingRoad } from "./road";
import { WallLight } from "./wall-light";
import { Notebook } from "./notebook";
import { LampLight, NightSky } from "@/components/motion";
import { Features, Pricing, Steps } from "./sections";
import { About, Faq } from "./faq";
import { GetKozin } from "./get-kozin";
import { Proof } from "./proof";

// Public intro page. Logged-out visitors see it at "/" (the proxy rewrites
// "/" here); the app itself stays behind /login.
// Search engines may index this page and the guides (src/lib/guides.ts); the app itself stays out.
export const generateMetadata = async () => ({
  ...(await titled("Aplikasi Manajemen Kos & Kontrakan Otomatis", "Aplikasi Manajemen Kos & Kontrakan Otomatis")),
  description: "Tagihan kost disiapkan otomatis, Anda tinggal kirim lewat WhatsApp. Gratis sampai 10 kamar. Untuk kos dan kontrakan, lengkap dengan kwitansi PDF.",
  robots: { index: true, follow: true },
  // Same page is shown at kozin.id/ and kozin.id/landing; Google should list kozin.id/.
  alternates: { canonical: `${SITE_URL}/` },
});

// Who Kozin is, for Google: name, logo, social pages, and what it costs.
const ORG = `${SITE_URL}/#organization`;
const FACTS = {
  "@graph": [
    { "@type": "Organization", "@id": ORG, name: "Kozin", url: `${SITE_URL}/`, logo: `${SITE_URL}/logos/kozin.png`, email: SITE.email, sameAs: [...Object.values(SITE.social), SITE.linkedin].filter(Boolean) },
    { "@type": "WebSite", name: "Kozin", url: `${SITE_URL}/`, inLanguage: "id", publisher: { "@id": ORG } },
    {
      "@type": "SoftwareApplication", name: "Kozin", url: `${SITE_URL}/`, applicationCategory: "BusinessApplication", operatingSystem: "Web", publisher: { "@id": ORG },
      description: "Aplikasi untuk mengurus kost dan kontrakan: tagihan sewa, pengingat WhatsApp, kwitansi PDF.",
      offers: PLANS.filter((p) => p.price !== null && !p.soon).map((p) => ({ "@type": "Offer", name: p.name, price: p.price, priceCurrency: "IDR" })),
    },
  ],
};

// The still picture of the house is the biggest thing on the first screen. The
// browser would only find it after the styles, so ask for it at once: the same
// day or night one that 3d/stage.module.css is going to show.
const HERO_PICTURE = `(function(){var t=document.documentElement.dataset.theme,l=document.createElement("link");l.rel="preload";l.as="image";l.fetchPriority="high";l.href="/landing/kos-poster-"+(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches)?"night":"day")+(matchMedia("(width < 40rem)").matches?"-s":"")+".webp";document.head.appendChild(l)})()`;

export default function LandingPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: HERO_PICTURE }} />
      <Suspense fallback={<Waiting />}>
        <Landing />
      </Suspense>
      {/* Cloudflare Web Analytics: visitor counts for this public page only,
          no cookies. Never added to the app pages behind the login. */}
      <Script
        src="https://static.cloudflareinsights.com/beacon.min.js"
        data-cf-beacon='{"token": "9f774d09ba8a48ab9302364de4e33b75"}'
        strategy="afterInteractive"
      />
    </>
  );
}

// The house is the biggest thing on the first screen.
const HERO_GRID = "grid gap-10 lg:grid-cols-[1.18fr_1fr] lg:gap-12";

async function Landing() {
  const lang = await getLang();
  const t = makeT(lang);
  const open = signupOpen();
  const nav = [
    ["#lihat", "Demo"],
    ["#fitur", t("Fitur", "Features")],
    ["#harga", t("Harga", "Pricing")],
    ["#faq", "FAQ"],
    ["#tentang", t("Tentang", "About")],
  ];

  return (
    <LangProvider lang={lang}>
      {/* A bar floating over the page; the hero starts underneath it. */}
      <header className="glass-keys pointer-events-none sticky top-0 z-30 h-0 px-3 sm:px-6">
        {/* what scrolls past above the bar goes soft instead of peeking out;
            blurring it on every frame is too much for a phone, so there it is only covered */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-16 [mask-image:linear-gradient(black_35%,transparent)] max-sm:bg-air-bar/90 sm:backdrop-blur-md" />
        <div className="pointer-events-auto relative top-3 mx-auto flex max-w-6xl items-center gap-2 rounded-2xl py-2.5 pl-3.5 pr-2.5 glass [--glass-solid:72%] [--glass:var(--color-air-bar)]">
          {/* phones: no tagline, and only the mark on the narrowest, so both buttons fit */}
          <Link href="/" aria-label="Kozin" className="shrink-0 max-sm:[&_.logo-sub]:hidden max-[22rem]:[&_.logo-words]:hidden">
            <Logo tone="auto" />
          </Link>
          <SectionNav label={t("Bagian halaman", "Page sections")} items={nav} />
          <HeaderActions
            href={open ? "/daftar" : "#kontak"}
            signIn={t("Masuk", "Sign in")}
            join={open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
            short={open ? t("Daftar gratis", "Sign up free") : t("Daftar tunggu", "Join waitlist")}
          />
        </div>
      </header>

      <main className="lit glass-keys relative isolate flex-1">
        <LampLight />
        <div aria-hidden="true" className="dusk-wash" />
        <section className="relative overflow-clip px-4 pb-16 pt-28 text-air-ink sm:px-6 lg:pb-20">
          <NightSky />
          <div className="relative mx-auto max-w-6xl">
            {/* the house left, everything to read beside it; on phones the words come first */}
            <div className={HERO_GRID}>
              <HeroWords t={t} open={open} />
              <div className="relative flex justify-center self-start lg:justify-start">
                <DemoHouse />
              </div>
            </div>
          </div>
        </section>

        {/* Sent after the part above, so on a slow phone the first words don't
            wait for the rest of the page. */}
        <Suspense fallback={<div className="min-h-screen" />}>
          <Below lang={lang} open={open} />
        </Suspense>
      </main>

      <SiteFooter t={t} home="" />
      <JsonLd data={FACTS} />
    </LangProvider>
  );
}

// waiting: the copy in the ready-made page, shown until the visitor's own
// (language, sign-up) arrives a moment later.
function HeroWords({ t, open, waiting = false }: { t: T; open: boolean; waiting?: boolean }) {
  return (
              <div className="self-start lg:sticky lg:top-24 lg:order-last lg:pt-10">
                <h1 className="text-[2.5rem] leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-[3.25rem] xl:text-[3.9rem]">
                  <span className="block"><Words solid>{t("Tagihan kos siap otomatis.", "Rent bills make themselves.")}</Words></span>
                  <span className="block"><Words solid from={4}>{t("Anda tetap cozy.", "You stay cozy.")}</Words></span>
                </h1>
                {/* where the name comes from: the two words meet and make the logo */}
                <p className={(waiting ? "invisible " : "") + "mb-6 mt-4 flex items-center gap-2.5 font-display text-lg font-bold text-air-gold sm:text-xl"}>
                  <span className="meet" style={{ "--from": "-1.5rem" } as CSSProperties}>cozy</span><span aria-hidden="true" className="opacity-75">+</span><span className="meet" style={{ "--from": "1.5rem" } as CSSProperties}>check-in</span><span aria-hidden="true" className="opacity-75">=</span>
                  <span className="made inline-flex items-center gap-2 text-air-ink"><LogoMark inverted="auto" className="h-8 w-8" />Kozin</span>
                </p>
                <p className="max-w-xl text-pretty text-lg leading-relaxed text-air-soft">
                  {/* what it is, in plain words, before what it does */}
                  <strong className="font-semibold text-air-ink">{t("Kozin adalah aplikasi untuk mengurus kost dan kontrakan.", "Kozin is an app for running a kos or rental houses.")}</strong>{" "}
                  {t("Tagihannya tinggal Anda kirim lewat WhatsApp.", "You just send the bills on WhatsApp.")}
                  {/* phones: short, so the house comes sooner; the prices list the rest */}
                  <span className="max-sm:hidden">{" "}
                    {t(
                      "Perbaikan, akun staf, dan untung bersih ada di paket Pro.",
                      "Repairs, staff accounts and net profit come with the Pro plan.",
                    )}
                  </span>
                </p>
                <div className="mt-7 flex flex-wrap gap-x-3 gap-y-4">
                  <a href={open ? "/daftar" : "#kontak"} className="key key-gold inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">
                    {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
                  </a>
                  <a href="#lihat" className="key key-plain inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">
                    {t("Lihat demonya", "See the demo")}
                  </a>
                </div>
                <p className="mt-4 text-balance text-sm text-air-soft/85">
                  {open
                    ? t("Gratis sampai 10 kamar atau rumah. Akses dibuka dalam 1–3 hari kerja.", "Free up to 10 rooms or houses. You get access within 1–3 working days.")
                    : t("Gratis sampai 10 kamar atau rumah. Bisa dari HP atau komputer.", "Free up to 10 rooms or houses. Works on your phone or computer.")}
                </p>
                <p className="mt-7 flex items-center gap-3 font-semibold">
                  <Pic name="home" className="h-11 w-11 shrink-0" />
                  <span className="text-balance">{t(`Dibuat pemilik kos, dipakai di kosnya sendiri yang punya ${SITE.ownRooms} kamar.`, `Made by a kos owner, used in their own ${SITE.ownRooms}-room kos.`)}</span>
                </p>
              </div>
  );
}

// Same place and size as the real start of the page, so nothing jumps.
function Waiting() {
  return (
    <main className="lit glass-keys relative isolate min-h-screen flex-1">
      <div aria-hidden="true" className="dusk-wash" />
      <section className="relative overflow-clip px-4 pb-16 pt-28 text-air-ink sm:px-6 lg:pb-20">
        <div className="relative mx-auto max-w-6xl">
          <div className={HERO_GRID}>
            <HeroWords t={makeT("id")} open={signupOpen()} waiting />
            <div />
          </div>
        </div>
      </section>
    </main>
  );
}

async function Below({ lang, open }: { lang: Lang; open: boolean }) {
  const t = makeT(lang);
  return (
        /* One surface for everything in between, slowly turning to dusk. */
        <div className="page-wash relative isolate">
        <RevealOnScroll />
        <WindingRoad />
        <WallLight />
        <Notebook />
        <section id="lihat" className={SECTION}>
          <div className="mx-auto max-w-6xl">
            <SectionHead center title={t("Semua urusan kost, satu tempat.", "Everything about your kos, in one place.")}>
              {t("Ketuk tab di bawah untuk melihat-lihat.", "Tap the tabs below to look around.")}
            </SectionHead>
            <div className="relative isolate">
              <Glow />
              <DemoScreens />
            </div>
            {/* whoever just tried it is the most curious they will be */}
            <div data-quiet className="mt-6 flex flex-col items-center justify-center gap-x-5 gap-y-3 sm:flex-row">
              <p className="font-display text-xl font-bold">{t("Mau ini untuk kos atau kontrakan Anda?", "Want this for your kos or houses?")}</p>
              <a href={open ? "/daftar" : "#kontak"} className="key key-gold inline-flex min-h-12 items-center justify-center rounded-xl px-6 font-semibold max-sm:w-full">
                {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
              </a>
            </div>
          </div>
        </section>

        <Features t={t} />
        <Steps t={t} />
        <Proof />
        <Pricing t={t} open={open} />
        <FreeTools t={t} />
        <Faq t={t} open={open} />
        <About t={t} lang={lang} open={open} />
        {/* Once sign-up is open the page ends with the way in; until then the
            waitlist form right above (About) already is the ending. */}
        <section className="px-4 pb-6 text-center sm:px-6">
          {open && (
            <>
              <h2 className="reveal mx-auto max-w-3xl text-balance pt-8 text-[2.5rem] leading-[1.05] tracking-[-0.03em] sm:text-6xl">{t("Siap check-in?", "Ready to check in?")}</h2>
              <p style={{ "--i": 2 } as CSSProperties} className="reveal mt-7"><a href="/daftar" className="key key-gold inline-flex min-h-13 items-center rounded-xl px-7 text-lg font-semibold">{t("Daftar gratis", "Sign up free")}</a></p>
              <p style={{ "--i": 3 } as CSSProperties} className="reveal mb-8 mt-4 text-balance text-sm">{t("Akses dibuka dalam 1–3 hari kerja, kami kabari lewat email.", "You get access within 1–3 working days, and we email you.")}</p>
            </>
          )}
          <GetKozin t={t} open={open} />
        </section>
        <MovingStreet />
        </div>
  );
}
