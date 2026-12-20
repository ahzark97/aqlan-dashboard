"use client";

import { setLang } from "@/app/lang-actions";
import { useLang } from "./lang-provider";

// Two-letter switch: the current language is highlighted.
export function LangSwitch({ tone = "light" }: { tone?: "light" | "dark" }) {
  const lang = useLang();
  const base = tone === "light" ? "text-emerald-100/80 ring-white/15" : "text-stone-600 ring-stone-300";
  const on = tone === "light" ? "bg-cream text-emerald-900" : "bg-emerald-800 text-cream";
  return (
    <form action={setLang} className={"inline-flex rounded-full p-0.5 ring-1 " + base} aria-label="Bahasa / Language">
      {(["id", "en"] as const).map((l) => (
        <button
          key={l}
          type="submit"
          name="lang"
          value={l}
          aria-pressed={lang === l}
          lang={l}
          title={l === "id" ? "Bahasa Indonesia" : "English"}
          className={"min-h-8 min-w-9 rounded-full px-2 text-xs font-bold uppercase " + (lang === l ? on : "hover:opacity-80")}
        >
          {l}
        </button>
      ))}
    </form>
  );
}
