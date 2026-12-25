"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "@/components/lang-provider";

export type RoomTab = "penghuni" | "tagihan" | "kamar";
const ORDER: RoomTab[] = ["penghuni", "tagihan", "kamar"];

// The room page in three parts. All three are already on the page, so
// switching is instant and a half-filled form isn't lost. The address keeps
// the open part (?tab=…), so a reload or a shared link lands on it.
export function RoomTabs({ initial, unpaid, late, owner, parts }: { initial: RoomTab; unpaid: number; late: boolean; owner: boolean; parts: Record<RoomTab, ReactNode> }) {
  const t = useT();
  const [open, setOpen] = useState<RoomTab>(initial);
  const bar = useRef<HTMLDivElement>(null);
  // Staff see no money here, only guest stays and services to record.
  const label: Record<RoomTab, string> = {
    penghuni: t("Penghuni", "Tenant"),
    tagihan: owner ? t("Tagihan", "Bills") : t("Layanan", "Services"),
    kamar: t("Kamar", "Room"),
  };

  function show(tab: RoomTab) {
    setOpen(tab);
    window.history.replaceState(null, "", tab === "penghuni" ? window.location.pathname : `?tab=${tab}`);
  }

  function onKeyDown(e: KeyboardEvent) {
    const i = ORDER.indexOf(open);
    const next =
      e.key === "ArrowRight" ? ORDER[(i + 1) % 3] : e.key === "ArrowLeft" ? ORDER[(i + 2) % 3] : e.key === "Home" ? ORDER[0] : e.key === "End" ? ORDER[2] : null;
    if (!next) return;
    e.preventDefault();
    show(next);
    bar.current?.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  }

  return (
    <div className="space-y-4">
      <div ref={bar} role="tablist" aria-label={t("Bagian halaman kamar", "Parts of the room page")} onKeyDown={onKeyDown} className="grid grid-cols-3 gap-1 rounded-2xl bg-seg p-1 sm:inline-grid sm:min-w-96">
        {ORDER.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`tab-${tab}`}
            aria-selected={open === tab}
            aria-controls={`part-${tab}`}
            tabIndex={open === tab ? 0 : -1}
            onClick={() => show(tab)}
            className={
              "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold transition-colors " +
              (open === tab ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")
            }
          >
            {label[tab]}
            {tab === "tagihan" && owner && unpaid > 0 && (
              <span className={"inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums " + (late ? "bg-danger text-snow" : "bg-gold-100 text-gold-700")}>
                {unpaid}
                <span className="sr-only"> {late ? t("belum lunas, ada yang telat", "unpaid, some late") : t("belum lunas", "unpaid")}</span>
              </span>
            )}
          </button>
        ))}
      </div>
      {ORDER.map((tab) => (
        <div key={tab} role="tabpanel" id={`part-${tab}`} aria-labelledby={`tab-${tab}`} hidden={open !== tab}>
          {parts[tab]}
        </div>
      ))}
    </div>
  );
}
