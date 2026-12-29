import { NoAccessPage } from "@/components/no-access";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { NeedsPlanPage } from "@/components/needs-plan";
import { PageHeader } from "@/components/page-header";
import { RoomCalendar, type CalRoom } from "@/components/room-calendar";
import { sources, isCleaner, getCurrentUser } from "@/lib/auth";
import { shortDate } from "@/lib/format";
import { isHouse } from "@/lib/house";
import { getT, titled } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import { todayJakarta } from "@/lib/invoices";
import { planHas } from "@/lib/plan";
import { addDays, filled, freeToday, openEnd, viewOf, type Stay } from "@/lib/room-calendar";
import { dayGuests } from "@/lib/day-rent";
import { listRooms } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = () => titled("Kalender kamar", "Room calendar");

const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

type Row = { room_id: string; status: "active" | "booked" | "ended"; start_date: string; end_date: string | null; tenant: { full_name: string } | null };

// ?bulan=2026-12, and ?lihat=tahun for twelve months at once.
export default async function CalendarPage({ searchParams }: PageProps<"/kamar/kalender">) {
  if (await isCleaner()) return <NoAccessPage title={["Kalender kamar", "Room calendar"]} />;
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlanPage page="calendar" />;
  const { bulan, lihat } = await searchParams;
  const supabase = await createClient();
  const [{ t, lang }, house] = await Promise.all([getT(), isHouse()]);
  const src = await sources();
  const today = todayJakarta(), thisMonth = today.slice(0, 7);
  // Houses are let by the year, so that is what they start with.
  const year = lihat === "tahun" || (house && lihat !== "bulan");
  const asked = typeof bulan === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(bulan) ? bulan : thisMonth;
  const oldest = shift(thisMonth, -36), furthest = shift(thisMonth, 12);
  const month = asked < oldest ? oldest : asked > furthest ? furthest : asked;
  const view = viewOf(month, year);

  const [{ rooms, error }, { data: rows, error: failed }, { data: days }, guests] = await Promise.all([
    listRooms(),
    supabase.from(src.stays).select("room_id, status, start_date, end_date, tenant:tenants(full_name)").in("status", ["active", "booked", "ended"])
      .lt("start_date", view.until).or(`status.neq.ended,end_date.gte.${view.from}`).order("start_date").limit(1000),
    // Relatives renting a room by the day; empty until 0077 is in the database.
    supabase.from("guest_stays").select("room_id, start_date, nights").not("room_id", "is", null).is("cancelled_on", null)
      .lt("start_date", view.until).gte("start_date", addDays(view.from, -31)),
    dayGuests(supabase, view.from),
  ]);

  const staysOf = new Map<string, Stay[]>();
  const put = (id: string, s: Omit<Stay, "room">) => staysOf.set(id, [...(staysOf.get(id) ?? []), { room: id, ...s }]);
  for (const r of (rows ?? []) as unknown as Row[]) {
    put(r.room_id, {
      kind: r.status === "booked" ? "booked" : "lived",
      name: r.tenant?.full_name ?? "",
      from: r.start_date,
      until: r.status === "ended" ? (r.end_date ?? r.start_date) : openEnd(r.end_date, today),
    });
  }
  for (const d of (days ?? []) as { room_id: string; start_date: string; nights: number }[])
    put(d.room_id, { kind: "day", name: t("Harian", "By the day"), from: d.start_date, until: addDays(d.start_date, d.nights) });
  for (const g of guests) if (g.start_date < view.until) put(g.room_id, { kind: "day", name: g.guest_name, from: g.start_date, until: addDays(g.start_date, g.days) });
  // Closed rooms: since when isn't kept, so from the last stay on show (or the
  // start of the view). An earlier month says nothing about it.
  const shut = (id: string) => (view.until <= today ? today : (staysOf.get(id) ?? []).reduce((d, s) => (s.until && s.until > d ? s.until : d), view.from < today ? view.from : today));
  for (const r of rooms) if (r.blocked_reason) put(r.id, { kind: "closed", name: r.blocked_reason === "maintenance" ? t("Perbaikan", "Repairs") : t("Keluarga", "Family"), from: shut(r.id), until: null });

  const list: CalRoom[] = [...rooms].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })).map((r) => ({ code: r.code, stays: staysOf.get(r.id) ?? [], href: `/kamar/${r.code}` }));
  const sum = filled(list, view, today);
  const freeNow = list.filter((r) => freeToday(r.stays, today)).length;

  const long = new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" });
  const short = new Intl.DateTimeFormat(locale(lang), { month: "narrow", timeZone: "UTC" });
  const label = year ? `${long.format(new Date(view.from))} – ${long.format(new Date(addDays(view.until, -1)))}` : long.format(new Date(view.from));
  const link = (m: string, y = year) => `/kamar/kalender?bulan=${m}${y ? "&lihat=tahun" : house ? "&lihat=bulan" : ""}`;
  const arrow = "key key-plain key-small grid h-11 w-11 shrink-0 place-items-center rounded-xl";
  const back = shift(month, year ? -12 : -1), ahead = shift(month, year ? 12 : 1);

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/kamar">{t("Kamar & Penghuni", "Rooms & Tenants")}</BackLink>
        <div className="mt-2">
          <PageHeader pic="calendar" title={t("Kalender kamar", "Room calendar")}
            subtitle={t("Siapa di kamar mana, dan kapan kosong. Ketuk kamar untuk membukanya.", "Who is in which room, and when it's empty. Tap a room to open it.")} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("Pilih bulan", "Choose month")} className="flex min-w-0 items-center gap-2 max-sm:w-full max-sm:justify-between">
          {back >= oldest ? <Link href={link(back)} aria-label={t("Sebelumnya", "Earlier")} className={arrow}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></Link> : <span className="w-11" />}
          <h2 className="min-w-0 text-center text-base sm:min-w-44 sm:text-lg">{label}</h2>
          {ahead <= furthest ? <Link href={link(ahead)} aria-label={t("Berikutnya", "Later")} className={arrow}><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link> : <span className="w-11" />}
        </nav>
        <div className="flex gap-2 max-sm:w-full">
          <div role="group" aria-label={t("Tampilan", "View")} className="grid flex-1 grid-cols-2 gap-1 rounded-2xl bg-seg p-1 sm:w-52">
            {([[false, t("Bulan", "Month")], [true, t("Tahun", "Year")]] as const).map(([y, name]) => (
              <Link key={name} href={link(month, y)} aria-current={year === y ? "true" : undefined} className={"grid min-h-11 place-items-center rounded-xl px-3 text-sm font-semibold " + (year === y ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")}>{name}</Link>
            ))}
          </div>
          {month !== thisMonth && <Link href={link(thisMonth)} className="key key-plain key-small inline-flex min-h-11 items-center self-center rounded-xl px-4 text-sm font-semibold">{t("Hari ini", "Today")}</Link>}
        </div>
      </div>

      {error || failed ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{t("Data tidak terbaca. Muat ulang halaman.", "The data can't be read. Reload the page.")}</p>
      ) : (
        <>
          {sum && (
            <div className="slab flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-white px-4 py-3 sm:px-5">
              <p className="font-display text-2xl font-semibold tabular-nums">{sum.share}% <span className="font-sans text-sm font-normal text-stone-600">{t("terisi", "filled")}</span></p>
              <span aria-hidden="true" className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-full bg-stone-100"><span className="block h-full rounded-full bg-brand" style={{ width: `${sum.share}%` }} /></span>
              <p className="text-sm text-stone-600">
                {sum.empty === 0 ? t("Penuh terus. Mantap! 🎉", "Full all along. Nice! 🎉") : freeNow > 0 ? t(`${freeNow} kamar kosong hari ini`, `${freeNow} rooms empty today`) : t("Hari ini penuh 🎉", "Full today 🎉")}
              </p>
            </div>
          )}
          <RoomCalendar rooms={list} view={view} today={today}
            words={{
              free: t("Kosong", "Empty"),
              until: (d) => t(`sampai ${shortDate(d, lang)}`, `until ${shortDate(d, lang)}`),
              from: (d) => t(`dari ${shortDate(d, lang)}`, `from ${shortDate(d, lang)}`),
              kind: { lived: t("Terisi", "Lived in"), booked: t("Dipesan", "Booked"), day: t("Harian", "By the day"), closed: t("Ditutup", "Closed") },
              tick: (x) => (x.length > 2 ? short.format(new Date(x)) : x),
            }} />
          <CalendarLegend t={t} />
        </>
      )}
    </div>
  );
}

function CalendarLegend({ t }: { t: (id: string, en: string) => string }) {
  const kinds = [["bg-brand", t("Terisi", "Lived in")], ["bg-gold-100 ring-1 ring-gold-300", t("Dipesan", "Booked")], ["bg-cat-pay ring-1 ring-cat-pay-ink/30", t("Harian", "By the day")], ["bg-stone-200", t("Perbaikan atau keluarga", "Repairs or family")], ["bg-stone-50 ring-1 ring-stone-300", t("Kosong", "Empty")]];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-xs text-stone-600 sm:text-sm">
      {kinds.map(([look, name]) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden="true" className={"h-3 w-5 rounded " + look} />{name}</li>)}
    </ul>
  );
}
