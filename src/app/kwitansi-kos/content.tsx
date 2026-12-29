import { signupOpen } from "@/lib/signup";
import type { T } from "@/lib/i18n-shared";
import { ReceiptMaker } from "./maker";

// Shown on the public page and in the app (/alat).
export function Content({ t, app, kos, by }: { t: T; app?: boolean; kos?: string; by?: string }) {
  return (
    <>
      <ReceiptMaker join={app ? undefined : signupOpen() ? "/daftar" : "/#kontak"} kos={kos} by={by} />
      <section>
        <h2>{t("Yang harus ada di kwitansi kos", "What a kos receipt needs")}</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t("Nama yang membayar dan nomor kamarnya.", "Who paid, and their room.")}</li>
          <li>{t("Jumlah dalam angka dan huruf, supaya tidak bisa diubah.", "The amount in figures and in words, so it can't be altered.")}</li>
          <li>{t("Untuk bulan apa. Tulis \"Sewa Januari 2027\", bukan hanya \"sewa\".", "Which month it is for. Write \"Rent January 2027\", not just \"rent\".")}</li>
          <li>{t("Tanggal uang diterima, bukan tanggal jatuh tempo.", "The day the money arrived, not the due date.")}</li>
          <li>{t("Nama dan tanda tangan penerima.", "The name and signature of who received it.")}</li>
        </ul>
      </section>
      <section>
        <h2>{t("Deposit dan DP dibuat terpisah", "Keep deposits and down payments apart")}</h2>
        <p>{t("Deposit harus kembali ke penghuni, jadi jangan digabung dengan sewa dalam satu kwitansi. Kalau digabung, sulit membuktikan berapa yang harus dikembalikan saat ia keluar.", "A deposit goes back to the tenant, so don't put it on the same receipt as the rent. Together, it's hard to show how much to return when they leave.")}</p>
      </section>
    </>
  );
}
