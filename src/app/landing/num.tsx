"use client";

import { useLayoutEffect, useRef } from "react";

const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");

// An amount that counts up the first time it scrolls into view, and runs on to
// the new amount when it changes. On a phone it only runs after a tap: counting
// while the page scrolls by costs smoothness. The page itself always carries the real
// amount, so search engines and screen readers never meet a half-way number.
export function Num({ value }: { value: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null); // null = not seen yet
  useLayoutEffect(() => {
    const node = el.current!;
    let frame = 0;
    const run = (from: number) => {
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, now - start) / 900);
        shown.current = p === 1 ? value : Math.round((from + (value - from) * (1 - (1 - p) ** 3)) / 1000) * 1000;
        node.textContent = rp(shown.current);
        if (p < 1) frame = requestAnimationFrame(step);
      };
      step(start);
    };
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      run(0);
    });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-still")) shown.current = value;
    else if (shown.current !== null) run(shown.current);
    else if (matchMedia("(width < 40rem)").matches) shown.current = value;
    else seen.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
    };
  }, [value]);
  return (
    <>
      <span ref={el} aria-hidden="true">{rp(value)}</span>
      <span className="sr-only">{rp(value)}</span>
    </>
  );
}
