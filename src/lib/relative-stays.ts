import "server-only";
import { sources } from "@/lib/auth";
import type { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/invoices";
import { dayGuests } from "@/lib/day-rent";
import type { DayStays } from "@/components/building";

// A tenant's friend or relative renting another room by the day (0077).
type Db = Awaited<ReturnType<typeof createClient>>;
export type DayRates = { one: number | null; two: number | null };
export type Stay = { id: string; start_date: string; nights: number; rate: number; note: string | null; room: string | null; people: number | null; paid: boolean | null };

const day = (iso: string, add: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
};

// Null until 0077 is in the database: the choice isn't shown then.
export async function loadDayRates(supabase: Db, kos = "property_settings"): Promise<DayRates | null> {
  const { data } = await supabase.from(kos).select("relative_day_rate_one, relative_day_rate_two").maybeSingle();
  if (!data) return null;
  const n = (v: unknown) => (v == null ? null : Number(v));
  return { one: n(data.relative_day_rate_one), two: n(data.relative_day_rate_two) };
}

// The latest guests of one tenant, in their own room or in another. paid: null
// for staff, who don't see bills.
export async function loadStays(supabase: Db, tenancyId: string): Promise<Stay[]> {
  const latest = (columns: string) => supabase.from("guest_stays").select(columns).eq("tenancy_id", tenancyId).order("start_date", { ascending: false }).limit(6);
  const { data, error } = await latest("id, start_date, nights, rate, note, people, room:rooms(code), bill:invoices(status)").is("cancelled_on", null);
  type Row = Omit<Stay, "room" | "paid"> & { room?: { code: string } | null; bill?: { status: string } | null };
  const rows = (error ? (await latest("id, start_date, nights, rate, note")).data : data) as unknown as Row[] | null;
  return (rows ?? []).map((r) => ({ ...r, rate: Number(r.rate), people: r.people ?? null, room: r.room?.code ?? null, paid: r.bill ? r.bill.status !== "unpaid" : null }));
}

// Who is using this room by the day, now or next. Its status stays "Kosong":
// the database keeps new tenants out for those days.
export async function relativeIn(supabase: Db, roomId: string): Promise<{ from: string; until: string; people: number; tenant: string; code: string } | null> {
  const today = todayJakarta();
  const { data } = await supabase
    .from("guest_stays")
    .select(`start_date, nights, people, tenancy:${(await sources()).stays}(tenant:tenants(full_name), room:rooms(code))`)
    .eq("room_id", roomId)
    .is("cancelled_on", null)
    .gte("start_date", day(today, -31))
    .order("start_date");
  type Row = { start_date: string; nights: number; people: number; tenancy: { tenant: { full_name: string }; room: { code: string } } };
  const hit = ((data ?? []) as unknown as Row[]).find((s) => day(s.start_date, s.nights) > today);
  return hit ? { from: hit.start_date, until: day(hit.start_date, hit.nights), people: hit.people, tenant: hit.tenancy.tenant.full_name, code: hit.tenancy.room.code } : null;
}

// For the map: rooms a relative or a day guest (0095) is using, or will soon. The first
// stay of each room, by room id. Empty until 0077 is in the database.
export async function dayStays(supabase: Db): Promise<DayStays> {
  const today = todayJakarta();
  const [{ data }, guests] = await Promise.all([
    supabase.from("guest_stays").select("room_id, start_date, nights").not("room_id", "is", null).is("cancelled_on", null).gte("start_date", day(today, -31)).order("start_date"),
    dayGuests(supabase, today),
  ]);
  const out: DayStays = {};
  const all = [...((data ?? []) as { room_id: string; start_date: string; nights: number }[]), ...guests.map((g) => ({ room_id: g.room_id, start_date: g.start_date, nights: g.days }))].sort((a, b) => a.start_date.localeCompare(b.start_date));
  for (const s of all) {
    const until = day(s.start_date, s.nights);
    if (until > today) out[s.room_id] ??= { from: s.start_date, until, days: s.nights, now: s.start_date <= today };
  }
  return out;
}
