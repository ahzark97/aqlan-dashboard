"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { TILE_STYLE } from "@/components/building";
import { WaBubble, WaChat } from "@/components/wa-chat";
import { Kos3D } from "./kos-3d";
import { HeroScene } from "./hero-scene";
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

  // The tapped room in two lines and one button, the same shape for every room,
  // so tapping around never moves the page. Only sending a reminder opens more:
  // the chat it went into.
  const [who, what] = {
    terisi: () => [
      <>{room.tenant} · {rp(room.rent!)} · {room.late ? <span className="font-semibold text-red-700">{t(`telat ${room.late} hari`, `${room.late} days late`)}</span> : t(`jatuh tempo ${room.due}`, `due ${room.due}`)}</>,
      room.note ? t(room.note[0], room.note[1]) : t("Pasutri, buku nikah tersimpan.", "A couple, marriage book on file."),
    ],
    dipesan: () => [<>{room.tenant} · {t(`masuk ${room.due}`, `moves in ${room.due}`)}</>, t("DP Rp600.000 diterima. Deposit dibayar saat masuk.", "Rp600.000 down payment received. Deposit due at move-in.")],
    kosong: () => [t("Siap disewakan", "Ready to rent"), t("Tambah penghuni langsung dari sini, lengkap dengan DP dan deposit.", "Add a tenant right from here, down payment and deposit included.")],
    perbaikan: () => [t("Shower bocor, tukang datang 6 Jan", "Leaking shower, plumber comes 6 Jan"), t("Tidak ditawarkan dulu. Biayanya nanti masuk ke Laporan.", "Not offered for now. The cost goes into Reports.")],
    keluarga: () => [t("Dipakai keluarga", "Used by family"), t("Tidak ditagih dan tidak dihitung di tingkat hunian.", "No rent bills, and not counted in occupancy.")],
  }[room.status]();
  const button = "key key-small inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold sm:w-auto ";

  return (
    <div className="relative w-full max-w-md lg:max-w-none">
      <HeroScene />
      <Kos3D
        rooms={ROOMS.map((r) => ({ code: r.code, status: r.status, late: !!r.late, label: label[r.status] }))}
        pick={pick}
        sent={sent}
        onPick={(code) => {
          setPick(code);
          setSent(false);
        }}
      >
      <div aria-live="polite" className="slab relative z-10 mx-auto rounded-2xl bg-white p-4 text-stone-900 sm:p-5 lg:-mt-6 lg:max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-lg font-bold">{t("Kamar", "Room")} {room.code}</p>
          <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + TILE_STYLE[room.status]}>{label[room.status]}</span>
        </div>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
          <p className="text-sm leading-snug max-[359px]:min-h-[calc(4lh+0.25rem)]">
            <span className="block tabular-nums">{who}</span>
            <span className="mt-1 block min-h-[2lh] text-stone-600">{what}</span>
          </p>
          {room.status !== "terisi" ? (
            <a href="#lihat" className={button + "shrink-0 key-plain"}>{t("Lihat di demo", "See it in the demo")}</a>
          ) : (
            <button type="button" disabled={sent} onClick={() => setSent(true)} className={button + "shrink-0 key-green" + (sent ? " key-down" : "")}>
              {sent && <Check aria-hidden="true" className="h-4 w-4" />}
              {sent ? t("Terkirim", "Sent") : t("Kirim pengingat", "Send reminder")}
            </button>
          )}
        </div>
        {sent && (
          <WaChat name={room.tenant!} status={t("Terkirim lewat WhatsApp", "Sent on WhatsApp")} className="mt-4">
            <WaBubble time="09.41" className="wa-sent">
              {t(`Halo Kak ${room.tenant!.split(" ")[0]}, ini pengingat sewa kamar ${room.code} sebesar `, `Hi ${room.tenant!.split(" ")[0]}, a reminder for room ${room.code} rent of `)}
              {rp(room.rent!)}
              {t(`, jatuh tempo ${room.due}. Terima kasih 🙏`, `, due ${room.due}. Thank you 🙏`)}
            </WaBubble>
            <WaBubble reply time="09.43" className="wa-reply">
              {t("Baik Kak, saya transfer hari ini 👍", "Okay, I'll transfer it today 👍")}
            </WaBubble>
          </WaChat>
        )}
      </div>
      </Kos3D>
    </div>
  );
}
