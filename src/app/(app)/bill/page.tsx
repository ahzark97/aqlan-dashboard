import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { formatDate, rupiah } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";
import { AddBill, AddRecurring, BillActions, RecurringRow, type BillItem } from "./bill-forms";

export const metadata = { title: "Bill Bulanan · Aqlan Residence" };

const MONTH = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

function shiftMonth(month: string, by: number): string {
  const d = new Date(month + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 10);
}

export default async function BillPage({ searchParams }: PageProps<"/bill">) {
  const { bulan } = await searchParams;
  const today = todayJakarta();
  const thisMonth = today.slice(0, 8) + "01";
  const requested = typeof bulan === "string" && /^\d{4}-\d{2}$/.test(bulan) ? `${bulan}-01` : thisMonth;
  const month = requested > thisMonth ? thisMonth : requested;

  const supabase = await createClient();
  // Create this month's rows for the standing bills (idempotent).
  if (month === thisMonth) await supabase.rpc("generate_monthly_bills");

  const [{ data: rows, error }, { data: recurring }, user] = await Promise.all([
    supabase
      .from("expenses")
      .select("id, recurring_bill_id, description, amount, due_date, paid_on, proof_path")
      .eq("period_month", month)
      .order("due_date", { nullsFirst: false })
      .order("description"),
    supabase.from("recurring_bills").select("id, name, default_amount, due_day, is_active").order("name"),
    getCurrentUser(),
  ]);
  const isOwner = user.profile?.role === "owner";

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Bill Bulanan" subtitle="Listrik, internet, air, gaji penjaga, dan pengeluaran gedung lain." />
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Data tagihan tidak terbaca. Muat ulang halaman.</p>
      </div>
    );
  }

  const proofPaths = (rows ?? []).map((r) => r.proof_path).filter((p): p is string => Boolean(p));
  const signed = proofPaths.length
    ? (await supabase.storage.from("payment-proofs").createSignedUrls(proofPaths, 300)).data ?? []
    : [];
  const bills: (BillItem & { late: boolean })[] = (rows ?? []).map((r) => ({
    id: r.id,
    description: r.description,
    amount: r.amount == null ? null : Number(r.amount),
    dueDate: r.due_date,
    paidOn: r.paid_on,
    recurring: Boolean(r.recurring_bill_id),
    proofUrl: r.proof_path ? signed.find((s) => s.path === r.proof_path)?.signedUrl ?? null : null,
    late: !r.paid_on && Boolean(r.due_date) && r.due_date! < today,
  }));
  const paidTotal = bills.filter((b) => b.paidOn).reduce((s, b) => s + (b.amount ?? 0), 0);
  const unpaid = bills.filter((b) => !b.paidOn);
  const unpaidTotal = unpaid.reduce((s, b) => s + (b.amount ?? 0), 0);
  const missing = unpaid.filter((b) => b.amount == null).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Bill Bulanan" subtitle="Listrik, internet, air, gaji penjaga, dan pengeluaran gedung lain." />

      <nav aria-label="Pilih bulan" className="flex items-center justify-between gap-2 rounded-2xl bg-white p-2 ring-1 ring-stone-200">
        <Link href={`/bill?bulan=${shiftMonth(month, -1).slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-emerald-800 hover:bg-stone-100">
          ‹ Sebelumnya
        </Link>
        <h2 className="text-lg">{MONTH.format(new Date(month + "T00:00:00Z"))}</h2>
        {month < thisMonth ? (
          <Link href={`/bill?bulan=${shiftMonth(month, 1).slice(0, 7)}`} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-emerald-800 hover:bg-stone-100">
            Berikutnya ›
          </Link>
        ) : (
          <span className="min-w-24" aria-hidden="true" />
        )}
      </nav>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <dt className="text-sm text-stone-600">Sudah dibayar</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular-nums text-stone-900 sm:text-2xl">{rupiah(paidTotal)}</dd>
        </div>
        <div className={"rounded-2xl p-4 ring-1 " + (bills.some((b) => b.late) ? "bg-red-50 ring-red-200" : "bg-white ring-stone-200")}>
          <dt className="text-sm text-stone-600">Belum dibayar</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular-nums text-stone-900 sm:text-2xl">{rupiah(unpaidTotal)}</dd>
          {missing > 0 && <dd className="text-xs text-stone-600">{missing} tagihan belum ada nominalnya</dd>}
        </div>
      </dl>

      {bills.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-stone-600 ring-1 ring-stone-200">Tidak ada tagihan tercatat di bulan ini.</p>
      ) : (
        <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
          {bills.map((b) => (
            <li key={b.id} className="space-y-2 px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900">{b.description}</p>
                  <p className="text-sm text-stone-600">
                    {b.paidOn
                      ? `Dibayar ${formatDate(b.paidOn)}`
                      : b.dueDate
                        ? `Jatuh tempo ${formatDate(b.dueDate)}`
                        : "Jatuh tempo belum diatur"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold " +
                      (b.paidOn ? "bg-emerald-100 text-emerald-800" : b.late ? "bg-red-100 text-red-800" : "bg-stone-100 text-stone-700")
                    }
                  >
                    {b.paidOn ? "Lunas" : b.late ? "Terlambat" : "Belum bayar"}
                  </span>
                  <span className={"font-semibold tabular-nums " + (b.amount == null ? "text-gold-700" : "text-stone-900")}>
                    {b.amount == null ? "Isi nominal" : rupiah(b.amount)}
                  </span>
                </div>
              </div>
              <BillActions bill={b} today={today} isOwner={isOwner} />
            </li>
          ))}
        </ul>
      )}
      {proofPaths.length > 0 && <p className="text-xs text-stone-600">Tautan struk berlaku 5 menit. Muat ulang halaman untuk membuka lagi.</p>}

      <AddBill month={month} today={today} />

      {isOwner && (
        <section className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg">Tagihan rutin</h2>
          <p className="mt-1 text-sm text-stone-600">
            Dibuat otomatis tiap bulan. Isi nominal biasa untuk tagihan tetap (IndiHome, gaji); kosongkan untuk yang berubah (listrik, air).
            Perubahan ikut ke tagihan bulan ini selama belum dibayar.
          </p>
          <div className="divide-y divide-stone-100">
            {(recurring ?? []).map((r) => (
              <RecurringRow
                key={r.id}
                bill={{
                  id: r.id,
                  name: r.name,
                  amount: r.default_amount == null ? null : Number(r.default_amount),
                  dueDay: r.due_day,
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
