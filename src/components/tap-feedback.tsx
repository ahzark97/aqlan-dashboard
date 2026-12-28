"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/lang-provider";

// Says "got it, loading" the moment something is tapped:
//   a link    a turning ring where the finger was, and a moving bar on top,
//             until the next page is there
//   a button  a ring in the button itself while it is busy (globals.css)
// One listener for the whole app, so no link or button needs its own.
const LONGEST = 12_000; // never stuck, e.g. when the connection drops

export function TapFeedback() {
  const t = useT();
  const here = usePathname() + "?" + useSearchParams();
  const [going, setGoing] = useState<{ from: string; x: number; y: number } | null>(null);
  const button = useRef<MutationObserver | null>(null);
  // On another page now: done, without an extra render.
  const busy = going?.from === here ? going : null;

  useEffect(() => {
    if (!busy) return;
    const id = setTimeout(() => setGoing(null), LONGEST);
    return () => clearTimeout(id);
  }, [busy]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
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
      const box = a.getBoundingClientRect();
      const tapped = e.clientX || e.clientY; // 0,0 = opened with the keyboard
      setGoing({ from: here, x: tapped ? e.clientX : box.left + box.width / 2, y: tapped ? e.clientY : box.top + box.height / 2 });
    };
    // Before Next.js handles the click.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [here]);

  return (
    <div role="status">
      {busy && (
        <>
          <span className="sr-only">{t("Memuat…", "Loading…")}</span>
          <span aria-hidden="true" className="load-bar" />
          <span aria-hidden="true" className="load-ring" style={{ left: `clamp(2rem, ${busy.x}px, 100vw - 2rem)`, top: busy.y }} />
        </>
      )}
    </div>
  );
}
