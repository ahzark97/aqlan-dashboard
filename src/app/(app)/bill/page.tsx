import { CopyButton } from "@/components/copy-button";
import { NoAccessPage, ViewOnlyNote } from "@/components/no-access";
import { NeedsPlanPage } from "@/components/needs-plan";
import { planHas } from "@/lib/plan";
import { isHouse } from "@/lib/house";
import { costText, named } from "@/lib/i18n-shared";
import { getT, titled } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Repeat, Tags, TrendingUp } from "lucide-react";
import { getCurrentUser, seesMoney } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ImportLink } from "@/components/import-link";
import { PageHeader } from "@/components/page-header";
import { rupiah, shortDate } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import { BillMark, EmptyState, Fold, MiniRing, Panel } from "@/components/ledger";
import { brandLogo, type BrandLogo } from "@/lib/brand-logo";
import {
  AddCost,
  BillActions,
  CostTypes,
  RecurringRow,
  type BillItem,
  type RecurringItem,
} from "./bill-forms";
import { everyLabel } from "@/lib/bill-cycle";
import { AUTO_CATEGORIES, categoryLabel, listCategories, pickable, suggested } from "@/lib/expense-categories";
import { BillHero } from "./bill-hero";
import { BillWatch } from "./bill-watch";
import { AlertForm } from "./alert-form";
import { watchBill, type PastBill } from "@/lib/bill-watch";
import { occupancyByMonth } from "@/lib/finance";

export const generateMetadata = () => titled("Biaya operasional", "Operating costs");

function shiftMonth(month: string, by: number): string {
  const d = new Date(month + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 10);
}

export default async function BillPage({ searchParams }: PageProps<"/bill">) {
  if (!(await seesMoney()))
    return <NoAccessPage title={["Biaya operasional", "Operating costs"]} />;
  if (!planHas((await getCurrentUser()).plan, "pro")) return <NeedsPlanPage page="bill" />;
  const { bulan } = await searchParams;
  // Open the session first: it marks the page as request-time, so reading
  // today's date below is allowed.
  const supabase = await createClient();
  const [{ t, lang }, house] = await Promise.all([getT(), isHouse()]);
  const MONTH = new Intl.DateTimeFormat(locale(lang), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const today = todayJakarta();
  const thisMonth = today.slice(0, 8) + "01";
  const requested =
    typeof bulan === "string" && /^\d{4}-\d{2}$/.test(bulan)
      ? `${bulan}-01`
      : thisMonth;
  const month = requested > thisMonth ? thisMonth : requested;

  // Create this month's rows for the standing bills (idempotent).
  if (month === thisMonth && (await getCurrentUser()).profile?.manages) await supabase.rpc("generate_monthly_bills");

  const [{ data: rows, error }, { data: recurring }, user, categories, { data: olderRows }, { data: nextRows }, { data: alertRow }, { data: pastRows }] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        "id, recurring_bill_id, category, category_id, description, amount, due_date, paid_on, proof_path, recurring:recurring_bills(name_en, account_number, account_name, frequency, interval_months)",
      )
      .eq("period_month", month)
      .order("due_date", { nullsFirst: false })
      .order("description"),
    supabase
      .from("recurring_bills")
      .select(
        "id, name, name_en, category, category_id, account_number, account_name, default_amount, due_day, frequency, interval_months, due_month, is_active",
      )
      .order("frequency")
      .order("name"),
    getCurrentUser(),
    listCategories(supabase),
    // Left unpaid in earlier months, so they aren't forgotten there.
    month === thisMonth
      ? supabase
          .from("expenses")
          .select("id, category, description, amount, period_month, due_date, recurring:recurring_bills(name_en, account_name)")
          .is("paid_on", null)
          .lt("period_month", thisMonth)
          .order("period_month", { ascending: false })
          .limit(20)
      : { data: null },
    // Asked for apart: until 0062 is in the database this one just fails and
    // the choice isn't offered.
    supabase.from("recurring_bills").select("id, due_next_month"),
    // Until 0085 is in the database this fails, and nothing is pointed out.
    supabase.from("property_settings").select("bill_alert_percent").maybeSingle(),
    // What the recurring bills were before, newest first.
    supabase.from("expenses").select("recurring_bill_id, period_month, amount").not("recurring_bill_id", "is", null).not("amount", "is", null)
      .lt("period_month", month).gte("period_month", shiftMonth(month, -36)).order("period_month", { ascending: false }).limit(600),
  ]);
  const limit = (alertRow?.bill_alert_percent as number | undefined) ?? null;
  const before = new Map<string, PastBill[]>();
  if (limit && pastRows?.length) {
    const lived = new Map((await occupancyByMonth(supabase, [...new Set([...pastRows.map((p) => p.period_month as string), month])].sort())).map((o) => [o.month, o.occupied]));
    for (const p of pastRows) before.set(p.recurring_bill_id, [...(before.get(p.recurring_bill_id) ?? []), { month: p.period_month, amount: Number(p.amount), rooms: lived.get(p.period_month) ?? 0 }]);
    before.set("now", [{ month, amount: 0, rooms: lived.get(month) ?? 0 }]);
  }
  const next = nextRows && new Map(nextRows.map((r) => [r.id, Boolean(r.due_next_month)]));
  const older = olderRows ?? [];
  const isOwner = user.profile?.role === "owner", runs = user.profile?.manages === true;
  const header = (
    <PageHeader pic="receipt"
      title={t("Biaya operasional", "Operating costs")}
      subtitle={t(
        "Listrik, internet, air, gaji penjaga, tagihan tahunan, dan pengeluaran lain.",
        "Electricity, internet, water, caretaker's pay, yearly bills and other operating costs.",
      )}
    ><ImportLink kind="costs" /></PageHeader>
  );

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {t(
            "Data tagihan tidak terbaca. Muat ulang halaman.",
            "Bill data can't be read. Reload the page.",
          )}
        </p>
      </div>
    );
  }

  const proofPaths = (rows ?? [])
    .map((r) => r.proof_path)
    .filter((p): p is string => Boolean(p));
  const signed = proofPaths.length
    ? ((
        await supabase.storage
          .from("payment-proofs")
          .createSignedUrls(proofPaths, 300)
      ).data ?? [])
    : [];
  type Rec = {
    name_en: string | null;
    account_number: string | null;
    account_name: string | null;
    frequency: string;
    interval_months: number | null;
  } | null;
  const bills: (BillItem & {
    late: boolean;
    category: string;
    typeName: string;
    recurringId: string | null;
    every: number;
    account: { number: string; name: string | null } | null;
    logo: BrandLogo | null;
  })[] = (rows ?? []).map((r) => ({
    id: r.id,
    logo: brandLogo(r.category, (r.recurring as unknown as Rec)?.account_name, r.description),
    category: r.category,
    typeName: categories.find((c) => c.id === r.category_id && !c.builtin)?.name ?? "",
    description: costText(named(r.description, (r.recurring as unknown as { name_en: string | null } | null)?.name_en, lang), r.category, house),
    amount: r.amount == null ? null : Number(r.amount),
    dueDate: r.due_date,
    paidOn: r.paid_on,
    recurring: Boolean(r.recurring_bill_id),
    recurringId: r.recurring_bill_id,
    proofUrl: r.proof_path
      ? (signed.find((s) => s.path === r.proof_path)?.signedUrl ?? null)
      : null,
    late: !r.paid_on && Boolean(r.due_date) && r.due_date! < today,
    every: Number((r.recurring as unknown as Rec)?.interval_months ?? 1),
    account: (r.recurring as unknown as Rec)?.account_number
      ? {
          number: (r.recurring as unknown as Rec)!.account_number!,
          name: (r.recurring as unknown as Rec)!.account_name,
        }
      : null,
  }));
  const watches = new Map(bills.map((b) => [b.id, limit && b.recurringId ? watchBill({ ...b, rooms: before.get("now")?.[0].rooms ?? 0 }, before.get(b.recurringId) ?? [], limit) : null]));
  const paidTotal = bills
    .filter((b) => b.paidOn)
    .reduce((s, b) => s + (b.amount ?? 0), 0);
  const unpaid = bills.filter((b) => !b.paidOn);
  const unpaidTotal = unpaid.reduce((s, b) => s + (b.amount ?? 0), 0);
  const missing = unpaid.filter((b) => b.amount == null).length;

  // Standing-bill settings, keyed by id. A bill row of this month opens its
  // own settings; the rest (yearly ones due another month, switched-off
  // ones) are listed once below, so nothing shows twice.
  const types = { options: pickable(categories, lang), ideas: suggested(categories, lang) };
  const allTypes = categories.map((c) => ({
    id: c.id,
    label: categoryLabel(c, lang),
    builtin: c.builtin,
    hidden: c.hidden,
    auto: Boolean(c.builtin && AUTO_CATEGORIES.has(c.builtin)),
  }));
  const settings = new Map<string, RecurringItem>(
    (recurring ?? []).map((r) => [
      r.id,
      {
        id: r.id,
        name: named(r.name, r.name_en, lang),
        nameEn: r.name_en ?? "",
        accountNumber: r.account_number ?? "",
        accountName: r.account_name ?? "",
        category: r.category,
        amount: r.default_amount == null ? null : Number(r.default_amount),
        dueDay: r.due_day,
        interval: Number(r.interval_months ?? 1),
        dueMonth: r.due_month,
        nextMonth: next ? (next.get(r.id) ?? false) : undefined,
        active: r.is_active,
        type: allTypes.find((c) => c.id === r.category_id),
      },
    ]),
  );
  const shown = new Set(bills.map((b) => b.recurringId).filter(Boolean));
  // Logo and type for the tiles in "Tagihan rutin lain" (server only).
  const look = new Map((recurring ?? []).map((r) => [r.id, { category: r.category, logo: brandLogo(r.category, r.account_name, r.name) }]));
  const others = [...settings.values()]
    .filter((r) => !shown.has(r.id))
    .map((r) => ({ ...r, category: look.get(r.id)?.category ?? "lainnya", logo: look.get(r.id)?.logo ?? null }));
  const MONTH_ONLY = new Intl.DateTimeFormat(locale(lang), { month: "long", timeZone: "UTC" });
  const cycleNote = (r: RecurringItem) =>
    !r.active
      ? t("Nonaktif", "Switched off")
      : r.interval > 1
        ? r.dueMonth
          ? `${everyLabel(r.interval, t)} · ${MONTH_ONLY.format(new Date(Date.UTC(2026, r.dueMonth - 1, 1)))}`
          : `${everyLabel(r.interval, t)} · ${t("bulan belum diatur", "month not set")}`
        : r.nextMonth
          ? t("Bulanan, dibayar bulan berikutnya", "Monthly, paid the month after")
          : everyLabel(1, t);

  const daysLeft = (due: string) =>
    Math.round((Date.parse(due + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000);

  const nav = (
    <nav aria-label={t("Pilih bulan", "Choose month")} className="flex w-full items-center justify-between gap-2">
      <Link
        href={`/bill?bulan=${shiftMonth(month, -1).slice(0, 7)}`}
        aria-label={t("Bulan sebelumnya", "Previous month")}
        className="grid h-11 w-11 place-items-center rounded-full bg-stone-50 text-stone-700 ring-1 ring-stone-200 hover:bg-emerald-50 hover:text-emerald-800"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </Link>
      <h2 className="text-lg">{MONTH.format(new Date(month + "T00:00:00Z"))}</h2>
      {month < thisMonth ? (
        <Link
          href={`/bill?bulan=${shiftMonth(month, 1).slice(0, 7)}`}
          aria-label={t("Bulan berikutnya", "Next month")}
          className="grid h-11 w-11 place-items-center rounded-full bg-stone-50 text-stone-700 ring-1 ring-stone-200 hover:bg-emerald-50 hover:text-emerald-800"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      ) : (
        <span className="min-w-11" aria-hidden="true" />
      )}
    </nav>
  );

  const settingsBox = (r: RecurringItem) => (
    <details className="group min-w-0 rounded-xl open:basis-full open:bg-stone-50 open:ring-1 open:ring-stone-200">
      <summary className="key key-plain key-small inline-flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 rounded-xl px-3 text-sm font-semibold group-open:m-2">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
        {t("Atur tagihan rutin", "Recurring settings")}
        <span className="font-normal text-stone-500">· {cycleNote(r)}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 text-stone-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-stone-200 px-3">
        <RecurringRow bill={r} types={types} />
      </div>
    </details>
  );

  const paid = bills.filter((b) => b.paidOn);
  const billRow = (b: (typeof bills)[number]) => {
    const left = !b.paidOn && b.dueDate ? daysLeft(b.dueDate) : null;
    const rec = b.recurringId ? settings.get(b.recurringId) : undefined;
    const watch = watches.get(b.id);
    return (
      <li key={b.id} className="px-4 py-3 sm:px-5">
        <BillActions
          bill={b}
          today={today}
          isOwner={runs}
          mayFix={isOwner}
          mark={<BillMark category={b.category} name={`${b.description} ${b.typeName}`} logo={b.logo} />}
          tag={b.every > 1 ? (b.every === 12 ? t("Tahunan", "Yearly") : t(`Tiap ${b.every} bln`, `Every ${b.every} mo`)) : undefined}
          when={
            b.paidOn ? (
              `${t("Dibayar", "Paid")} ${shortDate(b.paidOn, lang)}`
            ) : !b.dueDate || left === null ? (
              t("Tanpa tanggal", "No due date")
            ) : (
              <>
                <MiniRing share={b.late ? 1 : 1 - left / 30} late={b.late} />
                {b.late ? (
                  <span className="font-semibold text-red-700">{t(`Telat ${-left} hari`, `${-left} day${left === -1 ? "" : "s"} late`)}</span>
                ) : (
                  <span>
                    {/* Close to the date, phones only have space for the days left. */}
                    <span className={left <= 7 ? "max-sm:hidden" : ""}>{shortDate(b.dueDate, lang)}{left <= 7 && ", "}</span>
                    {left <= 7 && `${left === 0 ? t("hari ini", "today") : t(`${left} hari lagi`, `in ${left} day${left === 1 ? "" : "s"}`)}`}
                  </span>
                )}
              </>
            )
          }
          account={
            b.account && (
              <div className="flex flex-wrap items-center gap-x-2 text-sm text-stone-600">
                <span>
                  {t("No. pelanggan", "Customer no.")}{" "}
                  <span className="font-semibold tabular-nums text-stone-900">{b.account.number}</span>
                  {b.account.name && `, ${t("a.n.", "name:")} ${b.account.name}`}
                </span>
                <CopyButton
                  text={b.account.number}
                  label={t("Salin", "Copy")}
                  className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg text-sm font-semibold px-3"
                />
              </div>
            )
          }
          settings={isOwner && rec ? settingsBox(rec) : undefined}
        />
        {watch && <BillWatch watch={watch} t={t} />}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {header}

      <BillHero
        nav={nav}
        t={t}
        paidTotal={paidTotal}
        unpaidTotal={unpaidTotal}
        paidCount={bills.length - unpaid.length}
        count={bills.length}
        missing={missing}
        late={bills.some((b) => b.late)}
        daysInMonth={new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()}
        todayDay={month === thisMonth ? Number(today.slice(8, 10)) : null}
        strip={bills.map((b) => ({
          id: b.id,
          name: b.description,
          category: b.category,
          dueDay: b.dueDate && b.dueDate.slice(0, 8) === month.slice(0, 8) ? Number(b.dueDate.slice(8, 10)) : null,
          paid: Boolean(b.paidOn),
          late: b.late,
        }))}
      />

      {!runs && <ViewOnlyNote />}
      {runs && <AddCost key={month} month={month} today={today} types={types} canNext={next !== null} />}

      <Panel title={unpaid.length > 0 ? t("Belum dibayar", "To pay") : t("Tagihan", "Bills")} id="bills">
        {bills.length === 0 ? (
          <EmptyState pic="bills">
            {t("Tidak ada tagihan tercatat di bulan ini.", "No bills recorded this month.")}
          </EmptyState>
        ) : unpaid.length === 0 ? null : (
          <ul className="divide-y divide-stone-100">
            {unpaid.map(billRow)}
          </ul>
        )}
        {/* Paid ones step aside, unless there is nothing else to show. */}
        {paid.length > 0 && (
          <details open={unpaid.length === 0 || paid.some((b) => watches.get(b.id)?.kind === "high")} className="group/paid border-t border-stone-100">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold text-stone-700 sm:px-5">
              <span className="flex items-center gap-3"><span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800"><CircleCheck className="h-5 w-5" /></span>{t(`Sudah dibayar (${paid.length})`, `Paid (${paid.length})`)}</span>
              <span className="flex items-center gap-2 tabular-nums text-emerald-700">
                {rupiah(paidTotal)}
                <ChevronDown aria-hidden="true" className="h-4 w-4 text-stone-400 transition-transform group-open/paid:rotate-180" />
              </span>
            </summary>
            <ul className="divide-y divide-stone-100 border-t border-stone-100">{paid.map(billRow)}</ul>
          </details>
        )}
      </Panel>
      {older.length > 0 && (
        <Panel title={t("Belum dibayar dari bulan lalu", "Unpaid from earlier months")} id="older">
          <ul className="divide-y divide-stone-100">
            {older.map((o) => {
              const rec = o.recurring as unknown as { name_en: string | null; account_name: string | null } | null;
              return (
                <li key={o.id}>
                  <Link href={`/bill?bulan=${o.period_month.slice(0, 7)}#bills`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                    <BillMark category={o.category} name={o.description} logo={brandLogo(o.category, rec?.account_name, o.description)} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight text-stone-900">{costText(named(o.description, rec?.name_en, lang), o.category, house)}</span>
                      <span className="mt-0.5 block text-sm text-stone-600">{MONTH.format(new Date(o.period_month + "T00:00:00Z"))}{o.due_date && ` · ${t("jatuh tempo", "due")} ${shortDate(o.due_date, lang)}`}</span>
                    </span>
                    {o.amount != null && <span className="shrink-0 font-semibold tabular-nums text-stone-900">{rupiah(Number(o.amount))}</span>}
                    <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {runs && proofPaths.length > 0 && (
        <p className="px-1 text-xs text-stone-600">
          {t(
            "Tautan struk berlaku 5 menit. Muat ulang halaman untuk membuka lagi.",
            "Receipt links last 5 minutes. Reload the page to open them again.",
          )}
        </p>
      )}

      {isOwner && others.length > 0 && (
        <Fold Icon={Repeat} tone="bg-cat-pay text-cat-pay-ink" title={t("Tagihan rutin lain", "Other recurring bills")} id="recurring" note={String(others.length)}>
          <p className="px-4 pt-3 text-sm text-stone-600 sm:px-5">
            {t(
              "Tidak muncul bulan ini: tagihan tahunan menunggu bulan jatuh temponya, dan yang nonaktif tidak dibuat.",
              "Not on this month: yearly bills wait for their due month, and switched-off ones aren't created.",
            )}
          </p>
          <ul className="divide-y divide-stone-100">
            {others.map((r) => (
              <li key={r.id} className="px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <BillMark category={r.category} name={`${r.name} ${r.type && !r.type.builtin ? r.type.label : ""}`} logo={r.logo} />
                  <div className="min-w-0">
                    <p className={"font-semibold " + (r.active ? "text-stone-900" : "text-stone-500")}>{r.name}</p>
                    {r.accountName && <p className="truncate text-sm text-stone-600">{r.accountName}</p>}
                  </div>
                </div>
                <div className="mt-1 flex sm:mt-0 sm:flex-1 sm:justify-end sm:has-[details[open]]:basis-full">{settingsBox(settings.get(r.id)!)}</div>
              </li>
            ))}
          </ul>
        </Fold>
      )}

      {isOwner && (
        <Fold Icon={Tags} tone="bg-cat-online text-cat-online-ink" title={t("Jenis biaya", "Cost types")} id="types" note={String(allTypes.length)}>
          <p className="px-4 pt-3 text-sm text-stone-600 sm:px-5">
            {t("Dipakai untuk mengelompokkan biaya di Laporan.", "Used to group costs in Reports.")}
          </p>
          <CostTypes types={allTypes} />
        </Fold>
      )}
      {isOwner && limit !== null && (
        <Fold Icon={TrendingUp} tone="bg-cat-online text-cat-online-ink" title={t("Peringatan tagihan tidak biasa", "Unusual bill warning")} id="alert" note={limit ? `${limit}%` : t("Mati", "Off")}>
          <AlertForm percent={limit} />
        </Fold>
      )}
    </div>
  );
}
