import { nextPeriod } from "@/lib/rent-term";
import { renewDays, rentTerms } from "@/lib/house";
import Link from "next/link";
import { CalendarClock, ChevronRight, DoorOpen, LogOut } from "lucide-react";
import { Panel } from "@/components/ledger";
import { weekFrom } from "@/lib/dues";
import { shortDate } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { sources } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Stay = { id: string; status: "active" | "booked"; start_date: string; billing_start: string | null; end_date: string | null; room: { code: string } | null; tenant: { full_name: string } | null };

// Who moves in or out within a week, and who should have but isn't recorded
// yet. Shows nothing in a quiet week.
export async function WeekMoves() {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { data } = await supabase
    .from((await sources()).stays)
    .select("id, status, start_date, billing_start, end_date, room:rooms(code), tenant:tenants(full_name)")
    .in("status", ["active", "booked"]);
  const today = todayJakarta();
  const week = weekFrom(today);
  const moves = ((data ?? []) as unknown as Stay[])
    .map((s) => ({ ...s, into: s.status === "booked", date: s.status === "booked" ? s.start_date : s.end_date }))
    .filter((s): s is typeof s & { date: string } => Boolean(s.date) && s.date! <= week)
    .sort((a, b) => a.date.localeCompare(b.date));
  // Kontrakan: rent periods that end soon (Pengaturan → Harga), in time to ask whether
  // the tenant stays. Not for someone whose move-out is already planned.
  const terms = await rentTerms();
  const soon = addDays(today, await renewDays());
  const ending = ((data ?? []) as unknown as Stay[])
    .filter((s) => s.status === "active" && !s.end_date && (terms.get(s.id)?.months ?? 1) > 1)
    .map((s) => ({ ...s, ends: nextPeriod(s.billing_start ?? s.start_date, terms.get(s.id)!.months, addDays(today, 1)) }))
    .filter((s) => s.ends <= soon)
    .sort((a, b) => a.ends.localeCompare(b.ends));
  return (
    <>
    {ending.length > 0 && (
      <Panel title={t("Masa sewa segera habis", "Rent periods ending soon")} id="ending">
        <ul className="divide-y divide-stone-100">
          {ending.map((s) => (
            <li key={s.id}>
              <Link href={`/kamar/${s.room?.code ?? ""}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-700"><CalendarClock className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold leading-tight text-stone-900">{s.tenant?.full_name}</span>
                  <span className="mt-0.5 block text-sm text-stone-600">{t(`Kamar ${s.room?.code}, habis ${shortDate(s.ends, lang)}. Tanyakan mau lanjut atau tidak.`, `Room ${s.room?.code}, ends ${shortDate(s.ends, lang)}. Ask whether they're staying.`)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    )}
    {moves.length > 0 && (
    <Panel title={t("Masuk dan keluar minggu ini", "Moving in and out this week")} id="moves">
      <ul className="divide-y divide-stone-100 sm:grid sm:grid-cols-2 sm:divide-y-0">
        {moves.map((m) => {
          const late = m.date < today;
          const day = m.date === today ? t("hari ini", "today") : shortDate(m.date, lang);
          return (
            <li key={m.id}>
              <Link href={`/kamar/${m.room?.code ?? ""}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + (m.into ? "bg-emerald-100 text-emerald-800" : "bg-gold-100 text-gold-700")}>
                  {m.into ? <DoorOpen className="h-5 w-5" aria-hidden="true" /> : <LogOut className="h-5 w-5" aria-hidden="true" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold leading-tight text-stone-900">{m.tenant?.full_name}</span>
                  <span className={"mt-0.5 block text-sm " + (late ? "font-medium text-red-700" : "text-stone-600")}>
                    {t(`Kamar ${m.room?.code}`, `Room ${m.room?.code}`)},{" "}
                    {m.into
                      ? late
                        ? t(`belum check-in sejak ${day}`, `not checked in since ${day}`)
                        : t(`masuk ${day}`, `moves in ${day}`)
                      : late
                        ? t(`rencana keluar ${day}, belum dicatat`, `due to leave ${day}, not recorded yet`)
                        : t(`keluar ${day}`, `moves out ${day}`)}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
    )}
    </>
  );
}

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
