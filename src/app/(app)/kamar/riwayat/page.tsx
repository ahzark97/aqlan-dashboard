import { NoAccessPage } from "@/components/no-access";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { EmptyState, RoomBadge, buttonQuiet } from "@/components/ledger";
import { SendFile } from "@/components/send-file";
import { ImportLink } from "@/components/import-link";
import { PageHeader } from "@/components/page-header";
import { sources, isCleaner, seesMoney } from "@/lib/auth";
import { formatDate, rupiah } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import type { T } from "@/lib/i18n-shared";
import { formatWhatsapp } from "@/lib/phone";
import { howPaid, pastStays, type BillRow, type HowPaid, type PaidRow, type PastStay, type StayRow } from "@/lib/past-tenants";
import { methodName } from "@/lib/pay-methods";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = () => titled("Penghuni lama", "Past tenants");

const PER_PAGE = 15; // keeps one page's bills well under the database's 1,000-row limit

// Who stayed, when, and how they paid. Staff without money access see who and
// when only (the database keeps the bills from them).
export default async function PastTenantsPage({ searchParams }: PageProps<"/kamar/riwayat">) {
  if (await isCleaner()) return <NoAccessPage title={["Penghuni lama", "Past tenants"]} />;
  const [{ q: rawQ, hal }, { t, lang }, money, supabase] = await Promise.all([searchParams, getT(), seesMoney(), createClient()]);
  const q = String(rawQ ?? "").trim().slice(0, 60);
  const src = await sources();
  const { data, error } = await supabase
    .from(src.stays)
    .select("id, previous_tenancy_id, status, start_date, end_date, deposit_amount, deposit_returned_amount, deposit_deduction_note, room:rooms(code), tenant:tenants(id, full_name, whatsapp)")
    .order("start_date", { ascending: false })
    .limit(1000);
  const all = pastStays((data ?? []) as unknown as StayRow[]);
  const found = q ? all.filter((s) => `${s.name} ${s.rooms.join(" ")}`.toLowerCase().includes(q.toLowerCase())) : all;
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(hal) || 1));
  const shown = found.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const ids = shown.flatMap((s) => s.ids);
  // Everything at once: each extra wait is a trip to the database and back.
  const none = Promise.resolve({ data: [] as never[] });
  const [{ data: bills }, { data: payments }, { data: signed }, { data: pictures }] = await Promise.all([
    money && ids.length ? supabase.from("invoice_overview").select("id, tenancy_id, kind, due_date, status, remaining").in("tenancy_id", ids) : none,
    money && ids.length ? supabase.from("payments").select("invoice_id, amount, paid_on, method, method_label, reference, invoice:invoices!inner(tenancy_id)").in("invoice.tenancy_id", ids).is("voided_at", null) : none,
    // Owners only (RLS); empty until 0066 is in the database.
    ids.length ? supabase.from("contracts").select("id, tenancy_id").in("tenancy_id", ids).not("signed_at", "is", null) : none,
    ids.length ? supabase.from("room_photos").select("tenancy_id").in("tenancy_id", ids) : none,
  ]);
  const paidOf = (s: PastStay) => {
    const mine = ((bills ?? []) as BillRow[]).filter((b) => s.ids.includes(b.tenancy_id));
    const set = new Set(mine.map((b) => b.id));
    return howPaid(mine, ((payments ?? []) as unknown as PaidRow[]).filter((p) => set.has(p.invoice_id)));
  };
  const link = (n: number) => `/kamar/riwayat?${new URLSearchParams({ ...(q ? { q } : {}), hal: String(n) })}`;

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/kamar">{t("Kamar & Penghuni", "Rooms & Tenants")}</BackLink>
        <div className="mt-2">
          <PageHeader pic="person" title={t("Penghuni lama", "Past tenants")}
            subtitle={money ? t("Siapa yang pernah tinggal, kapan, dan bagaimana mereka membayar.", "Who stayed, when, and how they paid.") : t("Siapa yang pernah tinggal dan kapan.", "Who stayed and when.")}>
            <div className="flex flex-wrap items-center gap-2.5 max-sm:w-full">
            {all.length > 5 && (
              <form action="/kamar/riwayat" className="flex w-full items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-brand sm:w-72">
                <Search className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
                <input type="search" name="q" defaultValue={q} aria-label={t("Cari nama atau kamar", "Search a name or room")} placeholder={t("Cari nama atau kamar", "Search a name or room")} className="min-h-11 w-full bg-transparent text-sm outline-none" />
              </form>
            )}
            <ImportLink kind="past" />
            </div>
          </PageHeader>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{t("Data tidak terbaca. Muat ulang halaman.", "The data can't be read. Reload the page.")}</p>
      ) : (
        <div className="slab overflow-hidden rounded-2xl bg-white">
          {shown.length === 0 ? (
            <EmptyState pic="key" action={q ? { href: "/kamar/riwayat", label: t("Lihat semua", "Show all") } : undefined}>
              {q ? t(`Tidak ada penghuni lama untuk "${q}".`, `No past tenant matches "${q}".`) : t("Belum ada. Penghuni yang dicatat keluar otomatis muncul di sini.", "None yet. Tenants whose move-out is recorded show up here by themselves.")}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-stone-100">
              {shown.map((s) => <Past key={s.id} s={s} paid={money ? paidOf(s) : null} contracts={(signed ?? []).filter((c) => s.ids.includes(c.tenancy_id)).map((c) => c.id as string)} photos={s.ids.filter((id) => (pictures ?? []).some((p) => p.tenancy_id === id))} t={t} lang={lang} />)}
            </ul>
          )}
        </div>
      )}

      {pages > 1 && (
        <nav aria-label={t("Halaman", "Pages")} className="flex items-center justify-between gap-3">
          {page > 1 ? <Link href={link(page - 1)} className={buttonQuiet}>{t("Lebih baru", "Newer")}</Link> : <span />}
          <span className="text-sm tabular-nums text-stone-600">{page} / {pages}</span>
          {page < pages ? <Link href={link(page + 1)} className={buttonQuiet}>{t("Lebih lama", "Older")}</Link> : <span />}
        </nav>
      )}
    </div>
  );
}

function Past({ s, paid, contracts, photos, t, lang }: { s: PastStay; paid: HowPaid | null; contracts: string[]; photos: string[]; t: T; lang: "id" | "en" }) {
  const counted = paid ? paid.onTime + paid.late : 0;
  // One line that answers "would I take them again?".
  const verdict = !paid ? null
    : paid.unpaid > 0 ? { text: t(`Belum lunas ${rupiah(paid.unpaid)}`, `${rupiah(paid.unpaid)} not paid`), tone: "text-red-700" }
    : !counted ? null
    : paid.late === 0 ? { text: t("Selalu tepat waktu", "Always on time"), tone: "text-emerald-700" }
    : { text: t(`Telat ${paid.late} dari ${counted} bulan`, `Late ${paid.late} of ${counted} months`), tone: "text-gold-700" };
  return (
    <li>
      <details className="group/past">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5">
          <RoomBadge code={s.rooms.at(-1)!} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-stone-900">{s.name}</span>
            <span className="block text-sm text-stone-600">{formatDate(s.from, lang)} – {formatDate(s.to, lang)}</span>
            {verdict && <span className={"block text-sm font-medium sm:hidden " + verdict.tone}>{verdict.text}</span>}
          </span>
          {verdict && <span className={"hidden shrink-0 text-sm font-medium sm:block " + verdict.tone}>{verdict.text}</span>}
          <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-stone-400 transition-transform group-open/past:rotate-180" />
        </summary>
        <div className="border-t border-stone-100 px-4 py-4 sm:px-5">
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Row label={t("Lama tinggal", "Length of stay")} value={length(s.from, s.to, t)} />
            <Row label={t("Kamar", "Room")} value={s.rooms.join(" → ")} />
            {paid && <Row label={t("Total dibayar (tanpa deposit)", "Total paid (without the deposit)")} value={rupiah(paid.total)} />}
            {paid && paid.methods.length > 0 && <Row label={t("Cara bayar", "Paid by")} value={paid.methods.map((m) => `${methodName(m.method, m.label, t)} ${m.times}×`).join(", ")} />}
            {paid && counted > 0 && (
              <Row label={t("Sewa bulanan", "Monthly rent")}
                value={t(`${paid.onTime} tepat waktu, ${paid.late} telat`, `${paid.onTime} on time, ${paid.late} late`) + (paid.worst > 0 ? t(` (paling lama ${paid.worst} hari)`, ` (${paid.worst} days at most)`) : "")} />
            )}
            {paid && s.deposit && s.deposit.paid > 0 && (
              <Row label="Deposit"
                value={t(`Dikembalikan ${rupiah(s.deposit.returned)} dari ${rupiah(s.deposit.paid)}`, `${rupiah(s.deposit.returned)} of ${rupiah(s.deposit.paid)} returned`) + (s.deposit.note ? `. ${s.deposit.note}` : "")} />
            )}
          </dl>
          {paid?.before && <p className="mt-3 text-xs text-stone-600">{t("Sebagian sewa dibayar sebelum aplikasi dipakai: masuk total, tidak dihitung tepat waktu atau telat.", "Some rent was paid before the app was used: it is in the total, but not counted as on time or late.")}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noopener noreferrer" className={buttonQuiet}>WhatsApp {formatWhatsapp(s.whatsapp)}</a>
            {contracts.map((id) => <SendFile key={id} href={`/kamar/${s.rooms.at(-1)}/kontrak/${id}`} label={t("Kontrak PDF", "Contract PDF")} className={buttonQuiet} />)}
            {photos.map((id) => <Link key={id} href={`/kamar/foto/${id}`} className={buttonQuiet}>{t("Foto sebelum dan sesudah", "Before and after photos")}</Link>)}
          </div>
        </div>
      </details>
    </li>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-right font-medium text-stone-900 sm:mt-0.5 sm:text-left">{value}</dd>
    </div>
  );
}

function length(from: string, to: string, t: T): string {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  const [a, b] = [new Date(from), new Date(to)];
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
  if (months < 1) return t(`${days} hari`, `${days} day${days === 1 ? "" : "s"}`);
  if (months < 12) return t(`${months} bulan`, `${months} month${months === 1 ? "" : "s"}`);
  const y = Math.floor(months / 12), m = months % 12;
  return t(`${y} tahun`, `${y} year${y === 1 ? "" : "s"}`) + (m ? t(` ${m} bulan`, ` ${m} month${m === 1 ? "" : "s"}`) : "");
}
