import { NoAccessPage } from "@/components/no-access";
import { EditSettingLink } from "@/components/edit-setting-link";
import { isOwner } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { CopyButton } from "@/components/copy-button";
import { EmptyRow, Panel, RoomBadge, SummaryStrip } from "@/components/ledger";
import { GatewayReviews } from "@/components/gateway-reviews";
import { InvoiceRowItem } from "@/components/invoice-row";
import { withPayUrl } from "@/lib/gateway";
import { ChargeFeeButton } from "./late-fee-buttons";
import { formatDate, rupiah } from "@/lib/format";
import { INVOICE_COLUMNS, invoiceTitle, recapText, toInvoice, todayJakarta, type Bank, type InvoiceRow } from "@/lib/invoices";
import { listPayouts, payoutLine } from "@/lib/payout";
import { Celebrate } from "@/components/celebrate";
import { loadTemplates } from "@/lib/templates";

export const generateMetadata = () => titled("Pembayaran", "Payments");

export default async function PaymentsPage({ searchParams }: PageProps<"/pembayaran">) {
  if (!(await isOwner())) return <NoAccessPage title={["Pembayaran", "Payments"]} />;
  const { tab } = await searchParams;
  const history = tab === "riwayat";
  const { t } = await getT();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Pembayaran", "Payments")}
        subtitle={t("Tagihan sewa dan deposit, tandai lunas, dan kirim pengingat WhatsApp.", "Rent and deposit bills: mark them paid and send WhatsApp reminders.")}
      />
      <nav aria-label={t("Tampilan", "View")} className="inline-flex rounded-xl bg-stone-100 p-1 ring-1 ring-stone-200">
        <Tab href="/pembayaran" active={!history}>
          {t("Tagihan", "Bills")}
        </Tab>
        <Tab href="/pembayaran?tab=riwayat" active={history}>
          {t("Riwayat", "History")}
        </Tab>
      </nav>
      {history ? <History /> : <OpenInvoices />}
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "inline-flex min-h-11 items-center rounded-lg px-6 text-sm font-semibold " +
        (active ? "bg-white text-emerald-800 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:text-stone-900")
      }
    >
      {children}
    </Link>
  );
}

async function OpenInvoices() {
  const supabase = await createClient();
  const { t, lang } = await getT();
  // Make sure every rent bill due in the next 7 days exists (idempotent).
  await supabase.rpc("generate_due_invoices", { p_horizon_days: 7 });

  const [{ data, error }, { data: settings }, payouts, templates] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).in("status", ["unpaid", "partial"]).order("due_date"),
    supabase.from("property_settings").select("property_name, bank_name, bank_account_number, bank_account_holder").maybeSingle(),
    listPayouts(supabase),
    loadTemplates(supabase),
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
  const rows = (data ?? []).map((r) => withPayUrl(toInvoice(r)));
  const late = rows.filter((r) => r.status_label === "Terlambat");
  const upcoming = rows.filter((r) => r.status_label !== "Terlambat");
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
          },
          {
            label: t("Jatuh tempo 7 hari", "Due in 7 days"),
            value: rupiah(sum(upcoming)),
            note: t(`${upcoming.length} tagihan`, `${upcoming.length} bill${upcoming.length === 1 ? "" : "s"}`),
          },
        ]}
      />

      {bank.number && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-stone-600">
          {t("Rekening di pesan WhatsApp:", "Account in WhatsApp messages:")}{" "}
          <span className="font-semibold tabular-nums text-stone-900">
            {[bank.name, bank.number].filter(Boolean).join(" ")}
            {bank.holder ? ` a.n. ${bank.holder}` : ""}
          </span>
          <EditSettingLink href="/pengaturan?tab=harga#s-bank" what={t("rekening", "the account")} />
        </p>
      )}
      {!bank.number && (
        <p className="rounded-2xl bg-gold-50 px-4 py-3 text-sm text-stone-800 ring-1 ring-gold-200">
          {t("Nomor rekening belum diisi, jadi pesan pengingat belum mencantumkannya.", "The bank account isn't filled in, so reminders don't include it yet.")}{" "}
          <Link href="/pengaturan" className="font-semibold text-emerald-800 underline">
            {t("Isi di Pengaturan", "Fill it in Settings")}
          </Link>
        </p>
      )}

      <GatewayReviews />

      <TenantStatuses openRows={rows} />

      <LateFees />

      {rows.length === 0 ? (
        <Panel title={t("Tagihan", "Bills")}>
          <Celebrate onceKey="all-paid" />
          <EmptyRow>
            <span className="block font-semibold text-emerald-800">{t("Semua tagihan lunas. Mantap! 🎉", "Every bill is paid. Nice! 🎉")}</span>
            {t(
              "Tagihan sewa berikutnya muncul di sini 7 hari sebelum jatuh tempo.",
              "The next rent bill shows up here 7 days before it's due.",
            )}
          </EmptyRow>
        </Panel>
      ) : (
        <>
          {late.length > 0 && (
            <Panel title={t("Terlambat", "Late")} id="late">
              <ul className="divide-y divide-stone-100">
                {late.map((r) => (
                  <InvoiceRowItem key={r.id} inv={r} bank={bank} lang={lang} />
                ))}
              </ul>
            </Panel>
          )}
          {upcoming.length > 0 && (
            <Panel title={t("Belum jatuh tempo", "Not yet due")} id="upcoming">
              <ul className="divide-y divide-stone-100">
                {upcoming.map((r) => (
                  <InvoiceRowItem key={r.id} inv={r} bank={bank} lang={lang} />
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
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

async function History() {
  const supabase = await createClient();
  const { t, lang } = await getT();
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, amount, paid_on, payer_name, voided_at, invoice:invoices!inner(id, kind, period_start, period_end, description, tenancy:tenancies!inner(room:rooms!inner(code), tenant:tenants!inner(full_name)))",
    )
    .order("paid_on", { ascending: false })
    .order("recorded_at", { ascending: false })
    .limit(200);
  if (error) {
    return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t("Riwayat gagal dimuat. Muat ulang halaman.", "History couldn't load. Reload the page.")}</p>;
  }
  const rows = (data ?? []) as unknown as PaymentRow[];
  if (!rows.length) {
    return (
      <Panel title={t("Riwayat", "History")}>
        <EmptyRow>{t("Belum ada pembayaran yang dicatat.", "No payments recorded yet.")}</EmptyRow>
      </Panel>
    );
  }

  // Group by calendar month of the transfer date.
  const months = new Map<string, PaymentRow[]>();
  for (const p of rows) {
    const key = p.paid_on.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), p]);
  }
  // The WhatsApp recap stays Indonesian; the heading follows the chosen language.
  const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
  const monthShown = new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-8">
      {[...months].map(([key, list]) => {
        const kept = list.filter((p) => !p.voided_at);
        const total = kept.reduce((s, p) => s + Number(p.amount), 0);
        const label = monthName.format(new Date(key + "-01T00:00:00Z"));
        const recap = recapText(
          label,
          [...kept].reverse().map((p) => ({
            room: p.invoice.tenancy.room.code,
            name: p.invoice.tenancy.tenant.full_name,
            title: invoiceTitle(p.invoice),
            amount: Number(p.amount),
            paid_on: p.paid_on,
          })),
        );
        return (
          <section key={key} className="space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-3 px-1">
              <div>
                <h2 className="text-lg">{monthShown.format(new Date(key + "-01T00:00:00Z"))}</h2>
                <p className="text-sm text-stone-600">
                  {t("Masuk", "In")}{" "}
                  <span className="font-display font-medium tabular-nums text-emerald-800">{rupiah(total)}</span>,{" "}
                  {t(`${kept.length} pembayaran`, `${kept.length} payment${kept.length === 1 ? "" : "s"}`)}
                </p>
              </div>
              {kept.length > 0 && <CopyButton label={t("Salin rekap untuk grup", "Copy recap for the group")} text={recap} />}
            </div>
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
              {list.map((p) => (
                <li key={p.id}>
                  <Link href={`/pembayaran/${p.invoice.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                    <RoomBadge code={p.invoice.tenancy.room.code} />
                    <span className="min-w-0 flex-1">
                      <span className={"block truncate font-semibold " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
                        {p.invoice.tenancy.tenant.full_name}
                      </span>
                      <span className="block truncate text-sm text-stone-600">
                        {formatDate(p.paid_on, lang)}, {invoiceTitle(p.invoice, lang)}
                        {p.voided_at && t(" (dibatalkan)", " (voided)")}
                      </span>
                    </span>
                    <span className={"shrink-0 font-display font-medium tabular-nums " + (p.voided_at ? "text-stone-500 line-through" : "text-stone-900")}>
                      {rupiah(Number(p.amount))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// Months after an ISO date, clamped to the month's last day (like Postgres).
function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

type Stay = {
  id: string;
  status: "active" | "booked";
  start_date: string;
  billing_start: string | null;
  room: { code: string };
  tenant: { full_name: string };
};

// Every tenant, paid or not: Lunas, Belum bayar, or Check in (booked and
// the first month isn't paid yet).
async function TenantStatuses({ openRows }: { openRows: InvoiceRow[] }) {
  const supabase = await createClient();
  const { t, lang } = await getT();
  const [{ data: stays }, { data: rents }] = await Promise.all([
    supabase
      .from("tenancies")
      .select("id, status, start_date, billing_start, room:rooms!inner(code), tenant:tenants!inner(full_name)")
      .in("status", ["active", "booked"]),
    supabase.from("invoices").select("tenancy_id, period_index, status").eq("kind", "rent"),
  ]);
  const list = ((stays ?? []) as unknown as Stay[]).sort((a, b) => a.room.code.localeCompare(b.room.code, undefined, { numeric: true }));
  if (!list.length) return null;
  const today = todayJakarta();
  const soon = new Date(Date.parse(today + "T00:00:00Z") + 7 * 864e5).toISOString().slice(0, 10);

  const rowsFor = list.map((s) => {
    const open = openRows.filter((r) => r.tenancy_id === s.id && r.due_date <= soon);
    const rent = (rents ?? []).filter((r) => r.tenancy_id === s.id);
    const firstPaid = rent.some((r) => r.period_index === 1 && (r.status === "paid" || r.status === "void"));
    const covered = Math.max(0, ...rent.filter((r) => r.status === "paid" || r.status === "void").map((r) => r.period_index ?? 0));
    const next = addMonths(s.billing_start ?? s.start_date, covered);
    let state: "Check in" | "Belum bayar" | "Lunas";
    let note: string;
    let href: string;
    if (s.status === "booked" && !firstPaid) {
      state = "Check in";
      const due = open[0]?.due_date ?? s.start_date;
      note = due === s.start_date
        ? t(`Masuk & jatuh tempo ${formatDate(due, lang)}, sewa pertama belum dibayar`, `Moves in & due ${formatDate(due, lang)}, first month not paid yet`)
        : t(`Masuk ${formatDate(s.start_date, lang)}, sewa pertama belum dibayar (jatuh tempo ${formatDate(due, lang)})`, `Moves in ${formatDate(s.start_date, lang)}, first month not paid yet (due ${formatDate(due, lang)})`);
      href = open[0] ? `/pembayaran/${open[0].id}` : `/kamar/${s.room.code}`;
    } else if (open.length) {
      state = "Belum bayar";
      const sum = open.reduce((x, r) => x + r.remaining, 0);
      const late = Math.max(...open.map((r) => r.days_late));
      note =
        `${rupiah(sum)}, ` +
        (late > 0 ? t(`terlambat ${late} hari`, `${late} day${late === 1 ? "" : "s"} late`) : t(`jatuh tempo ${formatDate(open[0].due_date, lang)}`, `due ${formatDate(open[0].due_date, lang)}`));
      href = `/pembayaran/${open[0].id}`;
    } else {
      state = "Lunas";
      note = t(`Tagihan berikutnya ${formatDate(next, lang)}`, `Next bill ${formatDate(next, lang)}`);
      href = `/kamar/${s.room.code}`;
    }
    return { s, state, note, href };
  });

  const CHIP = {
    Lunas: "bg-emerald-100 text-emerald-800",
    "Belum bayar": "bg-red-100 text-red-800",
    "Check in": "bg-gold-100 text-gold-700",
  } as const;
  const LABEL = { Lunas: t("Lunas", "Paid"), "Belum bayar": t("Belum bayar", "Not paid"), "Check in": "Check in" } as const;
  const count = (k: keyof typeof CHIP) => rowsFor.filter((r) => r.state === k).length;

  return (
    <Panel
      title={t("Semua penghuni", "All tenants")}
      id="penghuni"
      action={
        <span className="text-sm text-stone-600">
          {t(`${count("Lunas")} lunas, ${count("Belum bayar")} belum bayar, ${count("Check in")} check in`, `${count("Lunas")} paid, ${count("Belum bayar")} not paid, ${count("Check in")} check in`)}
        </span>
      }
    >
      <ul className="divide-y divide-stone-100">
        {rowsFor.map(({ s, state, note, href }) => (
          <li key={s.id}>
            <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
              <RoomBadge code={s.room.code} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-stone-900">{s.tenant.full_name}</span>
                <span className="block text-sm text-stone-600">{note}</span>
              </span>
              <span className={"shrink-0 rounded-full px-3 py-1 text-xs font-semibold " + CHIP[state]}>{LABEL[state]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
