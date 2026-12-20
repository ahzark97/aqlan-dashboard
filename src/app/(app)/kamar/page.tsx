import { getT, titled } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { listRooms, rentableCount } from "@/lib/rooms";
import { Building, countByStatus, Legend } from "@/components/building";
import { PageHeader } from "@/components/page-header";

export const generateMetadata = () => titled("Kamar & Penghuni", "Rooms & Tenants");

export default async function RoomsPage() {
  const supabase = await createClient();
  const { t, lang } = await getT();
  const [{ rooms, error }, { data: rates }] = await Promise.all([
    listRooms(),
    supabase.from("property_settings").select("rate_single, rate_couple").maybeSingle(),
  ]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {t("Data kamar tidak terbaca. Muat ulang halaman, atau periksa apakah migrasi database sudah dijalankan.", "Room data can't be read. Reload the page, or check that the database migrations have been run.")}
      </div>
    );
  }

  const counts = countByStatus(rooms);

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("Kamar & Penghuni", "Rooms & Tenants")}
        subtitle={t(
          `${counts.terisi} dari ${rentableCount(rooms)} kamar terisi. Ketuk kamar untuk melihat detail.`,
          `${counts.terisi} of ${rentableCount(rooms)} rooms occupied. Tap a room for details.`,
        )}
      />

      <section aria-label={t("Denah kamar", "Room map")} className="space-y-4">
        <Building rooms={rooms} lang={lang} />
        <Legend counts={counts} lang={lang} />
      </section>

      {rates && (
        <section aria-label={t("Harga sewa", "Rent")} className="grid gap-3 sm:grid-cols-2">
          <Price label={t("Sewa single per bulan", "Single rent per month")} value={rupiah(rates.rate_single)} />
          <Price label={t("Sewa pasutri per bulan", "Couple rent per month")} value={rupiah(rates.rate_couple)} />
        </section>
      )}

      <p className="text-sm text-stone-500">
        {t(
          "Ketuk kamar kosong untuk menambah penghuni. Tagihan dan pengingat WhatsApp ada di menu Pembayaran.",
          "Tap an empty room to add a tenant. Bills and WhatsApp reminders are in Payments.",
        )}
      </p>
    </div>
  );
}

function Price({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between rounded-2xl border border-stone-200 bg-white px-5 py-4">
      <span className="text-sm text-stone-600">{label}</span>
      <span className="font-display text-xl font-semibold tabular text-stone-900">{value}</span>
    </div>
  );
}
