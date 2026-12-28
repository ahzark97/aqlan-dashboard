"use client";

import { useEffect, useRef, useState } from "react";

// The links in the header. The section you are reading is lit; a tapped link
// lights up at once and stays lit while the page glides there.
export function SectionNav({ items, label }: { items: string[][]; label: string }) {
  const [now, setNow] = useState("");
  const gliding = useRef(0); // until when a tapped link keeps the light
  const ids = items.map(([href]) => href).join(" ");
  useEffect(() => {
    let frame = 0;
    const wide = matchMedia("(width >= 64rem)"); // the links aren't there on phones: measure nothing
    const look = () => {
      frame = 0;
      if (performance.now() < gliding.current) return;
      const past = ids.split(" ").filter((id) => (document.querySelector(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.4);
      setNow(past.at(-1) ?? "");
    };
    const soon = () => { if (wide.matches) frame ||= requestAnimationFrame(look); };
    const landed = () => { gliding.current = 0; soon(); };
    soon();
    addEventListener("scroll", soon, { passive: true });
    addEventListener("scrollend", landed);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", soon);
      removeEventListener("scrollend", landed);
    };
  }, [ids]);
  return (
    <nav aria-label={label} className="ml-auto hidden gap-1 lg:flex">
      {items.map(([href, name]) => (
        <a
          key={href}
          href={href}
          onClick={() => { gliding.current = performance.now() + 1500; setNow(href); }}
          aria-current={now === href ? "true" : undefined}
          className={"inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold transition-colors " + (now === href ? "bg-air-ink/12 text-air-ink shadow-[inset_0_-3px_0_var(--color-gold-500)]" : "text-air-soft hover:text-air-ink")}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
