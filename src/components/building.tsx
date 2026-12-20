import Link from "next/link";
import type { RoomRow, RoomStatus } from "@/lib/rooms";
import { word, type Lang } from "@/lib/i18n-shared";

// The kos drawn as a building: floor 3 on top, floor 1 at the bottom, one tile
// per room, coloured by status. Used big on /kamar and small on the Dashboard.

export const TILE_STYLE: Record<RoomStatus, string> = {
  terisi: "bg-emerald-600 text-cream ring-1 ring-inset ring-white/10",
  kosong: "bg-white text-emerald-800 ring-1 ring-inset ring-stone-300",
  dipesan: "bg-gold-100 text-gold-700 ring-1 ring-inset ring-gold-300",
  perbaikan: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
  keluarga: "bg-stone-200 text-stone-500 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,rgba(0,0,0,0.04)_6px_12px)]",
};

const shortDate = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

export const STATUS_TEXT: Record<RoomStatus, string> = {
  terisi: "Terisi",
  kosong: "Kosong",
  dipesan: "Dipesan",
  perbaikan: "Perbaikan",
  keluarga: "Keluarga",
};

export function Building({ rooms, size = "lg", lang = "id" }: { rooms: RoomRow[]; size?: "sm" | "lg"; lang?: Lang }) {
  const floors = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => b - a);
  const large = size === "lg";

  return (
    <div className={"relative " + (large ? "pt-7" : "pt-5")}>
      {/* roof line, echoing the logo */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        className={"absolute inset-x-0 top-0 w-full text-gold-500 " + (large ? "h-8" : "h-6")}
      >
        <path
          d="M1.5 9 L50 1.5 L98.5 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ strokeWidth: large ? 5 : 4 }}
        />
      </svg>

      <div className={"rounded-2xl bg-emerald-900 " + (large ? "p-3 sm:p-4" : "p-2.5")}>
        <ol className={large ? "space-y-3" : "space-y-2"}>
          {floors.map((floor) => {
            const onFloor = rooms.filter((r) => r.floor === floor);
            return (
              <li key={floor} className="flex items-stretch gap-1.5 sm:gap-3">
                <span
                  className={
                    "flex shrink-0 items-center justify-center font-display font-semibold text-emerald-200 " +
                    (large ? "w-5 text-xs sm:w-9 sm:text-sm" : "w-5 text-[11px]")
                  }
                  title={lang === "en" ? `Floor ${floor}` : `Lantai ${floor}`}
                >
                  <span className="sr-only">{lang === "en" ? "Floor " : "Lantai "}</span>
                  {large ? `L${floor}` : floor}
                </span>
                <ul
                  className={"grid flex-1 " + (large ? "gap-1.5 sm:gap-2" : "gap-1.5 sm:gap-2")}
                  style={{ gridTemplateColumns: `repeat(5, minmax(0, 1fr))` }}
                >
                  {onFloor.map((room) =>
                    large ? <BigTile key={room.id} room={room} lang={lang} /> : <SmallTile key={room.id} room={room} lang={lang} />,
                  )}
                </ul>
              </li>
            );
          })}
        </ol>
        {/* ground */}
        <div className={"rounded-full bg-emerald-950/40 " + (large ? "mt-3 h-1.5" : "mt-2 h-1")} />
      </div>
    </div>
  );
}

function BigTile({ room, lang }: { room: RoomRow; lang: Lang }) {
  return (
    <li>
      <Link
        href={`/kamar/${room.code}`}
        className={
          "group flex h-full min-h-16 flex-col justify-between rounded-lg p-2 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20 sm:min-h-28 sm:rounded-xl sm:p-3 " +
          TILE_STYLE[room.status]
        }
      >
        <span className="flex items-start justify-between gap-1">
          <span className="whitespace-nowrap font-display text-base font-bold leading-none sm:text-2xl">{room.code}</span>
          {room.has_couple_bed && (
            <span title={lang === "en" ? "Couple bed 200×160" : "Ranjang pasutri 200×160"} className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-gold-500" />
          )}
        </span>
        <span className="sr-only">, </span>
        <span className="mt-2 block max-sm:sr-only">
          <span className="block truncate text-[11px] font-semibold sm:text-xs">{word(STATUS_TEXT[room.status], lang)}</span>
          {room.tenant_name && room.status === "terisi" && (
            <span className="block truncate text-[11px] opacity-80 sm:text-xs">{room.tenant_name}</span>
          )}
          {room.status === "dipesan" && room.next_booking_start && (
            <span className="block truncate text-[11px] sm:text-xs">{lang === "en" ? "Moves in" : "Masuk"} {shortDate(room.next_booking_start, lang)}</span>
          )}
          {room.status === "kosong" && (
            <span className="hidden truncate text-xs font-semibold text-emerald-700 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100 sm:block">
              {lang === "en" ? "+ Add tenant" : "+ Tambah penghuni"}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

function SmallTile({ room, lang }: { room: RoomRow; lang: Lang }) {
  return (
    <li
      title={`${room.code}: ${word(STATUS_TEXT[room.status], lang)}`}
      className={
        "flex h-9 items-center justify-center rounded-lg font-display text-xs font-semibold sm:h-10 " +
        TILE_STYLE[room.status]
      }
    >
      {room.code}
    </li>
  );
}

export function Legend({ counts, lang = "id" }: { counts: Record<RoomStatus, number>; lang?: Lang }) {
  const order: RoomStatus[] = ["terisi", "kosong", "dipesan", "perbaikan", "keluarga"];
  return (
    <ul aria-label={lang === "en" ? "Colour key" : "Keterangan warna"} className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-stone-600">
      {order
        .filter((s) => counts[s] > 0 || s === "terisi" || s === "kosong")
        .map((s) => (
          <li key={s} className="flex items-center gap-2">
            <span aria-hidden="true" className={"h-3.5 w-3.5 rounded " + TILE_STYLE[s]} />
            <span className="tabular">
              {counts[s]} {word(STATUS_TEXT[s], lang).toLowerCase()}
            </span>
          </li>
        ))}
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gold-500" />
        {lang === "en" ? "couple bed" : "ranjang pasutri"}
      </li>
    </ul>
  );
}

export function countByStatus(rooms: RoomRow[]): Record<RoomStatus, number> {
  const counts: Record<RoomStatus, number> = { terisi: 0, kosong: 0, dipesan: 0, perbaikan: 0, keluarga: 0 };
  for (const r of rooms) counts[r.status] += 1;
  return counts;
}
