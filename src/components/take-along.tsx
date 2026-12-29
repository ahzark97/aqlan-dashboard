"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

// Under a free tool: what happens with this in Kozin, and the way there. What
// was typed goes along by itself (src/lib/start-draft.ts).
export function TakeAlong({ href, action, children }: { href: string; action: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 sm:flex-row sm:items-center sm:gap-4">
      <span aria-hidden="true" className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-500 text-on-gold sm:grid"><Sparkles className="h-5 w-5" /></span>
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-stone-800">{children}</p>
      <a href={href} className="key key-gold inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold">{action}<ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
    </div>
  );
}
