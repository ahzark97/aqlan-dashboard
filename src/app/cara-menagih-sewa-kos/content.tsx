import Link from "next/link";
import { signupOpen } from "@/lib/signup";
import type { T } from "@/lib/i18n-shared";
import { CollectMessages } from "./messages";

// Shown on the public page and in the app (/alat).
export function Content({ t, app }: { t: T; app?: boolean }) {
  return (
  <>
    <section>
      <h2>{t("1. Sepakati aturannya sejak awal", "1. Agree on the rules from the start")}</h2>
      <p>{t("Tulis tanggal jatuh tempo, cara bayar, dan apa yang terjadi kalau telat, lalu minta penghuni menyetujuinya sebelum masuk. ", "Write down the due date, how to pay and what happens when it's late, and have the tenant agree before moving in. ")}<Link href={app ? "/alat/kontrak" : "/contoh-kontrak-kos"} className="font-semibold text-emerald-800 underline">{t("Lihat contoh kontraknya", "See the sample contract")}</Link>.</p>
    </section>
    <section>
      <h2>{t("2. Pilih tanggal jatuh tempo yang gampang diingat", "2. Pick a due date that's easy to remember")}</h2>
      <p>{t("Ada dua cara. Sama untuk semua, misalnya tanggal 5, enak untuk Anda karena menagih sekali. Mengikuti tanggal masuk masing-masing, lebih adil untuk penghuni, tapi Anda perlu catatan yang rapi.", "There are two ways. One date for everyone, say the 5th, means you collect once. Each tenant's own move-in date is fairer to them, but you need good records.")}</p>
    </section>
    <section>
      <h2>{t("3. Ingatkan sebelum telat", "3. Remind people before they're late")}</h2>
      <p className="mb-4">{t("Banyak yang telat karena lupa, bukan karena tidak mau. Satu pesan beberapa hari sebelumnya sering sudah cukup. Tulis nama, kamar, jumlah, tanggal, dan rekening supaya tidak perlu bertanya balik.", "Many people are late because they forgot, not because they won't pay. One message a few days ahead is often enough. Include the name, room, amount, date and bank account, so nobody has to ask.")}</p>
      <CollectMessages join={app ? undefined : signupOpen() ? "/daftar" : "/#kontak"} />
    </section>
    <section>
      <h2>{t("4. Tentukan denda yang masuk akal", "4. Set a fair late fee")}</h2>
      <p>{t("Beri kelonggaran beberapa hari dulu, lalu denda kecil per hari dengan batas atas. Tujuannya mengingatkan, bukan menghukum. Denda hanya bisa ditagih kalau sudah disepakati di awal.", "Give a few days' grace, then a small daily fee with a maximum. It's a nudge, not a punishment. Only charge it if you agreed on it beforehand.")}</p>
    </section>
    <section>
      <h2>{t("5. Kalau tetap belum dibayar", "5. If it still isn't paid")}</h2>
      <ol className="list-decimal space-y-2 pl-5">
        <li>{t("Bicara langsung dan tanyakan kendalanya. Cicilan yang jelas tanggalnya lebih baik daripada janji.", "Talk in person and ask what's wrong. Instalments with clear dates beat a promise.")}</li>
        <li>{t("Tulis kesepakatannya di WhatsApp supaya ada catatannya.", "Put what you agreed in a WhatsApp message, so there's a record.")}</li>
        <li>{t("Kalau tidak berhasil, beri tahu secara tertulis sampai kapan kamar bisa ditempati, sesuai kontrak.", "If that doesn't work, say in writing until when they can stay, following the contract.")}</li>
      </ol>
      <p className="mt-3">{t("Jangan mengunci kamar atau menahan barang penghuni secara sepihak, karena bisa jadi masalah hukum untuk Anda. Libatkan RT setempat atau ahli hukum kalau buntu.", "Don't lock the room or hold on to a tenant's belongings on your own: it can get you into legal trouble. Involve the RT (neighbourhood head) or a lawyer if you're stuck.")}</p>
    </section>
    <section>
      <h2>{t("6. Catat dan beri kwitansi", "6. Write it down and give a receipt")}</h2>
      <p>{t("Begitu uang masuk, catat tanggal dan jumlahnya, lalu kirim kwitansi. Penghuni merasa aman, dan Anda tidak perlu menebak siapa yang sudah bayar di akhir bulan.", "When the money arrives, note the date and amount and send a receipt. Tenants feel safe, and you don't have to guess at the end of the month who has paid.")}</p>
    </section>
  </>
  );
}
