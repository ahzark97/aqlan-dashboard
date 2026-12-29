// Which room is lived in, booked or empty on which day. Plain rules only,
// tested in tests/room-calendar.test.mjs. Dates are "2026-12-29"; until is the
// day someone leaves, so the next one may start on that same day.
export type Stay = {
  room: string; // room code
  kind: "lived" | "booked" | "day" | "closed"; // closed: repairs or family
  name: string;
  from: string;
  until: string | null; // null: no end known
};
export type Bar = { kind: Stay["kind"]; name: string; left: number; width: number; from: string; until: string | null; starts: boolean; ends: boolean };

const DAY = 86_400_000;
const num = (iso: string) => Date.parse(iso + "T00:00:00Z") / DAY;
export const addDays = (iso: string, n: number) => new Date((num(iso) + n) * DAY).toISOString().slice(0, 10);

// What is on show: one month, or twelve from there.
export type View = { from: string; until: string; days: number; ticks: { label: string; at: number }[] };
export function viewOf(month: string, year: boolean): View {
  const [y, m] = month.split("-").map(Number);
  const first = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
  const from = first(0), until = first(year ? 12 : 1), days = num(until) - num(from);
  const ticks = year
    ? Array.from({ length: 12 }, (_, i) => ({ label: first(i), at: ((num(first(i)) - num(from)) / days) * 100 }))
    : Array.from({ length: days }, (_, i) => ({ label: String(i + 1), at: (i / days) * 100 }));
  return { from, until, days, ticks };
}

// Someone still living there hasn't left, whatever day was planned.
export const openEnd = (planned: string | null, today: string) => (planned && planned > today ? planned : null);

export function barsOf(stays: Stay[], view: View): Bar[] {
  const a = num(view.from), b = num(view.until);
  return stays
    .map((s) => {
      const start = num(s.from), end = s.until ? Math.max(num(s.until), start + 1) : Infinity;
      const left = Math.max(start, a), right = Math.min(end, b);
      return { s, left, right, starts: start >= a, ends: end <= b };
    })
    .filter((x) => x.right > x.left)
    .sort((x, y) => x.left - y.left)
    .map(({ s, left, right, starts, ends }) => ({
      kind: s.kind, name: s.name, from: s.from, until: s.until, starts, ends,
      left: ((left - a) / (b - a)) * 100, width: ((right - left) / (b - a)) * 100,
    }));
}

// Days with someone in the room, out of all the days on show that have already
// come (or all of them, for a month still ahead). Closed rooms don't count.
export function filled(rooms: { code: string; stays: Stay[] }[], view: View, today: string): { share: number; empty: number } | null {
  const a = num(view.from), now = num(today) + 1;
  const b = now > a ? Math.min(num(view.until), now) : num(view.until);
  let all = 0, used = 0;
  for (const r of rooms) {
    if (r.stays.some((s) => s.kind === "closed")) continue;
    for (let d = a; d < b; d++) {
      all++;
      if (r.stays.some((s) => num(s.from) <= d && (!s.until || d < Math.max(num(s.until), num(s.from) + 1)))) used++;
    }
  }
  return all ? { share: Math.round((used / all) * 100), empty: all - used } : null;
}

export const freeToday = (stays: Stay[], today: string) => !stays.some((s) => s.from <= today && (!s.until || s.until > today));
