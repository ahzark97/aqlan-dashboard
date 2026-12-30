"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { isOwner } from "@/lib/auth";
import { gatewayReady, priceOf, startPayment } from "@/lib/gateway";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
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

// Which property goes on when the plan holds only one (make_main, 0100).
export async function makeMain(id: string): Promise<string | null> {
  const { t } = await getT();
  const { error } = await (await createClient()).rpc("make_main", { p_property: id });
  if (error) return friendlyError(error.message, t("Belum bisa diganti. Coba lagi.", "Couldn't change it. Try again."));
  refresh();
  return null;
}

// Goes on with Free. The database refuses when the kos doesn't fit.
export async function chooseFree(): Promise<{ error: string | null }> {
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("choose_free_plan");
  if (error) return { error: await friendlyError(error.message, t("Belum bisa pindah paket. Coba lagi.", "Couldn't switch plans. Try again.")) };
  refresh();
  return { error: null };
}
