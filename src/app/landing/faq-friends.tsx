"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { useT } from "@/components/lang-provider";
import home from "./3d/home.json";
import cat from "./3d/cat.json";
import type { Model, Poses } from "./3d/gl";
import { runScene, type Moment } from "./3d/scene";
import stage from "./3d/stage.module.css";
import css from "./faq-friends.module.css";

// Company beside the questions on a computer, where the page is empty: a kos
// house asks about running a kos, the cat answers with what Kozin does. The chat goes on by itself
// while it is on screen; a tap on the house asks the next one, a tap on the
// cat pets it. Just for fun: nothing here is needed to use the page, so
// phones, which have no room beside the list, do without. They belong inside
// a "relative" box around the list and keep their place there.
const NEXT = 9000; // ms a chat stays before the next one
const TYPING = 1900; // ms the cat needs to answer
const PURR = 1700;

export function FaqFriends() {
  const t = useT();
  const house = useRef<HTMLButtonElement>(null);
  const [n, setN] = useState(0);
  const [typing, setTyping] = useState(false);
  const [pets, setPets] = useState(0);
  const [happy, setHappy] = useState(false);
  // The house asks what a kos owner asks; the cat answers with what Kozin does
  // today. Keep these true when features change, and short: three lines at most.
  const chats: [string, string][] = [
    [t("Siapa yang telat bayar?", "Who's late on rent?"), t("Cek Dashboard. Aku cek mangkuk.", "Check the Dashboard. I'll check my bowl.")],
    [t("Capek ngetik tagihan…", "Tired of typing bills…"), t("Sekali ketuk, draf WA siap.", "One tap, WhatsApp draft ready.")],
    [t("Kamar mana yang kosong?", "Which rooms are empty?"), t("Lihat peta kamar. Satu buatku?", "See the room map. One for me?")],
    [t("Tanggal masuknya beda-beda!", "They all moved in on different days!"), t("Tenang, tagihannya ikut.", "Relax, the bills follow.")],
    [t("Foto KTP aman, kan?", "Are the ID photos safe?"), t("Aman. Cuma pemilik yang bisa buka.", "Yes. Only the owner can open them.")],
    [t("Bulan ini untung, nggak?", "Did we profit this month?"), t("Buka Laporan. Sisihkan buat ikan.", "Open Reports. Save some for fish.")],
    [t("Depositnya kecampur sewa?", "Is the deposit mixed with rent?"), t("Nggak. Dicatat terpisah.", "No. It's kept separate.")],
    [t("Keran kamar 2-1 bocor!", "Room 2-1's tap is leaking!"), t("Catat di Fasilitas. Aku benci air.", "Log it in Facilities. I hate water.")],
  ];
  const [question, answer] = chats[n % chats.length];
  const ask = () => {
    setN((i) => i + 1);
    setTyping(true);
    setHappy(false);
  };

  useEffect(() => {
    if (typing) {
      const done = setTimeout(() => setTyping(false), TYPING);
      return () => clearTimeout(done);
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const again = setInterval(() => {
      const el = house.current;
      const resting = !el?.offsetParent || document.hidden || calm.matches || el.closest("[data-still], [data-off]");
      const box = el?.getBoundingClientRect();
      if (!resting && box && box.bottom > 0 && box.top < innerHeight) ask();
    }, NEXT);
    return () => clearInterval(again);
  }, [typing, n]);

  useEffect(() => {
    if (!happy) return;
    const done = setTimeout(() => setHappy(false), PURR);
    return () => clearTimeout(done);
  }, [happy, pets]);

  const friend = "group/f absolute hidden w-40 cursor-pointer select-none flex-col items-center rounded-3xl outline-offset-8 min-[1180px]:flex xl:w-44";
  // Fixed height, filled from below: a longer line never moves the drawing.
  const speech = "moves flex h-[5.25rem] w-full items-end " + css.float;
  const bubble = css.pop + " max-w-full rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold leading-snug shadow-md";
  const hint = "key key-plain key-small mt-1 inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold " + css.hint;
  return (
    <>
      <button ref={house} type="button" onClick={ask} className={friend + " right-full top-0 mr-5 xl:mr-6"}>
        <span className={speech + " justify-end"}>
          <span key={n} className={bubble + " origin-bottom rounded-br-sm bg-white text-stone-800 ring-1 ring-stone-200"}>{question}</span>
        </span>
        <Model3D name="home" model={home} act={typing ? 1 : 0} times={n} move={house3D} />
        <span className={hint}>
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Ketuk rumahnya", "Tap the house")}
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          setPets((i) => i + 1);
          setHappy(true);
        }}
        className={friend + " left-full top-14 ml-5 xl:ml-6"}
      >
        <span className={speech + " justify-start"} style={{ animationDelay: "-2.5s" }}>
          <span key={`${n} ${typing} ${happy}`} className={bubble + " origin-bottom-left rounded-bl-sm bg-wa-bubble text-wa-ink"}>
            {happy ? (
              "Prrr…"
            ) : typing ? (
              <span className="flex h-5 items-center gap-1" aria-label={t("Kucing sedang mengetik", "The cat is typing")}>
                {[0, 1, 2].map((i) => <span key={i} className={css.dot + " h-1.5 w-1.5 rounded-full bg-wa-ink"} style={{ animationDelay: `${i * 0.15}s` }} />)}
              </span>
            ) : (
              answer
            )}
          </span>
        </span>
        <Model3D name="cat" model={cat} act={happy ? 2 : typing ? 1 : 0} times={pets} move={cat3D} />
        <span className={hint}>
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          {t("Elus kucingnya", "Pet the cat")}
        </span>
      </button>
    </>
  );
}

// ---- in 3D: made by scripts/3d/friends.py, moved part by part here

type Mood = {
  act: number; // house: 1 = asking. cat: 1 = typing, 2 = happy
  age: number; // seconds since the last tap (or question)
  eye: { x: number; y: number }; // where the mouse is, seen from the model: -1 to 1
};
// Glides to a value; jumps there when motion is off.
type Ease = (name: string, to: number, speed?: number) => number;
type Mover = (m: Moment, mood: Mood, ease: Ease) => Poses;

function Model3D({ name, model, act, times, move }: { name: "home" | "cat"; model: Model; act: number; times: number; move: Mover }) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const now = useRef({ act, since: -9, clock: 0, wake: () => {} });

  useEffect(() => {
    const state = now.current, values = new Map<string, number>(), eye = { x: 0, y: 0 };
    const scene = runScene({
      box: box.current!, canvas: canvas.current!, name, model, live: setLive, sharp: 2,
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
  }, [name, model, move]);

  useEffect(() => {
    now.current.act = act;
    now.current.wake();
  }, [act]);
  useEffect(() => {
    if (times) now.current.since = now.current.clock;
    now.current.wake();
  }, [times]);

  return (
    <span ref={box} aria-hidden="true" className={css.model + " pointer-events-none relative -mx-3 block w-[calc(100%+1.5rem)]"} style={{ aspectRatio: model.view.aspect }}>
      <span className={stage.poster + " " + stage[name] + " absolute inset-0 transition-opacity duration-300 " + (live ? "opacity-0 delay-300" : "")} />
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
