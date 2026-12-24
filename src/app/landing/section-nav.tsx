"use client";

import { useEffect, useState } from "react";

// The links in the header; the section now in the middle of the screen is lit.
export function SectionNav({ items, label }: { items: string[][]; label: string }) {
  const [now, setNow] = useState("");
  const ids = items.map(([href]) => href).join(" ");
  useEffect(() => {
    const seen = new IntersectionObserver(
      (list) => list.forEach((e) => setNow((cur) => (e.isIntersecting ? "#" + e.target.id : cur === "#" + e.target.id ? "" : cur))),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ids.split(" ").forEach((id) => {
      const el = document.querySelector(id);
      if (el) seen.observe(el);
    });
    return () => seen.disconnect();
  }, [ids]);
  return (
    <nav aria-label={label} className="ml-auto hidden gap-1 lg:flex">
      {items.map(([href, name]) => (
        <a
          key={href}
          href={href}
          aria-current={now === href ? "true" : undefined}
          className={"inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold transition-colors " + (now === href ? "bg-air-ink/10 text-air-ink" : "text-air-soft hover:text-air-ink")}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
