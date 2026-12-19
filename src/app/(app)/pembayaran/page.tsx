import { ComingSoon } from "../coming-soon";

export const metadata = { title: "Pembayaran · Aqlan Residence" };

export default function Page() {
  return (
    <ComingSoon
      title="Pembayaran Kos"
      slice="tahap 4"
      items={[
        "Tagihan otomatis tiap bulan sesuai tanggal masuk",
        "Tombol Tandai lunas, tanggal transfer, bukti transfer",
        "Status Belum bayar / Terlambat / Lunas dan riwayat pembayaran",
        "Kirim konfirmasi ke grup WhatsApp dan pengingat ke penghuni",
      ]}
    />
  );
}
