import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { listRooms, rentableCount, STATUS_LABEL, STATUS_STYLE, type RoomRow, type RoomStatus } from "@/lib/rooms";

export const metadata = { title: "Kamar & Penghuni · Aqlan Residence" };

const FLOORS = [1, 2, 3];
const SUMMARY_ORDER: RoomStatus[] = ["terisi", "kosong", "dipesan", "perbaikan", "keluarga"];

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

  const counts = Object.fromEntries(
    SUMMARY_ORDER.map((s) => [s, rooms.filter((r) => r.status === s).length]),
  ) as Record<RoomStatus, number>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kamar & Penghuni</h1>
        <p className="mt-1 text-sm text-stone-500">
          {counts.terisi} dari {rentableCount(rooms)} kamar disewakan terisi.
          {rates && (
            <>
              {" "}Harga: single {rupiah(rates.rate_single)}, pasutri {rupiah(rates.rate_couple)} / bulan.
            </>
          )}
        </p>
      </div>

      <ul aria-label="Ringkasan status" className="flex flex-wrap gap-2">
        {SUMMARY_ORDER.filter((s) => counts[s] > 0 || s === "terisi" || s === "kosong").map((s) => (
          <li key={s} className={"rounded-full px-3 py-1 text-sm font-medium " + STATUS_STYLE[s]}>
            {STATUS_LABEL[s]} · {counts[s]}
          </li>
        ))}
      </ul>

      {FLOORS.map((floor) => {
        const onFloor = rooms.filter((r) => r.floor === floor);
        if (!onFloor.length) return null;
        return (
          <section key={floor} aria-labelledby={`lantai-${floor}`} className="space-y-3">
            <h2 id={`lantai-${floor}`} className="flex items-center gap-3 text-lg font-semibold">
              Lantai {floor}
              <span className="h-px flex-1 bg-stone-200" aria-hidden="true" />
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {onFloor.map((room) => (
                <li key={room.id}>
                  <RoomCard room={room} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <p className="text-xs text-stone-500">
        Menambah penghuni, DP dan deposit hadir di tahap 3. Ketuk kamar untuk mengubah catatan atau status
        perbaikan.
      </p>
    </div>
  );
}

function RoomCard({ room }: { room: RoomRow }) {
  return (
    <Link
      href={`/kamar/${room.code}`}
      className="flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:shadow"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-serif text-2xl font-bold text-emerald-800">{room.code}</span>
        <span className={"rounded-full px-2 py-0.5 text-xs font-semibold " + STATUS_STYLE[room.status]}>
          {STATUS_LABEL[room.status]}
        </span>
      </div>
      <div className="mt-3 flex-1 space-y-1 text-sm">
        {room.tenant_name ? (
          <p className="truncate font-medium text-stone-800">
            {room.tenant_name}
            {room.occupant_type === "married_couple" && <span className="text-stone-500"> · pasutri</span>}
          </p>
        ) : (
          <p className="text-stone-400">{room.status === "keluarga" ? "Tidak disewakan" : "Belum ada penghuni"}</p>
        )}
        {room.has_couple_bed && <p className="text-xs font-medium text-gold-700">Ranjang pasutri 200×160</p>}
        {room.notes && <p className="line-clamp-2 text-xs text-stone-500">{room.notes}</p>}
      </div>
    </Link>
  );
}
