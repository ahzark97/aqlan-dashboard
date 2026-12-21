"use client";

import { useT } from "./lang-provider";

// What staff (cleaning) see where an amount would be: a blurred stand-in.
// The real figure is never sent to their browser; the database refuses to
// give it to them anyway (migration 0014).
export function BlurredAmount({ sample = "Rp0.000.000", className = "" }: { sample?: string; className?: string }) {
  const t = useT();
  return (
    <span className={"inline-block " + className} title={t("Tidak ada akses", "No access")}>
      <span aria-hidden="true" className="select-none blur-[6px]">
        {sample}
      </span>
      <span className="sr-only">{t("Tidak ada akses", "No access")}</span>
    </span>
  );
}
