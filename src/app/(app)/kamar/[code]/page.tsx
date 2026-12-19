import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDate, rupiah } from "@/lib/format";
import { getRoom, STATUS_LABEL, STATUS_STYLE } from "@/lib/rooms";
import { RoomForm } from "./room-form";

export const metadata = { title: "Detail kamar · Aqlan Residence" };

export default async function RoomPage({ params }: PageProps<"/kamar/[code]">) {
  const { code } = await params;
  const room = await getRoom(code);
  if (!room) notFound();

  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("property_settings")
    .select("rate_single, rate_couple, room_size")
    .maybeSingle();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/kamar" className="text-sm font-medium text-emerald-700 hover:underline">
          ← Semua kamar
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl sm:text-4xl">Kamar {room.code}</h1>
          <span className={"rounded-full px-2.5 py-0.5 text-sm font-semibold " + STATUS_STYLE[room.status]}>
            {STATUS_LABEL[room.status]}
          </span>
        </div>
        <p className="mt-1 text-sm text-stone-500">Lantai {room.floor}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Info label="Ukuran" value={settings?.room_size ?? "—"} />
        <Info label="Ranjang" value={room.has_couple_bed ? "Pasutri 200×160" : "Single"} />
        <Info label="Sewa single" value={rupiah(settings?.rate_single)} />
        <Info label="Sewa pasutri" value={rupiah(settings?.rate_couple)} />
      </dl>

      <section className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Penghuni</h2>
        {room.tenant_name ? (
          <p className="mt-2 text-sm text-stone-700">
            <span className="font-medium">{room.tenant_name}</span>
            {room.occupant_type === "married_couple" ? " · pasutri" : " · single"}
            {room.end_date && <> · keluar {formatDate(room.end_date)}</>}
          </p>
        ) : (
          <p className="mt-2 text-sm text-stone-500">
            {room.status === "keluarga" ? "Dipakai keluarga, tidak disewakan." : "Belum ada penghuni."}
            {room.next_booking_start && <> Dipesan mulai {formatDate(room.next_booking_start)}.</>}
          </p>
        )}
        <p className="mt-3 text-xs text-stone-400">Tambah penghuni, DP dan deposit hadir di tahap 3.</p>
      </section>

      <RoomForm
        code={room.code}
        hasTenant={Boolean(room.tenancy_id)}
        values={{
          availability: room.blocked_reason ?? "rentable",
          hasCoupleBed: room.has_couple_bed,
          notes: room.notes ?? "",
        }}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <dt className="text-xs font-medium text-stone-500">{label}</dt>
      <dd className="mt-1 font-display text-base font-semibold tabular text-stone-900">{value}</dd>
    </div>
  );
}
