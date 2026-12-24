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
const SKY: Star[] = [[62, 4, 8, 0], [96, 20, 10, 3], [40, 2, 11, 7], [84, 44, 9, 5], [28, 10, 12, 9], [72, 28, 9, 7], [108, 12, 8, 2]];
const PAGE: Star[] = [
  [100, 6, 7, 0], [30, 12, 8, 3], [72, 2, 9, 6], [98, 34, 8, 5], [22, 40, 9, 1],
  [58, 26, 10, 4], [101, 58, 7, 3], [34, 66, 8, 6], [80, 74, 10, 8], [14, 4, 11, 5],
  [88, 16, 8, 2.5], [64, 50, 9, 1.5], [45, 14, 10, 8.5], [102, 80, 9, 4.5],
];
const FRONT: Star[] = [[94, 8, 11, 9], [46, 3, 14, 4], [104, 40, 12, 1], [70, 22, 16, 11]];

function Shooting({ stars }: { stars: Star[] }) {
  return stars.map(([x, y, every, start]) => (
    <span key={x} className="moves shooting-star" style={{ left: `${x}%`, top: `${y}%`, animationDuration: `${every}s`, animationDelay: `-${start}s` }} />
  ));
}

// Shooting stars over the whole landing page. The sky stays on the screen
// while the page scrolls past it, so a handful is enough for any length of
// page. Most pass behind the cards; "front" is the few that cross in front,
// for phones, where cards fill the screen, and for the footer.
export function ShootingStars({ front }: { front?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useRestOffscreen(box);
  return (
    <div ref={box} aria-hidden="true" className={"pointer-events-none overflow-hidden " + (front ? "fixed inset-0 z-20" : "sticky top-0 -z-10 -mb-[100svh] h-svh")}>
      <Shooting stars={front ? FRONT : PAGE} />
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
