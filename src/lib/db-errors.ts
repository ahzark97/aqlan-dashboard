import "server-only";
import { getLang } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-shared";

// Messages our own database functions raise (supabase/migrations), in
// Indonesian. English versions here; a part matched by (.+) is carried over.
const EN: [RegExp, string][] = [
  [/^Baris (\d+): Kamar ini sudah ada penghuninya\.$/, "Row $1: someone already lives in this room."],
  [/^Baris (\d+): (.+)$/, "Row $1 can't be imported: $2"],
  [/^Sudah ada catatan baru untuk data dari impor ini, jadi tidak bisa dibatalkan sekaligus\.$/, "Something new has been recorded for data from this import, so it can't be undone in one go."],
  [/^Hapus akun sedang ditutup\. Tulis ke info@kozin\.id\.$/, "Account deletion is closed for now. Write to info@kozin.id."],
  [/^Kamar ini disewa harian sampai (.+)\. Pilih tanggal mulai hari itu, atau batalkan sewa hariannya dulu\.$/, "This room is rented by the day until $1. Choose a date from that day on, or cancel the day rent first."],
  [/^Kamar (.+) sudah disewa harian di tanggal itu\.$/, "Room $1 is already rented by the day on those dates."],
  [/^Kamar (.+) sudah dipesan mulai (.+)\.$/, "Room $1 is booked from $2."],
  [/^Kamar (.+) masih ditempati\.$/, "Someone still lives in room $1."],
  [/^Sewa harian belum dinyalakan di Pengaturan\.$/, "Rooms by the day aren't switched on in Settings."],
  [/^Isi tanggal mulai yang benar\.$/, "Enter a valid first day."],
  [/^Tugas keuangan hanya untuk pemilik atau admin\.$/, "Finance tasks are only for an owner or admin."],
  [/^Orang ini tidak ada di tim kos ini\.$/, "This person isn't on this kos's team."],
  [/^Impor ini tidak bisa dibatalkan lagi\.$/, "This import can't be undone any more."],
  [/^Sudah ada pembayaran, dokumen, atau catatan baru untuk penghuni dari impor ini, jadi tidak bisa dibatalkan sekaligus\.$/, "There are new payments, documents or notes for tenants from this import, so it can't be undone in one go."],
  [/^Masih ada pembayaran langganan yang diproses\. Tunggu sampai selesai, lalu coba lagi\.$/, "A subscription payment is still being processed. Wait until it finishes, then try again."],
  [/^Nama kos belum sama\.$/, "The name doesn't match yet."],
  [/^Paket Anda memuat paling banyak (.+) kamar\. Naikkan paket di menu Langganan\.$/, "Your plan holds at most $1 rooms. Upgrade under Subscription."],
  [/^Paket Anda memuat paling banyak (.+) staf\. Naikkan paket di menu Langganan\.$/, "Your plan holds at most $1 staff. Upgrade under Subscription."],
  [/^Paket Anda memuat paling banyak (.+) staf, termasuk undangan yang belum dipakai\. Hentikan akses atau batalkan undangan dulu\.$/, "Your plan holds at most $1 staff, counting invites not used yet. Stop someone's access or cancel an invite first."],
  [/^Undangan ini sudah dipakai atau dibatalkan\.$/, "This invite was already used or cancelled."],
  [/^Masa paket sudah habis\. Perpanjang di menu Langganan\.$/, "Your plan has ended. Renew it under Subscription."],
  [/^Paket Anda masih aktif sampai (.+)\.$/, "Your plan is still active until $1."],
  [/^Kos Anda punya (.+) kamar\. Paket Free paling banyak 10 kamar\.$/, "Your kos has $1 rooms. Free holds at most 10."],
  [/^Paket Free tidak memuat akun staf\. Hentikan dulu aksesnya di Data Kos\.$/, "Free doesn't include staff accounts. Stop their access first."],
  [/^Isi nama kos \(2 sampai 60 huruf\)\.$/, "Enter the kos name (2 to 60 letters)."],
  [/^Isi nama Anda \(2 sampai 60 huruf\)\.$/, "Enter your name (2 to 60 letters)."],
  [/^Isi nama staf \(2 sampai 60 huruf\)\.$/, "Enter the staff member's name (2 to 60 letters)."],
  [/^Beberapa properti dalam satu akun ada di paket Juragan\.$/, "Several properties in one account come with Juragan."],
  [/^Isi nama properti \(2 sampai 60 huruf\)\.$/, "Enter the property's name (2 to 60 letters)."],
  [/^Anda sudah punya properti dengan nama ini\.$/, "You already have a property with this name."],
  [/^Satu akun memuat paling banyak 8 properti\.$/, "One account holds at most 8 properties."],
  [/^Properti yang aktif bisa diganti lagi mulai (.+)\.$/, "You can choose another active property from $1."],
  [/^Akun ini sudah punya kos\.$/, "This account already has a kos."],
  [/^Undangan ini sudah dipakai atau kedaluwarsa\. Minta tautan baru ke pemilik kos\.$/, "This invite was already used or has expired. Ask the kos owner for a new link."],
  [/^Akun ini sudah terhubung ke sebuah kos\. Pakai email lain\.$/, "This account already belongs to a kos. Use another email."],
  [/^Staf tidak ditemukan\.$/, "Staff member not found."],
  [/^Data tidak ditemukan di kos ini\.$/, "Not found in this kos."],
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
  [/^Kamar ini sudah dipesan penghuni lain\.$/, "Someone else has already booked this room."],
  [/^Kamar ini masih ditempati\. Isi rencana keluar penghuninya dulu\.$/, "Someone still lives in this room. Set their planned move-out first."],
  [/^Kamar ini baru kosong (.+)\. Pilih tanggal masuk mulai hari itu\.$/, "This room is free from $1. Pick that day or later."],
  [/^Kamar ini sudah dipesan mulai (.+)\. Ubah atau batalkan pesanan itu dulu\.$/, "This room is booked from $1. Change or cancel that booking first."],
  [/^Paling banyak (.+) kendaraan per penghuni\.$/, "At most $1 vehicles per tenant."],
  [/^Kontrak digital ada di paket Pro\. Naikkan paket di menu Langganan\.$/, "Digital contracts come with Pro. Upgrade under Subscription."],
  [/^Harga kerabat per hari untuk (.+) orang belum diisi\. Isi dulu di Pengaturan\.$/, "The price per day for $1 isn't set. Fill it in under Settings first."],
  [/^Pilih kamar lain yang kosong\.$/, "Choose another, empty room."],
  [/^Kamar (.+) sedang tidak disewakan\.$/, "Room $1 isn't for rent right now."],
  [/^Kamar (.+) masih ditempati\.$/, "Someone still lives in room $1."],
  [/^Kamar (.+) sudah dipesan mulai (.+)\.$/, "Room $1 is booked from $2."],
  [/^Kamar (.+) sudah dipakai kerabat lain di tanggal itu\.$/, "Another relative is using room $1 on those days."],
  [/^Kamar ini dipakai kerabat penghuni sampai (.+)\. Pilih tanggal mulai hari itu\.$/, "A tenant's relative is using this room until $1. Pick that day or later."],
  [/^Tagihannya sudah dibayar, jadi tidak bisa dihapus\.$/, "The bill has a payment, so this can't be deleted."],
  [/^Jumlah orang harus 1 sampai 10\.$/, "People must be 1 to 10."],
  [/^Jumlah hari harus 1 sampai 31\.$/, "Days must be 1 to 31."],
  [/^Penghuni tidak ditemukan\.$/, "Tenant not found."],
  [/^Isi nama lengkap Anda\.$/, "Enter your full name."],
  [/^Tanda tangan belum terbaca\. Coba lagi\.$/, "The signature couldn't be read. Try again."],
  [/^Tautan ini sudah tidak berlaku\. Minta tautan baru ke pemilik kos\.$/, "This link no longer works. Ask the kos owner for a new one."],
  [/^Tugas ini sudah tidak ada\. Muat ulang halaman\.$/, "This task is gone. Reload the page."],
  [/^Laporan penghuni ada di paket Pro ke atas\.$/, "Tenant reports come with Pro and up."],
  [/^Tautan ini tidak berlaku\.$/, "This link doesn't work."],
  [/^Tulis masalahnya, 5 sampai 80 huruf\.$/, "Describe it in 5 to 80 characters."],
  [/^Laporan kamar ini sudah banyak\. Tunggu yang ada selesai, atau hubungi penjaga\.$/, "This room already has many reports. Wait for those, or contact the caretaker."],
  [/^Berkasnya harus PDF, paling besar 3 MB\.$/, "The file must be a PDF of at most 3 MB."],
  [/^Kontrak yang sudah ditandatangani tidak ditemukan\.$/, "No signed contract found."],
  [/^Kontrak ini sudah ditandatangani\.$/, "This contract is already signed."],
  [/^Pilih jenis kendaraan\.$/, "Choose the kind of vehicle."],
  [/^Tempat parkir (.+) sudah penuh \((.+)\)\.$/, "Parking for $1 is full ($2)."],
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
  [/^Bayar di muka paling lama 5 tahun\.$/, "Paying ahead covers at most 5 years."],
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
  // The app is newer than the database: the change comes with the next deploy.
  if (/^Could not find the (function|table)|schema cache/i.test(message)) {
    return (await getLang()) === "en" ? "This works after Kozin's next update. Nothing was changed." : "Ini baru berfungsi setelah Kozin diperbarui. Tidak ada yang berubah.";
  }
  const ours = /^[A-Z][a-z]/.test(message) && !/violates|permission|syntax|column|relation|null value/i.test(message);
  return ours ? dbMessage(message, await getLang()) : fallback;
}
