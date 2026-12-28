import Link from "next/link";
import { Clock, Moon } from "lucide-react";
import { shortDate } from "@/lib/format";
import type { RoomRow, RoomStatus } from "@/lib/rooms";
import type { RoomDue, RoomDues } from "@/lib/dues";
import { word, type Lang } from "@/lib/i18n-shared";
import { Gable, Roof, Sky, Street, StreetSign, StreetTrees } from "@/components/house";
import { blockLetter } from "@/lib/room-code";
import { VehicleIcon } from "@/components/vehicle-icon";

// The kos drawn as a house: floor 3 on top, floor 1 at the bottom, one tile
// per room, coloured by status. Used big on /kamar and small on the Dashboard.
// Design: Figma file "Kozin room map" (light and dark frames). Colours are the
// map-* and tile-* tokens in globals.css, which switch with the theme. The
// roof, sky and street are shared with the setup page (house.tsx).

export const TILE_STYLE: Record<RoomStatus, string> = {
  terisi: "bg-tile-occupied text-tile-occupied-ink",
  kosong: "bg-tile-empty text-tile-empty-ink border-[1.5px] border-dashed border-tile-empty-edge",
  dipesan: "bg-tile-booked text-tile-booked-ink border-[1.5px] border-tile-booked-edge",
  perbaikan: "bg-tile-repair text-tile-repair-ink border-[1.5px] border-tile-repair-edge",
  keluarga: "bg-tile-family text-tile-family-ink",
};

export const STATUS_TEXT: Record<RoomStatus, string> = {
  terisi: "Terisi",
  kosong: "Kosong",
  dipesan: "Dipesan",
  perbaikan: "Perbaikan",
  keluarga: "Keluarga",
};

// Late and due-soon marks sit on top of an occupied tile. Each has its own
// sign ("!" or a clock), so it doesn't depend on telling red from gold.
const dueOf = (room: RoomRow, dues?: RoomDues) => (room.status === "terisi" && room.tenancy_id ? dues?.[room.tenancy_id] : undefined);

const dueText = (due: RoomDue, lang: Lang) =>
  due.late
    ? lang === "en" ? `${due.days} day${due.days === 1 ? "" : "s"} late` : `Telat ${due.days} hari`
    : lang === "en" ? `Due ${shortDate(due.date, lang)}` : `Tempo ${shortDate(due.date, lang)}`;

const DUE_STYLE = { late: "bg-danger text-snow", soon: "bg-tile-couple text-[#2b2108]" };

export function DueMark({ late, className = "" }: { late: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={"inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold leading-none " + (late ? DUE_STYLE.late : DUE_STYLE.soon) + " " + className}>
      {late ? "!" : <Clock className="h-3 w-3" strokeWidth={2.6} />}
    </span>
  );
}

// A room rented by the day by a tenant's relative (0077). It stays "Kosong";
// a moon with the number of days says it is taken for those days.
export type DayStays = Record<string, { from: string; until: string; days: number; now: boolean }>;
type DayStay = DayStays[string];

const dayText = (d: DayStay, lang: Lang) =>
  d.now
    ? lang === "en" ? `Until ${shortDate(d.until, lang)}` : `s.d. ${shortDate(d.until, lang)}`
    : `${shortDate(d.from, lang)} – ${shortDate(d.until, lang)}`;

export const DAY_STYLE = "bg-cat-water text-cat-water-ink ring-1 ring-cat-water-ink/40";

export function DayLegend({ stays, lang = "id" }: { stays: DayStays; lang?: Lang }) {
  const n = Object.keys(stays).length;
  if (!n) return null;
  return (
    <p className="flex items-center gap-2 text-sm text-stone-600">
      <span aria-hidden="true" className={"inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-xs font-bold " + DAY_STYLE}><Moon className="h-3 w-3" strokeWidth={2.6} />3</span>
      {lang === "en" ? "= rented by the day, 3 days" : "= disewa harian, 3 hari"}
    </p>
  );
}

// dues: only passed for the owner; staff see the map without money marks.
// vehicles: the kinds each stay (tenancy id) has here, for the big map.
// street: a kontrakan, drawn as houses along a road.
export function Building({ street = false, ...map }: MapProps & { street?: boolean }) {
  return street ? <StreetMap {...map} /> : <KosBuilding {...map} />;
}
type MapProps = { rooms: RoomRow[]; size?: "sm" | "lg"; lang?: Lang; dues?: RoomDues; vehicles?: Record<string, string[]>; stays?: DayStays };

function StreetMap({ rooms, size = "lg", lang = "id", dues, vehicles, stays }: MapProps) {
  const rows = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  const large = size === "lg";
  const street = (
    <div className={large ? "relative px-3 pt-6 sm:px-5 sm:pt-8" : "overflow-hidden rounded-2xl px-3"}>
      {rows.map((row) => (
        <section key={row} aria-label={(lang === "en" ? "Block " : "Blok ") + blockLetter(row)}>
          {rows.length > 1 && <StreetSign>{(lang === "en" ? "Block " : "Blok ") + blockLetter(row)}</StreetSign>}
          <ul className={"street grid " + (large ? "grid-cols-[repeat(auto-fill,minmax(4.6rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))]" : "street-small grid-cols-[repeat(auto-fill,minmax(3.1rem,1fr))]")}>
            {rooms.filter((r) => r.floor === row).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })).map((room) =>
              large ? <BigTile key={room.id} house room={room} lang={lang} day={stays?.[room.id]} due={dueOf(room, dues)} vehicles={room.status === "terisi" && room.tenancy_id ? vehicles?.[room.tenancy_id] : undefined} /> : <SmallTile key={room.id} house room={room} lang={lang} day={stays?.[room.id]} due={dueOf(room, dues)} />,
            )}
            <li aria-hidden="true" className="contents"><StreetTrees small={!large} /></li>
          </ul>
        </section>
      ))}
    </div>
  );
  return large ? <Sky>{street}<div aria-hidden="true" className="h-3 bg-map-grass sm:h-4" /></Sky> : <div className="house-sky overflow-hidden rounded-2xl pt-2">{street}<div aria-hidden="true" className="h-1.5 bg-map-grass" /></div>;
}

function KosBuilding({ rooms, size = "lg", lang = "id", dues, vehicles, stays }: MapProps) {
  const floors = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => b - a);
  const large = size === "lg";
  const ground = floors[floors.length - 1];
  const cols = Math.max(5, ...floors.map((f) => rooms.filter((r) => r.floor === f).length));

  const house = (
    <div className={large ? "relative mx-auto w-[98%] pt-8 sm:w-[96%] sm:pt-9" : "relative"}>
      <Roof small={!large} />

      {/* Walls: one storey per floor, floor 3 at the top, slabs between. */}
      <div
        className={
          "house-wall mx-[2.5%] border-x-2 border-map-facade-edge bg-map-facade " +
          (large ? "px-1.5 pt-2.5 sm:px-3 sm:pt-4" : "px-2 pt-2")
        }
      >
        <ol>
          {floors.map((floor, i) => {
            const onFloor = rooms.filter((r) => r.floor === floor).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
            const spare = cols - onFloor.length;
            const isGround = floor === ground;
            return (
              <li key={floor}>
                {i > 0 && <span aria-hidden="true" className={"block h-1 rounded-full bg-map-slab " + (large ? "my-2.5 sm:my-4" : "my-2")} />}
                <div className="flex items-center gap-1.5 sm:gap-3">
                  <span
                    className={
                      "flex shrink-0 items-center justify-center font-display font-semibold text-map-label " +
                      (large ? "w-5 text-xs sm:w-8 sm:text-sm" : "w-4 text-xs")
                    }
                    title={lang === "en" ? `Floor ${floor}` : `Lantai ${floor}`}
                  >
                    <span className="sr-only">{lang === "en" ? "Floor " : "Lantai "}</span>
                    {large ? `L${floor}` : floor}
                  </span>
                  <ul
                    className={"grid flex-1 items-stretch " + (large ? "gap-1.5 sm:gap-2" : "gap-1.5 sm:gap-2")}
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                  >
                    {onFloor.map((room) =>
                      large ? <BigTile key={room.id} room={room} lang={lang} day={stays?.[room.id]} due={dueOf(room, dues)} vehicles={room.status === "terisi" && room.tenancy_id ? vehicles?.[room.tenancy_id] : undefined} /> : <SmallTile key={room.id} room={room} lang={lang} day={stays?.[room.id]} due={dueOf(room, dues)} />,
                    )}
                    {Array.from({ length: spare }, (_, k) =>
                      isGround && k === 0 ? (
                        <FrontDoor key="door" large={large} lang={lang} />
                      ) : (
                        <WallWindow key={`w${k}`} large={large} />
                      ),
                    )}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
        {/* The ground floor stands on the pavement, so no gap below it. */}
        <span aria-hidden="true" className={"block " + (large ? "h-2 sm:h-3" : "h-1.5")} />
      </div>

      {!large && <Street small />}
    </div>
  );
  return large ? (
    <Sky>
      {house}
      <Street />
    </Sky>
  ) : (
    house
  );
}

// The main entrance, in the spare spot on the ground floor.
function FrontDoor({ large, lang }: { large: boolean; lang: Lang }) {
  return (
    <li aria-hidden="true" className="flex flex-col items-center justify-end" title={lang === "en" ? "Entrance" : "Pintu masuk"}>
      <span
        className={
          "relative block w-[52%] rounded-t-full border-[3px] border-map-door-frame bg-map-door " +
          (large ? "h-full min-h-14 sm:min-h-24" : "h-8 border-2 sm:h-9")
        }
      >
        <span className="absolute right-[16%] top-1/2 h-1.5 w-1.5 rounded-full bg-map-facade" />
      </span>
    </li>
  );
}

// A window where a floor has no room in that spot.
function WallWindow({ large }: { large: boolean }) {
  return (
    <li aria-hidden="true" className="flex items-center justify-center">
      <span
        className={
          "grid aspect-square grid-cols-2 gap-0.5 rounded-md bg-map-facade-edge p-0.5 sm:gap-1 sm:p-1 " +
          (large ? "w-[42%] max-w-14" : "w-[45%] max-w-5")
        }
      >
        {[0, 1, 2, 3].map((n) => (
          <span key={n} className="rounded-[2px] bg-map-glass" />
        ))}
      </span>
    </li>
  );
}

function BigTile({ room, lang, due, day, vehicles, house = false }: { house?: boolean; room: RoomRow; lang: Lang; due?: RoomDue; day?: DayStay; vehicles?: string[] }) {
  return (
    <li data-status={room.status} data-couple={room.has_couple_bed || undefined} data-marks={[day && "day", ...(vehicles ?? []).map((k) => "v-" + k)].filter(Boolean).join("|") || undefined} className={"transition duration-300" + (house ? " street-lot" : "")}>
      {house && <Gable lit={room.status === "terisi"} />}
      <Link
        href={`/kamar/${room.code}`}
        className={
          "group relative flex h-full min-h-16 flex-col justify-between rounded-lg p-2 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/15 focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-28 sm:rounded-xl sm:p-2.5 " +
          (house ? "min-h-0! rounded-t-none! hover:translate-y-0! " : "") +
          TILE_STYLE[room.status]
        }
      >
        <span className="flex items-start justify-between sm:gap-1">
          <span className="whitespace-nowrap font-display text-base font-bold leading-none sm:text-2xl">{room.code}</span>
          {room.has_couple_bed && (
            <span title={lang === "en" ? "Couple bed 200×160" : "Ranjang pasutri 200×160"} className="mt-1 h-2 w-2 shrink-0 rounded-full bg-tile-couple max-sm:-mr-1 max-sm:h-1.5 max-sm:w-1.5" />
          )}
        </span>
        <span className="sr-only">, </span>
        {/* Phones only have space for the sign; the words are read out below. */}
        {due && <DueMark late={due.late} className="mt-1.5 sm:hidden" />}
        {day && (
          <span aria-hidden="true" className={"mt-1.5 inline-flex h-5 w-max items-center gap-0.5 rounded-full px-1.5 font-display text-xs font-bold leading-none tabular-nums sm:hidden " + DAY_STYLE}>
            <Moon className="h-3 w-3" strokeWidth={2.6} />{day.days}
          </span>
        )}
        <span className={"mt-2 block max-sm:sr-only" + (vehicles ? (vehicles.length > 1 ? " sm:[&>*:not(:first-child)]:pr-12" : " sm:[&>*:not(:first-child)]:pr-6") : "")}>
          {due ? (
            <span className={"mb-1 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold " + (due.late ? DUE_STYLE.late : DUE_STYLE.soon)}>
              {/* The same sign as in the legend, so the two can be matched. */}
              {due.late ? <span aria-hidden="true" className="font-display font-bold">!</span> : <Clock className="h-3 w-3 shrink-0" strokeWidth={2.6} aria-hidden="true" />}
              <span className="truncate">{dueText(due, lang)}</span>
            </span>
          ) : (
            <span className="block truncate text-xs font-semibold sm:text-xs">{word(STATUS_TEXT[room.status], lang)}</span>
          )}
          {day && (
            <span className={"mt-1 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold " + DAY_STYLE}>
              <Moon className="h-3 w-3 shrink-0" strokeWidth={2.6} aria-hidden="true" />
              <span className="sr-only">{lang === "en" ? "by the day" : "harian"}</span>
              <span className="truncate">{dayText(day, lang)}</span>
            </span>
          )}
          {room.tenant_name && room.status === "terisi" && (
            <span className="block truncate text-xs opacity-80 sm:text-xs">{room.tenant_name}</span>
          )}
          {room.status === "terisi" && (room.next_booking_start || room.end_date) && (
            <span className="hidden truncate text-xs opacity-80 sm:block">
              {room.next_booking_start
                ? `${lang === "en" ? "Booked from" : "Dipesan mulai"} ${shortDate(room.next_booking_start, lang)}`
                : `${lang === "en" ? "Leaves" : "Keluar"} ${shortDate(room.end_date!, lang)}`}
            </span>
          )}
          {room.status === "dipesan" && room.next_booking_start && (
            <span className="block truncate text-xs sm:text-xs">{lang === "en" ? "Moves in" : "Masuk"} {shortDate(room.next_booking_start, lang)}</span>
          )}
          {room.status === "kosong" && !day && (
            <span className="hidden truncate text-xs opacity-80 sm:block">
              {lang === "en" ? "+ Add tenant" : "+ Tambah penghuni"}
            </span>
          )}
        </span>
        {vehicles && (
          <span title={vehicles.join(", ")} className="absolute bottom-1.5 right-1.5 flex flex-col items-end gap-0.5 sm:bottom-2.5 sm:right-2.5 sm:flex-row sm:gap-1">
            <span className="sr-only">, {vehicles.join(", ")}</span>
            {vehicles.slice(0, 2).map((k) => <VehicleIcon key={k} kind={k} className="h-3.5 w-3.5 sm:h-5 sm:w-5" />)}
          </span>
        )}
      </Link>
    </li>
  );
}

function SmallTile({ room, lang, due, day, house = false }: { house?: boolean; room: RoomRow; lang: Lang; due?: RoomDue; day?: DayStay }) {
  const what = due ? dueText(due, lang) : word(STATUS_TEXT[room.status], lang) + (day ? `, ${lang === "en" ? "by the day" : "harian"} ${dayText(day, lang)}` : "");
  return (
    <li className={house ? "street-lot" : undefined}>
      {house && <Gable size="sm" lit={room.status === "terisi"} />}
      <Link
        href={`/kamar/${room.code}`}
        prefetch={false}
        title={`${room.code}: ${what}`}
        className={
          "relative flex h-9 items-center justify-center rounded-lg font-display text-xs font-semibold transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-10 " +
          (house ? "h-auto! rounded-t-none! " : "") +
          TILE_STYLE[room.status]
        }
      >
        {room.code}
        <span className="sr-only">, {what}</span>
        {due && <DueMark late={due.late} className="absolute -right-1 -top-1.5 ring-2 ring-map-facade" />}
        {day && !due && (
          <span aria-hidden="true" className={"absolute -right-1.5 -top-2.5 inline-flex h-4 items-center gap-px rounded-full px-1 text-[0.625rem] font-bold leading-none tabular-nums " + DAY_STYLE}>
            <Moon className="h-2.5 w-2.5" strokeWidth={3} />{day.days}
          </span>
        )}
      </Link>
    </li>
  );
}

// "2 late, 3 due this week": what the marks on the map mean, with counts.
// Tapping one opens those bills in Pembayaran.
function dueItems(rooms: RoomRow[], dues: RoomDues | undefined, lang: Lang) {
  const marks = rooms.map((r) => dueOf(r, dues)).filter((d): d is RoomDue => Boolean(d));
  const late = marks.filter((d) => d.late).length;
  const soon = marks.length - late;
  return [
    late > 0 && { late: true, text: lang === "en" ? `${late} late` : `${late} telat` },
    soon > 0 && { late: false, text: lang === "en" ? `${soon} due within 7 days` : `${soon} jatuh tempo dalam 7 hari` },
  ].filter(Boolean) as { late: boolean; text: string }[];
}

export function DueLegend({ rooms, dues, lang = "id" }: { rooms: RoomRow[]; dues?: RoomDues; lang?: Lang }) {
  const items = dueItems(rooms, dues, lang);
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-stone-600">
      {items.map((d) => (
        <li key={d.text}>
          <Link href={d.late ? "/pembayaran#late" : "/pembayaran#upcoming"} className="-mx-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 tabular hover:bg-stone-100 hover:text-stone-900">
            <DueMark late={d.late} />
            <span className="underline decoration-stone-300 underline-offset-4">{d.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function countByStatus(rooms: RoomRow[]): Record<RoomStatus, number> {
  const counts: Record<RoomStatus, number> = { terisi: 0, kosong: 0, dipesan: 0, perbaikan: 0, keluarga: 0 };
  for (const r of rooms) counts[r.status] += 1;
  return counts;
}
