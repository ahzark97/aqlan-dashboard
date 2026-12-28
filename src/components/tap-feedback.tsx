"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/lang-provider";

// Says "got it, loading" the moment something is tapped:
//   a link    a turning ring where the finger was, and a moving bar on top,
//             until the next page is there
//   a button  a ring in the button itself while it says "…" (globals.css); one
//             without such a word gets the ring where it was tapped
// One listener for the whole app, so no link or button needs its own.
const LONGEST = 12_000; // never stuck, e.g. when the connection drops

export function TapFeedback() {
  const t = useT();
  const here = usePathname() + "?" + useSearchParams();
  const [going, setGoing] = useState<{ from: string; x: number; y: number } | null>(null);
  const button = useRef<MutationObserver | null>(null);
  const [saving, setSaving] = useState<{ n: number; x: number; y: number }>({ n: 0, x: 0, y: 0 });
  const last = useRef({ at: 0, x: 0, y: 0 });
  // On another page now: done, without an extra render.
  const busy = going?.from === here ? going : null;

  useEffect(() => {
    if (!busy) return;
    const id = setTimeout(() => setGoing(null), LONGEST);
    return () => {
      clearTimeout(id);
      document.querySelector("a[data-going]")?.removeAttribute("data-going");
    };
  }, [busy]);

  // Saves go out as server actions: fetches with this header. Only the ones
  // that follow a tap count, not what a page does by itself.
  useEffect(() => {
    const real = window.fetch;
    window.fetch = (input, init) => {
      const answer = real(input, init);
      const { at, x, y } = last.current;
      if (init?.headers && Date.now() - at < 1500 && new Headers(init.headers).has("next-action")) {
        setSaving((s) => ({ n: s.n + 1, x, y }));
        const done = () => setSaving((s) => ({ ...s, n: Math.max(0, s.n - 1) }));
        answer.then(done, done);
      }
      return answer;
    };
    return () => {
      window.fetch = real;
    };
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      last.current = { at: Date.now(), x: e.clientX, y: e.clientY };
      const b = el?.closest("button");
      if (b) {
        // Every button in the app says "Menyimpan…" and is off while it works.
        const look = () => b.toggleAttribute("data-busy", b.disabled && (b.textContent ?? "").includes("…"));
        button.current?.disconnect();
        button.current = new MutationObserver(look);
        button.current.observe(b, { attributes: true, attributeFilter: ["disabled"], childList: true, characterData: true, subtree: true });
        return;
      }
      const a = el?.closest("a");
      // Only a tap that opens another page of the app in this tab.
      if (!a || a.target === "_blank" || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || /\/(pdf|unduh)$/.test(to.pathname) || to.pathname + to.search === location.pathname + location.search) return;
      // The link itself lights up too, until the next page is there.
      document.querySelector("a[data-going]")?.removeAttribute("data-going");
      a.setAttribute("data-going", "");
      const box = a.getBoundingClientRect();
      const tapped = e.clientX || e.clientY; // 0,0 = opened with the keyboard
      setGoing({ from: here, x: tapped ? e.clientX : box.left + box.width / 2, y: tapped ? e.clientY : box.top + box.height / 2 });
    };
    // Before Next.js handles the click.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [here]);

  const at = busy ?? (saving.n > 0 && (saving.x || saving.y) ? saving : null);
  return (
    <div role="status">
      {(busy || saving.n > 0) && (
        <>
          <span className="sr-only">{t("Memuat…", "Loading…")}</span>
          <span aria-hidden="true" className="load-bar" />
          {at && <span aria-hidden="true" className={"load-ring" + (busy ? "" : " on-save")} style={{ left: `clamp(2rem, ${at.x}px, 100vw - 2rem)`, top: at.y }} />}
        </>
      )}
    </div>
  );
}
