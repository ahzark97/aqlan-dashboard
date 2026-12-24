"use client";

import { useState, type ReactNode } from "react";
import { Check, Clock, Plus } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";

const SOON = /^(Segera|Coming soon): /;
export type Feature = { pic: string; title: string; line: string; tags: string[] };

// The features as one grid of mixed sizes. `dates` and `deposit` are the two
// wide tiles; each small tile opens to show what's in it, planned things last with a clock.
export function FeatureTiles({ items, dates, deposit }: { items: Feature[]; dates: ReactNode; deposit: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState<number[]>([]);
  const all = open.length === items.length;
  const tile = (i: number, size: string) => {
    const { pic, title, line, tags } = items[i];
    const on = open.includes(i);
    return (
      <button
        type="button"
        aria-expanded={on}
        onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])}
        className={"slab slab-lift group flex flex-col rounded-3xl bg-white p-3 text-left sm:p-4 " + size + (on ? " slab-open" : "")}
      >
        <span aria-hidden="true" className={"flex h-28 w-full items-center justify-center rounded-2xl sm:h-36 " + (i < 2 ? "lg:h-auto lg:min-h-36 lg:flex-1 " : "") + (i % 2 ? "bg-gold-100" : "bg-emerald-100")}>
          <Pic name={pic} className="h-20 w-20 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 sm:h-28 sm:w-28" />
        </span>
        <span className="mt-3 flex w-full items-start justify-between gap-2 px-1">
          <span className="font-display text-base font-bold leading-tight text-stone-900 sm:text-lg">{title}</span>
          <Plus aria-hidden="true" className={"mt-0.5 h-5 w-5 shrink-0 text-stone-500 transition-transform duration-300 " + (on ? "rotate-45" : "")} />
        </span>
        <span className="mt-1 px-1 pb-1 text-sm text-stone-600">{line}</span>
        <span className={"grid w-full px-1 transition-[grid-template-rows,visibility] duration-300 " + (on ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]")}>
          <span className="overflow-hidden">
            {tags.map((tag) => {
              const what = tag.replace(SOON, "");
              const Icon = what === tag ? Check : Clock;
              return (
                <span key={tag} className={"mt-2 flex gap-1.5 text-xs leading-snug sm:text-sm sm:leading-snug " + (what === tag ? "text-stone-800" : "text-stone-600")}>
                  <Icon aria-hidden="true" className={"h-4 w-4 shrink-0 sm:mt-0.5 " + (what === tag ? "text-emerald-700" : "")} />
                  <span>
                    {what !== tag && <span className="font-semibold">{t("Segera:", "Soon:")} </span>}
                    {what}
                  </span>
                </span>
              );
            })}
          </span>
        </span>
      </button>
    );
  };
  return (
    <>
      <div className="grid grid-flow-dense grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-12">
        {tile(0, "lg:col-span-4")}
        <div className="col-span-2 lg:col-span-8">{dates}</div>
        <div className="col-span-2 lg:col-span-8">{deposit}</div>
        {tile(1, "lg:col-span-4")}
        {items.slice(2).map((x, i) => (
          <div key={x.title} className="contents">{tile(i + 2, "lg:col-span-3 lg:self-start")}</div>
        ))}
      </div>
      <p className="mt-4 text-center">
        <button type="button" onClick={() => setOpen(all ? [] : items.map((_, i) => i))} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-emerald-800 hover:underline">
          {all ? t("Tutup semua", "Close all") : t("Lihat isi semua fitur", "See what's in every feature")}
        </button>
      </p>
      {open.length > 0 && <p className="text-center text-sm text-stone-600">{t("Segera = sedang direncanakan, belum ada tanggal.", "Soon = planned, with no date yet.")}</p>}
    </>
  );
}
