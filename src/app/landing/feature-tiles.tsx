"use client";

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Clock, Plus } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";

const SOON = /^(Segera|Coming soon): /;
export type Feature = { pic: string; title: string; line: string; tags: string[] };

// Two wide tiles (`dates` and `deposit`) side by side, then six equal ones.
// Tapping a tile opens its list in one panel under that row, so no tile ever
// grows and leaves a gap beside it. "See all" shows every list in its tile.
export function FeatureTiles({ items, dates, deposit }: { items: Feature[]; dates: ReactNode; deposit: ReactNode }) {
  const t = useT();
  const [one, setOne] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const list = (tags: string[], wide: boolean) => (
    <span className={"grid gap-x-8 gap-y-2 " + (wide ? "sm:grid-cols-2 lg:grid-cols-3" : "")}>
      {tags.map((tag) => {
        const what = tag.replace(SOON, "");
        const Icon = what === tag ? Check : Clock;
        return (
          <span key={tag} className={"flex gap-1.5 text-sm leading-snug " + (what === tag ? "text-stone-800" : "text-stone-600")}>
            <Icon aria-hidden="true" className={"mt-0.5 h-4 w-4 shrink-0 " + (what === tag ? "text-emerald-700" : "")} />
            <span>
              {what !== tag && <span className="font-semibold">{t("Segera:", "Soon:")} </span>}
              {what}
            </span>
          </span>
        );
      })}
    </span>
  );
  // The panel follows its tile in the code (for screen readers) and is placed
  // after the tile's row: two in a row on phones, three on computers.
  const after = (i: number, columns: number) => (Math.floor(i / columns) + 1) * columns * 10 + 5;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-6">
        <div className="col-span-2 lg:col-span-3">{dates}</div>
        <div className="col-span-2 lg:col-span-3">{deposit}</div>
        {items.map(({ pic, title, line, tags }, i) => {
          const on = all || one === i;
          return (
            <Fragment key={pic}>
              <button
                type="button"
                aria-expanded={on}
                aria-controls={one === i ? `isi-${pic}` : undefined}
                onClick={() => {
                  setAll(false);
                  setOne(one === i ? null : i);
                }}
                style={{ order: (i + 1) * 10 }}
                className={"slab slab-lift group flex flex-col rounded-3xl bg-white p-3 text-left sm:p-4 lg:col-span-2 " + (on ? "slab-open" : "")}
              >
                <span aria-hidden="true" className={"flex h-28 w-full items-center justify-center rounded-2xl sm:h-36 " + ((i + Math.floor(i / 2)) % 2 ? "bg-gold-100" : "bg-emerald-100") + " " + (i % 2 ? "lg:bg-gold-100" : "lg:bg-emerald-100")}>
                  <Pic name={pic} className="h-20 w-20 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 sm:h-28 sm:w-28" />
                </span>
                <span className="mt-3 flex w-full items-start justify-between gap-2 px-1">
                  <span className="font-display text-base font-bold leading-tight text-stone-900 sm:text-lg">{title}</span>
                  <Plus aria-hidden="true" className={"mt-0.5 h-5 w-5 shrink-0 text-stone-500 transition-transform duration-300 " + (on ? "rotate-45" : "")} />
                </span>
                <span className="mt-1 px-1 pb-1 text-sm text-stone-600">{line}</span>
                {all && <span className="mt-2 block w-full px-1 pb-1">{list(tags, false)}</span>}
              </button>
              {one === i && (
                <div
                  id={`isi-${pic}`}
                  style={{ "--two": after(i, 2), "--three": after(i, 3) } as CSSProperties}
                  className="slab order-(--two) col-span-2 rounded-3xl bg-white p-5 sm:p-6 lg:order-(--three) lg:col-span-6"
                >
                  <p className="mb-3 font-display text-base font-bold text-stone-900 sm:text-lg">{title}</p>
                  {list(tags, true)}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      <p className="mt-4 text-center">
        <button
          type="button"
          onClick={() => {
            setOne(null);
            setAll(!all);
          }}
          className="min-h-11 rounded-lg px-4 text-sm font-semibold text-emerald-800 hover:underline"
        >
          {all ? t("Tutup semua", "Close all") : t("Lihat isi semua fitur", "See what's in every feature")}
        </button>
      </p>
      {(all || one !== null) && <p className="text-center text-sm text-stone-600">{t("Segera = sedang direncanakan, belum ada tanggal.", "Soon = planned, with no date yet.")}</p>}
    </>
  );
}
