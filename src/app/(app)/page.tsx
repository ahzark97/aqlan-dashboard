import type { Metadata } from "next";
import { SetupChecklist } from "./setup-checklist";

export const metadata: Metadata = { title: "Dashboard · Aqlan Residence" };

const CARDS = [
  { label: "Kamar terisi", note: "dari 12 kamar disewakan" },
  { label: "Pendapatan bulan ini", note: "sewa yang sudah masuk" },
  { label: "Terlambat > 3 hari", note: "perlu diingatkan" },
  { label: "Bill jatuh tempo", note: "7 hari ke depan" },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <SetupChecklist />

      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map((card) => (
          <div key={card.label} className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium text-stone-500">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-stone-300">—</p>
            <p className="mt-1 text-xs text-stone-400">{card.note}</p>
          </div>
        ))}
      </section>

      <p className="text-sm text-stone-500">
        Angka ringkasan akan terisi setelah menu Kamar & Penghuni dan Pembayaran selesai dibuat.
      </p>
    </div>
  );
}
