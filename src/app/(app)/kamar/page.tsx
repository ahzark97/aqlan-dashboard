import { ComingSoon } from "../coming-soon";

export const metadata = { title: "Kamar & Penghuni · Aqlan Residence" };

export default function Page() {
  return (
    <ComingSoon
      title="Kamar & Penghuni"
      slice="tahap 2–3"
      items={[
        "13 kamar per lantai dengan status kosong / terisi / dipesan / keluarga",
        "Data penghuni, tipe single atau pasutri, tanggal masuk = tanggal jatuh tempo",
        "Unggah KTP (dan buku nikah + KTP suami untuk pasutri)",
        "Pesan kamar dengan DP, pindah kamar, keluar kos dan pengembalian deposit",
      ]}
    />
  );
}
