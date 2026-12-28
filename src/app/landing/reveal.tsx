"use client";

import { useEffect } from "react";

// Everything with class "reveal" (globals.css) waits unseen until it scrolls
// into view, then plays once at its own slow pace. Only what is still below
// the screen waits, so without JavaScript or with motion switched off all of it
// is simply there.
// On a phone there is one entrance for the whole page: each block of a section
// fades in and rises a little, once (globals.css, data-enter). Words and cards
// moving one by one, blur, and motion tied to the scroll made phones stutter.
export function RevealOnScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-still")) return;
    const phone = matchMedia("(width < 40rem)").matches, mark = phone ? "enter" : "reveal";
    const waiting = [...document.querySelectorAll<HTMLElement>(phone ? ".page-wash > section > div > *" : ".reveal")].filter((e) => e.getBoundingClientRect().top > innerHeight);
    const seen = new IntersectionObserver((list) => {
      for (const e of list) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset[mark] = "go";
        seen.unobserve(e.target);
      }
    }, { rootMargin: phone ? "0px 0px -4% 0px" : "0px 0px -12% 0px" });
    for (const e of waiting) { e.dataset[mark] = "wait"; seen.observe(e); }
    return () => {
      seen.disconnect();
      for (const e of waiting) if (e.dataset[mark] === "wait") delete e.dataset[mark];
    };
  }, []);
  return null;
}
