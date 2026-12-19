"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SettingsState = { ok: boolean; error: string | null };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  // Re-check the session and role here; never trust the page that called us.
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") {
    return { ok: false, error: "Hanya pemilik yang boleh mengubah pengaturan." };
  }

  const bankName = String(formData.get("bank_name") ?? "").trim();
  const accountNumber = String(formData.get("bank_account_number") ?? "").replace(/[\s-]/g, "");
  const accountHolder = String(formData.get("bank_account_holder") ?? "").trim();
  const emails = String(formData.get("alert_emails") ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (bankName.length > 60) return { ok: false, error: "Nama bank terlalu panjang." };
  if (accountNumber && !/^\d{5,30}$/.test(accountNumber))
    return { ok: false, error: "Nomor rekening hanya boleh berisi angka (5–30 digit)." };
  if (accountHolder.length > 80) return { ok: false, error: "Nama pemilik rekening terlalu panjang." };
  if (emails.length > 5) return { ok: false, error: "Maksimal 5 alamat email." };
  const badEmail = emails.find((e) => !EMAIL.test(e));
  if (badEmail) return { ok: false, error: `Alamat email tidak valid: ${badEmail}` };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_settings")
    .update({
      bank_name: bankName || null,
      bank_account_number: accountNumber || null,
      bank_account_holder: accountHolder || null,
      alert_emails: Array.from(new Set(emails)),
      updated_at: new Date().toISOString(),
    })
    .eq("id", true)
    .select("id");

  // RLS can silently block an update (0 rows changed) instead of erroring.
  if (error || !data?.length) {
    return { ok: false, error: "Gagal menyimpan. Coba lagi, atau periksa akses akun Anda." };
  }

  revalidatePath("/", "layout");
  return { ok: true, error: null };
}
