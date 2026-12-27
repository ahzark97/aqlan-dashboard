"use client";

import { useState } from "react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";
import css from "./faq-doors.module.css";

export type FaqRoom = { id: string; pic: string; name: string; qa: [string, string][] };

// The FAQ as a corridor of rooms: tap a door, its questions come out. The first
// door is open, so it is clear what the others do. All answers are in the page,
// for search engines.
export function FaqDoors({ rooms }: { rooms: FaqRoom[] }) {
  const t = useT();
  const [picked, setPicked] = useState(rooms[0].id);
  return (
    <>
      <div className="grid grid-cols-3 gap-x-5 gap-y-6 sm:grid-cols-6 sm:gap-x-6">
        {rooms.map(({ id, pic, name, qa }, i) => (
          <button key={id} type="button" aria-expanded={picked === id} aria-controls={`faq-${id}`} onClick={() => setPicked(id)} className={css.door + " flex flex-col justify-start text-center"}>
            <span aria-hidden="true" className={css.frame}>
              <Pic name={pic} className={css.inside} />
              <span className={css.leaf}><span className="font-display text-2xl font-bold">{i + 1}</span></span>
            </span>
            <span className={"mt-4 block font-semibold leading-tight " + (picked === id ? "text-emerald-800" : "text-stone-800")}>{name}</span>
            <span className="mt-0.5 block text-xs text-stone-600">{t(`${qa.length} pertanyaan`, `${qa.length} question${qa.length > 1 ? "s" : ""}`)}</span>
          </button>
        ))}
      </div>
      {rooms.map(({ id, name, qa }) => (
        <div key={id} id={`faq-${id}`} role="region" aria-label={name} hidden={picked !== id} className={"slab mt-6 divide-y divide-stone-200 rounded-2xl bg-white " + css.panel}>
          {qa.map(([q, a]) => (
            <details key={q} className="group/q px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold">
                {q}
                <span aria-hidden="true" className="key key-plain key-small inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg">
                  <span className="transition-transform group-open/q:rotate-45">+</span>
                </span>
              </summary>
              <p className="pb-5 leading-relaxed text-stone-600">{a}</p>
            </details>
          ))}
        </div>
      ))}
    </>
  );
}
