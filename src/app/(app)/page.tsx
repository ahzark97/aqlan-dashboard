import type { Metadata } from "next";
import Link from "next/link";
import { listRooms, rentableCount } from "@/lib/rooms";
import { Building, countByStatus } from "@/components/building";
import { PageHeader } from "@/components/page-header";
import { SetupChecklist } from "./setup-checklist";

export const metadata: Metadata = { title: "Dashboard · Aqlan Residence" };

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Dashboard" subtitle="Ringkasan Kost Aqlan Kemayoran." />

      <SetupChecklist />

      <OccupancyPanel />
    </div>
  );
}

async function OccupancyPanel() {
  const { rooms, error } = await listRooms();
  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        Data kamar tidak terbaca. Muat ulang halaman.
      </div>
    );
  }
  const counts = countByStatus(rooms);
  const total = rentableCount(rooms);

  return (
    <section
      aria-labelledby="okupansi"
      className="grid items-center gap-6 rounded-3xl border border-stone-200 bg-white p-5 sm:p-7 md:grid-cols-[1fr_1.15fr]"
    >
      <div>
        <h2 id="okupansi" className="text-base font-semibold text-stone-600">
          Kamar terisi
        </h2>
        <p className="mt-1 font-display text-6xl font-bold leading-none tracking-tight text-emerald-800 tabular sm:text-7xl">
          {counts.terisi}
          <span className="text-3xl font-semibold text-stone-400 sm:text-4xl">/{total}</span>
        </p>
        <p className="mt-3 text-sm text-stone-600">
          {counts.kosong} kamar kosong siap disewakan
          {counts.dipesan > 0 && `, ${counts.dipesan} sudah dipesan`}.
        </p>
        <Link
          href="/kamar"
          className="mt-5 inline-flex items-center rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-cream hover:bg-emerald-800"
        >
          Lihat semua kamar
        </Link>
      </div>
      <Building rooms={rooms} size="sm" />
    </section>
  );
}
