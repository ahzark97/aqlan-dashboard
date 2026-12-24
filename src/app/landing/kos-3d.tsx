"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CheckCheck } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { TILE_STYLE } from "@/components/building";
import type { RoomStatus } from "@/lib/rooms";
import kos from "./kos-3d.json";
import { HOME, VIEW, opening, type Look } from "./kos-view";
import type { Kos, Pose } from "./kos-gl";
import css from "./kos-3d.module.css";

// The kos in 3D. A still picture is there at once; the live one (kos-gl.ts)
// takes its place when the browser has time for it, from exactly the same
// view. Drag to turn it, tap a room to pick it. The rooms are ordinary buttons
// laid over the picture, so a keyboard and a screen reader work too. Without
// WebGL, or with data saving on, the still picture simply stays.
type Room = { code: string; status: RoomStatus; late?: boolean; label: string };

const people = kos.parts.map((p) => p.name).filter((n) => /^[pq]\d|^cat/.test(n));
const HOP = 0.9; // seconds
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const pct = (n: number) => `${n.toFixed(2)}%`;

function button(code: string, look: Look) {
  const c = opening(code, look);
  const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { left: pct(left), top: pct(top), width: pct(Math.max(...xs) - left), height: pct(Math.max(...ys) - top) };
}
const outline = (code: string, look: Look) => opening(code, look).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

export function Kos3D({ rooms, pick, sent, onPick }: { rooms: Room[]; pick: string; sent: boolean; onPick: (code: string) => void }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<SVGPolygonElement>(null);
  const [live, setLive] = useState(false);
  const now = useRef<{ look: Look; pick: string; hop: (code: string) => void }>({ look: { ...HOME }, pick, hop: () => {} });

  // the gold frame jumps to the picked room, from wherever the house is turned
  useLayoutEffect(() => {
    now.current.pick = pick;
    frame.current?.setAttribute("points", outline(pick, now.current.look));
  }, [pick]);

  useEffect(() => {
    const el = box.current!, screen = canvas.current!, state = now.current;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const root = document.documentElement;
    const night = matchMedia("(prefers-color-scheme: dark)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : night.matches);
    const isStill = () => calm.matches || root.hasAttribute("data-still");
    const buttons = [...el.querySelectorAll<HTMLElement>("[data-room]")];

    let scene: Kos | undefined, asked = false, gone = false, seen = false, raf = 0, last = 0, clock = 0;
    let dark = +isDark(), wantDark = dark;
    const held = { ...HOME }, mouse = { x: 0, y: 0 }, hops = new Map<string, number>();
    let grip: { id: number; x: number; y: number; from: Look; moved: boolean } | null = null, dragged = false;

    const place = () => {
      for (const b of buttons) Object.assign(b.style, button(b.dataset.room!, state.look));
      frame.current?.setAttribute("points", outline(state.pick, state.look));
    };

    let poses: Record<string, Pose> = {};
    const paint = () => scene?.draw(state.look, dark, clock, poses);

    const tick = (time: number) => {
      raf = 0;
      if (!scene || !seen || document.hidden) return;
      const still = isStill();
      const quiet = !grip && !hops.size && !mouse.x && Math.abs(dark - wantDark) < 0.005;
      if (quiet && time - last < 30) return wake(); // half speed when nothing happens
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      if (!still) clock += dt;

      const goal = {
        turn: clamp(held.turn + mouse.x * 9 + (still ? 0 : Math.sin(clock * 0.45) * 2.5), -40, 40),
        rise: clamp(held.rise + mouse.y * 4, 3, 25),
      };
      const ease = 1 - Math.exp(-dt * (grip?.moved ? 18 : 5));
      const step = { turn: (goal.turn - state.look.turn) * ease, rise: (goal.rise - state.look.rise) * ease };
      state.look = { turn: state.look.turn + step.turn, rise: state.look.rise + step.rise };
      dark = still ? wantDark : dark + (wantDark - dark) * (1 - Math.exp(-dt * 4));

      poses = {
        tree1: { tilt: Math.sin(clock * 0.9) * 0.03 },
        tree2: { tilt: Math.sin(clock * 0.8 + 2) * 0.025 },
        laundry: { tilt: Math.sin(clock * 1.6) * 0.045 },
      };
      people.forEach((name, i) => {
        const began = hops.get(name);
        const p = began === undefined ? 1 : (clock - began) / HOP;
        if (p < 1) {
          const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p);
          poses[name] = { y: bounce * 0.34, squash: 1 + (bounce - 0.25 * (1 - p)) * 0.35, tilt: Math.sin(p * 14) * 0.09 * (1 - p) };
        } else {
          hops.delete(name);
          poses[name] = { squash: 1 + Math.sin(clock * 1.8 + i * 1.3) * 0.012 }; // breathing
        }
      });
      paint();
      if (Math.abs(step.turn) + Math.abs(step.rise) > 0.0005) place();
      // stands still: draw again only when something changes
      if (!still || grip || Math.abs(step.turn) + Math.abs(step.rise) > 0.001) wake();
    };
    const wake = () => {
      if (!raf && scene && seen) raf = requestAnimationFrame(tick);
    };
    state.hop = (code) => {
      if (isStill()) return;
      for (const name of [`p${code}`, `q${code}`, code === "1-3" ? "cat" : ""]) if (people.includes(name)) hops.set(name, clock + (name[0] === "q" ? 0.12 : 0));
      wake();
    };

    const fit = () => {
      const r = el.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(r.width * sharp), h = Math.round(r.height * sharp);
      if (!scene || !w || (screen.width === w && screen.height === h)) return;
      scene.resize(w, h); // empties the canvas, so paint before it is shown
      paint();
    };
    const theme = () => {
      const want = isDark();
      scene?.light(want).then(() => {
        wantDark = +want;
        wake();
      }, () => {});
    };
    const start = async () => {
      if (gone || asked) return;
      asked = true;
      try {
        const { openKos } = await import("./kos-gl");
        const made = await openKos(screen, isDark());
        if (gone) return;
        scene = made;
        dark = wantDark = +isDark();
        fit();
        paint();
        wake();
        setLive(true);
      } catch (e) {
        console.warn("3D view off, still picture stays:", e);
      }
    };
    const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(() => start(), { timeout: 3000 }) : setTimeout(start, 600));

    const down = (e: globalThis.PointerEvent) => {
      dragged = false;
      if (scene && e.button === 0) grip = { id: e.pointerId, x: e.clientX, y: e.clientY, from: { ...held }, moved: false };
    };
    const go = (e: globalThis.PointerEvent) => {
      if (grip && e.pointerId === grip.id) {
        const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
        if (!grip.moved && Math.abs(dx) < 7) return;
        if (!grip.moved) el.setPointerCapture(e.pointerId);
        grip.moved = dragged = true;
        mouse.x = mouse.y = 0;
        held.turn = clamp(grip.from.turn - dx * 0.16, -38, 38);
        if (e.pointerType === "mouse") held.rise = clamp(grip.from.rise + dy * 0.08, 3, 24);
      } else if (e.pointerType === "mouse" && !isStill()) {
        const r = el.getBoundingClientRect();
        mouse.x = (e.clientX - r.left) / r.width - 0.5;
        mouse.y = (e.clientY - r.top) / r.height - 0.5;
      }
      wake();
    };
    const up = () => {
      grip = null;
      wake();
    };
    const out = () => {
      mouse.x = mouse.y = 0;
      wake();
    };
    // letting go after a drag is not a tap
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const lost = (e: Event) => {
      e.preventDefault();
      scene = undefined;
      setLive(false);
    };

    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen && !scene) {
        if (document.readyState === "complete") soon();
        else addEventListener("load", soon, { once: true });
      }
      last = 0;
      wake();
    });
    const size = new ResizeObserver(fit);
    const attributes = new MutationObserver(() => {
      theme();
      wake();
    });
    view.observe(el);
    size.observe(el);
    attributes.observe(root, { attributeFilter: ["data-theme", "data-still"] });
    night.addEventListener("change", theme);
    document.addEventListener("visibilitychange", wake);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", out);
    el.addEventListener("click", click, true);
    screen.addEventListener("webglcontextlost", lost);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      view.disconnect();
      size.disconnect();
      attributes.disconnect();
      removeEventListener("load", soon);
      night.removeEventListener("change", theme);
      document.removeEventListener("visibilitychange", wake);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", go);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", out);
      el.removeEventListener("click", click, true);
      screen.removeEventListener("webglcontextlost", lost);
    };
  }, []);

  useEffect(() => {
    if (sent) now.current.hop(pick);
  }, [sent, pick]);

  return (
    <div>
      <div
        ref={box}
        className={"relative -mx-4 touch-pan-y select-none " + (live ? "cursor-grab active:cursor-grabbing" : "")}
        style={{ aspectRatio: VIEW.aspect }}
      >
        <div aria-hidden="true" className={css.poster + " absolute inset-0 transition-opacity duration-300 " + (live ? "opacity-0 delay-300" : "")} />
        <canvas ref={canvas} aria-hidden="true" className={"absolute inset-0 h-full w-full transition-opacity duration-300 " + (live ? "" : "opacity-0")} />
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          <polygon ref={frame} points={outline(HOME_PICK, HOME)} vectorEffect="non-scaling-stroke" className={css.frame} />
        </svg>
        <ul aria-label={t("Kamar", "Rooms")}>
          {rooms.map((r) => (
            <li key={r.code}>
              <button
                type="button"
                data-room={r.code}
                aria-pressed={pick === r.code}
                aria-label={`${t("Kamar", "Room")} ${r.code}, ${r.label}`}
                onClick={() => {
                  onPick(r.code);
                  now.current.hop(r.code);
                }}
                style={button(r.code, HOME)}
                className="group absolute cursor-pointer rounded-md after:absolute after:-inset-y-[5%] after:inset-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
              >
                <span className={"absolute left-[2%] top-[3%] rounded-md px-1 text-[10px] font-bold leading-4 shadow transition-transform group-hover:scale-110 sm:left-[4%] sm:top-[6%] sm:px-1.5 sm:text-xs sm:leading-[1.15rem] " + TILE_STYLE[r.status]}>
                  {r.code}
                  {r.late && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-snow" />}
                </span>
                {sent && pick === r.code && (
                  <span className={css.bubble + " absolute right-[6%] top-[8%] rounded-lg rounded-br-none bg-[#1f7a4d] p-1 text-snow shadow"}>
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="mb-3 text-center text-xs text-air-soft/85">
        {live ? t("Ketuk kamar, atau geser untuk memutar. Data contoh.", "Tap a room, or drag to turn. Sample data.") : t("Ketuk kamar mana saja. Data contoh.", "Tap any room. Sample data.")}
      </p>
    </div>
  );
}

const HOME_PICK = "2-1"; // the room DemoHouse starts with
