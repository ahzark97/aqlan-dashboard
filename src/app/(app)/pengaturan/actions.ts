"use server";

import { getT } from "@/lib/i18n";
import { renderAlert, sendEmail, type Digest } from "@/lib/alerts";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type SettingsState = { ok: boolean; error: string | null; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Price fields: [form name, label, smallest allowed, largest allowed]
const PRICES = [
  ["rate_single", ["Sewa single", "Single rent"], 100_000, 50_000_000],
  ["rate_couple", ["Sewa pasutri", "Couple rent"], 100_000, 50_000_000],
  ["booking_dp_amount", ["DP booking", "Booking down payment"], 0, 50_000_000],
  ["security_deposit_amount", ["Deposit", "Deposit"], 0, 50_000_000],
  ["guest_fee_per_night", ["Biaya tamu per malam", "Guest fee per night"], 0, 5_000_000],
] as const;

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { t } = await getT();
  // Re-check the session and role here; never trust the page that called us.
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") {
    return { ok: false, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };
  }

  const propertyName = String(formData.get("property_name") ?? "").trim().replace(/\s+/g, " ");
  const bankName = String(formData.get("bank_name") ?? "").trim();
  const accountNumber = String(formData.get("bank_account_number") ?? "").replace(/[\s-]/g, "");
  const accountHolder = String(formData.get("bank_account_holder") ?? "").trim();
  const emails = String(formData.get("alert_emails") ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (propertyName.length < 2 || propertyName.length > 80) {
    return { ok: false, error: t("Isi nama kos (2–80 huruf).", "Enter the kos name (2–80 characters)."), field: "property_name" };
  }
  if (bankName.length > 60) return { ok: false, error: t("Nama bank terlalu panjang.", "The bank name is too long."), field: "bank_name" };
  if (accountNumber && !/^\d{5,30}$/.test(accountNumber))
    return { ok: false, error: t("Nomor rekening hanya boleh berisi angka (5–30 digit).", "The account number may only contain digits (5–30)."), field: "bank_account_number" };
  if (accountHolder.length > 80) return { ok: false, error: t("Nama pemilik rekening terlalu panjang.", "The account holder's name is too long."), field: "bank_account_holder" };
  if (emails.length > 5) return { ok: false, error: t("Maksimal 5 alamat email.", "At most 5 email addresses."), field: "alert_emails" };
  const badEmail = emails.find((e) => !EMAIL.test(e));
  if (badEmail) return { ok: false, error: t(`Alamat email tidak valid: ${badEmail}`, `Invalid email address: ${badEmail}`), field: "alert_emails" };

  const prices: Record<string, number> = {};
  for (const [name, [labelId, labelEn], min, max] of PRICES) {
    const label = t(labelId, labelEn);
    const value = parseRupiah(formData.get(name));
    if (value == null) return { ok: false, error: t(`${label} belum diisi.`, `${label} is empty.`), field: name };
    if (value < min || value > max) return { ok: false, error: t(
          `${label} di luar batas wajar (Rp${min.toLocaleString("id-ID")}–Rp${max.toLocaleString("id-ID")}).`,
          `${label} is outside the sensible range (Rp${min.toLocaleString("id-ID")}–Rp${max.toLocaleString("id-ID")}).`,
        ), field: name };
    prices[name] = value;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_settings")
    .update({
      property_name: propertyName,
      bank_name: bankName || null,
      bank_account_number: accountNumber || null,
      bank_account_holder: accountHolder || null,
      alert_emails: Array.from(new Set(emails)),
      ...prices,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true)
    .select("id");

  // RLS can silently block an update (0 rows changed) instead of erroring.
  if (error || !data?.length) {
    return { ok: false, error: t("Gagal menyimpan. Coba lagi, atau periksa akses akun Anda.", "Couldn't save. Try again, or check your account's access.") };
  }

  revalidatePath("/", "layout");
  return { ok: true, error: null };
}

export type TestEmailState = { ok: string | null; error: string | null };

// Owner only: send today's alert now, marked as a test, to the saved emails.
export async function sendTestAlert(): Promise<TestEmailState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang bisa mengirim email tes.", "Only an owner can send a test email.") };
  if (!process.env.RESEND_API_KEY) {
    return { ok: null, error: t("Email belum disiapkan: RESEND_API_KEY belum diisi.", "Email isn't set up yet: RESEND_API_KEY is missing.") };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("alert_digest");
  if (error || !data) return { ok: null, error: t("Gagal membaca data. Coba lagi.", "Couldn't read the data. Try again.") };
  const digest = data as Digest;
  if (!digest.emails.length) return { ok: null, error: t("Isi dulu alamat email peringatan, lalu simpan.", "Enter and save an alert email address first.") };
  const mail = renderAlert(digest, { test: true, appUrl: process.env.APP_URL });
  const sendError = await sendEmail(digest.emails, mail);
  if (sendError) return { ok: null, error: t(`Email gagal terkirim: ${sendError}`, `The email didn't send: ${sendError}`) };
  return {
    ok: t(`Email tes terkirim ke ${digest.emails.join(", ")}.`, `Test email sent to ${digest.emails.join(", ")}.`),
    error: null,
  };
}
