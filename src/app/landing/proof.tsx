"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SITE } from "@/lib/site";
import { SECTION, SectionHead } from "./section-head";

// The video and the owners' own words, side by side. Until SITE.video has a
// YouTube id and SITE.testimonials a real quote (with the owner's OK), each side
// says it is still coming. YouTube loads only once someone taps play. Never
// write a sample quote here.
export function Proof() {
  const t = useT();
  const [on, setOn] = useState(false);
  const said = SITE.testimonials;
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
        <SectionHead title={said.length ? t("Kata pemilik kos lain.", "What other kos owners say.") : t("Video dan cerita pemilik, segera.", "A video and owners' stories, soon.")} />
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
