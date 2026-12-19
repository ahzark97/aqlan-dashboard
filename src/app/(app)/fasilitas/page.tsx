import { ComingSoon } from "../coming-soon";

export const metadata = { title: "Fasilitas & Inventaris · Aqlan Residence" };

export default function Page() {
  return (
    <ComingSoon
      title="Fasilitas & Inventaris"
      slice="tahap 7"
      items={[
        "Daftar fasilitas standar di 13 kamar dan area bersama",
        "Checklist kondisi: tersedia, rusak, perlu perbaikan, perlu penggantian",
        "Tanggal pembelian dan penggantian, biaya perbaikan",
      ]}
    />
  );
}
