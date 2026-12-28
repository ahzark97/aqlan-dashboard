"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

// A coloured border for a few seconds, so the eye finds what was asked for.
export function light(box: Element) {
  box.classList.remove("jump-now");
  void (box as HTMLElement).offsetWidth; // start over when it was still on
  box.classList.add("jump-now");
  window.setTimeout(() => box.classList.remove("jump-now"), 4300);
}

// Next keeps the pages you came from in the document, hidden: take what shows.
// Something behind a closed fold doesn't show either, so any match is second best.
const find = (what: string) => {
  const all = [...document.querySelectorAll<HTMLElement>(what)];
  return all.find((e) => e.checkVisibility()) ?? all.at(-1) ?? null;
};

// The first card of the page that shows.
const firstCard = () => { const e = find("main .slab, main section, main form"); return e?.checkVisibility() ? e : null; };

let before: Element | null = null; // the first card of the page a link was tapped on

// "#sorot" is no section but the page itself: its first card.
export const PAGE = "sorot";

// Goes to a section and lights it up. The page streams in, so the section may
// not exist yet: keep looking for a few seconds.
function show(id: string) {
  let tries = 0;
  const timer = window.setInterval(() => {
    const ready = tries > 2 && !find("main [aria-busy=true]")?.checkVisibility();
    const card = firstCard();
    const el = id === PAGE ? (ready && card !== before ? card : null) : find("#" + CSS.escape(id));
    tries += 1;
    if (el) {
      window.clearInterval(timer);
      if (id === PAGE) return light(el);
      // A section that waits behind a tap: open it first.
      const fold = el.closest("details");
      if (fold) fold.open = true;
      // Stop below the bar that stays on top on a phone.
      el.style.scrollMarginTop = "5.5rem";
      el.scrollIntoView({ block: "start" });
      light(fold ?? el.closest(".jump-target")?.lastElementChild ?? el);
    } else if (tries > 40) {
      window.clearInterval(timer);
    }
  }, 100);
  return timer;
}

// Links like /fasilitas#token and the results of a search, from another page,
// another tab (?tab=) or this very one.
export function ScrollToHash() {
  const where = `${usePathname()}?${useSearchParams()}`;
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const timer = show(id);
    return () => window.clearInterval(timer);
  }, [where]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const to = new URL(a.href, location.href);
      const here = to.origin === location.origin && to.pathname + to.search === location.pathname + location.search;
      before = here ? null : firstCard();
      if (here && to.hash.length > 1) show(decodeURIComponent(to.hash.slice(1)));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
