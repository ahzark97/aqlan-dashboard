"use client";

import { useState } from "react";
import { useT } from "@/components/lang-provider";
import { TILE_STYLE } from "@/components/building";
import { WaBubble, WaChat } from "@/components/wa-chat";
import { Kos3D } from "./kos-3d";
import type { RoomStatus } from "@/lib/rooms";

// Everything here is made-up sample data: no real kos, no real tenants.
// In the sample it is always 5 January 2027; keep the dates below in step.

export type DemoRoom = {
  code: string;
  floor: number;
  status: RoomStatus;
  tenant?: string;
  couple?: boolean;
  rent?: number;
  due?: string;
  late?: number;
  note?: [string, string]; // what else is going on in this room
};

export const ROOMS: DemoRoom[] = [
  { code: "3-1", floor: 3, status: "terisi", tenant: "Rina", rent: 1800000, due: "5 Jan", note: ["Bayar 3 bulan sekaligus? Diskonnya terhitung sendiri.", "Paying 3 months at once? The discount works itself out."] },
  { code: "3-2", floor: 3, status: "terisi", tenant: "Laras", rent: 1800000, due: "8 Jan", note: ["Deposit Rp500.000 disimpan, tidak masuk pemasukan.", "Rp500.000 deposit held, not counted as income."] },
  { code: "3-3", floor: 3, status: "kosong" },
  { code: "3-4", floor: 3, status: "dipesan", tenant: "Nadia", rent: 1800000, due: "1 Feb" },
  { code: "2-1", floor: 2, status: "terisi", tenant: "Sari & Budi", couple: true, rent: 2200000, due: "3 Jan", late: 2 },
  { code: "2-2", floor: 2, status: "terisi", tenant: "Dewi", rent: 1800000, due: "28 Jan", note: ["Laundry 4 kg tercatat, siap ditagih.", "4 kg of laundry recorded, ready to bill."] },
  { code: "2-3", floor: 2, status: "perbaikan" },
  { code: "2-4", floor: 2, status: "terisi", tenant: "Ayu", rent: 1800000, due: "17 Jan", note: ["Tamu menginap 2 malam, Rp100.000 siap ditagih.", "A guest stayed 2 nights, Rp100.000 ready to bill."] },
  { code: "1-1", floor: 1, status: "terisi", tenant: "Putri", rent: 2000000, due: "15 Jan", note: ["Harga khusus: kamar mandi dalam.", "Its own price: private bathroom."] },
  { code: "1-2", floor: 1, status: "kosong" },
  { code: "1-3", floor: 1, status: "keluarga" },
];

export const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");

export function DemoHouse() {
  const t = useT();
  const [pick, setPick] = useState("2-1");
  const [sent, setSent] = useState(false);
  const room = ROOMS.find((r) => r.code === pick)!;
  const label: Record<RoomStatus, string> = {
    terisi: t("Terisi", "Occupied"),
    kosong: t("Kosong", "Empty"),
    dipesan: t("Dipesan", "Booked"),
    perbaikan: t("Perbaikan", "Repair"),
    keluarga: t("Keluarga", "Family"),
  };

  // The tapped room, like the room page in the app. Every room is also drawn
  // hidden (reminder sent) in the same grid cell, so the card always has the
  // tallest room's height and never jumps when another room is tapped.
  const card = (r: DemoRoom, done: boolean) => (
    <div className="slab flex h-full flex-col rounded-2xl bg-white p-4 text-stone-900">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-lg font-bold">
          {t("Kamar", "Room")} {r.code}
        </p>
        <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + TILE_STYLE[r.status]}>{label[r.status]}</span>
      </div>
      {r.tenant ? (
        <>
          <p className="mt-1 text-sm text-stone-600">
            {r.tenant}
            {r.couple && ` · ${t("pasutri, buku nikah tersimpan", "couple, marriage book on file")}`}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <span className="font-semibold tabular-nums">{rp(r.rent!)}</span>
              <span className="text-stone-600">
                {" · "}
                {r.late
                  ? t(`telat ${r.late} hari`, `${r.late} days late`)
                  : r.status === "dipesan"
                    ? t(`masuk ${r.due}`, `moves in ${r.due}`)
                    : t(`jatuh tempo ${r.due}`, `due ${r.due}`)}
              </span>
            </p>
            {r.status === "terisi" && !done && (
              <button
                type="button"
                onClick={() => setSent(true)}
                className="key key-green key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
              >
                {t("Kirim pengingat", "Send reminder")}
              </button>
            )}
          </div>
          {r.note && <p className="mt-3 rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-700 ring-1 ring-gold-200">{t(r.note[0], r.note[1])}</p>}
          {r.status === "dipesan" && (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {[
                [t("DP", "Down payment"), "Rp600.000", t("diterima 14 Des", "received 14 Dec"), "text-emerald-700"],
                [t("Deposit", "Deposit"), "Rp500.000", t("dibayar saat masuk", "due at move-in"), "text-gold-700"],
                [t("Sisa bulan pertama", "Rest of first month"), "Rp1.200.000", t("jatuh tempo 1 Feb", "due 1 Feb"), "text-stone-600"],
                [t("Kunci", "Keys"), t("Pintu + safe", "Door + safe"), t("diserahkan saat masuk", "handed over at move-in"), "text-stone-600"],
              ].map(([k, v, note, tone]) => (
                <div key={k} className="rounded-lg bg-stone-50 p-2 ring-1 ring-stone-100">
                  <dt className="text-xs text-stone-500">{k}</dt>
                  <dd className="font-semibold tabular-nums">{v}</dd>
                  <dd className={"text-xs font-semibold " + tone}>{note}</dd>
                </div>
              ))}
            </dl>
          )}
          {r.status === "terisi" && (
            <WaChat
              name={r.tenant!}
              status={done ? t("Terkirim lewat WhatsApp", "Sent on WhatsApp") : t("Draf siap, tinggal Anda kirim", "Draft ready for you to send")}
              className="mt-3 flex-1"
            >
              <WaBubble time="09.41" foot={done ? undefined : t("Draf", "Draft")} className={done ? "wa-sent" : ""}>
                {t(`Halo Kak ${r.tenant!.split(" ")[0]}, ini pengingat sewa kamar ${r.code} sebesar `, `Hi ${r.tenant!.split(" ")[0]}, a reminder for room ${r.code} rent of `)}
                {rp(r.rent!)}
                {t(`, jatuh tempo ${r.due}. Terima kasih 🙏`, `, due ${r.due}. Thank you 🙏`)}
              </WaBubble>
              {done && (
                <WaBubble reply time="09.43" className="wa-reply">
                  {t("Baik Kak, saya transfer hari ini 👍", "Okay, I'll transfer it today 👍")}
                </WaBubble>
              )}
            </WaChat>
          )}
        </>
      ) : (
        <div className="mt-1 text-sm text-stone-600">
          {r.status === "kosong" ? (
            <>
              <p>{t("Siap disewakan. Tambah penghuni langsung dari sini:", "Ready to rent. Add a tenant right from here:")}</p>
              <div aria-hidden="true" className="mt-3 space-y-2">
                {[
                  [t("Nama penghuni", "Tenant name"), t("Contoh: Intan", "e.g. Intan")],
                  [t("Mulai sewa", "Starts"), "10 Jan 2027"],
                  [t("Sewa / DP / deposit", "Rent / down payment / deposit"), "Rp1.800.000 · Rp600.000 · Rp500.000"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg px-3 py-1.5 ring-1 ring-stone-200">
                    <span className="block text-xs text-stone-500">{k}</span>
                    <span className="text-stone-400">{v}</span>
                  </div>
                ))}
                <span className="key key-teal key-small inline-flex min-h-10 items-center rounded-lg px-4 font-semibold">{t("+ Tambah penghuni", "+ Add tenant")}</span>
              </div>
            </>
          ) : r.status === "perbaikan" ? (
            <>
              <p>{t("Sedang diperbaiki, tidak ditawarkan dulu.", "Under repair, not offered for now.")}</p>
              <ul className="mt-3 space-y-2">
                {[
                  [t("Shower bocor", "Leaking shower"), t("Dilaporkan petugas kebersihan, 2 Jan", "Reported by the cleaner, 2 Jan"), "bg-red-50 text-red-700"],
                  [t("Tukang dijadwalkan", "Plumber booked"), t("6 Jan · biaya dicatat setelah selesai", "6 Jan · cost recorded when done"), "bg-gold-50 text-gold-700"],
                  [t("Biaya masuk laporan", "Cost goes to the report"), t("Tercatat di Fasilitas dan Laporan", "Logged in Facilities and the report"), "bg-stone-100 text-stone-700"],
                ].map(([k, v, tone]) => (
                  <li key={k} className={"rounded-lg px-3 py-2 " + tone}>
                    <span className="block font-semibold">{k}</span>
                    <span className="text-xs">{v}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p>{t("Dipakai keluarga, tidak disewakan.", "Used by family, not for rent.")}</p>
              <ul className="mt-3 space-y-2">
                {[
                  t("Tidak dibuatkan tagihan sewa.", "No rent bills are made."),
                  t("Tidak dihitung di tingkat hunian.", "Not counted in occupancy."),
                  t("Fasilitas dan kunci tetap tercatat.", "Facilities and keys are still tracked."),
                  t("Bisa dibuka untuk disewakan lagi kapan saja.", "Can be opened for rent again at any time."),
                ].map((x) => (
                  <li key={x} className="rounded-lg bg-stone-50 px-3 py-2 ring-1 ring-stone-100">
                    {x}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full max-w-md lg:max-w-lg">
      <Kos3D
        rooms={ROOMS.map((r) => ({ code: r.code, status: r.status, late: !!r.late, label: label[r.status] }))}
        pick={pick}
        sent={sent}
        onPick={(code) => {
          setPick(code);
          setSent(false);
        }}
      />

      <div className="grid">
        {ROOMS.map((r) => (
          <div key={r.code} aria-hidden="true" className="invisible [grid-area:1/1]">
            {card(r, true)}
          </div>
        ))}
        <div aria-live="polite" className="[grid-area:1/1]">
          {card(room, sent)}
        </div>
      </div>
    </div>
  );
}
