"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { DemoPreview } from "@/app/landing/demo-screens";

export type Preview = "bill" | "fac" | "report" | "tasks";

// What a locked page looks like, with a made-up kos: the screens of the demo
// on the landing page. It can be tapped; nothing is saved.
export function ProPreview({ of }: { of: Preview }) {
  const t = useT();
  return (
    <section aria-labelledby="contoh" className="rounded-[1.75rem] bg-stone-50 p-3.5 ring-1 ring-stone-200 sm:p-5">
      <p id="contoh" className="mb-4 text-sm text-stone-600">
        <span className="mr-2 rounded-full bg-stone-200 px-2.5 py-1 text-xs font-bold text-stone-800">{t("Contoh", "Sample")}</span>
        {t("Data buatan. Boleh diketuk, tidak ada yang tersimpan.", "Made-up data. Tap around, nothing is saved.")}
      </p>
      {of === "tasks" ? <Tasks /> : <DemoPreview id={of} />}
    </section>
  );
}

function Tasks() {
  const t = useT();
  const [done, setDone] = useState<string[]>(["bak"]);
  const rows = [
    { id: "shower", name: t("Perbaiki shower kamar 2-3", "Fix the shower in room 2-3"), note: t("Dilaporkan penghuni lewat QR", "Reported by the tenant with a QR code") },
    { id: "ac", name: t("Servis AC kamar 1-1", "Service the AC in room 1-1"), note: t("Otomatis, jatuh tempo 14 Jan", "Automatic, due 14 Jan") },
    { id: "lorong", name: t("Pel lorong lantai 2", "Mop the second-floor hallway"), note: t("Rutin, tiap Senin", "Repeats every Monday") },
    { id: "bak", name: t("Kuras toren air", "Clean the water tank"), note: t("Selesai, dengan foto hasil", "Done, with a photo of the result") },
  ];
  return (
    <ul className="slab divide-y divide-stone-100 rounded-2xl bg-white">
      {rows.map((r) => {
        const on = done.includes(r.id);
        return (
          <li key={r.id}>
            <button type="button" aria-pressed={on} onClick={() => setDone(on ? done.filter((x) => x !== r.id) : [...done, r.id])} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
              <span aria-hidden="true" className={"grid h-6 w-6 shrink-0 place-items-center rounded-md ring-1 " + (on ? "bg-emerald-600 text-snow ring-emerald-600" : "ring-stone-300")}>{on && <Check className="h-4 w-4" />}</span>
              <span className="min-w-0"><span className={"block font-semibold " + (on ? "text-stone-600 line-through" : "")}>{r.name}</span><span className="block text-sm text-stone-600">{r.note}</span></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
