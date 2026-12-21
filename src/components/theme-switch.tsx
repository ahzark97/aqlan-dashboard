"use client";

import { useSyncExternalStore } from "react";
import { useT } from "./lang-provider";
import { THEME_KEY } from "@/lib/theme";

// Light / dark / follow the phone; dark until the person picks. The choice
// lives in this browser (localStorage "theme") and is put on <html data-theme> by THEME_SCRIPT in
// the root layout before the page paints, so there's no white flash.
export type Theme = "system" | "light" | "dark";
const KEY = THEME_KEY;
const EVENT = "themechange";

function read(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    // Nothing saved = dark, the default look (same rule as THEME_SCRIPT).
    return v === "light" || v === "system" ? v : "dark";
  } catch {
    return "dark";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function choose(theme: Theme) {
  try {
    // "system" is saved too, so that "nothing saved" can mean dark.
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode without storage: still switch for this page.
  }
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(EVENT));
}

const ICON: Record<Theme, React.ReactNode> = {
  system: (
    <path d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm3 15h2" />
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  dark: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
};

// Three small buttons. tone "chrome" sits on the teal sidebar or the login
// page; tone "card" sits on a white surface (the phone's More menu).
export function ThemeSwitch({ tone = "chrome" }: { tone?: "chrome" | "card" }) {
  const chrome = tone === "chrome";
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  const t = useT();
  const label: Record<Theme, string> = {
    system: t("Ikuti HP", "Follow phone"),
    light: t("Terang", "Light"),
    dark: t("Gelap", "Dark"),
  };
  return (
    <div role="group" aria-label={t("Tampilan", "Appearance")} className={"inline-flex rounded-full p-0.5 ring-1 " + (chrome ? "ring-snow/15" : "ring-stone-300")}>
      {(["system", "light", "dark"] as const).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => choose(option)}
          aria-pressed={theme === option}
          title={label[option]}
          className={
            "grid min-h-8 min-w-8 place-items-center rounded-full " +
            (theme === option
              ? chrome
                ? "bg-cream text-on-gold"
                : "bg-brand text-cream"
              : chrome
                ? "text-chrome-ink/80 hover:text-snow"
                : "text-stone-600 hover:text-stone-900")
          }
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {ICON[option]}
          </svg>
          <span className="sr-only">{label[option]}</span>
        </button>
      ))}
    </div>
  );
}
