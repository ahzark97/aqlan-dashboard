import { ComingSoon } from "../coming-soon";

export const metadata = { title: "Laporan Keuangan · Aqlan Residence" };

export default function Page() {
  return (
    <ComingSoon
      title="Laporan Keuangan"
      slice="tahap 8"
      items={[
        "Pendapatan dan pengeluaran per bulan",
        "Tunggakan per penghuni",
        "Deposit yang sedang dipegang (bukan pendapatan)",
      ]}
    />
  );
}
