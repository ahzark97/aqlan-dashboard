import Link from "next/link";
import { ChevronRight, ClipboardCheck, Wind, Wrench, type LucideIcon } from "lucide-react";
import { EmptyState, Panel } from "@/components/ledger";
import { Friends } from "@/components/friends";
import { getCurrentUser } from "@/lib/auth";
import { AC_NAME, addMonths, conditionLabel, lastService, METER_NAME, SHARED_CODE, type Condition, type EventType } from "@/lib/facilities";
import { shortDate } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { named } from "@/lib/i18n-shared";
import { todayJakarta } from "@/lib/invoices";
import { planHas } from "@/lib/plan";
import { listRooms } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";
import { weekFrom } from "@/lib/dues";

// The top of the staff Dashboard: what there is to do, never money. Items to
// repair, ACs due for a service, and rooms to check (before someone moves in,
// or never checked at all). Same rules as the Fasilitas page.

const REPAIR_ROWS = 5;

type Item = {
  id: string;
  condition: Condition;
  last_checked_on: string | null;
  notes: string | null;
  type: { name: string; name_en: string | null };
  room: { code: string } | null;
};
type Ac = { purchased_on: string | null; room: { code: string } | null; events: { event_type: EventType; event_date: string }[] };
type Task = { key: string; href: string; icon: LucideIcon; tone: string; title: string; note: string };

export async function StaffTasks() {
  const [{ t, lang }, user, supabase] = await Promise.all([getT(), getCurrentUser(), createClient()]);
  if (!planHas(user.plan, "pro")) return null;
  const [{ data: rawItems, error }, { data: rawAcs }, { data: settings }, { rooms }] = await Promise.all([
    supabase.from("facility_items").select("id, condition, last_checked_on, notes, type:facility_types!inner(name, name_en), room:rooms(code)"),
    supabase
      .from("facility_items")
      .select("purchased_on, room:rooms(code), type:facility_types!inner(name), events:facility_events(event_type, event_date)")
      .eq("type.name", AC_NAME),
    supabase.from("property_settings").select("ac_service_months").maybeSingle(),
    listRooms(),
  ]);
  if (error) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
        {t("Daftar tugas tidak terbaca. Muat ulang halaman.", "The to-do list can't be read. Reload the page.")}
      </p>
    );
  }
  const items = (rawItems ?? []) as unknown as Item[];
  const today = todayJakarta();
  const place = (code: string) => (code === SHARED_CODE ? t("area bersama", "shared area") : code);
  const tasks: Task[] = [];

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
      key: `in-${r.code}`,
      href: `/fasilitas/${r.code}`,
      icon: ClipboardCheck,
      tone: "bg-gold-100 text-gold-700",
      title: t(`Cek kamar ${r.code}`, `Check room ${r.code}`),
      note: t(`Penghuni baru masuk ${shortDate(r.next_booking_start!, lang)}`, `New tenant moves in ${shortDate(r.next_booking_start!, lang)}`),
    });
  }

  // 2. Items to repair or replace; the link opens that item.
  const broken = items.filter((i) => i.condition !== "tersedia");
  for (const i of broken.slice(0, REPAIR_ROWS)) {
    const code = i.room?.code ?? SHARED_CODE;
    tasks.push({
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
    tasks.push({ key: "more", href: "/fasilitas#issues", icon: Wrench, tone: "bg-red-50 text-red-700", title: t(`${more} barang rusak lainnya`, `${more} more to repair`), note: t("Lihat semua di Fasilitas", "See them all in Facilities") });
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
    tasks.push({ key: "ac", href: "/fasilitas#ac", icon: Wind, tone: "bg-cat-water text-cat-water-ink", title: t(`Servis ${acs.length} AC`, `Service ${acs.length} AC unit${acs.length === 1 ? "" : "s"}`), note: list(acs) });
  }

  // 4. Places never checked, in one line: a new kos has all of them.
  const never = [...checkedOn].filter(([code, on]) => on === null && !arriving.some((r) => r.code === code)).map(([code]) => code).sort();
  if (never.length) {
    tasks.push({
      key: "never",
      href: never.length === 1 ? `/fasilitas/${never[0]}` : "/fasilitas#rooms",
      icon: ClipboardCheck,
      tone: "bg-emerald-100 text-emerald-800",
      title: t(`Cek barang di ${never.length} tempat`, `Check the items in ${never.length} place${never.length === 1 ? "" : "s"}`),
      note: t(`Belum pernah lengkap dicek: ${list(never)}`, `Never fully checked: ${list(never)}`),
    });
  }

  return (
    <Panel title={t("Yang perlu dikerjakan", "To do")} id="tugas">
      {tasks.length === 0 ? (
        <>
        <Friends of="tasks" />
        <EmptyState small pic="shield">{t("Semua beres. Tidak ada barang rusak, servis AC, atau kamar yang perlu dicek.", "All done. No repairs, AC services or rooms to check.")}</EmptyState>
        </>
      ) : (
        <ul className="divide-y divide-stone-100">
          {tasks.map((x) => (
            <li key={x.key}>
              <Link href={x.href} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + x.tone}>
                  <x.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-tight text-stone-900">{x.title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-stone-600">{x.note}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
