import Link from "next/link";
import { ChevronRight, DoorOpen, LogOut } from "lucide-react";
import { Panel } from "@/components/ledger";
import { weekFrom } from "@/lib/dues";
import { shortDate } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";

type Stay = { id: string; status: "active" | "booked"; start_date: string; end_date: string | null; room: { code: string } | null; tenant: { full_name: string } | null };

// Who moves in or out within a week, and who should have but isn't recorded
// yet. Shows nothing in a quiet week.
export async function WeekMoves() {
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { data } = await supabase
    .from("tenancies")
    .select("id, status, start_date, end_date, room:rooms(code), tenant:tenants(full_name)")
    .in("status", ["active", "booked"]);
  const today = todayJakarta();
  const week = weekFrom(today);
  const moves = ((data ?? []) as unknown as Stay[])
    .map((s) => ({ ...s, into: s.status === "booked", date: s.status === "booked" ? s.start_date : s.end_date }))
    .filter((s): s is typeof s & { date: string } => Boolean(s.date) && s.date! <= week)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!moves.length) return null;
  return (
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
  );
}
