"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";

export type HandoverState = { error: string | null };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner or staff: the condition of a house at move-in or move-out.
export async function saveHandover(code: string, tenancyId: string, moment: "in" | "out", _prev: HandoverState, form: FormData): Promise<HandoverState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(tenancyId) || !["in", "out"].includes(moment)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  let raw: unknown;
  try { raw = JSON.parse(String(form.get("items") ?? "")); } catch { raw = null; }
  const items = (Array.isArray(raw) ? raw : []).slice(0, 30)
    .map((x) => ({ name: String(x?.name ?? "").trim().slice(0, 40), ok: x?.ok === true, note: x?.ok === true ? "" : String(x?.note ?? "").trim().slice(0, 80) }))
    .filter((x) => x.name);
  if (!items.length) return { error: t("Isi minimal satu hal yang dicek.", "List at least one thing to check.") };
  const day = String(form.get("done_on") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayJakarta()) return { error: t("Isi tanggal, paling lambat hari ini.", "Enter a date, today at the latest.") };
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max) || null;
  const keys = text("keys", 3) === null ? null : Number(form.get("keys"));
  if (keys !== null && (!Number.isInteger(keys) || keys < 0 || keys > 50)) return { error: t("Jumlah kunci 0–50.", "Keys: 0–50.") };
  const supabase = await createClient();
  const { error } = await supabase.from("handovers").upsert(
    { tenancy_id: tenancyId, moment, done_on: day, items, power_meter: text("power_meter", 20), water_meter: text("water_meter", 20), keys, note: text("note", 500), updated_at: new Date().toISOString() },
    { onConflict: "tenancy_id,moment" },
  );
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  revalidatePath(`/kamar/${code}`);
  return { error: null };
}
