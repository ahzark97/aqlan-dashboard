"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type BillState = { error: string | null; field?: string; ok?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const MAX_FILE = 5 * 1024 * 1024;
const CATEGORIES = ["listrik_gedung", "internet", "air_pam", "gaji_penjaga", "lainnya"] as const;

// Our own database messages are Indonesian and written for the owner.
function friendly(message: string, fallback: string): string {
  return /^[A-Z][a-z]/.test(message) && !/violates|permission|syntax|column|relation|null value/i.test(message) ? message : fallback;
}

function done(ok: string): BillState {
  revalidatePath("/bill");
  revalidatePath("/");
  return { error: null, ok };
}

async function owner(): Promise<boolean> {
  const user = await requireActiveUser();
  return user.profile.role === "owner";
}

// Fill in or change the amount and due date of an unpaid bill.
export async function saveBill(id: string, prefix: string, _prev: BillState, formData: FormData): Promise<BillState> {
  await requireActiveUser();
  if (!UUID.test(id)) return { error: "Tagihan tidak dikenal." };
  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0) return { error: "Isi nominal tagihan.", field: `${prefix}-amount` };
  const due = String(formData.get("due_date") ?? "");
  if (due && !DATE.test(due)) return { error: "Tanggal jatuh tempo tidak valid.", field: `${prefix}-due` };

  const supabase = await createClient();
  const { error } = await supabase.from("expenses").update({ amount, due_date: due || null }).eq("id", id);
  if (error) return { error: friendly(error.message, "Gagal menyimpan. Coba lagi.") };
  return done("Tersimpan.");
}

// Mark a bill paid, optionally with a receipt photo.
export async function payBill(id: string, prefix: string, _prev: BillState, formData: FormData): Promise<BillState> {
  await requireActiveUser();
  if (!UUID.test(id)) return { error: "Tagihan tidak dikenal." };
  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0) return { error: "Isi nominal yang dibayar.", field: `${prefix}-pay-amount` };
  const paidOn = String(formData.get("paid_on") ?? "");
  if (!DATE.test(paidOn)) return { error: "Isi tanggal bayar.", field: `${prefix}-paid-on` };

  const file = formData.get("proof");
  const proof = file instanceof File && file.size > 0 ? file : null;
  if (proof && !TYPES[proof.type]) return { error: "Struk harus berupa foto (JPG, PNG, WebP) atau PDF.", field: `${prefix}-proof` };
  if (proof && proof.size > MAX_FILE) return { error: "Ukuran struk maksimal 5 MB.", field: `${prefix}-proof` };

  const supabase = await createClient();
  let proofPath: string | null = null;
  if (proof) {
    proofPath = `bills/${id}/${crypto.randomUUID()}.${TYPES[proof.type]}`;
    const { error: upErr } = await supabase.storage.from("payment-proofs").upload(proofPath, proof, { contentType: proof.type });
    if (upErr) return { error: "Struk gagal diunggah. Coba lagi, atau simpan tanpa struk.", field: `${prefix}-proof` };
  }

  const update: Record<string, unknown> = { amount, paid_on: paidOn };
  if (proofPath) update.proof_path = proofPath;
  const { error } = await supabase.from("expenses").update(update).eq("id", id);
  if (error) {
    if (proofPath) await supabase.storage.from("payment-proofs").remove([proofPath]);
    const msg = friendly(error.message, "Gagal mencatat pembayaran. Coba lagi.");
    return { error: msg, field: /tanggal/i.test(msg) ? `${prefix}-paid-on` : undefined };
  }
  return done("Tercatat lunas.");
}

// Owner only: mark a paid bill unpaid again (e.g. wrong amount or date).
export async function unpayBill(id: string, _prev: BillState): Promise<BillState> {
  void _prev;
  if (!(await owner())) return { error: "Hanya pemilik yang bisa membatalkan status lunas." };
  if (!UUID.test(id)) return { error: "Tagihan tidak dikenal." };
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").update({ paid_on: null }).eq("id", id);
  if (error) return { error: friendly(error.message, "Gagal membatalkan. Coba lagi.") };
  return done("Status lunas dibatalkan.");
}

// A one-off bill this month (e.g. pump repair, gas refill).
export async function addBill(month: string, _prev: BillState, formData: FormData): Promise<BillState> {
  await requireActiveUser();
  if (!/^\d{4}-\d{2}-01$/.test(month)) return { error: "Bulan tidak dikenal." };
  const description = String(formData.get("description") ?? "").trim().slice(0, 80);
  if (!description) return { error: "Isi nama tagihan.", field: "new-description" };
  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0) return { error: "Isi nominal tagihan.", field: "new-amount" };
  const due = String(formData.get("due_date") ?? "");
  if (due && !DATE.test(due)) return { error: "Tanggal tidak valid.", field: "new-due" };
  const paidNow = formData.get("paid_now") === "on";

  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const { error } = await supabase.from("expenses").insert({
    category: "lainnya",
    description,
    period_month: month,
    amount,
    due_date: due || null,
    paid_on: paidNow ? (due && due <= today ? due : today) : null,
  });
  if (error) return { error: friendly(error.message, "Gagal menambah tagihan. Coba lagi.") };
  return done("Tagihan ditambahkan.");
}

// Owner only: remove a one-off bill entered by mistake.
export async function deleteBill(id: string, _prev: BillState): Promise<BillState> {
  void _prev;
  if (!(await owner())) return { error: "Hanya pemilik yang bisa menghapus tagihan." };
  if (!UUID.test(id)) return { error: "Tagihan tidak dikenal." };
  const supabase = await createClient();
  const { data: row } = await supabase.from("expenses").select("recurring_bill_id, proof_path").eq("id", id).maybeSingle();
  if (!row) return { error: "Tagihan tidak ditemukan." };
  if (row.recurring_bill_id) return { error: "Tagihan rutin tidak dihapus. Nonaktifkan di bagian Tagihan rutin." };
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { error: friendly(error.message, "Gagal menghapus. Coba lagi.") };
  if (row.proof_path) await supabase.storage.from("payment-proofs").remove([row.proof_path]);
  return done("Tagihan dihapus.");
}

// Owner only: change a standing bill's usual amount and due day. This
// month's bill is updated too while it is still unpaid.
export async function saveRecurring(id: string, _prev: BillState, formData: FormData): Promise<BillState> {
  if (!(await owner())) return { error: "Hanya pemilik yang bisa mengubah tagihan rutin." };
  if (!UUID.test(id)) return { error: "Tagihan tidak dikenal." };
  const rawAmount = String(formData.get("default_amount") ?? "").trim();
  const amount = rawAmount ? parseRupiah(rawAmount) : null;
  if (rawAmount && (!amount || amount <= 0)) return { error: "Nominal tidak valid.", field: `rec-${id}-amount` };
  const rawDay = String(formData.get("due_day") ?? "").trim();
  const day = rawDay ? Number(rawDay) : null;
  if (rawDay && (!Number.isInteger(day) || day! < 1 || day! > 28)) {
    return { error: "Tanggal jatuh tempo 1–28.", field: `rec-${id}-day` };
  }
  const active = formData.get("is_active") === "on";

  const supabase = await createClient();
  const { error } = await supabase
    .from("recurring_bills")
    .update({ default_amount: amount, due_day: day, is_active: active })
    .eq("id", id);
  if (error) return { error: friendly(error.message, "Gagal menyimpan. Coba lagi.") };

  // Carry the change into this month's bill if it hasn't been paid yet.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const month = today.slice(0, 8) + "01";
  const sync: Record<string, unknown> = {};
  if (amount) sync.amount = amount;
  if (day) sync.due_date = month.slice(0, 8) + String(day).padStart(2, "0");
  if (Object.keys(sync).length) {
    await supabase.from("expenses").update(sync).eq("recurring_bill_id", id).eq("period_month", month).is("paid_on", null);
  }
  return done("Tagihan rutin tersimpan.");
}

// Owner only: add a new standing bill (e.g. sampah, keamanan).
export async function addRecurring(_prev: BillState, formData: FormData): Promise<BillState> {
  if (!(await owner())) return { error: "Hanya pemilik yang bisa menambah tagihan rutin." };
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (!name) return { error: "Isi nama tagihan.", field: "rec-new-name" };
  const category = String(formData.get("category") ?? "lainnya") as (typeof CATEGORIES)[number];
  if (!CATEGORIES.includes(category)) return { error: "Pilih jenis tagihan." };
  const rawAmount = String(formData.get("default_amount") ?? "").trim();
  const amount = rawAmount ? parseRupiah(rawAmount) : null;
  if (rawAmount && (!amount || amount <= 0)) return { error: "Nominal tidak valid.", field: "rec-new-amount" };
  const rawDay = String(formData.get("due_day") ?? "").trim();
  const day = rawDay ? Number(rawDay) : null;
  if (rawDay && (!Number.isInteger(day) || day! < 1 || day! > 28)) return { error: "Tanggal jatuh tempo 1–28.", field: "rec-new-day" };

  const supabase = await createClient();
  const { error } = await supabase.from("recurring_bills").insert({ name, category, default_amount: amount, due_day: day });
  if (error) {
    if (error.code === "23505") return { error: "Nama tagihan itu sudah ada.", field: "rec-new-name" };
    return { error: friendly(error.message, "Gagal menambah. Coba lagi.") };
  }
  await supabase.rpc("generate_monthly_bills");
  return done("Tagihan rutin ditambahkan.");
}
