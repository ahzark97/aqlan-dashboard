// How long each room stood empty, and roughly what that cost. Plain numbers
// in and out (no database), so the page, the files and the tests share it.

export type RoomStays = {
  code: string;
  added: string; // the day the room was put into Kozin, YYYY-MM-DD
  offList: boolean; // not for rent right now (family use, under repair)
  price: number; // rent for a month
  stays: { from: string; to: string | null }[]; // to: the move-out day, null while someone lives there
};

export type EmptyRoom = {
  code: string;
  days: number; // empty days in the period
  lost: number; // price ÷ 30 for each of those days
  price: number;
  since: string; // the first day Kozin knows about, inside the period
  gaps: { from: string; to: string }[]; // both days included
  now: boolean; // empty on the last day of the period
};

const DAY = 86_400_000;
const num = (iso: string) => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

// from and to: both included. Days before a room's first tenant or before it
// was added, whichever is earlier, are unknown and never counted as empty.
// A room's rent for a month: what the tenant living there pays (couples and
// special rents too). Empty: its own price, else the kos price, else what the
// last tenant paid.
export function roomPrice(living: number | null | undefined, own: number | null | undefined, kos: number | null | undefined, last: number | null | undefined): number {
  return Number(living ?? own ?? kos ?? last ?? 0);
}

export function emptyRooms(rooms: RoomStays[], from: string, to: string): EmptyRoom[] {
  const end = num(to) + 1;
  const out: EmptyRoom[] = [];
  for (const r of rooms) {
    if (r.offList) continue;
    const stays = r.stays.map((s) => [num(s.from), s.to ? num(s.to) : Infinity] as const).sort((a, b) => a[0] - b[0]);
    const start = Math.max(num(from), Math.min(num(r.added), stays[0]?.[0] ?? Infinity));
    if (start >= end) continue;
    const gaps: EmptyRoom["gaps"] = [];
    let at = start, days = 0;
    for (const [a, b] of [...stays, [end, end] as const]) {
      const stop = Math.min(a, end);
      if (stop > at) {
        gaps.push({ from: iso(at), to: iso(stop - 1) });
        days += stop - at;
      }
      at = Math.max(at, b);
      if (at >= end) break;
    }
    out.push({ code: r.code, days, lost: Math.round((r.price * days) / 30), price: r.price, since: iso(start), gaps, now: gaps.at(-1)?.to === to });
  }
  return out.sort((a, b) => b.lost - a.lost || b.days - a.days || a.code.localeCompare(b.code, undefined, { numeric: true }));
}
