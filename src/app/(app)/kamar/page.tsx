import { nextPeriod, perTerm, termText } from "@/lib/rent-term";
import { defaultTerm, isHouse, rentTerms } from "@/lib/house";
import Link from "next/link";
import { EditSettingLink } from "@/components/edit-setting-link";
import { EmptyState, Panel, RoomBadge } from "@/components/ledger";
import { formatDate } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import { BlurredAmount } from "@/components/money-blur";
import { sources, isCleaner, isOwner, manages, seesMoney } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { listRooms, rentableCount } from "@/lib/rooms";
import { Building, countByStatus, DueLegend } from "@/components/building";
import { Legend, MAP_ID } from "@/components/room-legend";
import { duesByTenancy, weekFrom } from "@/lib/dues";
import { allowedOccupants } from "@/lib/kos-profile";
import { dayStays } from "@/lib/relative-stays";
import { PageHeader } from "@/components/page-header";
import { CalendarDays } from "lucide-react";
import { ProTag } from "@/components/plan-tag";
import { getCurrentUser } from "@/lib/auth";
import { planHas } from "@/lib/plan";

export const generateMetadata = () => titled("Kamar & Penghuni", "Rooms & Tenants");

export default async function RoomsPage() {
  const supabase = await createClient();
  const [{ t, lang }, owner, runs, money, cleaner] = await Promise.all([getT(), isOwner(), manages(), seesMoney(), isCleaner()]);
  const src = await sources();
  // Unpaid bills up to a week ahead, for the marks on the map (owner only).
  const unpaid = async () => {
    if (!runs) return [];
    await supabase.rpc("generate_due_invoices", { p_horizon_days: 7 });
    const { data } = await supabase.from("invoice_overview").select("tenancy_id, due_date, days_late").in("status", ["unpaid", "partial"]);
    return data ?? [];
  };
  const [{ rooms, error }, { data: rates }, { data: stays }, bills, { data: parked }, daily] = await Promise.all([
    listRooms(),
    supabase.from(src.kos).select("rate_single, rate_putra, rate_couple, kos_types").maybeSingle(),
    supabase
      .from(src.stays)
      .select("id, start_date, billing_start, status, room:rooms!inner(code), tenant:tenants!inner(full_name)")
      .in("status", ["active", "booked"]),
    unpaid(),
    supabase.from(src.stays).select("id, tenant:tenants!inner(tenant_vehicles(kind))").eq("status", "active"),
    dayStays(supabase),
  ]);
  const vehicles: Record<string, string[]> = {};
  for (const s of (parked ?? []) as unknown as { id: string; tenant: { tenant_vehicles: { kind: string }[] } }[]) {
    const kinds = [...new Set(s.tenant.tenant_vehicles.map((v) => v.kind))];
    if (kinds.length) vehicles[s.id] = kinds;
  }

  const parkedKinds: Record<string, number> = {};
  for (const kinds of Object.values(vehicles)) for (const k of kinds) parkedKinds[k] = (parkedKinds[k] ?? 0) + 1;

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {t("Data kamar tidak terbaca. Muat ulang halaman, atau periksa apakah migrasi database sudah dijalankan.", "Room data can't be read. Reload the page, or check that the database migrations have been run.")}
      </div>
    );
  }

  const counts = countByStatus(rooms);
  const pro = planHas((await getCurrentUser()).plan, "pro");
  const firstEmpty = [...rooms].sort((a, b) => a.code.localeCompare(b.code)).find((r) => r.status === "kosong");

  // Each tenant's due day = the day of the month they moved in (or the room
  // move date), unless the owner changed it. Sorted by day, so the month reads top to bottom.
  const today = todayJakarta();
  const [house, terms, term] = await Promise.all([isHouse(), rentTerms(), defaultTerm()]);
  const dues = duesByTenancy(bills, weekFrom(today));
  const dueList = ((stays ?? []) as unknown as {
    id: string;
    start_date: string;
    billing_start: string | null;
    status: "active" | "booked";
    room: { code: string };
    tenant: { full_name: string };
  }[])
    .map((s) => {
      // A changed due date lives in billing_start.
      const months = terms.get(s.id)?.months ?? 1;
      const day = Number((s.billing_start ?? s.start_date).slice(8, 10));
      return {
        id: s.id,
        code: s.room.code,
        name: s.tenant.full_name,
        day,
        start: s.start_date,
        booked: s.status === "booked",
        next: months > 1 ? nextPeriod(s.billing_start ?? s.start_date, months, today) : nextDue(today, day),
        months,
      };
    })
    .sort((a, b) => (house ? a.next.localeCompare(b.next) : a.day - b.day) || a.code.localeCompare(b.code));

  return (
    <div className="space-y-8">
      <PageHeader pic="rooms"
        title={t("Kamar & Penghuni", "Rooms & Tenants")}
        subtitle={t(
          `${counts.terisi} dari ${rentableCount(rooms)} kamar terisi. Ketuk kamar untuk melihat detail.`,
          `${counts.terisi} of ${rentableCount(rooms)} rooms occupied. Tap a room for details.`,
        )}
      >
        {!cleaner && <Link href="/kamar/kalender" className="key key-plain inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold">
          <CalendarDays className="h-5 w-5" aria-hidden="true" />{t("Kalender", "Calendar")}{!pro && <ProTag />}
        </Link>}
      </PageHeader>

      <section aria-label={t("Denah kamar", "Room map")} className="space-y-4">
        <div id={MAP_ID} className="house-map">
          <Building street={house} rooms={house ? rooms.map((r) => ({ ...r, has_couple_bed: false })) : rooms} lang={lang} dues={dues} vehicles={vehicles} stays={daily} />
        </div>
        <DueLegend rooms={rooms} dues={dues} lang={lang} />
        <Legend counts={counts} couples={house ? 0 : rooms.filter((r) => r.has_couple_bed).length} days={Object.keys(daily).length} vehicles={parkedKinds} lang={lang} />
      </section>

      <Panel
        title={t("Jatuh tempo sewa", "Rent due days")}
        id="due"
        action={cleaner ? undefined : <Link href="/kamar/riwayat" className="key key-plain key-small inline-flex min-h-11 items-center text-sm font-semibold rounded-lg px-3">{t("Penghuni lama", "Past tenants")}</Link>}
      >
        {dueList.length === 0 ? (
          <EmptyState
            pic="key"
            action={firstEmpty ? { href: `/kamar/${firstEmpty.code}/penghuni-baru`, label: t(`Tambah penghuni di ${firstEmpty.code}`, `Add a tenant to ${firstEmpty.code}`) } : undefined}
          >
            {t("Belum ada penghuni. Tanggal sewa mereka muncul di sini.", "No tenants yet. Their rent days show up here.")}
            {owner && <Link href="/pengaturan/impor" className="mt-2 block font-semibold text-emerald-800 underline">{t("Sudah punya daftarnya di Excel? Impor saja.", "Already have the list in Excel? Import it.")}</Link>}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-stone-100">
            {dueList.map((d) => (
              <li key={d.id}>
                <Link href={`/kamar/${d.code}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                  <RoomBadge code={d.code} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-stone-900">{d.name}</span>
                    <span className="block text-sm text-stone-600">
                      {d.booked
                        ? t(`Masuk ${formatDate(d.start, lang)}`, `Moves in ${formatDate(d.start, lang)}`)
                        : t(`Berikutnya ${formatDate(d.next, lang)}`, `Next ${formatDate(d.next, lang)}`)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs text-stone-500">{d.months > 1 ? t("Tiap", "Every") : t("Tiap tanggal", "Every month on")}</span>
                    <span className="block font-display text-xl font-semibold tabular-nums text-stone-900">{d.months > 1 ? termText(d.months, t) : d.day}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {rates && (
        <section aria-label={t("Harga sewa", "Rent")} className="slab grid gap-1.5 rounded-2xl bg-white p-2 sm:grid-cols-2 sm:gap-2 sm:p-2.5">
          {/* Only the prices this kos uses, as in Pengaturan. */}
          {allowedOccupants((rates.kos_types ?? []) as string[], house).map((who) => {
            const [label, value] = {
              putri: [house ? t("Sewa", "Rent") + " " + perTerm(term, t) : t("Sewa putri per bulan", "Women's rent per month"), rates.rate_single],
              putra: [t("Sewa putra per bulan", "Men's rent per month"), rates.rate_putra ?? rates.rate_single],
              pasutri: [t("Sewa pasutri per bulan", "Couple rent per month"), rates.rate_couple],
            }[who];
            return <Price key={who} label={label} value={money ? (value == null ? "–" : rupiah(value)) : <BlurredAmount />} edit={owner} what={t("harga sewa", "rent")} />;
          })}
        </section>
      )}

      <p className="text-sm text-stone-500">
        {t(
          "Ketuk kamar kosong untuk menambah penghuni. Tagihan dan pengingat WhatsApp ada di menu Tagihan.",
          "Tap an empty room to add a tenant. Bills and WhatsApp reminders are in Bills.",
        )}
      </p>
    </div>
  );
}

function Price({ label, value, edit, what }: { label: string; value: React.ReactNode; edit?: boolean; what?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 py-1.5 pl-3 pr-1.5 sm:pl-4">
      <span className="text-sm text-stone-600">{label}</span>
      <span className="flex items-center gap-1">
        <span className="font-display text-xl font-semibold tabular text-stone-900">{value}</span>
        {edit && <EditSettingLink small href="/pengaturan?tab=harga#s-rent" what={what ?? ""} />}
      </span>
    </div>
  );
}

// Next date (today or later) that falls on the given day of the month,
// using the month's last day when it is shorter (e.g. the 31st in June).
function nextDue(today: string, day: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const pick = (year: number, month: number) => {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
  };
  const thisMonth = pick(y, m);
  if (Number(thisMonth.slice(8, 10)) >= d) return thisMonth;
  return m === 12 ? pick(y + 1, 1) : pick(y, m + 1);
}
