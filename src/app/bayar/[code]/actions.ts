"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { invoiceFromCode, loadBill, startPayment } from "@/lib/gateway";
import { getT } from "@/lib/i18n";
import { invoiceTitle } from "@/lib/invoices";
import { SITE_URL } from "@/lib/site-url";

export type PayState = { error: string | null };

// "Bayar sekarang": opens (or reopens) the Midtrans page for this bill.
export async function pay(code: string): Promise<PayState> {
  const { t } = await getT();
  let url: string;
  try {
    const id = invoiceFromCode(code);
    const bill = id ? await loadBill(id) : null;
    if (!bill || (bill.status !== "unpaid" && bill.status !== "partial")) {
      return { error: t("Tagihan ini sudah tidak bisa dibayar. Muat ulang halaman.", "This bill can no longer be paid. Reload the page.") };
    }
    // Come back to this page. Only a local address may differ from kozin.id.
    const origin = (await headers()).get("origin") ?? "";
    const base = /^http:\/\/localhost:\d+$/.test(origin) ? origin : SITE_URL;
    url = await startPayment(bill, `${invoiceTitle(bill)} · kamar ${bill.room}`, `${base}/bayar/${code}`);
  } catch (e) {
    console.error("start payment failed:", e instanceof Error ? e.message : "unknown");
    return { error: t("Pembayaran belum bisa dibuka. Coba lagi sebentar lagi, atau hubungi pemilik kos.", "The payment can't be opened right now. Try again in a moment, or contact the kos owner.") };
  }
  redirect(url);
}
