import type { ReactNode } from "react";
import { BedDouble } from "lucide-react";

// The parts of the drawn kos, shared by the room map and the setup page: sky,
// tiled roof with a water tank, and the street in front. All drawn with CSS
// and small SVGs (house-* in globals.css), so nothing extra is downloaded.

export function Sky({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={"house-sky relative overflow-hidden rounded-3xl " + className}>
      <span aria-hidden="true" className="absolute right-[9%] top-4 h-8 w-8 rounded-full bg-map-sun sm:h-11 sm:w-11" />
      <span aria-hidden="true" className="moves house-cloud left-[6%] top-6" />
      <span aria-hidden="true" className="moves house-cloud house-cloud-far left-[66%] top-12" />
      {children}
    </div>
  );
}

// Clay-tile roof in the kos's colours. `sign` hangs a board with the kos name.
export function Roof({ small = false, sign, note }: { small?: boolean; sign?: string; note?: ReactNode }) {
  return (
    <div className={"relative " + (small ? "pt-3" : "pt-6 sm:pt-8")}>
      <WaterTank className={"absolute right-[17%] " + (small ? "top-0 h-4 w-4" : "top-0 h-8 w-8 sm:h-10 sm:w-10")} />
      <div aria-hidden="true" className={"mx-[6%] rounded-t-full bg-map-ridge " + (small ? "h-1" : "h-1.5 sm:h-2")} />
      <div aria-hidden="true" className={"house-tiles [clip-path:polygon(6%_0,94%_0,100%_100%,0_100%)] " + (small ? "house-tiles-small h-7" : "h-16 sm:h-20")} />
      <div aria-hidden="true" className={"rounded-b-sm bg-map-ridge " + (small ? "h-1" : "h-1.5 sm:h-2")} />
      {sign && (
        <div className="absolute inset-x-0 bottom-3 flex justify-center px-[14%] sm:bottom-4">
          <p className="max-w-full rounded-xl border-2 border-map-ridge bg-map-facade px-4 py-1.5 text-center shadow-md">
            <span className="block truncate font-display text-sm font-bold leading-tight text-stone-900 sm:text-base">{sign}</span>
            {note && <span className="block text-xs leading-tight text-stone-600">{note}</span>}
          </p>
        </div>
      )}
    </div>
  );
}

// The toren every kos has on its roof.
function WaterTank({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M8 40V31M32 40V31M20 40V31" className="stroke-map-label" strokeWidth="3" />
      <rect x="5" y="9" width="30" height="23" rx="4" className="fill-map-tank" />
      <path d="M5 16.5h30M5 24.5h30" className="stroke-map-tank-line" strokeWidth="2" />
      <path d="M8 9c3-5 21-5 24 0z" className="fill-map-tank-line" />
      <rect x="16" y="2.5" width="8" height="3.5" rx="1.5" className="fill-map-tank" />
    </svg>
  );
}

// Pavement and grass, with a few plants and (when there is space) a motorbike.
export function Street({ small = false }: { small?: boolean }) {
  if (small)
    return (
      <div aria-hidden="true">
        <div className="h-1.5 bg-map-pavement" />
        <div className="h-2 rounded-b-xl bg-map-grass" />
      </div>
    );
  return (
    <div aria-hidden="true" className="relative pt-9 sm:pt-11">
      <div className="absolute inset-x-[4%] top-0 flex h-9 items-end justify-between sm:h-11">
        <span className="flex items-end gap-1">
          <Plant className="h-9 w-7 sm:h-11 sm:w-9" />
          <Plant className="h-6 w-5 sm:h-8 sm:w-6" />
        </span>
        <span className="flex items-end gap-2">
          <Motorbike className="h-7 w-12 sm:h-9 sm:w-16" />
          <Plant className="h-8 w-6 sm:h-10 sm:w-8" />
        </span>
      </div>
      <div className="h-2.5 bg-map-pavement" />
      <div className="h-4 bg-map-grass sm:h-5" />
    </div>
  );
}

function Plant({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 40" className={className}>
      <g className="fill-map-grass">
        <ellipse cx="16" cy="13" rx="5" ry="12" />
        <ellipse cx="8" cy="18" rx="4" ry="10" transform="rotate(-32 8 18)" />
        <ellipse cx="24" cy="18" rx="4" ry="10" transform="rotate(32 24 18)" />
      </g>
      <path d="M7 26h18l-2.5 14h-13z" className="fill-map-door" />
      <rect x="5.5" y="24.5" width="21" height="4" rx="1.5" className="fill-map-door-frame" />
    </svg>
  );
}

function Motorbike({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 38" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g className="stroke-map-label" strokeWidth="4">
        <circle cx="13" cy="30" r="6" />
        <circle cx="51" cy="30" r="6" />
      </g>
      <path d="M8 23c1-7 7-9 13-8h12c1 5 3 8 7 8 3 0 4-3 4-6l-3-11h5l6 17c-4 0-7 2-8 6H21c0-4-4-7-8-7z" className="fill-map-roof" />
      <path d="M11 14h21" className="stroke-map-ridge" strokeWidth="4" />
      <path d="M37 5h8" className="stroke-map-label" strokeWidth="3" />
    </svg>
  );
}

// ---- A kontrakan: houses along a road (.street in globals.css).

// The roof of one house in the row, with a round window that is lit when
// someone lives there.
export function Gable({ size = "lg", lit = false }: { size?: "sm" | "lg"; lit?: boolean }) {
  const small = size === "sm";
  return (
    <span aria-hidden="true" className={"relative block shrink-0 " + (small ? "-mx-0.5" : "-mx-1")}>
      <span className={"absolute right-[20%] rounded-t-[2px] bg-map-tank-line " + (small ? "top-0.5 h-3 w-1.5" : "top-1 h-6 w-2.5 sm:h-8")} />
      <span className={"house-tiles relative block [clip-path:polygon(50%_0,100%_100%,0_100%)] " + (small ? "house-tiles-small h-5" : "h-9 sm:h-12")} />
      <span className={"absolute left-1/2 -translate-x-1/2 rounded-full border-map-door-frame " + (lit ? "bg-map-lamp" : "bg-map-glass") + (small ? " bottom-1.5 h-1.5 w-1.5" : " bottom-2.5 h-3 w-3 border-2 sm:bottom-3 sm:h-4 sm:w-4")} />
      <span className={"relative block rounded-sm bg-map-ridge " + (small ? "h-0.5" : "h-1")} />
    </span>
  );
}

// The name of a row, on a street sign.
export function StreetSign({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-md border-2 border-map-ridge bg-map-roof px-2 py-0.5 font-display text-xs font-bold leading-tight text-snow">{children}</span>;
}

// Trees behind the last houses of a row.
export function StreetTrees({ small = false }: { small?: boolean }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute bottom-[calc(var(--road)+0.3rem)] right-0 -z-[1] flex items-end gap-1">
      <Tree className={small ? "h-9 w-6" : "h-16 w-11 sm:h-24 sm:w-16"} />
      <Tree className={small ? "h-6 w-4" : "h-11 w-8 sm:h-16 sm:w-11"} />
    </span>
  );
}
function Tree({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 60" className={className}>
      <path d="M18 34h4l1.5 26h-7z" className="fill-map-tank-line" />
      <circle cx="20" cy="18" r="16" className="fill-map-grass" />
      <circle cx="10" cy="27" r="10" className="fill-map-grass" />
      <circle cx="30" cy="27" r="10" className="fill-map-grass" />
    </svg>
  );
}

// One room on the front of the kos: its code, a door and a window. Tapping it
// swings the door open and lights the window. "house": a whole house on the
// street, with its own roof and walls.
export function Door({ house = false, code, tone, bad, open, note = "", label, onClick }: { house?: boolean; code: string; tone: "saved" | "new" | "changed"; bad: boolean; open: boolean; note?: string; label: string; onClick: () => void }) {
  const plate = bad ? "bg-red-50 text-red-700 ring-2 ring-red-400" : tone === "saved" ? "bg-white text-stone-900 ring-1 ring-stone-200" : "bg-gold-100 text-stone-900 ring-2 ring-gold-400";
  return (
    <li className={(house ? "street-lot " : "") + (tone === "new" ? "motion-safe:animate-[kos-pop_300ms_cubic-bezier(.2,1.4,.4,1)_both]" : "")}>
      {house && <Gable lit={open} />}
      <button type="button" onClick={onClick} aria-label={label + note} aria-expanded={open} data-open={open || undefined} data-tone={tone} className={"house-door group" + (house ? " rounded-none! rounded-b-md! border-x-2 border-b-2 border-map-facade-edge bg-map-facade" : "")}>
        <span className={"max-w-full truncate rounded-md px-1.5 font-display text-sm font-bold leading-6 tabular-nums " + plate}>{code || "…"}</span>
        <span aria-hidden="true" className="flex items-end gap-1.5">
          <span className="house-doorway">
            <BedDouble className="h-4 w-4" />
            <span className="house-leaf" />
          </span>
          <span className="house-window" />
        </span>
      </button>
    </li>
  );
}
