"use client";

import { Fragment, useState, type ReactNode } from "react";
import { ChevronDown, Clock, SlidersHorizontal, Zap } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";

// auto: what Kozin does by itself today. yours: what the owner sets.
// soon: planned, not built. art: a drawing for the panel, else the big picture.
export type Feature = { pic: string; title: string; line: string; auto: string[]; yours: string[]; soon: string[]; art?: ReactNode };

// Every feature in a list; the picked one is explained beside it, or right
// under it on phones. All the text is in the page, so search engines see it.
export function FeatureList({ items }: { items: Feature[] }) {
  const t = useT();
  const [picked, setPicked] = useState(0);
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_1.25fr] lg:grid-rows-[repeat(6,1fr)] lg:gap-x-6">
      {items.map(({ pic, title, line, auto, yours, soon, art }, i) => {
        const on = picked === i;
        return (
          <Fragment key={pic}>
            <button
              type="button"
              aria-expanded={on}
              aria-controls={`fitur-${pic}`}
              onClick={() => setPicked(i)}
              className={"slab slab-lift flex items-center gap-4 rounded-2xl p-3.5 text-left lg:col-start-1 " + (on ? "slab-on bg-air-pick" : "bg-white")}
            >
              <span aria-hidden="true" className={"flex h-14 w-14 shrink-0 items-center justify-center rounded-xl " + (i % 2 ? "bg-gold-100" : "bg-emerald-100")}>
                <Pic name={pic} className="h-11 w-11" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-bold leading-tight text-stone-900">{title}</span>
                <span className="mt-1 block text-sm leading-snug text-stone-600">{line}</span>
              </span>
              <ChevronDown aria-hidden="true" className={"h-5 w-5 shrink-0 text-stone-500 transition-transform lg:-rotate-90 " + (on ? "rotate-180" : "")} />
            </button>
            <div
              id={`fitur-${pic}`}
              hidden={!on}
              className={"slab rounded-3xl bg-white p-5 sm:p-7 lg:col-start-2 lg:row-span-6 lg:row-start-1 " + (on ? "flex flex-col" : "")}
            >
              {/* phones show the title on the row above */}
              <h3 className="hidden text-2xl lg:block">{title}</h3>
              <div className="flex flex-1 items-center justify-center lg:py-4">
                {art ?? <Pic name={pic} className="h-32 w-32 sm:h-44 sm:w-44" />}
              </div>
              <div className="mt-4 grid gap-x-8 gap-y-5 border-t border-stone-200 pt-5 sm:grid-cols-2">
                <Points title={t("Otomatis", "Automatic")} tone="bg-emerald-100 text-emerald-800" icon={<Zap aria-hidden="true" className="h-4 w-4" />} points={auto} />
                <Points title={t("Bisa Anda atur", "Customizable")} tone="bg-gold-100 text-gold-700" icon={<SlidersHorizontal aria-hidden="true" className="h-4 w-4" />} points={yours} />
              </div>
              {soon.length > 0 && (
                <p className="mt-5 flex gap-2 text-sm leading-snug text-stone-600">
                  <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span><span className="font-semibold">{t("Segera:", "Soon:")}</span> {soon.join(", ")}</span>
                </p>
              )}
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

function Points({ title, tone, icon, points }: { title: string; tone: string; icon: ReactNode; points: string[] }) {
  return (
    <div>
      <p className={"inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold " + tone}>{icon}{title}</p>
      <ul className="mt-3 space-y-2">
        {points.map((p) => (
          <li key={p} className="flex gap-2.5 text-sm leading-snug text-stone-800">
            <span aria-hidden="true" className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}
