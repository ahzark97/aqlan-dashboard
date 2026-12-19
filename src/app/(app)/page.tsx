import type { Metadata } from "next";
import Link from "next/link";
import { listRooms, rentableCount } from "@/lib/rooms";
import { SetupChecklist } from "./setup-checklist";

export const metadata: Metadata = { title: "Dashboard · Aqlan Residence" };

// Cards that fill in with later slices.
const LATER = [
  { label: "Pendapatan bulan ini", note: "sewa yang sudah masuk · tahap 4" },
  { label: "Terlambat > 3 hari", note: "perlu diingatkan · tahap 4" },
  { label: "Bill jatuh tempo", note: "7 hari ke depan · tahap 6" },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <SetupChecklist />

      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OccupancyCard />
        {LATER.map((card) => (
          <div key={card.label} className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium text-stone-500">{card.label}</p>
            <p className="mt-2 font-serif text-2xl font-bold text-stone-300">—</p>
            <p className="mt-1 text-xs text-stone-400">{card.note}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

async function OccupancyCard() {
  const { rooms, error } = await listRooms();
  const total = rentableCount(rooms);
  const occupied = rooms.filter((r) => r.status === "terisi").length;
  const empty = rooms.filter((r) => r.status === "kosong").length;

  return (
    <Link
      href="/kamar"
      className="rounded-2xl border border-emerald-700 bg-emerald-700 p-4 text-white shadow-sm hover:bg-emerald-800"
    >
      <p className="text-xs font-medium text-emerald-100">Kamar terisi</p>
      <p className="mt-2 font-serif text-2xl font-bold">
        {error ? "—" : occupied}
        <span className="text-base font-semibold text-emerald-200"> / {error ? "—" : total}</span>
      </p>
      <p className="mt-1 text-xs text-gold-200">{error ? "data tidak terbaca" : `${empty} kamar kosong`}</p>
    </Link>
  );
}
