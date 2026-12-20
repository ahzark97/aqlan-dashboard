import "server-only";
import { getLang } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-shared";

// Messages our own database functions raise (supabase/migrations), in
// Indonesian. English versions here; a part matched by (.+) is carried over.
const EN: [RegExp, string][] = [
  [/^Buku nikah belum diunggah atau belum diverifikasi\.$/, "The marriage book hasn't been uploaded or checked yet."],
  [/^Bulan dan jenis tagihan tidak bisa diubah\.$/, "A bill's month and type can't be changed."],
  [/^Catat keluar pada hari penghuni benar-benar keluar \(tanggal tidak boleh di masa depan\)\.$/, "Record the move-out on the day the tenant actually leaves (the date can't be in the future)."],
  [/^Check-in paling cepat 7 hari sebelum tanggal masuk \((.+)\)\.$/, "Check-in can be at most 7 days before the move-in date ($1)."],
  [/^Deposit dikembalikan harus antara 0 dan (.+) \(deposit yang sudah dibayar\)\.$/, "The deposit returned must be between 0 and $1 (the deposit paid)."],
  [/^Deposit hanya bisa dikoreksi untuk penghuni yang masih tinggal atau memesan\.$/, "A deposit can only be corrected for a tenant who is living here or has booked."],
  [/^Hanya pemilik yang bisa membatalkan pembayaran\.$/, "Only an owner can void a payment."],
  [/^Hanya pemilik yang bisa membatalkan status lunas\.$/, "Only an owner can undo a paid status."],
  [/^Hanya pemilik yang bisa mencatat penghuni keluar\.$/, "Only an owner can record a move-out."],
  [/^Hanya pemilik yang bisa mengoreksi deposit\.$/, "Only an owner can correct a deposit."],
  [/^Hanya pesanan \(booked\) yang bisa dibatalkan\.$/, "Only a booking can be cancelled."],
  [/^Hanya pesanan \(dipesan\) yang bisa check-in\.$/, "Only a booking can check in."],
  [/^Isi nama tagihan\.$/, "Enter the bill name."],
  [/^Jumlah melebihi sisa tagihan \((.+)\)\.$/, "The amount is more than what is left on the bill ($1)."],
  [/^Jumlah melebihi sisa tagihan\.$/, "The amount is more than what is left on the bill."],
  [/^Jumlah pembayaran harus lebih dari 0\.$/, "The payment amount must be more than 0."],
  [/^KTP penyewa belum diunggah atau belum diverifikasi\.$/, "The tenant's KTP hasn't been uploaded or checked yet."],
  [/^KTP suami belum diunggah atau belum diverifikasi\.$/, "The husband's KTP hasn't been uploaded or checked yet."],
  [/^Kamar (.+) tidak disewakan \((.+)\)\.$/, "Room $1 isn't for rent ($2)."],
  [/^Kamar ini masih ditempati penghuni lain\.$/, "Someone else still lives in this room."],
  [/^Pembayaran tidak bisa diedit\. Batalkan lalu catat ulang\.$/, "Payments can't be edited. Void it and record it again."],
  [/^Pembayaran tidak ditemukan atau sudah dibatalkan\.$/, "Payment not found, or already voided."],
  [/^Pembayaran yang sudah dibatalkan tidak bisa diubah\.$/, "A voided payment can't be changed."],
  [/^Penghuni aktif tidak ditemukan\.$/, "No current tenant found."],
  [/^Penghuni lama harus punya tanggal masuk hari ini atau sebelumnya\.$/, "An existing tenant needs a move-in date of today or earlier."],
  [/^Penyewaan aktif tidak ditemukan\.$/, "No current stay found."],
  [/^Pilih kondisi barang saat dicek\.$/, "Choose the item's condition when checking it."],
  [/^Pilihan koreksi tidak dikenal\.$/, "Unknown correction choice."],
  [/^Tagihan ini sudah (.+) dan tidak bisa menerima pembayaran\.$/, "This bill is already $1 and can't take payments."],
  [/^Tagihan ini sudah dibatalkan\.$/, "This bill has been cancelled."],
  [/^Tagihan ini sudah lunas\.$/, "This bill is already paid."],
  [/^Tagihan sudah lunas\. Batalkan lunas dulu untuk mengubah nominal atau tanggal\.$/, "The bill is paid. Undo paid first to change the amount or date."],
  [/^Tagihan tidak ditemukan\.$/, "Bill not found."],
  [/^Tanggal bayar tidak boleh di masa depan\.$/, "The payment date can't be in the future."],
  [/^Tanggal keluar harus setelah tanggal masuk \((.+)\)\.$/, "The move-out date must be after the move-in date ($1)."],
  [/^Tanggal pindah harus setelah tanggal masuk\.$/, "The move date must be after the move-in date."],
  [/^Tanggal tidak boleh di masa depan\.$/, "The date can't be in the future."],
  [/^Tanggal transfer tidak boleh di masa depan\.$/, "The transfer date can't be in the future."],
  [/^Tidak ada tagihan deposit untuk dikoreksi\.$/, "There is no deposit bill to correct."],
  [/^Tidak diizinkan\.$/, "Not allowed."],
  [/^Tulis alasan koreksi\.$/, "Write the reason for the correction."],
  [/^Tulis alasan pembatalan\.$/, "Write the reason for cancelling."],
  [/^Tulis alasan potongan deposit\.$/, "Write why part of the deposit is kept."],
  [/^Ubah kondisi barang lewat pemeriksaan atau perbaikan, supaya tercatat di riwayat\.$/, "Change an item's condition through a check or repair, so it's kept in the history."],
];

// Status words that can appear inside a message ("sudah lunas").
const WORDS: Record<string, string> = { lunas: "paid", dibatalkan: "cancelled", batal: "cancelled", void: "voided" };

export function dbMessage(message: string, lang: Lang): string {
  if (lang !== "en") return message;
  for (const [re, en] of EN) {
    const m = message.match(re);
    if (m) return en.replace(/\$(\d)/g, (_, i: string) => WORDS[m[Number(i)]] ?? m[Number(i)]);
  }
  return message;
}

// Our own messages pass through (translated); anything technical becomes
// the fallback, which the caller already wrote in the chosen language.
export async function friendlyError(message: string, fallback: string): Promise<string> {
  const ours = /^[A-Z][a-z]/.test(message) && !/violates|permission|syntax|column|relation|null value/i.test(message);
  return ours ? dbMessage(message, await getLang()) : fallback;
}
