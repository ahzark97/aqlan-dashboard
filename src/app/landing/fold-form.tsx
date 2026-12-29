"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MessageSquareText } from "lucide-react";

// The question form is folded on a phone, where it is a screen tall. Every way
// to it (a link to #kontak) opens it.
export function FoldForm({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const look = () => { if (location.hash === "#kontak") setOpen(true); };
    const tap = (e: MouseEvent) => { if ((e.target as Element).closest?.('a[href$="#kontak"]')) setOpen(true); };
    look();
    window.addEventListener("hashchange", look);
    document.addEventListener("click", tap);
    return () => { window.removeEventListener("hashchange", look); document.removeEventListener("click", tap); };
  }, []);
  return (
    <>
      {!open && <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className="key key-gold flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-semibold md:hidden"><MessageSquareText className="h-5 w-5" aria-hidden="true" />{label}</button>}
      <div className={open ? "" : "max-md:hidden"}>{children}</div>
    </>
  );
}
