"use client";

import { useState, type ReactNode } from "react";

// A list that starts short on a phone, with a button for the rest; from
// tablets up everything shows, unless "wide" keeps the rest folded there too. short: the class that hides the rest
// (written out in full, so Tailwind finds it).
export function MoreOnPhones({ className, short, label, wide, children }: { className: string; short: string; label: string; wide?: boolean; children: ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className={className + (all ? "" : " " + short)}>{children}</ul>
      {!all && (
        <button type="button" onClick={() => setAll(true)} className={"key key-plain mt-5 flex min-h-12 w-full items-center justify-center rounded-xl font-semibold " + (wide ? "mx-auto md:max-w-sm" : "md:hidden")}>
          {label}
        </button>
      )}
    </>
  );
}
