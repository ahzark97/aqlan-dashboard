"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { useIsOwner, useT } from "@/components/lang-provider";
import type { Tip } from "@/lib/tips";
import { installed } from "@/lib/install";

const WAKE = "kozin:tip";
// Call after something a tip answers, such as sending a staff invite.
export const wakeTips = () => window.dispatchEvent(new Event(WAKE));

// Pages where a tip would be in the way.
const QUIET = ["/pengaturan/impor", "/akun/hapus", "/langganan"];
type Place = { side: "menu" | "bar"; at: number; edge: number };

// Next to the menu item the feature lives in: the sidebar on a computer, the
// bottom bar on a phone ("Lainnya" when it is in there).
function placeFor(menu: string): Place | null {
  const shown = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].find((e) => e.getClientRects().length > 0);
  const el = shown(`[data-menu="${menu}"]`) ?? shown("[data-menu-more]");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return window.innerWidth >= 768 ? { side: "menu", at: r.top + r.height / 2, edge: r.right } : { side: "bar", at: r.left + r.width / 2, edge: window.innerHeight - r.top };
}

// One tip at a time, at most one a day, and never again once closed
// (src/lib/tips.ts, docs/TIPS-SPEC.md).
export function FeatureTip() {
  const t = useT(), owner = useIsOwner(), path = usePathname();
  const [tip, setTip] = useState<{ tip: Tip; place: Place; on: string } | null>(null);
  const asked = useRef(0), shownAt = useRef(0), here = useRef(path);
  const open = tip && tip.on === path ? tip : null;

  const look = useCallback(async (now: boolean) => {
    asked.current = Date.now();
    const on = here.current;
    if (QUIET.some((q) => on.startsWith(q))) return;
    const found: Tip | null = await fetch("/tip?" + (now ? "now=1&" : "") + (window.innerWidth < 768 && !installed() ? "phone=1" : "")).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const place = found && here.current === on && !on.startsWith(found.href.split(/[?#]/)[0]) ? placeFor(found.menu) : null;
    if (found && place) { shownAt.current = Date.now(); setTip({ tip: found, place, on }); }
  }, []);
  const seen = useCallback((key: string) => { void fetch("/tip", { method: "POST", body: key, keepalive: true }).catch(() => {}); }, []);

  useEffect(() => {
    here.current = path;
    if (!owner || Date.now() - asked.current < 120_000) return;
    const id = setTimeout(() => void look(false), 3000);
    return () => clearTimeout(id);
  }, [path, owner, look]);

  useEffect(() => {
    if (!owner) return;
    const wake = () => setTimeout(() => void look(true), 900);
    window.addEventListener(WAKE, wake);
    return () => window.removeEventListener(WAKE, wake);
  }, [owner, look]);

  // Left the page: a tip that was there long enough to read counts as seen.
  const key = tip?.tip.key, on = tip?.on;
  useEffect(() => {
    if (!key || on === path) return;
    if (Date.now() - shownAt.current > 5000) seen(key); else asked.current = 0;
  }, [path, key, on, seen]);

  const menu = open?.tip.menu;
  useEffect(() => {
    if (!menu) return;
    const move = () => setTip((x) => { const place = x && placeFor(x.tip.menu); return x && place ? { ...x, place } : x; });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) { seen(key!); setTip(null); } };
    window.addEventListener("resize", move); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("resize", move); window.removeEventListener("keydown", esc); };
  }, [menu, key, seen]);

  if (!open) return null;
  const { side, at, edge } = open.place, bar = side === "bar";
  const close = () => { seen(open.tip.key); setTip(null); };
  return (
    <section aria-label={t("Tips", "Tip")} aria-live="polite"
      style={bar ? { bottom: edge + 14 } : { left: edge + 18, top: `clamp(0.75rem, ${Math.round(at - 60)}px, calc(100dvh - 13rem))` }}
      className={"fixed z-30 rounded-2xl bg-white p-4 shadow-xl border-2 border-gold-500 transition duration-300 starting:opacity-0 motion-reduce:transition-none " + (bar ? "inset-x-3 starting:translate-y-2" : "w-80 starting:-translate-x-2")}>
      <span aria-hidden="true" style={bar ? { left: `clamp(1rem, ${Math.round(at - 12 - 7)}px, calc(100% - 2rem))` } : { top: `calc(${Math.round(at)}px - clamp(0.75rem, ${Math.round(at - 60)}px, 100dvh - 13rem) - 7px)` }}
        className={"absolute h-3.5 w-3.5 rotate-45 bg-white " + (bar ? "-bottom-[8px] border-b-2 border-r-2 border-gold-500" : "-left-[8px] border-b-2 border-l-2 border-gold-500")} />
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700"><Lightbulb className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-stone-900">{t(...open.tip.title)}</p>
          <p className="mt-0.5 text-sm text-stone-600">{t(...open.tip.body)}</p>
          <Link href={open.tip.href} onClick={close} className="key key-teal key-small mt-3 inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">{t(...open.tip.go)}</Link>
        </div>
        <button type="button" onClick={close} aria-label={t("Tutup tips", "Close tip")} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-stone-500 hover:bg-stone-100"><X className="h-5 w-5" aria-hidden="true" /></button>
      </div>
    </section>
  );
}
