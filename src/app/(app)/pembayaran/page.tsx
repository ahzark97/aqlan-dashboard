import { addMonths } from "@/lib/rent-term";
import { rentTerms } from "@/lib/house";
import { NoAccessPage, ViewOnlyNote } from "@/components/no-access";
import { EditSettingLink } from "@/components/edit-setting-link";
import { isOwner, manages, seesMoney } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import Link from "next/link";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { TabBar } from "@/components/tab-bar";
import { PageHeader } from "@/components/page-header";
import { CopyButton } from "@/components/copy-button";
import { SendFile } from "@/components/send-file";
import { dayMessage } from "@/lib/day-receipt";
import { hasSignature } from "@/lib/signature";
import { EmptyState, Panel, RoomBadge, SummaryStrip, buttonQuiet } from "@/components/ledger";
import { InvoiceRowItem } from "@/components/invoice-row";
import { ChargeFeeButton } from "./late-fee-buttons";
import { formatDate, rupiah } from "@/lib/format";
import { weekFrom } from "@/lib/dues";
import { INVOICE_COLUMNS, invoiceTitle, nextDueOf, recapText, receiptText, toInvoice, todayJakarta, waLink, type Bank, type InvoiceRow } from "@/lib/invoices";
import { listPayouts, payoutLine } from "@/lib/payout";
import { Celebrate } from "@/components/celebrate";
import { bodyOf, loadTemplates } from "@/lib/templates";

export const generateMetadata = () => titled("Tagihan", "Bills");

export default async function PaymentsPage({ searchParams }: PageProps<"/pembayaran">) {
  if (!(await seesMoney())) return <NoAccessPage title={["Tagihan", "Bills"]} />;
  const { tab } = await searchParams;
  const history = tab === "riwayat";
  const { t } = await getT();
  const [owner, strict] = await Promise.all([manages(), isOwner()]); // owner here: whoever does the daily work

  return (
    <div className="space-y-6">
      <PageHeader pic="wallet"
        title={t("Tagihan", "Bills")}
        subtitle={!owner ? t("Tagihan sewa dan deposit.", "Rent and deposit bills.") : t("Tagihan sewa dan deposit, tandai lunas, kirim pengingat, tagihan, dan kwitansi PDF.", "Rent and deposit bills: mark them paid, send reminders, PDF bills and receipts.")}
      />
      <TabBar
        label={t("Tampilan", "View")}
        tabs={[
          { href: "/pembayaran", label: t("Belum lunas", "Unpaid"), on: !history },
          { href: "/pembayaran?tab=riwayat", label: t("Riwayat & kwitansi", "History & receipts"), on: history },
        ]}
      />
      {!owner && <ViewOnlyNote />}
      {history ? <History owner={owner} strict={strict} /> : <OpenInvoices owner={owner} strict={strict} />}
    </div>
  );
}

async function OpenInvoices({ owner, strict }: { owner: boolean; strict: boolean }) {
  const supabase = await createClient();
  const { t } = await getT();
  // Make sure every rent bill due in the next 7 days exists (idempotent).
  if (owner) await supabase.rpc("generate_due_invoices", { p_horizon_days: 7 });

  const fees = strict ? LateFees() : null; // starts now, shown further down
  const [{ data, error }, { data: settings }, payouts, templates, { data: stays }, { data: rents }] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
    supabase.from("property_settings").select("property_name, bank_name, bank_account_number, bank_account_holder").maybeSingle(),
    listPayouts(supabase),
    loadTemplates(supabase),
    supabase
      .from("tenancies")
      .select("id, status, start_date, billing_start, room:rooms!inner(code), tenant:tenants!inner(full_name)")
      .in("status", ["active", "booked"]),
    supabase.from("invoices").select("tenancy_id, period_index, status").eq("kind", "rent"),
  ]);
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Tagihan gagal dimuat. Muat ulang halaman.", "Bills couldn't load. Reload the page.")}</p>;
  }
  const bank: Bank = {
    name: settings?.bank_name ?? null,
    number: settings?.bank_account_number ?? null,
    holder: settings?.bank_account_holder ?? null,
    kos: settings?.property_name ?? null,
    extra: payouts.map(payoutLine),
    templates,
  };
  const rows = (data ?? []).map(toInvoice);
  const late = rows.filter((r) => r.status_label === "Terlambat");
  const upcoming = rows.filter((r) => r.status_label !== "Terlambat");
  // A booking's first bills can be due weeks from now: listed below, not counted as this week.
  const weekEnd = weekFrom(todayJakarta());
  const week = upcoming.filter((r) => r.due_date <= weekEnd);
  const sum = (list: InvoiceRow[]) => list.reduce((s, r) => s + r.remaining, 0);

  return (
    <div className="space-y-8">
      <SummaryStrip
        figures={[
          {
            label: t("Terlambat", "Late"),
            value: rupiah(sum(late)),
            note: late.length
              ? t(`${late.length} tagihan lewat jatuh tempo`, `${late.length} bill${late.length === 1 ? "" : "s"} past due`)
              : t("Tidak ada yang terlambat", "Nothing is late"),
            tone: late.length ? "alert" : "plain",
            href: late.length ? "/pembayaran#penghuni" : undefined,
          },
          {
            // Nobody late: what's coming in is the number to look at.
            lead: late.length === 0,
            label: t("Jatuh tempo 7 hari", "Due in 7 days"),
            value: rupiah(sum(week)),
            note: t(`${week.length} tagihan`, `${week.length} bill${week.length === 1 ? "" : "s"}`),
            href: week.length ? "/pembayaran#penghuni" : undefined,
          },
        ]}
      />

      {strict && bank.number && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-stone-600">
          {t("Rekening di pesan WhatsApp:", "Account in WhatsApp messages:")}{" "}
          <span className="font-semibold tabular-nums text-stone-900">
            {[bank.name, bank.number].filter(Boolean).join(" ")}
            {bank.holder ? ` a.n. ${bank.holder}` : ""}
          </span>
          <EditSettingLink href="/pengaturan?tab=harga#s-bank" what={t("rekening", "the account")} />
        </p>
      )}
      {strict && !bank.number && (
        <p className="rounded-2xl bg-gold-50 px-4 py-3 text-sm text-stone-800 ring-1 ring-gold-200">
          {t("Nomor rekening belum diisi, jadi pesan pengingat belum mencantumkannya.", "The bank account isn't filled in, so reminders don't include it yet.")}{" "}
          <Link href="/pengaturan" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">
            {t("Isi di Pengaturan", "Fill it in Settings")}
          </Link>
        </p>
      )}

      {fees}

      <Tenants late={late} upcoming={upcoming} stays={(stays ?? []) as unknown as Stay[]} rents={rents ?? []} bank={bank} owner={owner} />
    </div>
  );
}

// Rent bills that have earned a late fee and aren't charged yet (or whose
// unpaid fee has grown). The owner charges each one by hand.
async function LateFees() {
  const supabase = await createClient();
  const { t, lang } = await getT();
  const { data } = await supabase.rpc("late_fee_status");
  const todo = ((data ?? []) as { rent_invoice_id: string; suggested: number; fee_id: string | null; fee_amount: number | null; fee_status: string | null; waived: boolean }[])
    .map((r) => ({ ...r, suggested: Number(r.suggested), fee_amount: r.fee_amount == null ? null : Number(r.fee_amount) }))
    .filter((r) => r.suggested > 0 && !r.waived && (!r.fee_id || (r.fee_status === "unpaid" && r.suggested > (r.fee_amount ?? 0))));
  if (!todo.length) return null;
  const { data: rents } = await supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("id", todo.map((r) => r.rent_invoice_id));
  const byId = new Map((rents ?? []).map((r) => [r.id as string, toInvoice(r)]));
  return (
    <Panel title={t("Denda telat", "Late fees")} id="denda">
      <ul className="divide-y divide-stone-100">
        {todo.map((r) => {
          const inv = byId.get(r.rent_invoice_id);
          if (!inv) return null;
          return (
            <li key={r.rent_invoice_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <RoomBadge code={inv.room_code} />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-stone-900">{inv.tenant_name}</p>
                  <p className="text-sm text-stone-600">
                    {invoiceTitle(inv, lang)} ·{" "}
                    {inv.status === "paid"
                      ? t("lunas terlambat", "paid late")
                      : t(`telat ${inv.days_late} hari`, `${inv.days_late} day${inv.days_late === 1 ? "" : "s"} late`)}
                  </p>
                </div>
              </div>
              <ChargeFeeButton rentInvoiceId={r.rent_invoice_id} amount={r.suggested} refresh={Boolean(r.fee_id)} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

type PaymentRow = {
  id: string;
  amount: number;
  paid_on: string;
  payer_name: string | null;
  voided_at: string | null;
  invoice: {
    id: string;
    kind: InvoiceRow["kind"];
    period_start: string | null;
    period_end: string | null;
    description: string | null;
    tenancy: { room: { code: string }; tenant: { full_name: string } };
  };
};

// A guest who rented a room by the day (0095): paid at once, no bill.
type DayRow = { id: string; amount: number; paid_on: string; guest_name: string; whatsapp: string; start_date: string; days: number; cancelled_on: string | null; kept: boolean; room: { code: string } };
const HISTORY = 200;

async function History({ owner, strict }: { owner: boolean; strict: boolean }) {
  const supabase = await createClient();
  const { t, lang } = await getT();
  const [{ data, error }, { data: bills }, { data: settings }, templates, signed, { data: daily }] = await Promise.all([
    supabase
    .from("payments")
    .select(
      "id, amount, paid_on, payer_name, voided_at, invoice:invoices!inner(id, kind, period_start, period_end, description, tenancy:tenancies!inner(room:rooms!inner(code), tenant:tenants!inner(full_name)))",
    )
    .order("paid_on", { ascending: false })
    .order("recorded_at", { ascending: false })
    .limit(HISTORY),
    // What the WhatsApp message needs about each bill.
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["paid", "partial"]).order("due_date", { ascending: false }).limit(300),
    supabase.from("property_settings").select("property_name").maybeSingle(),
    loadTemplates(supabase),
    hasSignature(supabase),
    // Nothing until 0095 is in the database.
    supabase.from("day_rents").select("id, amount, paid_on, guest_name, whatsapp, start_date, days, cancelled_on, kept, room:rooms!inner(code)").order("paid_on", { ascending: false }).order("created_at", { ascending: false }).limit(HISTORY),
  ]);
  const billOf = new Map((bills ?? []).map((b) => [b.id as string, toInvoice(b)]));
  const message = (p: PaymentRow) => {
    const inv = billOf.get(p.invoice.id);
    if (!inv) return {};
    const text = receiptText(inv, { amount: Number(p.amount), paid_on: p.paid_on }, nextDueOf(inv), bodyOf("kwitansi", templates), settings?.property_name ?? "kos");
    return { text, chat: waLink(text, inv.whatsapp) };
  };
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Riwayat gagal dimuat. Muat ulang halaman.", "History couldn't load. Reload the page.")}</p>;
  }
  const paid = (data ?? []) as unknown as PaymentRow[];
  // One row per payment, tenants and day guests together. When the list is cut
  // off, day guests stop at the same date, so no month shows half.
  const stop = paid.length === HISTORY ? paid[paid.length - 1].paid_on : "";
  const rows = [
    ...paid.map((p) => ({ id: p.id, payment: p as PaymentRow | null, guest: null as DayRow | null, void: Boolean(p.voided_at), paid_on: p.paid_on, amount: Number(p.amount), room: p.invoice.tenancy.room.code, name: p.invoice.tenancy.tenant.full_name, href: `/pembayaran/${p.invoice.id}`, title: invoiceTitle(p.invoice, lang), plain: invoiceTitle(p.invoice) })),
    ...((daily ?? []) as unknown as DayRow[]).filter((d) => d.paid_on >= stop).map((d) => ({
      id: d.id, payment: null, guest: d, void: d.cancelled_on !== null && !d.kept, paid_on: d.paid_on, amount: Number(d.amount), room: d.room.code, name: d.guest_name, href: `/kamar/${d.room.code}`,
      title: t(`Sewa harian, ${d.days} hari`, `By the day, ${d.days} day${d.days === 1 ? "" : "s"}`), plain: `Sewa harian, ${d.days} hari`,
    })),
  ].sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  if (!rows.length) {
    return (
      <Panel title={t("Riwayat", "History")}>
        <EmptyState pic="receipt" action={{ href: "/pembayaran", label: t("Lihat tagihan", "See the bills") }}>
          {t("Belum ada pembayaran yang dicatat.", "No payments recorded yet.")}
        </EmptyState>
      </Panel>
    );
  }

  // Group by calendar month of the transfer date.
  const months = new Map<string, typeof rows>();
  for (const p of rows) {
    const key = p.paid_on.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), p]);
  }
  // The WhatsApp recap stays Indonesian; the heading follows the chosen language.
  const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
  const monthShown = new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-8">
      {strict && !signed && (
        <p className="px-1 text-sm text-stone-600">
          {t("Kwitansi belum bertanda tangan.", "Receipts have no signature yet.")}{" "}
          <Link href="/akun/tanda-tangan" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Tambah tanda tangan", "Add your signature")}</Link>
        </p>
      )}
      {[...months].map(([key, list], at) => {
        const kept = list.filter((p) => !p.void);
        const total = kept.reduce((s, p) => s + p.amount, 0);
        // What the total is made of; only shown when it's more than one thing.
        const part = (of: (kind: InvoiceRow["kind"]) => boolean) => kept.filter((p) => of(p.payment?.invoice.kind ?? "rent")).reduce((s, p) => s + p.amount, 0);
        const parts = [
          [t("Sewa", "Rent"), part((k) => k === "rent")],
          [t("Deposit", "Deposit"), part((k) => k === "deposit")],
          [t("Lainnya", "Other"), part((k) => k !== "rent" && k !== "deposit")],
        ].filter(([, n]) => n) as [string, number][];
        const cut = stop !== "" && at === months.size - 1; // older payments of this month aren't in the list
        const label = monthName.format(new Date(key + "-01T00:00:00Z"));
        const recap = recapText(
          label,
          [...kept].reverse().map((p) => ({
            room: p.room,
            name: p.name,
            title: p.plain,
            amount: p.amount,
            paid_on: p.paid_on,
          })),
        );
        return (
          <section key={key} className="space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-3 px-1">
              <div>
                <h2 className="text-lg">{monthShown.format(new Date(key + "-01T00:00:00Z"))}</h2>
                <p className="text-sm text-stone-600">
                  {t(`${kept.length} pembayaran`, `${kept.length} payment${kept.length === 1 ? "" : "s"}`)}
                </p>
              </div>
              {kept.length > 0 && <CopyButton label={t("Salin rekap untuk grup", "Copy recap for the group")} text={recap} />}
            </div>
            <ul className="slab divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white">
              {list.map((p) => (
                <li key={p.id} className="sm:flex sm:items-center sm:pr-5">
                  <Link href={p.href} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                    <RoomBadge code={p.room} />
                    <span className="min-w-0 flex-1">
                      <span className={"block truncate font-semibold " + (p.void ? "text-stone-500 line-through" : "text-stone-900")}>
                        {p.name}
                      </span>
                      <span className="block truncate text-sm text-stone-600">
                        {formatDate(p.paid_on, lang)}, {p.title}
                        {p.void && t(" (dibatalkan)", " (voided)")}
                      </span>
                    </span>
                    <span className={"shrink-0 font-display font-medium tabular-nums sm:hidden " + (p.void ? "text-stone-500 line-through" : "text-stone-900")}>
                      {rupiah(p.amount)}
                    </span>
                  </Link>
                  {owner && p.payment && !p.void && (
                    <div className="px-4 pb-3 sm:p-0">
                      <SendFile href={`/pembayaran/${p.payment.invoice.id}/pdf?bayar=${p.id}`} label={t("Kwitansi PDF", "Receipt PDF")} {...message(p.payment)} className={buttonQuiet + " w-full sm:w-auto"} />
                    </div>
                  )}
                  {owner && p.guest && !p.void && (
                    <div className="px-4 pb-3 sm:p-0">
                      <SendFile href={`/pembayaran/harian/${p.id}/pdf`} label={t("Kwitansi PDF", "Receipt PDF")} {...dayMessage({ name: p.name, whatsapp: p.guest.whatsapp, room: p.room, from: p.guest.start_date, days: p.guest.days, amount: p.amount })} className={buttonQuiet + " w-full sm:w-auto"} />
                    </div>
                  )}
                  <span className={"hidden w-32 shrink-0 text-right font-display font-medium tabular-nums sm:block " + (p.void ? "text-stone-500 line-through" : "text-stone-900")}>
                    {rupiah(p.amount)}
                  </span>
                </li>
              ))}
              {kept.length > 0 && (
                <li className="flex items-center justify-between gap-4 bg-stone-50 px-4 py-3 sm:px-5">
                  <span className="min-w-0">
                    <span className="block font-semibold text-stone-900">{cut ? t("Total di daftar ini", "Total in this list") : t("Total masuk", "Total in")}</span>
                    {parts.length > 1 && <span className="block text-sm tabular-nums text-stone-600">{parts.map(([name, n]) => `${name} ${rupiah(n)}`).join(", ")}</span>}
                  </span>
                  <span className="shrink-0 font-display text-lg font-semibold tabular-nums text-emerald-800">{rupiah(total)}</span>
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

type Stay = {
  id: string;
  status: "active" | "booked";
  start_date: string;
  billing_start: string | null;
  room: { code: string };
  tenant: { full_name: string };
};

// Everyone in one list: late bills first (the only red ones), then bills not
// due yet, then the tenants with nothing to pay. A tenant with two unpaid
// bills has two rows, because each is paid on its own.
async function Tenants({ late, upcoming, stays, rents, bank, owner }: { late: InvoiceRow[]; upcoming: InvoiceRow[]; stays: Stay[]; rents: { tenancy_id: string; period_index: number | null; status: string }[]; bank: Bank; owner: boolean }) {
  const { t, lang } = await getT();
  const terms = await rentTerms();
  const booked = new Set(stays.filter((s) => s.status === "booked").map((s) => s.id));
  const owing = new Set([...late, ...upcoming].map((r) => r.tenancy_id));
  const clear = stays
    .filter((s) => !owing.has(s.id))
    .sort((a, b) => a.room.code.localeCompare(b.room.code, undefined, { numeric: true }))
    .map((s) => {
      const covered = Math.max(0, ...rents.filter((r) => r.tenancy_id === s.id && (r.status === "paid" || r.status === "void")).map((r) => r.period_index ?? 0));
      return { s, next: addMonths(s.billing_start ?? s.start_date, covered * (terms.get(s.id)?.months ?? 1)) };
    });
  const bills = [
    { id: "late", title: t("Terlambat", "Late"), rows: late },
    { id: "upcoming", title: t("Belum jatuh tempo", "Not yet due"), rows: upcoming },
  ].filter((g) => g.rows.length > 0);

  return (
    <Panel title={t("Penghuni dan tagihannya", "Tenants and their bills")} id="penghuni">
      {bills.length === 0 && (
        <>
          {stays.length > 0 && <Celebrate onceKey="all-paid" />}
          <EmptyState
            pic={stays.length > 0 ? "wallet" : "key"}
            action={stays.length > 0 ? { href: "/pembayaran?tab=riwayat", label: t("Lihat riwayat", "See history") } : { href: "/kamar", label: owner ? t("Tambah penghuni", "Add a tenant") : t("Lihat kamar", "See the rooms") }}
          >
            <span className="block font-semibold text-emerald-800">
              {stays.length > 0 ? t("Semua tagihan lunas. Mantap! 🎉", "Every bill is paid. Nice! 🎉") : t("Belum ada penghuni.", "No tenants yet.")}
            </span>
            {t("Tagihan sewa muncul di sini 7 hari sebelum jatuh tempo.", "Rent bills show up here 7 days before they're due.")}
          </EmptyState>
        </>
      )}
      {bills.map((g) => (
        <div key={g.id} id={`${g.id}-group`} className="jump-target scroll-mt-6">
          <GroupTitle id={g.id} count={g.rows.length} late={g.id === "late"}>{g.title}</GroupTitle>
          <ul aria-labelledby={g.id} className="divide-y divide-stone-100">
            {g.rows.map((r) => (
              <InvoiceRowItem key={r.id} inv={r} bank={bank} booked={booked.has(r.tenancy_id)} lang={lang} view={!owner} />
            ))}
          </ul>
        </div>
      ))}
      {clear.length > 0 && (
        <div>
          <GroupTitle id="lunas" count={clear.length}>{t("Lunas", "Paid")}</GroupTitle>
          <ul aria-labelledby="lunas" className="divide-y divide-stone-100">
            {clear.map(({ s, next }) => (
              <li key={s.id}>
                <Link href={`/kamar/${s.room.code}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                  <RoomBadge code={s.room.code} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-stone-900">{s.tenant.full_name}</span>
                    <span className="block text-sm text-stone-600">
                      {s.status === "booked" && t(`Masuk ${formatDate(s.start_date, lang)}. `, `Moves in ${formatDate(s.start_date, lang)}. `)}
                      {t(`Tagihan berikutnya ${formatDate(next, lang)}`, `Next bill ${formatDate(next, lang)}`)}
                    </span>
                  </span>
                  <Check className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function GroupTitle({ id, count, late = false, children }: { id: string; count: number; late?: boolean; children: React.ReactNode }) {
  return (
    <h3 id={id} className={"flex items-center justify-between border-y border-stone-100 px-4 py-2 text-sm font-semibold sm:px-5 " + (late ? "bg-red-50 text-red-800" : "bg-stone-50 text-stone-600")}>
      {children}
      <span className="tabular-nums">{count}</span>
    </h3>
  );
}
