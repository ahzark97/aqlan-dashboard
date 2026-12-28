"use client";

import { useState, type ReactNode } from "react";
import { Moon } from "lucide-react";
import { VehicleIcon } from "@/components/vehicle-icon";
import { DAY_STYLE, STATUS_TEXT, TILE_STYLE } from "@/components/building";
import type { RoomStatus } from "@/lib/rooms";
import { word, type Lang } from "@/lib/i18n-shared";

// The map's colour key. Tapping one lights up those rooms and dims the rest
// (house-map in globals.css); tapping it again shows them all.
export const MAP_ID = "room-map";

// days: rooms rented by the day. vehicles: how many rooms have each kind.
export function Legend({ counts, couples, days = 0, vehicles = {}, lang = "id" }: { counts: Record<RoomStatus, number>; couples: number; days?: number; vehicles?: Record<string, number>; lang?: Lang }) {
  const [only, setOnly] = useState<string | null>(null);
  const pick = (key: string) => {
    const next = only === key ? null : key;
    setOnly(next);
    const map = document.getElementById(MAP_ID);
    if (next) map?.setAttribute("data-only", next);
    else map?.removeAttribute("data-only");
    // Owners name their own kinds of vehicle, so these can't be in the CSS.
    for (const tile of map?.querySelectorAll("[data-marks]") ?? []) tile.toggleAttribute("data-lit", Boolean(next) && (tile.getAttribute("data-marks") ?? "").split("|").includes(next!));
  };
  const order: RoomStatus[] = ["terisi", "kosong", "dipesan", "perbaikan", "keluarga"];
  const items: { key: string; n: number; label: string; dot: string; sign?: ReactNode }[] = [
    ...order.filter((s) => counts[s] > 0).map((s) => ({ key: s as string, n: counts[s], label: word(STATUS_TEXT[s], lang).toLowerCase(), dot: "h-3.5 w-3.5 rounded " + TILE_STYLE[s] })),
    ...(couples ? [{ key: "couple", n: couples, label: lang === "en" ? `couple bed${couples === 1 ? "" : "s"}` : "ranjang pasutri", dot: "h-2.5 w-2.5 rounded-full bg-tile-couple" }] : []),
    ...(days ? [{ key: "day", n: days, label: lang === "en" ? "by the day (number = days)" : "harian (angka = hari)", dot: "", sign: <span className={"inline-flex h-5 items-center rounded-full px-1 " + DAY_STYLE}><Moon className="h-3 w-3" strokeWidth={2.6} /></span> }] : []),
    ...Object.entries(vehicles).map(([kind, n]) => ({ key: "v-" + kind, n, label: kind.toLowerCase(), dot: "", sign: <VehicleIcon kind={kind} className="h-5 w-5" /> })),
  ];
  return (
    <div role="group" aria-label={lang === "en" ? "Show only these rooms on the map" : "Tampilkan hanya kamar ini di denah"} className="flex flex-wrap gap-2">
      {items.map((i) => (
        <button
          key={i.key}
          type="button"
          aria-pressed={only === i.key}
          onClick={() => pick(i.key)}
          className={
            "inline-flex min-h-11 items-center gap-2 rounded-full px-3.5 text-sm ring-1 transition active:scale-95 " +
            (only === i.key ? "bg-emerald-50 font-semibold text-emerald-900 ring-2 ring-emerald-600" : "bg-white text-stone-700 ring-stone-200 hover:bg-stone-50")
          }
        >
          <span aria-hidden="true" className={"shrink-0 " + i.dot}>{i.sign}</span>
          <span className="tabular">{i.n} {i.label}</span>
        </button>
      ))}
    </div>
  );
}
