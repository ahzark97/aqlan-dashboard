"use client";

import { useEffect, useRef, useState } from "react";

// Light from a kos's windows sliding slowly over the wall behind the sections:
// from the middle of the prices down to "Meet the maker", fading at both ends.
// It belongs directly inside the element holding the sections, like the road.
const EVERY = 620; // px between two windows

export function WindowLight() {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const page = box.current!.parentElement!;
    const place = () => {
      const from = page.querySelector<HTMLElement>("#harga")!, to = page.querySelector<HTMLElement>("#tentang")!;
      const zero = page.getBoundingClientRect().top, a = from.getBoundingClientRect();
      const top = Math.round(a.top - zero + a.height / 2);
      if (page.offsetWidth) setAt({ top, height: Math.round(to.getBoundingClientRect().top - zero + 240 - top) });
    };
    const sized = new ResizeObserver(place);
    sized.observe(page);
    return () => sized.disconnect();
  }, []);
  const count = at ? Math.ceil(at.height / EVERY) : 0;
  // Windows off the screen rest.
  useEffect(() => {
    const seen = new IntersectionObserver((list) => list.forEach((e) => e.target.toggleAttribute("data-off", !e.isIntersecting)), { rootMargin: "200px 900px" });
    for (const w of box.current!.children) seen.observe(w);
    return () => seen.disconnect();
  }, [count]);
  return (
    <div ref={box} aria-hidden="true" style={at ?? undefined} className="window-wall pointer-events-none absolute inset-x-0 -z-10 overflow-hidden [mask-image:linear-gradient(transparent,black_16rem,black_calc(100%-20rem),transparent)]">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="moves window-light" style={{ top: i * EVERY + 40, animationDelay: `-${(i * 17 + 9) % 46}s` }}><i /></span>
      ))}
    </div>
  );
}
