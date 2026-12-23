"use server";

import { headers } from "next/headers";
import { isOwner } from "@/lib/auth";
import { gatewayReady, priceOf, startPayment } from "@/lib/gateway";
import { getT } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-url";

// token: opens Midtrans' payment window on this page.
export type PayState = { error: string | null; token?: string };

// Prepares (or reopens) the payment for one plan. The price is looked up
// here, never taken from the form.
export async function subscribe(_: PayState, form: FormData): Promise<PayState> {
  const { t } = await getT();
  const months = form.get("months") === "12" ? 12 : 1;
  const choice = priceOf(String(form.get("plan") ?? ""), months);
  if (!choice || !gatewayReady() || !(await isOwner())) {
    return { error: t("Paket ini belum bisa dibayar.", "This plan can't be paid for yet.") };
  }
  try {
    // Where a payment app (GoPay) sends the owner back to. Only a local address may differ from kozin.id.
    const origin = (await headers()).get("origin") ?? "";
    const base = /^http:\/\/localhost:\d+$/.test(origin) ? origin : SITE_URL;
    return { error: null, token: await startPayment(choice.plan, months, choice.amount, `${base}/langganan`) };
  } catch (e) {
    console.error("start payment failed:", e instanceof Error ? e.message : "unknown");
    return { error: t("Pembayaran belum bisa dibuka. Coba lagi sebentar lagi.", "The payment can't be opened right now. Try again in a moment.") };
  }
}
