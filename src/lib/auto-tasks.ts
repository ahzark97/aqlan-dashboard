import "server-only";
import { Camera, ClipboardCheck, Wind, Wrench, type LucideIcon } from "lucide-react";
import { AC_NAME, addMonths, conditionLabel, lastService, METER_NAME, SHARED_CODE, type Condition, type EventType } from "@/lib/facilities";
import { shortDate } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { named } from "@/lib/i18n-shared";
import { todayJakarta } from "@/lib/invoices";
import { listRooms } from "@/lib/rooms";
import { sources, isCleaner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { weekFrom } from "@/lib/dues";
import type { Job } from "@/lib/task-jobs";

// What there is to do that Kozin can see by itself, never money: rooms to
// check before someone moves in, items to repair, ACs due for a service, and
// places never checked. Same rules as the Fasilitas page. Shown on Tugas and
// at the top of the staff Dashboard.

const REPAIR_ROWS = 5;
const STAY = "id, status, start_date, end_date, room:rooms(code), tenant:tenants(full_name), photos:room_photos(moment)";

type Item = {
  id: string;
  condition: Condition;
  last_checked_on: string | null;
  notes: string | null;
  type: { name: string; name_en: string | null };
  room: { code: string } | null;
};
type Ac = { purchased_on: string | null; room: { code: string } | null; events: { event_type: EventType; event_date: string }[] };
export type AutoTask = { key: string; href: string; icon: LucideIcon; tone: string; title: string; note: string; job: Job };

// null: the data could not be read.
export async function autoTasks(): Promise<AutoTask[] | null> {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const today = todayJakarta();
  const cleaner = await isCleaner();
  const src = await sources();
  const day = (n: number) => new Date(Date.parse(today + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
  const [{ data: rawItems, error }, { data: rawAcs }, { data: settings }, { rooms }, { data: comingRows }, { data: goingRows }, { data: unnamed }] = await Promise.all([
    supabase.from("facility_items").select("id, condition, last_checked_on, notes, type:facility_types!inner(name, name_en), room:rooms(code)"),
    supabase
      .from("facility_items")
      .select("purchased_on, room:rooms(code), type:facility_types!inner(name), events:facility_events(event_type, event_date)")
      .eq("type.name", AC_NAME),
    supabase.from(src.kos).select("ac_service_months").maybeSingle(),
    listRooms(),
    // Who comes, and who goes, within three days either way, with the photos there are.
    supabase.from(src.stays).select(STAY).in("status", ["active", "booked"]).gte("start_date", day(-3)).lte("start_date", day(3)).limit(100),
    supabase.from(src.stays).select(STAY).in("status", ["active", "ended"]).gte("end_date", day(-3)).lte("end_date", day(3)).limit(100),
    cleaner ? supabase.rpc("cleaner_stays") : { data: null },
  ]);
  if (error) return null;
  const items = (rawItems ?? []) as unknown as Item[];
  const place = (code: string) => (code === SHARED_CODE ? t("area bersama", "shared area") : code);
  const tasks: AutoTask[] = [];

  // 1. A room someone moves into within a week, not checked in the last week.
  const checkedOn = new Map<string, string | null>();
  for (const i of items) {
    const code = i.room?.code ?? SHARED_CODE;
    const seen = checkedOn.get(code);
    checkedOn.set(code, seen === null || !i.last_checked_on ? null : !seen || i.last_checked_on < seen ? i.last_checked_on : seen);
  }
  const weekAgo = new Date(Date.parse(today + "T00:00:00Z") - 7 * 86_400_000).toISOString().slice(0, 10);
  const arriving = rooms.filter((r) => {
    if (!r.next_booking_start || r.next_booking_start > weekFrom(today) || !checkedOn.has(r.code)) return false;
    const last = checkedOn.get(r.code);
    return !last || last < weekAgo;
  });
  for (const r of arriving) {
    tasks.push({
      job: "clean",
      key: `in-${r.code}`,
      href: `/fasilitas/${r.code}`,
      icon: ClipboardCheck,
      tone: "bg-gold-100 text-gold-700",
      title: t(`Cek kamar ${r.code}`, `Check room ${r.code}`),
      note: t(`Penghuni baru masuk ${shortDate(r.next_booking_start!, lang)}`, `New tenant moves in ${shortDate(r.next_booking_start!, lang)}`),
    });
  }

  // Photos of a room before someone moves in and once they leave, for every
  // kos (owner, 29 Dec 2026).
  // A cleaner gets the same reminders with the date only.
  type Bare = { id: string; room_id: string; status: string; start_date: string; end_date: string | null };
  let coming: unknown[] | null = comingRows, going: unknown[] | null = goingRows;
  if (cleaner && unnamed) {
    const { data: done } = await supabase.from("room_photos").select("tenancy_id, moment");
    const all = (unnamed as Bare[]).map((s) => ({ ...s, room: { code: rooms.find((r) => r.id === s.room_id)?.code ?? "" }, tenant: null, photos: (done ?? []).filter((p) => p.tenancy_id === s.id) }));
    const near = (d: string | null) => d !== null && d >= day(-3) && d <= day(3);
    coming = all.filter((s) => s.status !== "ended" && near(s.start_date));
    going = all.filter((s) => s.status !== "booked" && near(s.end_date));
  }
  type Near = { id: string; status: string; start_date: string; end_date: string | null; room: { code: string }; tenant: { full_name: string } | null; photos: { moment: string }[] };
  for (const [stays, leaving] of [[coming, false], [going, true]] as const) {
    for (const s of (stays ?? []) as unknown as Near[]) {
      if (s.photos.some((p) => p.moment === (leaving ? "out" : "in"))) continue;
      tasks.push({
        job: "clean",
        key: `photo-${leaving ? "out" : "in"}-${s.id}`,
        href: s.status !== "active" || cleaner ? `/kamar/foto/${s.id}` : `/kamar/${s.room.code}#foto`,
        icon: Camera,
        tone: "bg-cat-pay text-cat-pay-ink",
        title: leaving ? t(`Foto kamar ${s.room.code} saat keluar`, `Photograph room ${s.room.code} at move-out`) : t(`Foto kamar ${s.room.code} sebelum ditempati`, `Photograph room ${s.room.code} before move-in`),
        note: [s.tenant?.full_name, shortDate(leaving ? s.end_date! : s.start_date, lang)].filter(Boolean).join(", "),
      });
    }
  }

  // 2. Items to repair or replace; the link opens that item.
  const broken = items.filter((i) => i.condition !== "tersedia");
  for (const i of broken.slice(0, REPAIR_ROWS)) {
    const code = i.room?.code ?? SHARED_CODE;
    tasks.push({
      job: "repair",
      key: i.id,
      href: `/fasilitas/${code}#${i.type.name === METER_NAME ? "meter" : i.type.name === AC_NAME ? "ac" : `item-${i.id}`}`,
      icon: Wrench,
      tone: "bg-red-50 text-red-700",
      title: `${named(i.type.name, i.type.name_en, lang)}, ${place(code)}`,
      note: [conditionLabel(i.condition, lang), i.notes].filter(Boolean).join(", "),
    });
  }
  if (broken.length > REPAIR_ROWS) {
    const more = broken.length - REPAIR_ROWS;
    tasks.push({ job: "repair", key: "more", href: "/fasilitas#issues", icon: Wrench, tone: "bg-red-50 text-red-700", title: t(`${more} barang rusak lainnya`, `${more} more to repair`), note: t("Lihat semua di Fasilitas", "See them all in Facilities") });
  }

  // "1-1, 1-2, 1-3 and 4 more"; the word joiners keep "1-4" on one line.
  const list = (codes: string[]) =>
    codes.slice(0, 4).map((c) => place(c).replace("-", "\u2060-\u2060")).join(", ") + (codes.length > 4 ? t(` dan ${codes.length - 4} lainnya`, ` and ${codes.length - 4} more`) : "");

  // 3. ACs due for a service.
  const months = settings?.ac_service_months ?? 6;
  const acs = ((rawAcs ?? []) as unknown as Ac[])
    .filter((a) => {
      const last = lastService(a.events ?? [], a.purchased_on);
      return !last || addMonths(last, months) <= today;
    })
    .map((a) => a.room?.code ?? SHARED_CODE)
    .sort();
  if (acs.length) {
    tasks.push({ job: "repair", key: "ac", href: "/fasilitas#ac", icon: Wind, tone: "bg-cat-water text-cat-water-ink", title: t(`Servis ${acs.length} AC`, `Service ${acs.length} AC unit${acs.length === 1 ? "" : "s"}`), note: list(acs) });
  }

  // 4. Places never checked, in one line: a new kos has all of them.
  const never = [...checkedOn].filter(([code, on]) => on === null && !arriving.some((r) => r.code === code)).map(([code]) => code).sort();
  if (never.length) {
    tasks.push({
      job: "clean",
      key: "never",
      href: never.length === 1 ? `/fasilitas/${never[0]}` : "/fasilitas#rooms",
      icon: ClipboardCheck,
      tone: "bg-emerald-100 text-emerald-800",
      title: t(`Cek barang di ${never.length} tempat`, `Check the items in ${never.length} place${never.length === 1 ? "" : "s"}`),
      note: t(`Belum pernah lengkap dicek: ${list(never)}`, `Never fully checked: ${list(never)}`),
    });
  }
  return tasks;
}
