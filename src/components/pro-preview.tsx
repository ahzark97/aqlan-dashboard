"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { DemoPreview } from "@/app/landing/demo-screens";
import { RoomCalendar, type CalRoom } from "@/components/room-calendar";
import { viewOf, type Stay } from "@/lib/room-calendar";

export type Preview = "bill" | "fac" | "report" | "tasks" | "calendar" | "backup";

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
      {of === "tasks" ? <Tasks /> : of === "calendar" ? <Calendar /> : of === "backup" ? <Backup /> : <DemoPreview id={of} />}
    </section>
  );
}

// The kos of the landing page's demo, in January.
function Calendar() {
  const t = useT();
  const s = (kind: Stay["kind"], name: string, from: string, until: string | null = null): Stay => ({ room: "", kind, name, from, until });
  const rooms: CalRoom[] = [
    { code: "1-1", stays: [s("lived", "Rina", "2026-09-03")] },
    { code: "1-2", stays: [s("lived", "Laras", "2026-10-01", "2027-01-19"), s("booked", "Nadia", "2027-01-23")] },
    { code: "2-1", stays: [s("lived", "Sari & Budi", "2026-08-03")] },
    { code: "2-2", stays: [s("day", t("Harian", "By the day"), "2027-01-09", "2027-01-13")] },
    { code: "2-3", stays: [s("lived", "Ayu", "2027-01-07")] },
    { code: "3-1", stays: [s("closed", t("Perbaikan", "Repairs"), "2027-01-01")] },
  ];
  return <RoomCalendar rooms={rooms} view={viewOf("2027-01", false)} today="2027-01-05"
    words={{ free: t("Kosong", "Empty"), until: (d) => d, from: (d) => d, kind: { lived: t("Terisi", "Lived in"), booked: t("Dipesan", "Booked"), day: t("Harian", "By the day"), closed: t("Ditutup", "Closed") }, tick: (x) => x }} />;
}

function Backup() {
  const t = useT();
  const files = [["kos-melati.xlsx", t("Kamar, penghuni, tagihan, pembayaran, biaya", "Rooms, tenants, bills, payments, costs")], [t("bukti-bayar/", "payment-proofs/"), t("24 foto struk", "24 receipt photos")], [t("foto-kamar/", "room-photos/"), t("16 foto sebelum dan sesudah", "16 before and after photos")], [t("fasilitas/", "facilities/"), t("9 foto barang", "9 photos of items")]];
  return (
    <ul className="slab divide-y divide-stone-100 rounded-2xl bg-white">
      {files.map(([name, note]) => <li key={name} className="px-4 py-3 sm:px-5"><span className="block font-mono text-sm font-semibold">{name}</span><span className="block text-sm text-stone-600">{note}</span></li>)}
    </ul>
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
