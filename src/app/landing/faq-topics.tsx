"use client";

import { useState } from "react";

export type FaqRoom = { id: string; name: string; qa: [string, string][] };

// The FAQ by topic: one topic open at a time, starting with the first. All
// answers are in the page, for search engines.
export function FaqTopics({ rooms }: { rooms: FaqRoom[] }) {
  const [picked, setPicked] = useState(rooms[0].id);
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center">
        {rooms.map(({ id, name }) => (
          <button key={id} type="button" aria-expanded={picked === id} aria-controls={`faq-${id}`} onClick={() => setPicked(id)} className={"key key-small min-h-11 rounded-xl px-4 text-sm font-semibold " + (picked === id ? "key-gold key-down" : "key-plain")}>
            {name}
          </button>
        ))}
      </div>
      {rooms.map(({ id, name, qa }) => (
        <div key={id} id={`faq-${id}`} role="region" aria-label={name} hidden={picked !== id} className="slab mt-6 divide-y divide-stone-200 rounded-2xl bg-white">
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
