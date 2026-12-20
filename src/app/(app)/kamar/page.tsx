import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { listRooms, rentableCount } from "@/lib/rooms";
import { Building, countByStatus, Legend } from "@/components/building";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Kamar & Penghuni · Aqlan Residence" };

export default async function RoomsPage() {
  const supabase = await createClient();
  const [{ rooms, error }, { data: rates }] = await Promise.all([
    listRooms(),
    supabase.from("property_settings").select("rate_single, rate_couple").maybeSingle(),
  ]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        Data kamar tidak terbaca. Muat ulang halaman, atau periksa apakah migrasi database sudah dijalankan.
      </div>
    );
  }

  const counts = countByStatus(rooms);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Kamar & Penghuni"
        subtitle={`${counts.terisi} dari ${rentableCount(rooms)} kamar terisi. Ketuk kamar untuk melihat detail.`}
      />

      <section aria-label="Denah kamar" className="space-y-4">
        <Building rooms={rooms} />
        <Legend counts={counts} />
      </section>

      {rates && (
        <section aria-label="Harga sewa" className="grid gap-3 sm:grid-cols-2">
          <Price label="Single" value={rupiah(rates.rate_single)} />
          <Price label="Pasutri" value={rupiah(rates.rate_couple)} />
        </section>
      )}

      <p className="text-sm text-stone-500">
        Ketuk kamar kosong untuk menambah penghuni. Tagihan dan pengingat WhatsApp ada di menu Pembayaran.
      </p>
    </div>
  );
}

function Price({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between rounded-2xl border border-stone-200 bg-white px-5 py-4">
      <span className="text-sm text-stone-600">Sewa {label.toLowerCase()} per bulan</span>
      <span className="font-display text-xl font-semibold tabular text-stone-900">{value}</span>
    </div>
  );
}
