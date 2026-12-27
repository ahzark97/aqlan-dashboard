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
import { makeT } from "@/lib/i18n-shared";
import { signupOpen } from "@/lib/signup";

import { DemoHouse } from "./demo";
import { DemoScreens } from "./demo-screens";
import { SECTION, SectionHead, Words } from "./section-head";
import { Glow } from "./decor";
import { HeaderActions } from "./header-actions";
import { SectionNav } from "./section-nav";
import { WindingRoad } from "./road";
import { WallLight } from "./wall-light";
import { GlassBead } from "./bead";
import { OldNotebook } from "./old-notebook";
import { LampLight, NightSky } from "@/components/motion";
import { Features, Pricing, Steps } from "./sections";
import { About, Faq } from "./faq";
import { GetKozin } from "./get-kozin";
import { Proof } from "./proof";

// Public intro page. Logged-out visitors see it at "/" (the proxy rewrites
// "/" here); the app itself stays behind /login.
// The only page search engines may index (the app itself stays out).
export const generateMetadata = async () => ({
  ...(await titled("Aplikasi Manajemen Kos Otomatis & Praktis", "Aplikasi Manajemen Kos Otomatis & Praktis")),
  description: "Penghuni check-in, Anda tetap cozy. Kozin adalah aplikasi manajemen kos: tagihan sewa otomatis, untung bersih terhitung sendiri, dan aturannya bisa Anda atur.",
  robots: { index: true, follow: true },
  // Same page is shown at kozin.id/ and kozin.id/landing; Google should list kozin.id/.
  alternates: { canonical: `${SITE_URL}/` },
});

export default function LandingPage() {
  return (
    <>
      <Suspense fallback={<main className="flex-1 bg-page" />}>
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
      <header className="pointer-events-none sticky top-0 z-30 h-0 px-3 sm:px-6">
        {/* what scrolls past above the bar goes soft instead of peeking out */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-16 backdrop-blur-md [mask-image:linear-gradient(black_35%,transparent)]" />
        <LampLight />
        <div className="pointer-events-auto relative top-3 mx-auto flex max-w-6xl items-center gap-2 rounded-2xl py-2.5 pl-3.5 pr-2.5 glass [--glass-solid:72%] [--glass:var(--color-air-bar)]">
          <Link href="/" aria-label="Kozin">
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

      <main className="lit relative isolate flex-1">
        <LampLight />
        <GlassBead />
        <div aria-hidden="true" className="dusk-wash" />
        <section className="relative overflow-clip px-4 pb-16 pt-28 text-air-ink sm:px-6 lg:pb-20">
          <NightSky />
          <div className="relative mx-auto max-w-6xl">
            {/* the house left, everything to read beside it; on phones the words come first */}
            <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
              <div className="self-start lg:sticky lg:top-24 lg:order-last lg:pt-14">
                <h1 className="text-[2.5rem] leading-[1.04] tracking-[-0.03em] sm:text-6xl xl:text-[4rem]">
                  <span className="block"><Words>{t("Penghuni check-in.", "Tenants check in.")}</Words></span>
                  <span className="block"><Words from={3}>{t("Anda tetap cozy.", "You stay cozy.")}</Words></span>
                </h1>
                {/* where the name comes from: the two words meet and make the logo */}
                <p className="mb-6 mt-4 flex items-center gap-2.5 font-display text-lg font-bold text-air-gold sm:text-xl">
                  <span className="meet" style={{ "--from": "-1.5rem" } as CSSProperties}>cozy</span><span aria-hidden="true" className="opacity-75">+</span><span className="meet" style={{ "--from": "1.5rem" } as CSSProperties}>check-in</span><span aria-hidden="true" className="opacity-75">=</span>
                  <span className="made inline-flex items-center gap-2 text-air-ink"><LogoMark inverted="auto" className="h-8 w-8" />Kozin</span>
                </p>
                <p className="max-w-xl text-lg leading-relaxed text-air-soft sm:text-xl sm:leading-relaxed">
                  {/* what it is, in plain words, before what it does */}
                  <strong className="font-semibold text-air-ink">{t("Kozin adalah aplikasi untuk mengurus kos.", "Kozin is an app for running your kos.")}</strong>{" "}
                  {t(
                    "Tagihan dibuat otomatis tiap bulan, untung bersihnya terhitung sendiri. Harga, denda, sampai kata-kata WhatsApp ikut aturan Anda.",
                    "Rent bills are made automatically every month, and your net profit adds itself up. Prices, late fees and even the WhatsApp wording follow your rules.",
                  )}
                </p>
                <div className="mt-7 flex flex-wrap gap-x-3 gap-y-4">
                  <a id="gabung" href={open ? "/daftar" : "#kontak"} className="key key-gold inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">
                    {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
                  </a>
                  <a href="#lihat" className="key key-plain inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">
                    {t("Lihat demonya", "See the demo")}
                  </a>
                </div>
                <p className="mt-4 text-sm text-air-soft/85">
                  {open
                    ? t("Gratis sampai 10 kamar. Tanpa kartu kredit.", "Free up to 10 rooms. No credit card.")
                    : t("Gratis sampai 10 kamar. Bisa dari HP atau komputer.", "Free up to 10 rooms. Works on your phone or computer.")}
                </p>
                <p className="mt-7 flex items-center gap-3 font-semibold">
                  <Pic name="home" className="h-11 w-11 shrink-0" />
                  {t("Dibuat pemilik kos, dipakai di kosnya sendiri.", "Made by a kos owner, used in their own kos.")}
                </p>
              </div>
              <div className="relative flex justify-center self-start lg:justify-start">
                <DemoHouse />
              </div>
            </div>
          </div>
        </section>

        {/* One surface for everything in between, slowly turning to dusk. */}
        <div className="page-wash relative isolate">
        <WindingRoad />
        <WallLight />
        {/* what owners use today, and the same notes in Kozin */}
        <section id="catatan" className={SECTION}>
          <div className="mx-auto max-w-6xl">
            <SectionHead title={t("Dari buku catatan, jadi rapi.", "From the notebook to tidy.")}>
              {t("Geser kacanya. Catatan di baliknya sudah rapi di Kozin.", "Move the glass. The note under it is already tidy in Kozin.")}
            </SectionHead>
            <OldNotebook />
          </div>
        </section>
        <section id="lihat" className={SECTION}>
          <div className="mx-auto max-w-6xl">
            <SectionHead center title={t("Semua urusan kos, satu tempat.", "Everything about your kos, in one place.")}>
              {t("Ketuk tab di bawah untuk melihat-lihat.", "Tap the tabs below to look around.")}
            </SectionHead>
            <div className="relative isolate">
              <Glow />
              <DemoScreens />
            </div>
            {/* whoever just tried it is the most curious they will be */}
            <div className="mt-6 flex flex-col items-center justify-center gap-x-5 gap-y-3 sm:flex-row">
              <p className="font-display text-xl font-bold">{t("Mau ini untuk kos Anda?", "Want this for your kos?")}</p>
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
        <Faq t={t} open={open} />
        <About t={t} lang={lang} open={open} />
        {/* Once sign-up is open the page ends with the way in; until then the
            waitlist form right above (About) already is the ending. */}
        <section className="px-4 pb-6 text-center sm:px-6">
          {open && (
            <>
              <h2 className="mx-auto max-w-3xl text-balance pt-8 text-[2.5rem] leading-[1.05] tracking-[-0.03em] sm:text-6xl"><Words scroll>{t("Siap check-in?", "Ready to check in?")}</Words></h2>
              <p className="mb-8 mt-7"><a href="/daftar" className="key key-gold inline-flex min-h-13 items-center rounded-xl px-7 text-lg font-semibold">{t("Daftar gratis", "Sign up free")}</a></p>
            </>
          )}
          <GetKozin t={t} open={open} />
        </section>
        <MovingStreet />
        </div>
      </main>

      <SiteFooter t={t} home="" />
    </LangProvider>
  );
}
