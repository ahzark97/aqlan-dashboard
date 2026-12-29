"use client";

import { useSyncExternalStore } from "react";

// What a visitor typed in a free tool, kept on their own device until they
// make a kos: it is then filled in for them. Never sent anywhere by itself.
export type Draft = { owner?: string; kos?: string; rooms?: number; rent?: number; deposit?: number };
const KEY = "kozin:mulai";
const none: Draft = {};
let raw: string | null = null, last: Draft = none;

function read(): Draft {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { return none; }
  if (now === raw) return last;
  raw = now;
  try {
    const x = JSON.parse(now ?? "{}") as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.slice(0, 60) : undefined);
    const num = (v: unknown, max: number) => (typeof v === "number" && v > 0 && v <= max ? Math.round(v) : undefined);
    last = { owner: text(x.owner), kos: text(x.kos), rooms: num(x.rooms, 500), rent: num(x.rent, 1e9), deposit: num(x.deposit, 5e7) };
  } catch { last = none; }
  return last;
}
const listen = (f: () => void) => { window.addEventListener("storage", f); return () => window.removeEventListener("storage", f); };

export const useDraft = (): Draft => useSyncExternalStore(listen, read, () => none);
// Only what was filled in: an empty box in one tool keeps what another one had.
export function keepDraft(patch: Draft) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) })); window.dispatchEvent(new Event("storage")); } catch {}
}
export function dropDraft() {
  try { localStorage.removeItem(KEY); } catch {}
}
