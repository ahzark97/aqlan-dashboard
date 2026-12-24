// Kozin logo: a teal tile with a cream house, a gold roof line and a gold
// arched door.

export const APP_NAME = "Kozin";
// Placeholder until the owner picks one (see the chat options).
export const TAGLINE = "Kelola kos jadi cozy.";

const TEAL = "#0e4b50";
const GOLD = "#c8923a";
const CREAM = "#f6f0e5";

export function LogoMark({ className = "h-9 w-9", inverted = false }: { className?: string; inverted?: boolean | "auto" }) {
  // inverted = cream tile with a teal house, for use on teal backgrounds.
  // "auto" = by theme: teal tile by day, cream tile at night.
  const auto = inverted === "auto";
  const tile = auto ? "var(--color-air-ink)" : inverted ? CREAM : TEAL;
  const house = auto ? "var(--color-logo-house)" : inverted ? TEAL : CREAM;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <rect width="100" height="100" rx="24" fill={tile} />
      <path d="M28 52 L50 33 L72 52 V77 H28 Z" fill={house} />
      <path d="M44 77 V66 a6 6 0 0 1 12 0 V77 Z" fill={GOLD} />
      <path
        d="M19 52 L50 26 L81 52"
        fill="none"
        stroke={GOLD}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
      <LogoMark className={large ? "h-14 w-14" : "h-9 w-9"} inverted={tone === "auto" ? "auto" : light} />
      <span className="text-left leading-none">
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
            "mt-1 block font-semibold " +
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
