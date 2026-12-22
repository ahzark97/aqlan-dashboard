# Denda telat dan keluar paksa — spec v0.2 (2026-12-22)

Status: **disetujui dan dibangun** (migrasi 0034–0036).

## Masalah

- Telat bayar sekarang hanya terlihat di Dashboard dan email pagi (lewat 3 hari dari jatuh tempo). Tidak ada denda.
- "Keluar kos" bisa dicatat kapan saja, tetapi sewa yang belum dibayar tidak otomatis dipotong dari deposit. Pemilik harus menghitung sendiri dan menulis alasannya.
- Denda dan deposit adalah sumber sengketa paling sering, jadi angkanya harus jelas dan tertulis sebelum ditagih.

## Yang sudah ada (tidak berubah)

- Jatuh tempo per penghuni, bisa digeser (`set_due_date`).
- Pengingat WhatsApp dengan nominal dan rekening.
- `move_out`: tanggal keluar tidak boleh di masa depan; deposit kembali 0 sampai yang sudah dibayar; potongan wajib ada alasan; tagihan sewa setelah tanggal keluar dibatalkan, tagihan sebelum tanggal keluar tetap tercatat sebagai utang.

## Usulan

### 1. Aturan denda (Pengaturan, hanya pemilik)

Satu aturan untuk semua penghuni:

| Pilihan | Contoh |
|---|---|
| Tidak ada denda (bawaan) | — |
| Sekali | Rp50.000 kalau lewat 3 hari |
| Per hari, dengan batas | Rp10.000/hari mulai hari ke-4, maksimal Rp100.000 |

- Masa tenggang (hari) bisa diatur, bawaan 3, sama dengan peringatan Dashboard.
- Aturan baru hanya berlaku untuk tagihan yang jatuh tempo **setelah** aturan disimpan. Tidak berlaku mundur.

### 2. Cara menagih

- Denda jadi **tagihan terpisah** jenis "Denda" (bukan menambah tagihan sewa), supaya sewa tetap bersih di laporan dan denda bisa dihapus sendiri.
- Usulan: **aplikasi menyarankan, pemilik yang menekan "Tagih denda"** di tagihan yang telat. Tidak ada denda yang muncul otomatis tanpa pemilik melihatnya. (Alternatif: dibuat otomatis tiap pagi oleh job harian.)
- Pemilik bisa **menghapus denda** dengan alasan (mis. "transfer sudah dikirim tanggal 5, bank telat").
- Denda per hari berhenti bertambah saat sewa dilunasi.
- Pesan WhatsApp pengingat menyebut denda kalau ada: "Sewa Rp2.100.000 + denda Rp50.000".

### 3. Keluar paksa

- Kalau sewa belum dibayar lewat **N hari** (usulan 14), Dashboard memberi tanda "Pertimbangkan keluar paksa" dan menyediakan pesan peringatan WhatsApp (tanggal terakhir bayar sebelum kamar dikosongkan).
- Tombol **"Keluar paksa"** di halaman kamar (hanya pemilik), dengan langkah konfirmasi:
  1. Tanggal keluar (tidak boleh di masa depan).
  2. Daftar utang: sewa dan denda yang belum dibayar sampai tanggal keluar.
  3. Deposit yang sudah dibayar **otomatis dipakai menutup utang**, mulai dari tagihan terlama. Kalau deposit lebih besar, sisanya dikembalikan; kalau kurang, sisa utang tetap tercatat.
  4. Alasan wajib diisi.
- Riwayat penghuni menandai "Keluar paksa" dan alasannya, supaya terlihat kalau orang yang sama mau menyewa lagi.
- Aplikasi **tidak** mengunci kamar atau mengirim apa pun sendiri: pengosongan kamar tetap urusan pemilik di lapangan.

### 4. Paket

Usulan: aturan denda dan keluar paksa masuk **Basic** ke atas.

## Database (rencana)

- `property_settings`: `late_fee_kind` (none | once | daily), `late_fee_amount`, `late_fee_cap`, `late_fee_grace_days`, `late_fee_since` (tanggal aturan berlaku), `evict_warn_days`.
- `invoices.kind` tambah `'late_fee'`, dengan `parent_invoice_id` ke tagihan sewa.
- Fungsi `charge_late_fee(invoice_id)` dan `waive_late_fee(invoice_id, reason)`, keduanya hanya pemilik (SECURITY INVOKER, RLS pemilik).
- `force_move_out(tenancy_id, end_date, reason)`: seperti `move_out`, ditambah mencatat pembayaran dari deposit ke tagihan yang belum lunas (metode "Potong deposit"), lalu menandai `tenancies.ended_reason = 'forced'`.
- RLS: tabel baru tidak ada; kolom baru ikut RLS tabelnya (pemilik saja).

## Keputusan pemilik (2026-12-22)

1. Denda per hari: **Rp70.000/hari**.
2. **3 hari pertama setelah jatuh tempo tanpa denda**; denda dihitung hari ke-4 sampai ke-7.
3. Batas maksimal = denda × hari sampai tanda keluar paksa (otomatis: Rp70.000 × 4 = **Rp280.000**). Pemilik kos bisa mematikan "otomatis" dan mengisi batas sendiri.
4. Denda dibuat setelah pemilik menekan **Tagih denda** di halaman Bayar.
5. **Hari ke-7 masih belum bayar → tanda keluar paksa** di Dashboard, dengan pesan peringatan WhatsApp.
6. Deposit otomatis menutup utang saat keluar paksa.
7. Paket: **Basic ke atas**.

Semua angka bisa diubah tiap pemilik kos di Pengaturan → Denda telat. Aturan baru berlaku untuk sewa yang jatuh tempo sejak aturan disimpan.
