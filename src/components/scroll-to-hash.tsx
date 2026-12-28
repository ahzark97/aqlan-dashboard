"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Goes to a section and flashes it, so it's easy to spot. The page streams in,
// so the section may not exist yet: keep looking for a few seconds.
function show(id: string) {
  let tries = 0;
  const timer = window.setInterval(() => {
    const el = document.getElementById(id);
    tries += 1;
    if (el) {
      window.clearInterval(timer);
      // A section that waits behind a tap: open it first.
      const fold = el.closest("details");
      if (fold) fold.open = true;
      // Stop below the bar that stays on top on a phone.
      el.style.scrollMarginTop = "5.5rem";
      el.scrollIntoView({ block: "start" });
      // Flash the card (or the section's box).
      const box = fold ?? el.closest(".jump-target")?.lastElementChild ?? el;
      box.classList.add("jump-now");
      window.setTimeout(() => box.classList.remove("jump-now"), 1800);
    } else if (tries > 40) {
      window.clearInterval(timer);
    }
  }, 100);
  return timer;
}

// Shortcut links like /fasilitas#token, from another page or this one.
export function ScrollToHash() {
  const pathname = usePathname();
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const timer = show(id);
    return () => window.clearInterval(timer);
  }, [pathname]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const to = new URL(a.href, location.href);
      if (to.hash.length > 1 && to.origin === location.origin && to.pathname + to.search === location.pathname + location.search) show(decodeURIComponent(to.hash.slice(1)));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
