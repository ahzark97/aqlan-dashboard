import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Panel } from "@/components/ledger";
import { formatDate, rupiah } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

async function markChecked(formData: FormData) {
  "use server";
  const supabase = await createClient();
  // Owner only: the database refuses anyone else.
  await supabase.from("gateway_orders").update({ reviewed_at: new Date().toISOString() }).eq("order_id", String(formData.get("order_id") ?? ""));
  revalidatePath("/");
  revalidatePath("/pembayaran");
}

// Online payments that arrived but couldn't be booked: already paid in cash,
// the amount changed, or refunded. Hidden when there are none.
export async function GatewayReviews() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("gateway_orders")
    .select("order_id, invoice_id, amount, method_label, paid_at, review_reason")
    .not("review_reason", "is", null)
    .is("reviewed_at", null)
    .order("created_at");
  if (!data?.length) return null;
  const { t, lang } = await getT();
  return (
    <Panel title={t("Pembayaran online perlu dicek", "Online payments to check")} id="cek-online">
      <ul className="divide-y divide-stone-100">
        {data.map((o) => (
          <li key={o.order_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <p className="font-medium tabular-nums text-stone-900">
                {rupiah(Number(o.amount))}
                {o.method_label && ` · ${o.method_label}`}
              </p>
              <p className="text-sm text-red-700">{o.review_reason}</p>
              <p className="break-all text-xs text-stone-500">
                {o.paid_at && `${formatDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(o.paid_at)), lang)} · `}
                {o.order_id}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/pembayaran/${o.invoice_id}`} className="inline-flex min-h-11 items-center rounded-lg bg-white px-4 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50">
                {t("Buka tagihan", "Open bill")}
              </Link>
              <form action={markChecked}>
                <input type="hidden" name="order_id" value={o.order_id} />
                <button type="submit" className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-cream hover:bg-brand-hover">
                  {t("Sudah beres", "Sorted out")}
                </button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
