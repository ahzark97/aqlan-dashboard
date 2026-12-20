"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type PayState = { error: string | null; field?: string };
export type VoidState = { error: string | null; ok?: boolean };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const MAX_FILE = 5 * 1024 * 1024;

// Our own database messages are Indonesian and written for the owner.
function friendly(message: string, fallback: string): string {
  return /^[A-Z][a-z]/.test(message) && !/violates|permission|syntax|column|relation/i.test(message) ? message : fallback;
}

export async function recordPayment(invoiceId: string, _prev: PayState, formData: FormData): Promise<PayState> {
  await requireActiveUser();
  if (!UUID.test(invoiceId)) return { error: "Tagihan tidak dikenal." };

  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0) return { error: "Isi jumlah yang ditransfer.", field: "amount" };
  const paidOn = String(formData.get("paid_on") ?? "");
  if (!DATE.test(paidOn)) return { error: "Isi tanggal transfer.", field: "paid_on" };
  const payer = String(formData.get("payer_name") ?? "").trim().slice(0, 80);

  const file = formData.get("proof");
  const proof = file instanceof File && file.size > 0 ? file : null;
  if (proof && !TYPES[proof.type]) return { error: "Bukti harus berupa foto (JPG, PNG, WebP) atau PDF.", field: "proof" };
  if (proof && proof.size > MAX_FILE) return { error: "Ukuran bukti maksimal 5 MB.", field: "proof" };

  const supabase = await createClient();
  let proofPath: string | null = null;
  if (proof) {
    proofPath = `${invoiceId}/${crypto.randomUUID()}.${TYPES[proof.type]}`;
    const { error: upErr } = await supabase.storage.from("payment-proofs").upload(proofPath, proof, { contentType: proof.type });
    if (upErr) return { error: "Bukti transfer gagal diunggah. Coba lagi, atau simpan tanpa bukti.", field: "proof" };
  }

  const { data: paymentId, error } = await supabase.rpc("record_payment", {
    p_invoice_id: invoiceId,
    p_amount: amount,
    p_paid_on: paidOn,
    p_payer_name: payer || null,
    p_proof_path: proofPath,
  });
  if (error) {
    if (proofPath) await supabase.storage.from("payment-proofs").remove([proofPath]);
    if (error.code === "PGRST202") return { error: "Database belum diperbarui (migrasi 0007). Hubungi pengembang." };
    const msg = friendly(error.message, "Gagal mencatat pembayaran. Coba lagi.");
    return { error: msg, field: /jumlah|sisa/i.test(msg) ? "amount" : /tanggal/i.test(msg) ? "paid_on" : undefined };
  }

  revalidatePath("/", "layout");
  redirect(`/pembayaran/${invoiceId}?dicatat=${paymentId}`);
}

export async function voidPayment(invoiceId: string, paymentId: string, _prev: VoidState, formData: FormData): Promise<VoidState> {
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: "Hanya pemilik yang bisa membatalkan pembayaran." };
  if (!UUID.test(invoiceId) || !UUID.test(paymentId)) return { error: "Data tidak dikenal." };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Tulis alasan pembatalan." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_payment", { p_payment_id: paymentId, p_reason: reason });
  if (error) return { error: friendly(error.message, "Gagal membatalkan pembayaran. Coba lagi.") };

  revalidatePath("/", "layout");
  redirect(`/pembayaran/${invoiceId}`);
}
