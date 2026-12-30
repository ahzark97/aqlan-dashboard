// Kozin logo: a teal tile with a cream K. Its upright is a building with a
// gold arched door.

export const APP_NAME = "Kozin";
// Placeholder until the owner picks one (see the chat options).
export const TAGLINE = "Kelola kos jadi cozy.";

const TEAL = "#0e4b50";
const GOLD = "#c8923a";
const CREAM = "#f6f0e5";

export function LogoMark({ className = "h-9 w-9", inverted = false }: { className?: string; inverted?: boolean | "auto" }) {
  // inverted = cream tile with a teal K, for use on teal backgrounds.
  // "auto" = by theme: teal tile by day, cream tile at night.
  const auto = inverted === "auto";
  const tile = auto ? "var(--color-air-ink)" : inverted ? CREAM : TEAL;
  const house = auto ? "var(--color-logo-house)" : inverted ? TEAL : CREAM;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <rect width="100" height="100" rx="24" fill={tile} />
      <rect x="20" y="20" width="27" height="60" rx="6" fill={house} />
      <path d="M27 80 V62 a6.5 6.5 0 0 1 13 0 V80 Z" fill={GOLD} />
      <path d="M74 26 L54 50 L74 74" fill="none" stroke={house} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// tone "dark" = teal text for light backgrounds; "light" = cream text for teal backgrounds,
// "auto" = whichever suits the theme (public pages' header).
// subtitle: the kos name in the app, the tagline on the login page.
export function Logo({
  size = "md",
  tone = "dark",
  subtitle = TAGLINE,
}: {
  size?: "md" | "lg";
  tone?: "dark" | "light" | "auto";
  subtitle?: React.ReactNode;
}) {
  const large = size === "lg";
  const light = tone === "light";
  return (
    <span className={"inline-flex items-center " + (large ? "gap-3.5" : "gap-2.5")}>
      <LogoMark className={large ? "h-14 w-14 shrink-0" : "h-9 w-9 shrink-0"} inverted={tone === "auto" ? "auto" : light} />
      <span className="logo-words text-left leading-none">
        <span
          className={
            "block font-extrabold tracking-[-0.02em] " +
            (tone === "auto" ? "text-air-ink " : light ? "text-cream " : "text-emerald-700 ") +
            (large ? "text-[2.6rem]" : "text-[1.4rem]")
          }
        >
          Kozin
        </span>
        <span
          className={
            "logo-sub mt-1 block font-semibold " +
            (tone === "auto" ? "text-air-gold " : light ? "text-brass-light " : "text-emerald-700 ") +
            (large ? "text-sm" : "text-xs")
          }
        >
          {subtitle}
        </span>
      </span>
    </span>
  );
}
