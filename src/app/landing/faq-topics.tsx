"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export type FaqRoom = { id: string; name: string; qa: [string, string][] };

// The FAQ by topic: title and topics on the left, the questions beside them
// (under them on a phone). One topic open at a time, its first answer already
// showing (not on phones). All answers are in the page, for search engines.
export function FaqTopics({ rooms, children }: { rooms: FaqRoom[]; children: ReactNode }) {
  const [picked, setPicked] = useState(rooms[0].id);
  // phones start with every answer closed: an open one fills half the screen
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(width < 40rem)").matches) list.current?.querySelectorAll("details").forEach((d) => { d.open = false; });
  }, []);
  return (
    <div className="lg:grid lg:grid-cols-[1fr_1.55fr] lg:items-start lg:gap-14">
      <div>
        {children}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {rooms.map(({ id, name }, i) => (
            <button key={id} type="button" aria-expanded={picked === id} aria-controls={`faq-${id}`} onClick={() => setPicked(id)} style={{ "--i": i } as CSSProperties} className={"reveal reveal-pop key key-small min-h-11 rounded-xl px-4 text-sm font-semibold " + (picked === id ? "key-teal key-down" : "key-plain")}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div ref={list} className="max-lg:mt-6">
        {rooms.map(({ id, name, qa }) => (
          <div key={id} id={`faq-${id}`} role="region" aria-label={name} hidden={picked !== id} className="slab divide-y divide-stone-200 rounded-2xl bg-white">
            {qa.map(([q, a], i) => (
              <details key={q} open={i === 0} className="group/q px-5 sm:px-6">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold">
                  {q}
                  <span aria-hidden="true" className="shrink-0 text-2xl font-medium leading-none text-emerald-800 transition-transform group-open/q:rotate-45">+</span>
                </summary>
                <p className="-mt-1 max-w-[65ch] pb-5 leading-relaxed text-stone-600">{a}</p>
              </details>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
