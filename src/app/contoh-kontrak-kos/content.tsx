import { signupOpen } from "@/lib/signup";
import type { T } from "@/lib/i18n-shared";
import { SampleContracts } from "./samples";

// Shown on the public page and in the app (/alat).
export function Content({ t, app }: { t: T; app?: boolean }) {
  return (
  <>
    <p role="note" className="rounded-xl bg-gold-50 px-4 py-3 text-sm font-medium text-gold-700 ring-1 ring-gold-100">{t("Ini contoh umum, bukan nasihat hukum. Untuk nilai besar atau keadaan khusus, minta ahli hukum memeriksanya.", "This is a general example, not legal advice. For large amounts or unusual cases, have a lawyer check it.")}</p>
    <SampleContracts join={app ? undefined : signupOpen() ? "/daftar" : "/#kontak"} />
    <section>
      <h2>{t("Yang perlu dicek sebelum tanda tangan", "Check these before signing")}</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>{t("Nama di kontrak sama dengan nama di KTP.", "The name in the contract matches the ID card.")}</li>
        <li>{t("Tanggal jatuh tempo dan jumlah sewa tertulis jelas, bukan hanya diucapkan.", "The due date and the rent are written down, not just said.")}</li>
        <li>{t("Kapan deposit kembali, dan apa saja yang boleh dipotong darinya.", "When the deposit comes back, and what may be taken from it.")}</li>
        <li>{t("Berapa hari sebelumnya penghuni harus memberi tahu kalau mau keluar.", "How many days ahead a tenant has to tell you they're leaving.")}</li>
        <li>{t("Untuk pasutri: data keduanya tercatat.", "For couples: both people are recorded.")}</li>
        <li>{t("Kedua pihak menyimpan salinannya.", "Both sides keep a copy.")}</li>
      </ul>
    </section>
  </>
  );
}
