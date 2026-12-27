"use client";

import { useEffect, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SITE } from "@/lib/site";
import { SECTION, SectionHead } from "./section-head";
import stage from "./3d/stage.module.css";
import css from "./film.module.css";

// The place for the video: a "layar tancap", the open-air cinema of a kampung.
// Until SITE.video has a YouTube id, play counts down and says the film isn't
// ready. After that it loads YouTube, only once someone taps play.
const COUNT = 3;

export function Film() {
  const t = useT();
  const [n, setN] = useState<number | null>(null); // null: waiting. 3, 2, 1: counting. 0: on
  useEffect(() => {
    if (!n) return;
    const next = setTimeout(() => setN(n - 1), 800);
    return () => clearTimeout(next);
  }, [n]);
  const prop = "pointer-events-none absolute bottom-3 select-none ";
  return (
    <section id="film" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Layar tancap Kozin.", "Movie night at Kozin.")}>
          {t("Sebulan mengurus kos, diringkas jadi sekitar satu menit.", "A month of running a kos, in about a minute.")}
        </SectionHead>
        <div className="relative isolate overflow-hidden rounded-2xl bg-[linear-gradient(#0a2f3a,#0e4b50_62%,#123f35_62%,#0c2f28)] px-4 pb-20 pt-6 sm:px-10 sm:pb-24 sm:pt-10">
          <div className="relative mx-auto max-w-2xl">
            {/* the two bamboo poles */}
            <span aria-hidden="true" className="absolute -bottom-9 -left-2 -top-3 w-2 rounded-full bg-[#b98b45] sm:-left-4 sm:w-2.5" />
            <span aria-hidden="true" className="absolute -bottom-9 -right-2 -top-3 w-2 rounded-full bg-[#b98b45] sm:-right-4 sm:w-2.5" />
            <div className={css.screen + " night-dim"}>
              {n === 0 && SITE.video ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${SITE.video}?autoplay=1&rel=0`}
                  title={t("Video Kozin", "Kozin video")}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <>
                  <span aria-hidden="true" className={css.leader} />
                  <span aria-hidden="true" className={css.ring} />
                  <div aria-live="polite" className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center sm:gap-3">
                    {n === null ? (
                      <>
                        <button type="button" onClick={() => setN(COUNT)} aria-label={t("Putar film", "Play the film")} className="key key-gold flex h-16 w-16 items-center justify-center rounded-full sm:h-20 sm:w-20">
                          <Play aria-hidden="true" className="ml-1 h-7 w-7 fill-current sm:h-9 sm:w-9" />
                        </button>
                        {!SITE.video && <p className="rounded-full bg-[#0e4b50] px-3.5 py-1 text-sm font-bold text-[#f6f0e5]">{t("Segera tayang", "Coming soon")}</p>}
                      </>
                    ) : n > 0 ? (
                      <>
                        <span key={n} aria-hidden="true" className={css.sweep} />
                        <span className="relative font-display text-7xl font-bold tabular-nums sm:text-9xl">{n}</span>
                      </>
                    ) : (
                      <div className={css.pop}>
                        <p className="font-display text-xl font-bold leading-tight sm:text-3xl">{t("Filmnya masih dibuat.", "The film isn't ready yet.")}</p>
                        <p className="mt-1 text-sm sm:text-base">{t("Sambil menunggu, coba demonya dulu.", "While you wait, try the demo.")}</p>
                        <p className="mt-3 flex items-center justify-center gap-2 sm:mt-5">
                          <a href="#lihat" className="key key-teal inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold">{t("Buka demo", "Open the demo")}</a>
                          <button type="button" onClick={() => setN(COUNT)} aria-label={t("Hitung mundur lagi", "Count down again")} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[#0e4b50]/10"><RotateCcw aria-hidden="true" className="h-5 w-5" /></button>
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          {/* the audience */}
          <span aria-hidden="true" className={`${prop} ${stage.poster} ${stage.cat} left-[8%] h-20 w-[5.4rem] sm:h-32 sm:w-[8.6rem]`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/3d/road-scooter.webp" alt="" loading="lazy" className={prop + "right-[9%] lg:right-[17%] h-16 w-16 sm:h-28 sm:w-28"} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/3d/road-tree.webp" alt="" loading="lazy" className={prop + "right-0 hidden h-44 w-44 lg:block"} />
        </div>
      </div>
    </section>
  );
}
