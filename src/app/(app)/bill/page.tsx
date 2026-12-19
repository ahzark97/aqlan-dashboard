import { ComingSoon } from "../coming-soon";

export const metadata = { title: "Bill Bulanan · Aqlan Residence" };

export default function Page() {
  return (
    <ComingSoon
      title="Bill Bulanan"
      slice="tahap 6"
      items={[
        "Listrik gedung (PLN), Internet IndiHome, Air PAM, Gaji penjaga kos",
        "Nominal, jatuh tempo, tanggal bayar dan foto struk",
        "Nominal dan jatuh tempo diisi setelah satu bulan berjalan",
      ]}
    />
  );
}
