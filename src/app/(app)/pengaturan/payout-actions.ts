"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type PayoutState = { ok: string | null; error: string | null };

const KINDS = ["bank", "ewallet", "qris"] as const;

// Owner only: replace the extra ways to pay (up to 2) with what the form sent.
export async function savePayouts(_prev: PayoutState, formData: FormData): Promise<PayoutState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };

  const kinds = formData.getAll("kind").map(String);
  const names = formData.getAll("name").map((v) => String(v).trim().replace(/\s+/g, " "));
  const numbers = formData.getAll("number").map((v) => String(v).replace(/[\s.-]/g, ""));
  const holders = formData.getAll("holder").map((v) => String(v).trim().replace(/\s+/g, " "));
  if (kinds.length > 2) return { ok: null, error: t("Maksimal 2 cara bayar tambahan.", "At most 2 extra ways to pay.") };

  const rows = [];
  for (const [i, kind] of kinds.entries()) {
    if (!KINDS.includes(kind as (typeof KINDS)[number])) return { ok: null, error: t("Pilih jenisnya.", "Choose the type.") };
    const name = names[i] ?? "";
    if (name.length < 2 || name.length > 60)
      return { ok: null, error: kind === "qris" ? t("Tulis catatan QRIS, mis. \"QRIS, minta ke penjaga\".", "Write a QRIS note, e.g. \"QRIS, ask the caretaker\".") : t("Isi nama bank atau e-wallet.", "Enter the bank or e-wallet name.") };
    const number = kind === "qris" ? null : numbers[i] || null;
    if (kind !== "qris" && (!number || !/^\d{5,30}$/.test(number)))
      return { ok: null, error: t(`Nomor ${name} hanya angka (5–30 digit).`, `${name}'s number may only contain digits (5–30).`) };
    const holder = kind === "qris" ? null : (holders[i] || "").slice(0, 80) || null;
    rows.push({ kind, name, number, holder, sort_order: (i + 1) * 10 });
  }

  const supabase = await createClient();
  const { error: delErr } = await supabase.from("payout_accounts").delete().not("id", "is", null);
  if (delErr) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  if (rows.length) {
    const { error } = await supabase.from("payout_accounts").insert(rows);
    if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: t("Cara bayar disimpan.", "Ways to pay saved."), error: null };
}
