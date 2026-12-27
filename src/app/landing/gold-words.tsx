"use client";

import { useT } from "@/components/lang-provider";

// The gold words in the line above the rules are one themselves: a tap moves
// every rule below to its next choice, one after another.
export function GoldWords({ children }: { children: string }) {
  const t = useT();
  return (
    <button
      type="button"
      aria-label={t("kata berwarna emas, ketuk untuk mengubah semua contoh", "gold words, tap to change every example")}
      onClick={(e) => e.currentTarget.closest("section")!.querySelectorAll<HTMLElement>("li .key-pick").forEach((b, i) => setTimeout(() => b.click(), i * 90))}
      className="key key-pick key-small mx-0.5 inline-flex min-h-9 items-center rounded-lg px-2.5 align-middle font-bold leading-none"
    >
      {children}
    </button>
  );
}
