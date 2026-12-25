"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

// One bar with the parts of a page; the open one is the raised part. When the
// bar is wider than a phone it slides, and the open part is brought into view.
// Give every tab a `short` name and they all fit a phone side by side.
export function TabBar({ label, tabs }: { label: string; tabs: { href: string; label: string; short?: string; on?: boolean }[] }) {
  const bar = useRef<HTMLElement>(null);
  const fits = tabs.every((t) => t.short);
  const open = tabs.findIndex((t) => t.on);
  useEffect(() => {
    const el = bar.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.clientWidth) / 2;
  }, [open]);
  return (
    <nav ref={bar} aria-label={label} className="no-scrollbar tab-fade relative -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div className={"flex w-max gap-1 rounded-2xl bg-seg p-1" + (fits ? " max-sm:min-w-full max-sm:gap-0" : "")}>
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-label={t.short ? t.label : undefined}
            aria-current={t.on ? "page" : undefined}
            className={
              "inline-flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm font-semibold transition-colors sm:px-5 " +
              (fits ? "max-sm:grow max-sm:justify-center max-sm:px-2 " : "") +
              (t.on ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")
            }
          >
            {t.short ? (
              <>
                <span className="sm:hidden">{t.short}</span>
                <span className="max-sm:hidden">{t.label}</span>
              </>
            ) : (
              t.label
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}
