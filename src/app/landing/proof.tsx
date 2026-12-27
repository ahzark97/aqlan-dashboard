"use client";

import { useState } from "react";
import { Play, Quote } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SITE } from "@/lib/site";
import { SECTION, SectionHead } from "./section-head";

// The video and the owners' own words. While SITE.video has no YouTube id and
// SITE.testimonials no real quote (with the owner's OK), this is one slim strip
// under the steps: nothing to show doesn't deserve a headline. Once there is
// one, it becomes a section of its own. YouTube loads only once someone taps
// play. Never write a sample quote here.
export function Proof() {
  const t = useT();
  const [on, setOn] = useState(false);
  const said = SITE.testimonials;
  if (!SITE.video && !said.length) {
    const half = "flex items-center gap-4 p-5 sm:px-6";
    return (
      // a div, not a section: the road (road.tsx) bends once per section
      <div id="cerita" className="px-4 pb-10 sm:px-6 sm:pb-16">
        <div className="mx-auto grid max-w-6xl rounded-2xl bg-white/50 ring-1 ring-air-ink/12 max-sm:divide-y sm:grid-cols-2 sm:divide-x divide-air-ink/12">
          <div className={half}>
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-cream"><Play className="ml-0.5 h-4 w-4 fill-current" /></span>
            <p>
              <span className="block font-semibold text-stone-900">{t("Kozin dalam satu menit", "Kozin in one minute")}</span>
              <span className="block text-sm text-stone-600">{t("Videonya segera tayang.", "The video is coming soon.")}</span>
            </p>
          </div>
          <div className={half}>
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-cream"><Quote className="h-4 w-4 fill-current" /></span>
            <p>
              <span className="block font-semibold text-stone-900">{t("Cerita pemilik kos, segera", "Kos owners' stories, soon")}</span>
              <span className="block text-sm text-stone-600">
                {t("Hanya cerita asli. Sudah mencoba Kozin? ", "Real ones only. Tried Kozin? ")}
                <a href="#kontak" className="font-semibold text-emerald-800 underline">{t("Kirim cerita Anda", "Send yours")}</a>
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  }
  const poster = (
    <>
      <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-cream/12 ring-1 ring-cream/35"><Play className="ml-0.5 h-6 w-6 fill-current" /></span>
      <span className="font-display text-lg font-bold">{t("Kozin dalam satu menit", "Kozin in one minute")}</span>
      {!SITE.video && <span className="text-sm opacity-80">{t("Video segera tayang", "Video coming soon")}</span>}
    </>
  );
  const frame = "flex aspect-video w-full flex-col items-center justify-center gap-2.5 rounded-2xl bg-[linear-gradient(150deg,#0e4b50,#0a2f33)] text-cream";
  return (
    <section id="cerita" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={said.length ? t("Kata pemilik kos lain.", "What other kos owners say.") : t("Kozin dalam satu menit.", "Kozin in one minute.")} />
        <div className="grid gap-5 lg:grid-cols-2">
          {on && SITE.video ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${SITE.video}?autoplay=1&rel=0`}
              title={t("Video Kozin", "Kozin video")}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video w-full rounded-2xl"
            />
          ) : SITE.video ? (
            <button type="button" onClick={() => setOn(true)} className={frame}>{poster}</button>
          ) : (
            <div className={frame}>{poster}</div>
          )}
          {said.length ? (
            <ul className="grid gap-4">
              {said.map((s) => (
                <li key={s.name + s.kos} className="slab flex flex-col justify-center rounded-2xl bg-white p-6">
                  <blockquote className="text-lg leading-relaxed text-stone-800">“{s.quote}”</blockquote>
                  <p className="mt-4 font-semibold">{s.name}</p>
                  <p className="text-sm text-stone-600">{s.kos}, {s.area}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="slab flex flex-col items-start justify-center rounded-2xl bg-white p-6 sm:p-10">
              <p className="font-display text-xl font-bold text-stone-900 sm:text-2xl">{t("Tempat ini untuk cerita asli.", "This place is for real stories.")}</p>
              <p className="mt-2 text-stone-600">{t("Kami tidak mengarang testimoni. Sudah mencoba Kozin? Ceritakan pengalaman Anda.", "We don't make up testimonials. Tried Kozin? Tell us how it went.")}</p>
              <a href="#kontak" className="key key-plain mt-5 inline-flex min-h-12 items-center rounded-xl px-6 font-semibold">{t("Kirim cerita Anda", "Send your story")}</a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
