"use client";

import { useEffect, useRef, useState } from "react";
import home from "@/app/landing/3d/home.json";
import cat from "@/app/landing/3d/cat.json";
import type { Model, Poses } from "@/app/landing/3d/gl";
import { runScene, type Moment } from "@/app/landing/3d/scene";

// The living house and cat (friends.tsx shows their still pictures until then).
// Made by scripts/3d/friends.py, moved part by part here.

type Mood = {
  act: number; // house: 1 = asking. cat: 1 = typing, 2 = happy
  age: number; // seconds since the last tap (or question)
  eye: { x: number; y: number }; // where the mouse is, seen from the model: -1 to 1
};
// Glides to a value; jumps there when motion is off.
type Ease = (name: string, to: number, speed?: number) => number;
type Mover = (m: Moment, mood: Mood, ease: Ease) => Poses;

export default function Friend3D({ name, act, times, onLive }: { name: "home" | "cat"; act: number; times: number; onLive: () => void }) {
  const { model, move } = FRIENDS[name];
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const now = useRef({ act, since: -9, clock: 0, wake: () => {} });

  useEffect(() => {
    const state = now.current, values = new Map<string, number>(), eye = { x: 0, y: 0 };
    const scene = runScene({
      box: box.current!, canvas: canvas.current!, name, model, live: (on) => {
        setLive(on);
        if (on) onLive();
      }, sharp: 2,
      frame(m) {
        state.clock = m.clock;
        let moving = false;
        const ease: Ease = (key, to, speed = 7) => {
          const was = values.get(key) ?? to;
          const is = m.still ? to : was + (to - was) * (1 - Math.exp(-m.dt * speed));
          moving ||= Math.abs(to - is) > 0.002;
          values.set(key, is);
          return is;
        };
        const age = m.still ? 9 : m.clock - state.since;
        const poses = move(m, { act: state.act, age, eye }, ease);
        const look = { turn: model.view.turn + ease("turn", eye.x * 7, 4), rise: model.view.rise + ease("rise", eye.y * 4, 4) };
        return { look, poses, moving, busy: moving || age < 2 || state.act > 0 };
      },
    });
    state.wake = scene.wake;
    // they look at the mouse, wherever it is on the page
    const watch = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || scene.isStill() || !scene.isLive()) return;
      const r = box.current!.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      eye.x = x / (Math.abs(x) + 260);
      eye.y = y / (Math.abs(y) + 260);
      scene.wake();
    };
    addEventListener("pointermove", watch, { passive: true });
    return () => {
      removeEventListener("pointermove", watch);
      scene.stop();
    };
  }, [name, model, move, onLive]);

  useEffect(() => {
    now.current.act = act;
    now.current.wake();
  }, [act]);
  useEffect(() => {
    if (times) now.current.since = now.current.clock;
    now.current.wake();
  }, [times]);

  return (
    <span ref={box} aria-hidden="true" className={"pointer-events-none absolute inset-0 block"} >
      <canvas ref={canvas} className={"absolute inset-0 h-full w-full transition-opacity duration-300 " + (live ? "" : "opacity-0")} />
    </span>
  );
}

const { sin, cos, PI, abs, max, min } = Math;
// 1 most of the time, briefly 0: eyes that close every few seconds
const blink = (clock: number, every: number) => {
  const p = (clock % every) / 0.17;
  return p < 1 && clock > 1 ? max(0.08, abs(cos(p * PI))) : 1;
};
const HIDDEN = { sx: 0, sy: 0, sz: 0 };
const DOOR = (70 * PI) / 180; // how far the door stands open in the model

const house3D: Mover = ({ clock, still }, { act, age, eye }, ease) => {
  const asking = act === 1;
  const open = ease("door", asking ? 1 : 0, 6);
  const hop = age < 0.7 ? sin((age / 0.7) * PI) : 0;
  const land = age < 1 ? sin(age * 13) * (1 - age) * 0.07 : 0;
  const tall = 1 + hop * 0.05 - land + (still ? 0 : sin(clock * 1.5) * 0.006);
  const lookX = ease("lookX", asking ? 0.05 : eye.x * 0.065), lookY = ease("lookY", asking ? 0.02 : -eye.y * 0.05);
  const lid = still ? 1 : blink(clock, 4.6);
  const poses: Poses = {
    home: { y: hop * 0.16, sy: tall, sx: 1 / Math.sqrt(tall), sz: 1 / Math.sqrt(tall), rz: land * 0.4 },
    door: { ry: DOOR * (1 - open) },
    tenant: { z: open * 0.2, y: open * abs(sin(clock * 7)) * 0.04, rz: open * sin(clock * 7) * 0.05 },
    eye1: { x: lookX, y: lookY, sy: lid },
    eye2: { x: lookX, y: lookY, sy: lid },
  };
  // three puffs of smoke, one after the other
  if (!still) {
    [1, 2, 3].forEach((k) => {
      const p = (clock * 0.22 + k / 3) % 1, size = sin(p * PI) ** 0.7 * (0.7 + p * 0.5);
      const from = rest(k);
      poses["smoke" + k] = { x: p * 0.16 - from.x, y: p * 0.5 - from.y, sx: size, sy: size, sz: size };
    });
  }
  return poses;
};
// where each puff rests in the still picture, counted from the first
const rest = (k: number) => ({ x: 0.05 * (k - 1), y: 0.17 * (k - 1) });

const cat3D: Mover = ({ clock, still }, { act, age, eye }, ease) => {
  const typing = act === 1, happy = act === 2;
  const breath = still ? 0 : sin(clock * 1.9) * 0.012;
  const purr = happy && !still ? sin(clock * 46) * 0.006 : 0;
  const wag = still ? 0 : happy ? 1.5 : 1;
  const sway = (late: number) => sin(clock * (happy ? 3.4 : 1.7) - late) * wag;
  // now and then it tilts its head by itself
  const muse = still ? 0 : max(0, sin(clock * 0.55) - 0.75) * 4;
  const ear = (late: number) => {
    const p = (clock + late) % 6.5;
    return !still && p < 0.5 && clock > 1 ? sin(p * PI * 6) * 0.16 : 0;
  };
  const lid = still ? 1 : blink(clock + 1.7, 5.3);
  const poses: Poses = {
    body: { sy: 1 + breath, sx: 1 - breath * 0.5 + purr, sz: 1 - breath * 0.5 },
    head: {
      ry: ease("headY", typing ? -0.5 : happy ? 0 : eye.x * 0.62, 6),
      rx: ease("headX", typing ? 0.26 : happy ? -0.1 : eye.y * 0.3, 6),
      rz: ease("headZ", typing ? 0.06 : happy ? 0.17 : 0, 6) + muse * 0.13 * (typing || happy ? 0 : 1),
    },
    ear1: { rz: ear(0) },
    ear2: { rz: -ear(3.1) },
    eyes: happy ? HIDDEN : { sy: lid },
    happy: happy ? {} : HIDDEN,
    paw: { rx: typing && !still ? -abs(sin(clock * 15)) * 0.22 : 0, ry: ease("paw", typing ? 0.06 : 0) },
    tail1: { ry: sway(0) * 0.1 },
    tail2: { rz: sway(0.8) * 0.14 },
    tail3: { rz: sway(1.6) * 0.26 },
  };
  [1, 2, 3].forEach((k) => {
    const p = (age - k * 0.16) / 1.3;
    if (still ? !happy : p <= 0 || p >= 1) poses["heart" + k] = HIDDEN;
    else {
      const q = still ? 0.4 : p, size = min(1, q * 5) * (q > 0.7 ? (1 - q) / 0.3 : 1);
      poses["heart" + k] = { y: q * 0.42 - 0.12, x: sin(q * 7 + k) * 0.05, ry: q * 1.2 - 0.4, sx: size, sy: size, sz: size };
    }
  });
  return poses;
};

const FRIENDS = { home: { model: home as Model, move: house3D }, cat: { model: cat as Model, move: cat3D } };
