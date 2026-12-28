"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { sendNotices } from "@/lib/notices";
import { requireActiveUser, kosFile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type PayState = { error: string | null; field?: string };
export type VoidState = { error: string | null; ok?: boolean };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const MAX_FILE = 5 * 1024 * 1024;

export async function recordPayment(invoiceId: string, _prev: PayState, formData: FormData): Promise<PayState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(invoiceId)) return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };

  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0) return { error: t("Isi jumlah yang dibayar.", "Enter the amount paid."), field: "amount" };
  const paidOn = String(formData.get("paid_on") ?? "");
  if (!DATE.test(paidOn)) return { error: t("Isi tanggal bayar.", "Enter the date paid."), field: "paid_on" };
  const payer = String(formData.get("payer_name") ?? "").trim().slice(0, 80);
  const method = String(formData.get("method") ?? "transfer");
  if (!["transfer", "cash", "qris", "ewallet"].includes(method)) return { error: t("Pilih cara bayar.", "Choose how it was paid.") };
  const methodLabel = method === "ewallet" ? String(formData.get("method_label") ?? "").trim().slice(0, 30) : "";

  const file = formData.get("proof");
  const proof = file instanceof File && file.size > 0 ? file : null;
  if (proof && !TYPES[proof.type]) return { error: t("Bukti harus berupa foto (JPG, PNG, WebP) atau PDF.", "The proof must be a photo (JPG, PNG, WebP) or a PDF."), field: "proof" };
  if (proof && proof.size > MAX_FILE) return { error: t("Ukuran bukti maksimal 5 MB.", "The proof can be at most 5 MB."), field: "proof" };

  const supabase = await createClient();
  let proofPath: string | null = null;
  if (proof) {
    proofPath = await kosFile(`${invoiceId}/${crypto.randomUUID()}.${TYPES[proof.type]}`);
    const { error: upErr } = await supabase.storage.from("payment-proofs").upload(proofPath, proof, { contentType: proof.type });
    if (upErr) return { error: t("Bukti transfer gagal diunggah. Coba lagi, atau simpan tanpa bukti.", "The proof couldn't upload. Try again, or save without proof."), field: "proof" };
  }

  const { data: paymentId, error } = await supabase.rpc("record_payment", {
    p_invoice_id: invoiceId,
    p_amount: amount,
    p_paid_on: paidOn,
    p_payer_name: payer || null,
    p_proof_path: proofPath,
    p_method: method,
    p_method_label: methodLabel || null,
  });
  if (error) {
    if (proofPath) await supabase.storage.from("payment-proofs").remove([proofPath]);
    if (error.code === "PGRST202") return { error: t("Database belum diperbarui (migrasi 0007). Hubungi pengembang.", "The database isn't updated yet (migration 0007). Contact the developer.") };
    const msg = await friendlyError(error.message, t("Gagal mencatat pembayaran. Coba lagi.", "Couldn't record the payment. Try again."));
    return { error: msg, field: /jumlah|sisa/i.test(msg) ? "amount" : /tanggal/i.test(msg) ? "paid_on" : undefined };
  }

  after(() => sendNotices().catch((e) => console.error("notices:", e))); // the email that someone paid
  revalidatePath("/", "layout");
  redirect(`/pembayaran/${invoiceId}?dicatat=${paymentId}`);
}

export async function voidPayment(invoiceId: string, paymentId: string, _prev: VoidState, formData: FormData): Promise<VoidState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa membatalkan pembayaran.", "Only an owner can void a payment.") };
  if (!UUID.test(invoiceId) || !UUID.test(paymentId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: t("Tulis alasan pembatalan.", "Write the reason for voiding.") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_payment", { p_payment_id: paymentId, p_reason: reason });
  if (error) return { error: await friendlyError(error.message, t("Gagal membatalkan pembayaran. Coba lagi.", "Couldn't void the payment. Try again.")) };

  revalidatePath("/", "layout");
  redirect(`/pembayaran/${invoiceId}`);
}
