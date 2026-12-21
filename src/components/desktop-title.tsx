"use client";

import { useEffect } from "react";

// A longer tab title on computers, where tabs have room for it. Phones keep
// the short title from the page's metadata ("Kozin | Dashboard").
// Next.js may (re)write <title> after this mounts, so a small observer puts
// the long title back while this page is open.
export function DesktopTitle({ title }: { title: string }) {
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    let original = document.title;
    let observer: MutationObserver | null = null;

    const apply = () => {
      if (wide.matches) {
        if (document.title !== title) {
          original = document.title;
          document.title = title;
        }
      } else if (document.title === title) {
        document.title = original;
      }
    };
    apply();
    observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    wide.addEventListener("change", apply);
    return () => {
      observer?.disconnect();
      wide.removeEventListener("change", apply);
      if (document.title === title) document.title = original;
    };
  }, [title]);
  return null;
}
