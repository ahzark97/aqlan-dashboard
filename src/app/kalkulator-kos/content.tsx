import { signupOpen } from "@/lib/signup";
import type { T } from "@/lib/i18n-shared";
import { Calculator, type Start } from "./calculator";

// Shown on the public page and in the app (/alat).
export function Content({ t, start, app }: { t: T; start?: Start; app?: boolean }) {
  return (
  <>
    <Calculator start={start} join={app ? undefined : signupOpen() ? "/daftar" : "/#kontak"} />
    <section>
      <h2>{t("Cara membaca hasilnya", "Reading the result")}</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li><b>{t("Untung bersih", "Net profit")}</b> {t("adalah sewa yang masuk dikurangi semua biaya. Deposit tidak dihitung, karena itu uang penghuni yang harus kembali.", "is the rent you receive minus every cost. Deposits don't count: that's the tenant's money, and it goes back.")}</li>
        <li><b>{t("Kamar terisi", "Rooms occupied")}</b> {t("jarang 100% sepanjang tahun. Kalau tiap kamar kosong satu bulan dalam setahun, isinya sekitar 90%.", "is rarely 100% all year. If each room is empty one month a year, you're at about 90%.")}</li>
        <li><b>{t("Balik modal", "Money back")}</b> {t("di sini belum memperhitungkan cicilan bank, pajak, dan kenaikan harga. Anggap sebagai perkiraan kasar.", "leaves out bank loans, tax and rising prices. Treat it as a rough estimate.")}</li>
      </ul>
    </section>
    <section>
      <h2>{t("Biaya yang sering lupa dihitung", "Costs that are easy to forget")}</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>{t("Servis AC, biasanya beberapa bulan sekali untuk tiap unit.", "AC service, usually every few months for each unit.")}</li>
        <li>{t("Komisi untuk orang yang mencarikan penghuni.", "Commission for whoever finds you a tenant.")}</li>
        <li>{t("Kamar kosong saat dibersihkan atau diperbaiki sebelum penghuni berikutnya.", "Days a room stands empty while you clean or repair it for the next tenant.")}</li>
        <li>{t("Barang yang rusak dan harus diganti: kasur, shower, kunci.", "Things that break and need replacing: mattress, shower, locks.")}</li>
        <li>{t("Pajak dan iuran lingkungan.", "Tax and neighbourhood fees.")}</li>
      </ul>
    </section>
    <section>
      <h2>{t("Kalau untungnya kecil", "If the profit is small")}</h2>
      <p>{t("Lihat dulu kamar kosong, bukan harga. Satu kamar Rp1.500.000 yang kosong 10 hari berarti hilang sekitar Rp500.000. Mengisi kamar lebih cepat sering lebih berpengaruh daripada menaikkan sewa. Setelah itu baru periksa biaya terbesar Anda.", "Look at empty rooms first, not the price. A Rp1.500.000 room that's empty for 10 days costs you about Rp500.000. Filling rooms faster often matters more than raising the rent. After that, check your biggest cost.")}</p>
    </section>
  </>
  );
}
