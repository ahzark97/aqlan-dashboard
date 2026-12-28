"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SITE } from "@/lib/site";
import { SECTION, SectionHead } from "./section-head";

// The video and the owners' own words. Shown only once SITE.video has a
// YouTube id or SITE.testimonials a real quote (with the owner's OK). YouTube
// loads only once someone taps play. Never write a sample quote here.
export function Proof() {
  const t = useT();
  const [on, setOn] = useState(false);
  const said = SITE.testimonials;
  if (!SITE.video && !said.length) return null;
  return (
    <section id="cerita" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={said.length ? t("Kata pemilik lain.", "What other owners say.") : t("Kozin dalam satu menit.", "Kozin in one minute.")} />
        <div className={"grid gap-5 " + (SITE.video && said.length ? "lg:grid-cols-2" : "")}>
          {SITE.video && (on ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${SITE.video}?autoplay=1&rel=0`}
              title={t("Video Kozin", "Kozin video")}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video w-full rounded-2xl"
            />
          ) : (
            <button type="button" onClick={() => setOn(true)} className="flex aspect-video w-full flex-col items-center justify-center gap-2.5 rounded-2xl bg-[linear-gradient(150deg,#0e4b50,#0a2f33)] text-cream">
              <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-cream/12 ring-1 ring-cream/35"><Play className="ml-0.5 h-6 w-6 fill-current" /></span>
              <span className="font-display text-lg font-bold">{t("Kozin dalam satu menit", "Kozin in one minute")}</span>
            </button>
          ))}
          {said.length > 0 && (
            <ul className="grid gap-4">
              {said.map((s) => (
                <li key={s.name + s.kos} className="slab flex flex-col justify-center rounded-2xl bg-white p-6">
                  <blockquote className="text-lg leading-relaxed text-stone-800">“{s.quote}”</blockquote>
                  <p className="mt-4 font-semibold">{s.name}</p>
                  <p className="text-sm text-stone-600">{s.kos}, {s.area}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
