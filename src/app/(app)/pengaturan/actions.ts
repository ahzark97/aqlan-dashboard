"use server";

import { isHouse } from "@/lib/house";
import { AHEAD_MAX, RENT_MAX, isRentMonths } from "@/lib/rent-term";
import { normalizeWhatsapp } from "@/lib/phone";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { renderAlert, sendEmail, type Digest } from "@/lib/alerts";
import { SITE } from "@/lib/site";
import { loadDayRent } from "@/lib/day-rent";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dayInMonth, parseRupiah } from "@/lib/format";
import { todayJakarta } from "@/lib/invoices";

export type SettingsState = { ok: boolean; error: string | null; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Price fields: [form name, label, smallest allowed, largest allowed]
const PRICES = [
  ["rate_single", ["Sewa single", "Single rent"], 100_000, 50_000_000],
  ["rate_couple", ["Sewa pasutri", "Couple rent"], 100_000, 50_000_000],
  ["booking_dp_amount", ["DP booking", "Booking down payment"], 0, 50_000_000],
  ["security_deposit_amount", ["Deposit", "Deposit"], 0, 50_000_000],
  ["guest_fee_per_night", ["Tamu per orang per malam", "Guest per person per night"], 0, 5_000_000],
  ["relative_day_rate_one", ["Kerabat 1 orang per hari", "Relative, 1 person per day"], 0, 5_000_000],
  ["relative_day_rate_two", ["Kerabat 2 orang per hari", "Relatives, 2 people per day"], 0, 5_000_000],
  ["agent_commission_amount", ["Komisi agen", "Agent commission"], 0, 50_000_000],
] as const;

// Emails an owner can switch off (migration 0063).
const EMAILS = ["daily", "repairs", "tomorrow", "staff", "ending", "recap", "reports"];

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

  const acTechName = String(formData.get("ac_technician_name") ?? "").trim().slice(0, 80);
  const acTechPhoneRaw = String(formData.get("ac_technician_phone") ?? "").trim();
  const acTechPhone = acTechPhoneRaw ? normalizeWhatsapp(acTechPhoneRaw) : null;
  if (acTechPhoneRaw && !acTechPhone) {
    return { ok: false, error: t("Nomor WhatsApp teknisi tidak valid.", "The technician's WhatsApp number isn't valid."), field: "ac_technician_phone" };
  }
  const caretakerName = String(formData.get("caretaker_name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const caretakerPhoneRaw = String(formData.get("caretaker_phone") ?? "").trim();
  const caretakerPhone = caretakerPhoneRaw ? normalizeWhatsapp(caretakerPhoneRaw) : null;
  if (caretakerPhoneRaw && !caretakerPhone) {
    return { ok: false, error: t("Nomor WhatsApp penjaga tidak valid.", "The caretaker's WhatsApp number isn't valid."), field: "caretaker_phone" };
  }
  const payRaw = String(formData.get("caretaker_pay") ?? "").trim();
  const caretakerPay = payRaw ? parseRupiah(payRaw) : null;
  if (payRaw && (caretakerPay == null || caretakerPay < 0 || caretakerPay > 100_000_000)) {
    return { ok: false, error: t("Gaji penjaga tidak valid.", "The caretaker's pay isn't valid."), field: "caretaker_pay" };
  }
  const payDayRaw = String(formData.get("caretaker_pay_day") ?? "").trim();
  const caretakerPayDay = payDayRaw ? Number(payDayRaw) : null;
  if (caretakerPayDay != null && (!Number.isInteger(caretakerPayDay) || caretakerPayDay < 1 || caretakerPayDay > 31)) {
    return { ok: false, error: t("Tanggal gaji 1–31.", "The pay day must be 1–31."), field: "caretaker_pay_day" };
  }
  const agentName = String(formData.get("agent_name") ?? "").trim().replace(/\s+/g, " ");
  if (agentName.length > 60) return { ok: false, error: t("Nama penerima komisi terlalu panjang.", "The commission recipient's name is too long."), field: "agent_name" };
  const acMonths = Number(formData.get("ac_service_months"));
  if (!Number.isInteger(acMonths) || acMonths < 1 || acMonths > 24) {
    return { ok: false, error: t("Servis AC tiap 1–24 bulan.", "AC service must be every 1–24 months."), field: "ac_service_months" };
  }
  if (propertyName.length < 2 || propertyName.length > 80) {
    return { ok: false, error: t("Isi nama kos (2–80 huruf).", "Enter the kos name (2–80 characters)."), field: "property_name" };
  }
  if (bankName.length > 60) return { ok: false, error: t("Nama bank terlalu panjang.", "The bank name is too long."), field: "bank_name" };
  if (accountNumber && !/^\d{5,30}$/.test(accountNumber))
    return { ok: false, error: t("Nomor rekening hanya boleh berisi angka (5–30 digit).", "The account number may only contain digits (5–30)."), field: "bank_account_number" };
  if (accountHolder.length > 80) return { ok: false, error: t("Nama pemilik rekening terlalu panjang.", "The account holder's name is too long."), field: "bank_account_holder" };
  const alertHour = Number(formData.get("alert_hour") ?? 7);
  const recapHour = formData.has("recap_hour") ? Number(formData.get("recap_hour")) : null; // not in the form before 0079
  if ([alertHour, recapHour ?? 0].some((h) => !Number.isInteger(h) || h < 0 || h > 23)) return { ok: false, error: t("Pilih jam 00–23.", "Pick an hour from 00 to 23."), field: "alert_hour" };
  if (emails.length > 5) return { ok: false, error: t("Maksimal 5 alamat email.", "At most 5 email addresses."), field: "alert_emails" };
  const badEmail = emails.find((e) => !EMAIL.test(e));
  if (badEmail) return { ok: false, error: t(`Alamat email tidak valid: ${badEmail}`, `Invalid email address: ${badEmail}`), field: "alert_emails" };

  const supabase = await createClient();
  const { data: old } = await supabase.from("property_settings").select("rate_single, rate_couple").maybeSingle();
  // Only the prices this kos uses are sent. A rent can't be emptied; the other
  // amounts may stay empty (not used).
  const prices: Record<string, number | null> = {};
  const house = await isHouse();
  const months = Number(formData.get("rent_months"));
  if (house && isRentMonths(months)) prices.rent_months = months;
  if (house && formData.has("renew_days")) {
    const days = Number(formData.get("renew_days"));
    if (!Number.isInteger(days) || days < 7 || days > 180) return { ok: false, error: t("Pengingat 7–180 hari sebelum habis.", "Remind 7–180 days before it ends."), field: "renew_days" };
    prices.renew_days = days;
  }
  for (const [name, [labelId, labelEn], min, most] of PRICES) {
    const max = name === "rate_single" ? RENT_MAX(house) : most;
    if (!formData.has(name)) continue;
    const label = t(labelId, labelEn);
    const value = parseRupiah(formData.get(name));
    if (value == null) {
      if (String(formData.get(name) ?? "").trim()) return { ok: false, error: t(`${label} tidak valid.`, `${label} isn't valid.`), field: name };
      if (!name.startsWith("rate_")) prices[name] = null;
      else if (old?.[name as "rate_single" | "rate_couple"] != null) return { ok: false, error: t(`${label} belum diisi.`, `${label} is empty.`), field: name };
      continue;
    }
    if (value < min || value > max) return { ok: false, error: t(
          `${label} di luar batas wajar (Rp${min.toLocaleString("id-ID")}–Rp${max.toLocaleString("id-ID")}).`,
          `${label} is outside the sensible range (Rp${min.toLocaleString("id-ID")}–Rp${max.toLocaleString("id-ID")}).`,
        ), field: name };
    prices[name] = value;
  }
  // Putra price: only sent when the kos takes single men (Putra or Texas).
  if (formData.has("rate_putra")) {
    const label = t("Sewa putra", "Men's rent");
    const value = parseRupiah(formData.get("rate_putra"));
    if (value == null) return { ok: false, error: t(`${label} belum diisi.`, `${label} is empty.`), field: "rate_putra" };
    if (value < 100_000 || value > 50_000_000) return { ok: false, error: t(`${label} di luar batas wajar (Rp100.000–Rp50.000.000).`, `${label} is outside the sensible range (Rp100.000–Rp50.000.000).`), field: "rate_putra" };
    prices.rate_putra = value;
  }

  // Rooms by the day for the public (0095): first, so that a refusal saves nothing.
  if (formData.has("day_rent")) {
    const on = formData.get("day_rent") === "on", day: (number | null)[] = [];
    for (const name of ["day_rate_one", "day_rate_two"]) {
      const raw = String(formData.get(name) ?? "").trim(), value = raw ? parseRupiah(raw) || null : null;
      if (raw && raw !== "0" && (value === null || value < 1000 || value > 10_000_000)) return { ok: false, error: t("Harga sewa harian antara Rp1.000 dan Rp10.000.000.", "The price per day is between Rp1,000 and Rp10,000,000."), field: name };
      day.push(value);
    }
    if (on && !day[0] && !day[1]) return { ok: false, error: t("Isi harga sewa harian dulu, atau matikan.", "Enter a price per day first, or switch it off."), field: "day_rate_one" };
    const was = await loadDayRent(supabase);
    if (was && (was.on !== on || was.one !== day[0] || was.two !== day[1])) {
      const { error: dayError } = await supabase.rpc("set_day_rent", { p_on: on, p_one: day[0], p_two: day[1] });
      if (dayError) return { ok: false, error: await friendlyError(dayError.message, t("Sewa harian belum tersimpan. Coba lagi.", "Daily rent wasn't saved. Try again.")) };
    }
  }

  const { data, error } = await supabase
    .from("property_settings")
    .update({
      property_name: propertyName,
      ac_technician_name: acTechName || null,
      ac_technician_phone: acTechPhone,
      ac_service_months: acMonths,
      bank_name: bankName || null,
      bank_account_number: accountNumber || null,
      bank_account_holder: accountHolder || null,
      alert_emails: Array.from(new Set(emails)),
      alert_hour: alertHour,
      ...(recapHour !== null ? { recap_hour: recapHour } : {}),
      ...(formData.has("email_switches") ? { email_off: EMAILS.filter((k) => !formData.getAll("email_on").includes(k) && (!["recap", "reports"].includes(k) || formData.has("email_recap"))) } : {}),
      agent_name: agentName,
      caretaker_name: caretakerName || null,
      caretaker_phone: caretakerPhone,
      ...prices,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true)
    .select("id");

  // RLS can silently block an update (0 rows changed) instead of erroring.
  if (error || !data?.length) {
    return { ok: false, error: t("Gagal menyimpan. Coba lagi, atau periksa akses akun Anda.", "Couldn't save. Try again, or check your account's access.") };
  }

  // Caretaker's pay: the monthly "gaji penjaga" bill, so Bill Gedung stays in step.
  if (caretakerPay != null) {
    const { data: bill } = await supabase
      .from("recurring_bills")
      .select("id, default_amount, due_day")
      .eq("category", "gaji_penjaga")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    const { error: billError } = bill
      ? await supabase
          .from("recurring_bills")
          .update({ default_amount: caretakerPay, ...(caretakerPayDay != null ? { due_day: caretakerPayDay } : {}) })
          .eq("id", bill.id)
      : await supabase.from("recurring_bills").insert({
          category: "gaji_penjaga",
          name: "Gaji penjaga kos",
          name_en: "Caretaker's pay",
          default_amount: caretakerPay,
          due_day: caretakerPayDay ?? 1,
          frequency: "monthly",
          is_active: true,
        });
    if (billError) {
      return { ok: false, error: t("Pengaturan tersimpan, tapi gaji penjaga gagal disimpan. Coba lagi.", "Settings saved, but the caretaker's pay couldn't be saved. Try again."), field: "caretaker_pay" };
    }
    // This month's bill follows, as it does from Biaya operasional: unpaid only,
    // and the date only moves to a day that is still ahead.
    if (bill) {
      const dayMoved = caretakerPayDay != null && caretakerPayDay !== bill.due_day;
      if (Number(bill.default_amount) !== caretakerPay || dayMoved) {
        const today = todayJakarta();
        const { data: open } = await supabase.from("expenses").select("id, due_date").eq("recurring_bill_id", bill.id).eq("period_month", today.slice(0, 8) + "01").is("paid_on", null).maybeSingle();
        const due = open?.due_date && dayMoved ? dayInMonth(open.due_date, caretakerPayDay!) : null;
        if (open) {
          const { error: e } = await supabase.from("expenses").update({ amount: caretakerPay, ...(due && due >= today ? { due_date: due } : {}) }).eq("id", open.id);
          if (e) return { ok: false, error: t("Pengaturan tersimpan, tapi tagihan gaji bulan ini belum ikut berubah. Cek di Biaya operasional.", "Settings saved, but this month's pay bill didn't change. Check it in Operating costs."), field: "caretaker_pay" };
        }
      }
    }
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
    return { ok: null, error: t(`Email harian belum aktif. Hubungi Kozin: ${SITE.email}.`, `Daily emails aren't active yet. Contact Kozin: ${SITE.email}.`) };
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

export type DocRulesState = { ok: string | null; error: string | null };

// Owner only: which tenant documents are required, optional or not asked for.
export async function saveDocRules(_prev: DocRulesState, formData: FormData): Promise<DocRulesState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah aturan dokumen.", "Only an owner may change the document rules.") };

  const LEVELS = ["required", "optional", "off"];
  const KEYS: [string, string][] = [
    ["single", "ktp_tenant"], ["single", "other"],
    ["married_couple", "ktp_tenant"], ["married_couple", "ktp_husband"],
    ["married_couple", "marriage_proof"], ["married_couple", "other"],
  ];
  const rows = KEYS.map(([occupant_type, doc_key]) => ({
    occupant_type,
    doc_key,
    level: String(formData.get(`${occupant_type}.${doc_key}`) ?? ""),
  }));
  if (rows.some((r) => !LEVELS.includes(r.level))) return { ok: null, error: t("Pilihan dokumen tidak valid.", "Invalid document choice.") };

  const label = String(formData.get("other_doc_label") ?? "").trim().replace(/\s+/g, " ");
  const otherUsed = rows.some((r) => r.doc_key === "other" && r.level !== "off");
  if (otherUsed && (label.length < 2 || label.length > 40)) {
    return { ok: null, error: t("Beri nama dokumen lain (2–40 huruf), misalnya Surat keterangan kerja.", "Name the other document (2–40 characters), e.g. Employment letter.") };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("document_requirements").upsert(rows);
  if (error) return { ok: null, error: t("Gagal menyimpan aturan dokumen. Coba lagi.", "Couldn't save the document rules. Try again.") };
  const { error: labelError } = await supabase
    .from("property_settings")
    .update({ other_doc_label: label || null })
    .eq("id", true);
  if (labelError) return { ok: null, error: t("Gagal menyimpan nama dokumen lain.", "Couldn't save the other document's name.") };

  revalidatePath("/", "layout");
  return { ok: t("Aturan dokumen disimpan.", "Document rules saved."), error: null };
}

export type PrepayRulesState = { ok: string | null; error: string | null };

// Owner only: discounts for paying several months at once (migration 0031).
// One row per month count, 2–12; an empty value means none.
export async function savePrepayRules(_prev: PrepayRulesState, formData: FormData): Promise<PrepayRulesState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };

  const house = await isHouse();
  const most = house ? AHEAD_MAX : 12;
  const monthsList = formData.getAll("months").map((v) => Number(v));
  const values = formData.getAll("value").map((v) => String(v).trim());
  const kinds = formData.getAll("kind").map((v) => String(v));
  const rows: { months: number; kind: string; value: number }[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < monthsList.length; i++) {
    const months = monthsList[i];
    const kind = kinds[i] ?? "percent";
    const raw = values[i] ?? "";
    if (!Number.isInteger(months) || months < 2 || months > most) return { ok: null, error: house ? t("Bayar di muka paling lama 5 tahun.", "Paying ahead covers at most 5 years.") : t("Bayar di muka hanya untuk 2–12 bulan.", "Prepay is only for 2–12 months.") };
    if (seen.has(months)) return { ok: null, error: t(`${months} bulan muncul dua kali.`, `${months} months appears twice.`) };
    seen.add(months);
    if (!raw) continue;
    const value = kind === "percent" ? Number(raw.replace(",", ".")) : parseRupiah(raw);
    if (kind === "percent" && (!Number.isInteger(value) || (value as number) < 1 || (value as number) > 90)) {
      return { ok: null, error: t(`Potongan ${months} bulan: persen 1–90.`, `${months}-month discount: percent 1–90.`) };
    }
    if (kind === "amount" && (!value || value < 1000 || value > 50_000_000)) {
      return { ok: null, error: t(`Potongan ${months} bulan: isi rupiah yang valid.`, `${months}-month discount: enter a valid amount.`) };
    }
    if (kind !== "percent" && kind !== "amount") return { ok: null, error: t("Jenis potongan tidak valid.", "Invalid discount type.") };
    rows.push({ months, kind, value: value as number });
  }

  const supabase = await createClient();
  const { error: delError } = await supabase.from("prepay_rules").delete().gte("months", 1);
  if (delError) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  if (rows.length) {
    const { error } = await supabase.from("prepay_rules").insert(rows);
    if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: t("Potongan bayar di muka disimpan.", "Prepay discounts saved."), error: null };
}

export type LateFeeState = { ok: string | null; error: string | null };

// Owner only: who does which kind of work (docs/TASKS-SPEC.md).
export async function saveJobPeople(who: Record<string, string>): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.");
  const id = (k: string) => (/^[0-9a-f-]{36}$/i.test(who[k] ?? "") ? who[k] : null);
  const { error } = await (await createClient()).rpc("set_job_people", { p_clean: id("clean"), p_money: id("money"), p_home: id("home"), p_repair: id("repair") });
  if (error) return friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again."));
  revalidatePath("/", "layout");
  return null;
}

// Owner only: the late fee rule (docs/LATE-FEE-SPEC.md). Turning it on sets
// late_fee_since to today, so it never charges bills that were due before.
export async function saveLateFee(_prev: LateFeeState, formData: FormData): Promise<LateFeeState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };

  const kind = String(formData.get("late_fee_kind") ?? "none");
  if (!["none", "once", "daily"].includes(kind)) return { ok: null, error: t("Pilih bentuk denda.", "Choose a fee type.") };
  const amount = parseRupiah(formData.get("late_fee_amount")) ?? 0;
  const cap = parseRupiah(formData.get("late_fee_cap"));
  const grace = Number(formData.get("grace_days"));
  const warn = Number(formData.get("evict_warn_days"));
  if (!Number.isInteger(grace) || grace < 0 || grace > 30) return { ok: null, error: t("Hari tanpa denda: 0–30.", "Days with no fee: 0–30.") };
  if (!Number.isInteger(warn) || warn < 3 || warn > 90) return { ok: null, error: t("Tanda keluar paksa: 3–90 hari.", "Forced move-out warning: 3–90 days.") };
  if (kind !== "none" && (amount < 1000 || amount > 10_000_000)) return { ok: null, error: t("Isi nominal denda yang valid.", "Enter a valid fee amount.") };
  if (kind === "daily" && cap != null && cap < amount) return { ok: null, error: t("Batas maksimal harus lebih besar dari denda per hari.", "The cap must be at least the daily fee.") };

  const supabase = await createClient();
  const { data: cur } = await supabase.from("property_settings").select("late_fee_kind, late_fee_since").eq("id", true).maybeSingle();
  const today = todayJakarta();
  const since = kind === "none" ? null : cur?.late_fee_kind !== "none" && cur?.late_fee_since ? cur.late_fee_since : today;
  const { error } = await supabase
    .from("property_settings")
    .update({
      late_fee_kind: kind,
      late_fee_amount: kind === "none" ? 0 : amount,
      late_fee_cap: kind === "daily" ? cap ?? null : null,
      late_fee_since: since,
      overdue_grace_days: grace,
      evict_warn_days: warn,
    })
    .eq("id", true);
  if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  revalidatePath("/", "layout");
  return { ok: kind === "none" ? t("Denda dimatikan.", "Late fees turned off.") : t("Aturan denda disimpan.", "Late fee rule saved."), error: null };
}
