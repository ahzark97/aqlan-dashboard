"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { useT } from "@/components/lang-provider";

// Shared by everything on the landing page that moves by itself (class
// "moves" in globals.css): it rests while its section is off screen, and one
// tap on any pause button stops all of it.

const root = () => document.documentElement;
const watch = (changed: () => void) => {
  const seen = new MutationObserver(changed);
  seen.observe(root(), { attributeFilter: ["data-still"] });
  return () => seen.disconnect();
};

export function useRestOffscreen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = ref.current?.closest("section");
    if (!section) return;
    const seen = new IntersectionObserver(([e]) => section.toggleAttribute("data-off", !e.isIntersecting));
    seen.observe(section);
    return () => seen.disconnect();
  }, [ref]);
}

export function MotionToggle() {
  const t = useT();
  const still = useSyncExternalStore(watch, () => root().hasAttribute("data-still"), () => false);
  const label = still ? t("Jalankan animasi", "Play animation") : t("Jeda animasi", "Pause animation");
  const Icon = still ? Play : Pause;
  return (
    <button
      type="button"
      onClick={() => root().toggleAttribute("data-still", !still)}
      aria-label={label}
      title={label}
      className="absolute bottom-4 right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-chrome/80 text-cream ring-1 ring-cream/30 hover:bg-chrome motion-reduce:hidden"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

// left %, top %, size px
const STARS = [[3, 12, 3], [9, 64, 2], [14, 28, 2], [19, 82, 3], [26, 9, 2], [31, 52, 2], [37, 20, 3], [43, 74, 2], [48, 36, 2], [53, 8, 3], [58, 60, 2], [66, 16, 2], [73, 6, 3], [81, 11, 2], [90, 7, 2], [96, 38, 3], [98, 70, 2]];

// Behind the first screen: warm and teal light drifting slowly, faint stars,
// and a shooting star now and then. Gradients only, so it costs almost nothing.
export function NightSky() {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);
  return (
    <>
      <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="moves drift-a absolute -right-48 -top-64 h-[56rem] w-[56rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold-500)_26%,transparent),transparent)]" />
        <div className="moves drift-b absolute -bottom-96 -left-72 h-[60rem] w-[60rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,#1f7a73_45%,transparent),transparent)]" />
        {STARS.map(([x, y, size], i) => (
          <span key={x} className="moves twinkle absolute rounded-full bg-cream/80" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `-${(i * 1.7) % 5}s` }} />
        ))}
        <span className="moves shooting-star absolute left-[62%] top-[4%] h-px w-28 bg-gradient-to-r from-cream to-transparent" />
      </div>
      <MotionToggle />
    </>
  );
}
