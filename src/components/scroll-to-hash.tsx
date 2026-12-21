"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Shortcut links like /fasilitas#token: the page streams in, so the section
// may not exist yet when the browser looks for it. Keep looking for a few
// seconds, then scroll to it once.
export function ScrollToHash() {
  const pathname = usePathname();
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const el = document.getElementById(id);
      tries += 1;
      if (el) {
        window.clearInterval(timer);
        el.scrollIntoView({ block: "start" });
        // Flash the card (or the section's box) so it's easy to spot.
        const box = el.closest(".jump-target")?.lastElementChild ?? el;
        box.classList.add("jump-now");
        window.setTimeout(() => box.classList.remove("jump-now"), 1800);
      } else if (tries > 40) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [pathname]);
  return null;
}
