"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/components/lang-provider";

export type Feature = { icon: ReactNode; tone: string; title: string; line: string; tags: string[] };

// Six tiles; tap one (or "open all") to see what's in it, as short tags.
export function FeatureTiles({ items }: { items: Feature[] }) {
  const t = useT();
  const [open, setOpen] = useState<number[]>([]);
  const all = open.length === items.length;
  return (
    <div className="mt-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h3 className="text-lg">{t("Semua fitur", "All features")}</h3>
        <button type="button" onClick={() => setOpen(all ? [] : items.map((_, i) => i))} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-emerald-800 hover:bg-stone-100">
          {all ? t("Tutup semua", "Close all") : t("Buka semua", "Open all")}
        </button>
      </div>
      <ul className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ icon, tone, title, line, tags }, i) => {
          const on = open.includes(i);
          return (
            <li key={title} className={"rounded-2xl bg-white ring-1 transition-shadow " + (on ? "ring-emerald-400" : "ring-stone-200 hover:ring-stone-400")}>
              <button
                type="button"
                aria-expanded={on}
                aria-controls={`fitur-${i}`}
                onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])}
                className="flex w-full items-center gap-4 rounded-2xl p-4 text-left"
              >
                <span aria-hidden="true" className={"inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl " + tone}>{icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display font-bold text-stone-900">{title}</span>
                  <span className="block text-sm text-stone-600">{line}</span>
                </span>
                <ChevronDown aria-hidden="true" className={"h-5 w-5 shrink-0 text-stone-500 transition-transform " + (on ? "rotate-180" : "")} />
              </button>
              <div id={`fitur-${i}`} className={"grid transition-[grid-template-rows,visibility] duration-300 " + (on ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]")}>
                <ul className="flex flex-wrap items-start gap-2 overflow-hidden px-4">
                  {tags.map((tag) => (
                    <li key={tag} className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-800 last:mb-4">{tag}</li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
