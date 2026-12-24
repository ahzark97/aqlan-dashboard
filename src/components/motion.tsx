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
    const section = ref.current?.parentElement;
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

// left %, top %, size px. None where the headline is: a star between two
// words reads as a comma.
const STARS = [[3, 9, 3], [15, 14, 2], [26, 7, 2], [34, 88, 2], [39, 13, 3], [49, 30, 2], [53, 8, 3], [51, 66, 2], [66, 10, 2], [73, 6, 3], [81, 11, 2], [90, 7, 2], [97, 38, 3], [98, 70, 2]];

// Behind the first screen: warm and teal light drifting slowly, faint stars,
// and a shooting star now and then. Phones get only the teal light, low down:
// there the text fills the screen and the rest gets in its way.
// left %, top %, seconds between two passes, head start in seconds.
type Star = [number, number, number, number];
const SKY: Star[] = [[62, 4, 11, 0], [92, 22, 14, 6], [40, 2, 16, 12], [78, 38, 13, 9], [30, 12, 17, 3]];
const PAGE: Star[] = [
  [88, 3, 11, 4], [58, 9, 14, 9], [97, 15, 12, 1], [45, 21, 15, 13], [80, 27, 10, 7], [62, 34, 13, 3], [93, 40, 12, 10],
  [50, 47, 14, 6], [85, 53, 11, 2], [66, 60, 13, 8], [96, 67, 12, 5], [42, 73, 15, 11], [76, 80, 10, 0], [90, 88, 13, 7],
];

// A faint shooting star now and then. Phones get every other one.
function Shooting({ stars }: { stars: Star[] }) {
  return stars.map(([x, y, every, start], i) => (
    <span key={x} className={"moves shooting-star absolute h-px w-24 bg-linear-to-r from-star to-transparent " + (i % 2 ? "hidden sm:block" : "")} style={{ left: `${x}%`, top: `${y}%`, animationDuration: `${every}s`, animationDelay: `-${start}s` }} />
  ));
}

// The same, spread down the whole landing page, behind its sections.
export function ShootingStars() {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);
  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Shooting stars={PAGE} />
    </div>
  );
}

// toggle={false} when something else on the page brings the pause button.
export function NightSky({ toggle = true }: { toggle?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);
  return (
    <>
      <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(black_45%,transparent)]">
        <div className="moves drift-a absolute hidden sm:block -right-48 -top-64 h-[56rem] w-[56rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold-500)_26%,transparent),transparent)]" />
        <div className="moves drift-b absolute -bottom-96 -left-72 h-[60rem] w-[60rem] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-sky-glow)_45%,transparent),transparent)]" />
        {STARS.map(([x, y, size], i) => (
          <span key={x} className="moves twinkle absolute hidden rounded-full bg-cream/80 sm:block" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `-${(i * 1.7) % 5}s` }} />
        ))}
        <Shooting stars={SKY} />
      </div>
      {toggle && <MotionToggle />}
    </>
  );
}
