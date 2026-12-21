import { CopyButton } from "@/components/copy-button";
import { NoAccessPage } from "@/components/no-access";
import { named } from "@/lib/i18n-shared";
import { getT, titled } from "@/lib/i18n";
import { locale } from "@/lib/i18n-shared";
import Link from "next/link";
import { getCurrentUser, isOwner as viewerIsOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { formatDate, rupiah } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import {
  BillIcon,
  EmptyRow,
  Panel,
  StatusText,
  SummaryStrip,
} from "@/components/ledger";
import {
  AddBill,
  AddRecurring,
  BillActions,
  RecurringRow,
  type BillItem,
} from "./bill-forms";

export const generateMetadata = () => titled("Bill Bulanan", "Monthly Bills");

function shiftMonth(month: string, by: number): string {
  const d = new Date(month + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 10);
}

export default async function BillPage({ searchParams }: PageProps<"/bill">) {
  if (!(await viewerIsOwner()))
    return <NoAccessPage title={["Bill Bulanan", "Monthly Bills"]} />;
  const { bulan } = await searchParams;
  // Open the session first: it marks the page as request-time, so reading
  // today's date below is allowed.
  const supabase = await createClient();
  const { t, lang } = await getT();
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
  if (month === thisMonth) await supabase.rpc("generate_monthly_bills");

  const [{ data: rows, error }, { data: recurring }, user] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        "id, recurring_bill_id, category, description, amount, due_date, paid_on, proof_path, recurring:recurring_bills(name_en, account_number, account_name, frequency)",
      )
      .eq("period_month", month)
      .order("due_date", { nullsFirst: false })
      .order("description"),
    supabase
      .from("recurring_bills")
      .select(
        "id, name, name_en, account_number, account_name, default_amount, due_day, frequency, due_month, is_active",
      )
      .order("frequency")
      .order("name"),
    getCurrentUser(),
  ]);
  const isOwner = user.profile?.role === "owner";
  const header = (
    <PageHeader
      title={t("Bill Bulanan", "Monthly Bills")}
      subtitle={t(
        "Listrik, internet, air, gaji penjaga, tagihan tahunan, dan pengeluaran gedung lain.",
        "Electricity, internet, water, caretaker's pay, yearly bills and other building costs.",
      )}
    />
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
  } | null;
  const bills: (BillItem & {
    late: boolean;
    category: string;
    yearly: boolean;
    account: { number: string; name: string | null } | null;
  })[] = (rows ?? []).map((r) => ({
    id: r.id,
    category: r.category,
    description: named(
      r.description,
      (r.recurring as unknown as { name_en: string | null } | null)?.name_en,
      lang,
    ),
    amount: r.amount == null ? null : Number(r.amount),
    dueDate: r.due_date,
    paidOn: r.paid_on,
    recurring: Boolean(r.recurring_bill_id),
    proofUrl: r.proof_path
      ? (signed.find((s) => s.path === r.proof_path)?.signedUrl ?? null)
      : null,
    late: !r.paid_on && Boolean(r.due_date) && r.due_date! < today,
    yearly: (r.recurring as unknown as Rec)?.frequency === "yearly",
    account: (r.recurring as unknown as Rec)?.account_number
      ? {
          number: (r.recurring as unknown as Rec)!.account_number!,
          name: (r.recurring as unknown as Rec)!.account_name,
        }
      : null,
  }));
  const paidTotal = bills
    .filter((b) => b.paidOn)
    .reduce((s, b) => s + (b.amount ?? 0), 0);
  const unpaid = bills.filter((b) => !b.paidOn);
  const unpaidTotal = unpaid.reduce((s, b) => s + (b.amount ?? 0), 0);
  const missing = unpaid.filter((b) => b.amount == null).length;

  return (
    <div className="space-y-6">
      {header}

      <SummaryStrip
        heading={
          <nav
            aria-label={t("Pilih bulan", "Choose month")}
            className="flex w-full items-center justify-between gap-2"
          >
            <Link
              href={`/bill?bulan=${shiftMonth(month, -1).slice(0, 7)}`}
              aria-label={t("Bulan sebelumnya", "Previous month")}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-lg font-semibold text-stone-700 hover:bg-stone-100"
            >
              ‹
            </Link>
            <h2 className="text-lg">
              {MONTH.format(new Date(month + "T00:00:00Z"))}
            </h2>
            {month < thisMonth ? (
              <Link
                href={`/bill?bulan=${shiftMonth(month, 1).slice(0, 7)}`}
                aria-label={t("Bulan berikutnya", "Next month")}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-lg font-semibold text-stone-700 hover:bg-stone-100"
              >
                ›
              </Link>
            ) : (
              <span className="min-w-11" aria-hidden="true" />
            )}
          </nav>
        }
        figures={[
          {
            label: t("Sudah dibayar", "Paid"),
            value: rupiah(paidTotal),
            note: t(
              `${bills.length - unpaid.length} dari ${bills.length} tagihan`,
              `${bills.length - unpaid.length} of ${bills.length} bills`,
            ),
          },
          {
            label: t("Belum dibayar", "Unpaid"),
            value: rupiah(unpaidTotal),
            note:
              missing > 0
                ? t(
                    `${missing} belum ada nominalnya`,
                    `${missing} without an amount yet`,
                  )
                : bills.some((b) => b.late)
                  ? t("Ada yang terlambat", "Some are late")
                  : t(
                      `${unpaid.length} tagihan`,
                      `${unpaid.length} bill${unpaid.length === 1 ? "" : "s"}`,
                    ),
            tone: bills.some((b) => b.late) ? "alert" : "plain",
          },
        ]}
      />

      <Panel title={t("Tagihan bulan ini", "This month's bills")} id="bills">
        {bills.length === 0 ? (
          <EmptyRow>
            {t(
              "Tidak ada tagihan tercatat di bulan ini.",
              "No bills recorded this month.",
            )}
          </EmptyRow>
        ) : (
          <ul className="divide-y divide-stone-100">
            {bills.map((b) => (
              <li key={b.id} className="px-4 py-4 sm:px-5">
                <div className="flex items-start gap-3">
                  <BillIcon category={b.category} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-900">
                          {b.description}
                          {b.yearly && (
                            <span className="ml-2 rounded-full bg-gold-50 px-2 py-0.5 align-middle text-xs font-semibold text-gold-700 ring-1 ring-gold-100">
                              {t("Tahunan", "Yearly")}
                            </span>
                          )}
                        </p>
                        {b.account && (
                          <p className="flex flex-wrap items-center gap-x-2 text-sm text-stone-600">
                            <span>
                              {t("No. pelanggan", "Customer no.")}{" "}
                              <span className="font-semibold tabular-nums text-stone-900">
                                {b.account.number}
                              </span>
                              {b.account.name &&
                                ` · ${t("a.n.", "name:")} ${b.account.name}`}
                            </span>
                            <CopyButton
                              text={b.account.number}
                              label={t("Salin", "Copy")}
                              className="inline-flex min-h-9 items-center rounded-lg px-2 text-sm font-semibold text-emerald-800 hover:bg-stone-100"
                            />
                          </p>
                        )}
                      </div>
                      <span
                        className={
                          "font-display text-lg font-extrabold tabular-nums " +
                          (b.amount == null
                            ? "text-gold-700"
                            : "text-stone-900")
                        }
                      >
                        {b.amount == null
                          ? t("Isi nominal", "Enter amount")
                          : rupiah(b.amount)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <p className="text-sm text-stone-600">
                        {b.paidOn
                          ? `${t("Dibayar", "Paid")} ${formatDate(b.paidOn, lang)}`
                          : b.dueDate
                            ? `${t("Jatuh tempo", "Due")} ${formatDate(b.dueDate, lang)}`
                            : t("Jatuh tempo belum diatur", "No due date set")}
                      </p>
                      <StatusText
                        label={
                          b.paidOn
                            ? "Lunas"
                            : b.late
                              ? "Terlambat"
                              : "Belum bayar"
                        }
                        lang={lang}
                      />
                    </div>
                  </div>
                </div>
                <div className="mt-3 pl-14">
                  <BillActions bill={b} today={today} isOwner={isOwner} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {proofPaths.length > 0 && (
        <p className="px-1 text-xs text-stone-600">
          {t(
            "Tautan struk berlaku 5 menit. Muat ulang halaman untuk membuka lagi.",
            "Receipt links last 5 minutes. Reload the page to open them again.",
          )}
        </p>
      )}

      <AddBill month={month} today={today} />

      {isOwner && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg">{t("Tagihan rutin", "Recurring bills")}</h2>
          <p className="mt-1 text-sm text-stone-600">
            {t(
              "Dibuat otomatis: yang bulanan tiap bulan, yang tahunan sekali setahun di bulan jatuh temponya (domain, payment gateway). Isi nominal biasa untuk tagihan tetap; kosongkan untuk yang berubah (listrik, air). Perubahan ikut ke tagihan bulan ini selama belum dibayar.",
              "Created automatically: monthly ones every month, yearly ones once a year in their due month (domain, payment gateway). Enter the usual amount for fixed bills; leave it empty for ones that change (electricity, water). Changes carry over to this month's bill while it's unpaid.",
            )}
          </p>
          <div className="divide-y divide-stone-100">
            {(recurring ?? []).map((r) => (
              <RecurringRow
                key={r.id}
                bill={{
                  id: r.id,
                  name: named(r.name, r.name_en, lang),
                  nameEn: r.name_en ?? "",
                  accountNumber: r.account_number ?? "",
                  accountName: r.account_name ?? "",
                  amount:
                    r.default_amount == null ? null : Number(r.default_amount),
                  dueDay: r.due_day,
                  frequency: r.frequency === "yearly" ? "yearly" : "monthly",
                  dueMonth: r.due_month,
                  active: r.is_active,
                }}
              />
            ))}
          </div>
          <AddRecurring />
        </section>
      )}
    </div>
  );
}
