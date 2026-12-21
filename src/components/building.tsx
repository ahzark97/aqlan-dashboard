import Link from "next/link";
import type { RoomRow, RoomStatus } from "@/lib/rooms";
import { word, type Lang } from "@/lib/i18n-shared";

// The kos drawn as a building: floor 3 on top, floor 1 at the bottom, one tile
// per room, coloured by status. Used big on /kamar and small on the Dashboard.

export const TILE_STYLE: Record<RoomStatus, string> = {
  terisi: "bg-brand text-cream ring-1 ring-inset ring-snow/10",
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
  const ground = floors[floors.length - 1];
  const cols = Math.max(5, ...floors.map((f) => rooms.filter((r) => r.floor === f).length));

  return (
    <div className="relative">
      {/* Pitched roof with tile lines and a round attic window. It overhangs
          the walls a little, like a real eave. */}
      <div className={"relative -mx-1.5 sm:-mx-2.5 " + (large ? "h-12 sm:h-20 lg:h-24" : "h-9")}>
        <svg aria-hidden="true" viewBox="0 0 200 40" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <defs>
            <clipPath id={`roof-${size}`}>
              <polygon points="0,40 100,1 200,40" />
            </clipPath>
          </defs>
          <polygon points="0,40 100,1 200,40" className="fill-gold-600" />
          <g clipPath={`url(#roof-${size})`} className="stroke-gold-700/40" strokeWidth="1" vectorEffect="non-scaling-stroke">
            {[10, 18, 26, 34].map((y) => (
              <line key={y} x1="0" x2="200" y1={y} y2={y} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <polyline
            points="0,40 100,1 200,40"
            fill="none"
            className="stroke-gold-400"
            strokeWidth="3"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden="true"
          className={
            "absolute left-1/2 -translate-x-1/2 rounded-full bg-cream ring-gold-700/50 " +
            (large ? "bottom-1.5 h-5 w-5 ring-4 sm:bottom-2 sm:h-7 sm:w-7" : "bottom-1 h-3.5 w-3.5 ring-2")
          }
        />
      </div>

      {/* Walls: one storey per floor, floor 3 at the top. */}
      <div className={"bg-chrome-deep " + (large ? "px-2 pt-2.5 sm:px-4 sm:pt-4" : "px-2 pt-2")}>
        <ol>
          {floors.map((floor, i) => {
            const onFloor = rooms.filter((r) => r.floor === floor);
            const spare = cols - onFloor.length;
            return (
              <li
                key={floor}
                className={
                  "flex items-stretch gap-1.5 sm:gap-3 " +
                  (i > 0 ? "border-t-4 border-black/25 " + (large ? "mt-2.5 pt-2.5 sm:mt-4 sm:pt-4" : "mt-2 pt-2") : "")
                }
              >
                <span
                  className={
                    "flex shrink-0 items-center justify-center font-display font-semibold text-chrome-ink " +
                    (large ? "w-5 text-xs sm:w-9 sm:text-sm" : "w-5 text-xs")
                  }
                  title={lang === "en" ? `Floor ${floor}` : `Lantai ${floor}`}
                >
                  <span className="sr-only">{lang === "en" ? "Floor " : "Lantai "}</span>
                  {large ? `L${floor}` : floor}
                </span>
                <ul
                  className={"grid flex-1 " + (large ? "gap-1.5 sm:gap-2" : "gap-1.5 sm:gap-2")}
                  style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                >
                  {onFloor.map((room) =>
                    large ? <BigTile key={room.id} room={room} lang={lang} /> : <SmallTile key={room.id} room={room} lang={lang} />,
                  )}
                  {Array.from({ length: spare }, (_, k) =>
                    floor === ground && k === 0 ? (
                      <FrontDoor key="door" large={large} lang={lang} />
                    ) : (
                      <WallWindow key={`w${k}`} large={large} />
                    ),
                  )}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Ground: a strip of grass the house stands on. */}
      <div aria-hidden="true" className={"-mx-1.5 rounded-b-xl bg-[#3d7350] sm:-mx-2.5 " + (large ? "h-3 sm:h-4" : "h-2")} />
    </div>
  );
}

// The main entrance, in the spare spot on the ground floor.
function FrontDoor({ large, lang }: { large: boolean; lang: Lang }) {
  return (
    <li aria-hidden="true" className="flex flex-col items-center justify-end">
      <span
        className={
          "relative block w-[62%] rounded-t-full bg-gold-600 ring-2 ring-gold-400/70 " +
          (large ? "h-full min-h-14 sm:min-h-24" : "h-9 sm:h-10")
        }
        title={lang === "en" ? "Entrance" : "Pintu masuk"}
      >
        <span className="absolute right-[18%] top-1/2 h-1.5 w-1.5 rounded-full bg-cream" />
      </span>
      <span className="block h-1 w-[86%] rounded-sm bg-stone-300/70" />
    </li>
  );
}

// A plain window where a floor has no room in that spot.
function WallWindow({ large }: { large: boolean }) {
  return (
    <li aria-hidden="true" className="flex items-center justify-center">
      <span
        className={
          "grid w-[55%] grid-cols-2 gap-0.5 rounded-md bg-black/25 p-0.5 " + (large ? "aspect-square max-w-12" : "aspect-square max-w-5")
        }
      >
        {[0, 1, 2, 3].map((n) => (
          <span key={n} className="rounded-[2px] bg-chrome-ink/15" />
        ))}
      </span>
    </li>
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
          <span className="block truncate text-xs font-semibold sm:text-xs">{word(STATUS_TEXT[room.status], lang)}</span>
          {room.tenant_name && room.status === "terisi" && (
            <span className="block truncate text-xs opacity-80 sm:text-xs">{room.tenant_name}</span>
          )}
          {room.status === "dipesan" && room.next_booking_start && (
            <span className="block truncate text-xs sm:text-xs">{lang === "en" ? "Moves in" : "Masuk"} {shortDate(room.next_booking_start, lang)}</span>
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
