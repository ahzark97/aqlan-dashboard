"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, CheckCheck } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { TILE_STYLE } from "@/components/building";
import type { RoomStatus } from "@/lib/rooms";
import kos from "./3d/kos.json";
import type { Poses } from "./3d/gl";
import { onPicture, type Look } from "./3d/view";
import { runScene } from "./3d/scene";
import css from "./3d/stage.module.css";

// The kos in 3D. Drag to turn it, tap a room to pick it. The rooms are
// ordinary buttons laid over the picture, so a keyboard and a screen reader
// work too.
type Room = { code: string; status: RoomStatus; late?: boolean; label: string };

// What Kozin did today: a small note above a room now and then, until someone
// taps a room themselves. Only things the app really does by itself or in one
// tap, and in step with ROOMS in demo.tsx.
const NEWS: [string, string, string][] = [
  ["3-2", "Tagihan Laras dibuat", "Laras's bill is made"],
  ["1-1", "Putri sudah lunas", "Putri has paid"],
  ["2-1", "Draf pengingat siap", "Reminder is drafted"],
  ["3-4", "Nadia masuk 1 Feb", "Nadia moves in 1 Feb"],
  ["2-4", "Tamu 2 malam dicatat", "2 guest nights logged"],
];
const NEWS_EVERY = 4500; // ms

const HOME: Look = { turn: kos.view.turn, rise: kos.view.rise };
const people = kos.parts.map((p) => p.name).filter((n) => /^[pq]\d|^cat/.test(n));
const HOP = 0.9; // seconds
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const pct = (n: number) => `${n.toFixed(2)}%`;

// The four corners of a room's opening, clockwise from the top left.
function opening(code: string, look: Look) {
  const [x, y, w, h] = kos.rooms[code as keyof typeof kos.rooms];
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => onPicture(kos, [x + (i * w) / 2, y + (j * h) / 2, -kos.front], look));
}
function button(code: string, look: Look) {
  const c = opening(code, look);
  const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { left: pct(left), top: pct(top), width: pct(Math.max(...xs) - left), height: pct(Math.max(...ys) - top) };
}
const outline = (code: string, look: Look) => opening(code, look).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

// children: what stands right under the house, over the empty edge of its picture.
export function Kos3D({ rooms, pick, sent, onPick, children }: { rooms: Room[]; pick: string; sent: boolean; onPick: (code: string) => void; children?: ReactNode }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<SVGPolygonElement>(null);
  const [live, setLive] = useState(false);
  const [news, setNews] = useState(-1); // which note shows; -1 is none
  const [tapped, setTapped] = useState(false);
  const now = useRef<{ look: Look; pick: string; hop: (code: string) => void }>({ look: { ...HOME }, pick, hop: () => {} });

  // the gold frame jumps to the picked room, from wherever the house is turned
  useLayoutEffect(() => {
    now.current.pick = pick;
    frame.current?.setAttribute("points", outline(pick, now.current.look));
  }, [pick]);

  useEffect(() => {
    const el = box.current!, state = now.current;
    const buttons = [...el.querySelectorAll<HTMLElement>("[data-room]")];
    const held = { ...HOME }, hops = new Map<string, number>();
    let clock = 0;
    let grip: { id: number; x: number; y: number; from: Look; moved: boolean } | null = null, dragged = false;

    const scene = runScene({
      box: el, canvas: canvas.current!, name: "kos", model: kos, live: setLive,
      frame({ dt, clock: time }) {
        clock = time;
        // the house stands still until someone turns it; the life is inside
        const ease = 1 - Math.exp(-dt * (grip?.moved ? 18 : 5));
        const step = { turn: (held.turn - state.look.turn) * ease, rise: (held.rise - state.look.rise) * ease };
        const far = Math.abs(step.turn) + Math.abs(step.rise);
        state.look = { turn: state.look.turn + step.turn, rise: state.look.rise + step.rise };
        if (far > 0.0005) {
          for (const b of buttons) Object.assign(b.style, button(b.dataset.room!, state.look));
          frame.current?.setAttribute("points", outline(state.pick, state.look));
        }
        const poses: Poses = {
          tree1: { rz: Math.sin(clock * 0.9) * 0.03 },
          tree2: { rz: Math.sin(clock * 0.8 + 2) * 0.025 },
          laundry: { rz: Math.sin(clock * 1.6) * 0.045 },
        };
        people.forEach((name, i) => {
          const began = hops.get(name);
          const p = began === undefined ? 1 : (clock - began) / HOP;
          let tall = 1 + Math.sin(clock * 1.8 + i * 1.3) * 0.012; // breathing
          if (p < 1) {
            const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p);
            tall = 1 + (bounce - 0.25 * (1 - p)) * 0.35;
            poses[name] = { y: bounce * 0.34, rz: Math.sin(p * 14) * 0.09 * (1 - p) };
          } else hops.delete(name);
          const wide = 1 / Math.sqrt(tall);
          poses[name] = { ...poses[name], sx: wide, sy: tall, sz: wide };
        });
        return { look: state.look, poses, moving: !!grip || far > 0.001, busy: !!grip || !!hops.size };
      },
    });
    const { wake, isStill } = scene;
    state.hop = (code) => {
      if (isStill()) return;
      for (const name of [`p${code}`, `q${code}`, code === "1-3" ? "cat" : ""]) if (people.includes(name)) hops.set(name, clock + (name[0] === "q" ? 0.12 : 0));
      wake();
    };

    const down = (e: globalThis.PointerEvent) => {
      dragged = false;
      if (scene.isLive() && e.button === 0) grip = { id: e.pointerId, x: e.clientX, y: e.clientY, from: { ...held }, moved: false };
    };
    const go = (e: globalThis.PointerEvent) => {
      if (grip && e.pointerId === grip.id) {
        const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
        if (!grip.moved && Math.abs(dx) < 7) return;
        if (!grip.moved) el.setPointerCapture(e.pointerId);
        grip.moved = dragged = true;
        held.turn = clamp(grip.from.turn - dx * 0.16, -38, 38);
        if (e.pointerType === "mouse") held.rise = clamp(grip.from.rise + dy * 0.08, 3, 24);
      }
      if (grip) wake();
    };
    const up = () => {
      grip = null;
      wake();
    };
    // letting go after a drag is not a tap
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", go);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      scene.stop();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", go);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, []);

  useEffect(() => {
    if (sent) now.current.hop(pick);
  }, [sent, pick]);

  // One note after another, only while the house can be seen and may move.
  useEffect(() => {
    if (!live || tapped) return;
    const root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)");
    const next = setInterval(() => {
      if (calm.matches || root.hasAttribute("data-still")) return setNews(-1);
      const r = box.current!.getBoundingClientRect();
      if (!document.hidden && r.bottom > 80 && r.top < innerHeight) setNews((n) => (n + 1) % NEWS.length);
    }, NEWS_EVERY);
    return () => clearInterval(next);
  }, [live, tapped]);
  const note = tapped ? undefined : NEWS[news];

  return (
    <>
    <div className="fade-away">
      <div className={css.twitch + " moves relative lg:-mx-6"}>
      <div
        ref={box}
        className={css.shiver + " relative -mx-4 touch-pan-y select-none " + (live ? "cursor-grab active:cursor-grabbing" : "")}
        style={{ aspectRatio: kos.view.aspect }}
      >
        <div aria-hidden="true" className={css.poster + " " + css.kos + " absolute inset-0 transition-opacity duration-300 " + (live ? "opacity-0 delay-300" : "")} />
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
                  setTapped(true);
                  onPick(r.code);
                  now.current.hop(r.code);
                }}
                style={button(r.code, HOME)}
                className={"group absolute cursor-pointer rounded-md " + (note?.[0] === r.code ? "z-10 " : "") + "after:absolute after:-inset-y-[5%] after:inset-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"}
              >
                <span className={"absolute left-[2%] top-[3%] rounded-md px-1 text-[10px] font-bold leading-4 shadow transition-transform group-hover:scale-110 sm:left-[4%] sm:top-[6%] sm:px-1.5 sm:text-xs sm:leading-[1.15rem] " + TILE_STYLE[r.status]}>
                  {r.code}
                  {r.late && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-snow" />}
                </span>
                {note?.[0] === r.code && (
                  <span aria-hidden="true" className={css.news + " pointer-events-none absolute bottom-[calc(100%-0.35rem)] inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-2 py-1.5 text-[11px] font-semibold leading-none text-stone-900 shadow-lg ring-1 ring-stone-200 sm:text-xs " + (r.code.endsWith("-1") ? "left-0" : r.code.endsWith("-4") ? "right-0" : "left-1/2 -translate-x-1/2")}>
                    <Check className="h-3.5 w-3.5 text-emerald-700" strokeWidth={3} />{t(note[1], note[2])}
                  </span>
                )}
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
      {/* a loose wire: sparks at the roof lights, in step with the twitch */}
      {SPARKS.map(([left, top]) => (
        <svg key={left} aria-hidden="true" viewBox="-20 -20 40 40" className={css.spark + " moves"} style={{ left, top, animationDelay: left === SPARKS[0][0] ? "0s" : "-9s" }}>
          <path d="M-3-6l-4-9M5-5l8-7M7 2l10 1M4 7l5 8M-5 6l-6 7M-7-1l-10-2" />
          <circle r="3.4" />
        </svg>
      ))}
      </div>
    </div>
      {children}
      <p className="mt-3 text-center text-xs text-air-soft/85">
        {live ? t("Ketuk kamar, atau geser untuk memutar. Data contoh.", "Tap a room, or drag to turn. Sample data.") : t("Ketuk kamar mana saja. Data contoh.", "Tap any room. Sample data.")}
      </p>
    </>
  );
}

// where the roof lights end: left and right corner of the roof
const SPARKS = [["9%", "31%"], ["88%", "29%"]];

const HOME_PICK = "2-1"; // the room DemoHouse starts with
