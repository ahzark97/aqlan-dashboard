import { Suspense } from "react";
import { CopyButton } from "@/components/copy-button";
import { GuidePage, guideMeta } from "@/components/guide-page";
import { DEFAULT_BODY, DEFAULT_RULES, FILL_NAMES, HOUSE_BODY, contractParts, fillContract, type FillName } from "@/lib/contract";

export const generateMetadata = () => guideMeta("/contoh-kontrak-kos", "Contoh Kontrak Kos dan Tata Tertib", "Contoh surat perjanjian sewa kamar kost dan rumah kontrakan, lengkap dengan tata tertib. Tinggal salin dan isi. Gratis.");

// The same text a new kos in Kozin starts with (src/lib/contract.ts), with
// blanks to fill in.
const BLANK = Object.fromEntries(FILL_NAMES.map((n) => [n, "…………"])) as Record<FillName, string>;
const kos = fillContract(DEFAULT_BODY, BLANK);
const house = fillContract(HOUSE_BODY, BLANK);

function Paper({ text, copy, name }: { text: string; copy: string; name: string }) {
  return (
    <div>
      <div className="rounded-2xl bg-stone-50 p-4 text-[0.9375rem] ring-1 ring-stone-200 sm:p-6">
        {contractParts(text).map((p, i) =>
          p.head === "title" ? <p key={i} className="mb-3 text-center font-bold text-stone-900">{p.text}</p>
          : p.head === "point" ? <p key={i} className="mt-4 font-semibold text-stone-900">{p.text}</p>
          : p.text ? <p key={i} className="mt-1">{p.text}</p> : null)}
      </div>
      <CopyButton text={text} label={copy} aria-label={`${copy}: ${name}`} className="key key-teal key-small mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold" />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-page" />}>
      <GuidePage
        href="/contoh-kontrak-kos"
        title={["Contoh kontrak kos dan tata tertib", "Sample kos contract and house rules"]}
        intro={["Contoh perjanjian sewa untuk kamar kost dan rumah kontrakan. Salin, isi bagian yang kosong, lalu sesuaikan dengan aturan Anda.", "Sample rental agreements for a kos room and a whole house, in Indonesian. Copy one, fill in the blanks and change it to fit your rules."]}
        cta={["Mau kontraknya terisi sendiri dan ditandatangani dari HP? Ada di paket Pro.", "Want it filled in for you and signed on a phone? That's in the Pro plan."]}
      >
        {(t) => (
          <>
            <p role="note" className="rounded-xl bg-gold-50 px-4 py-3 text-sm font-medium text-gold-700 ring-1 ring-gold-100">{t("Ini contoh umum, bukan nasihat hukum. Untuk nilai besar atau keadaan khusus, minta ahli hukum memeriksanya.", "This is a general example, not legal advice. For large amounts or unusual cases, have a lawyer check it.")}</p>
            <section>
              <h2>{t("Contoh kontrak kamar kos", "Contract for a kos room")}</h2>
              <Paper text={kos} name={t("kamar kos", "kos room")} copy={t("Salin kontrak", "Copy the contract")} />
            </section>
            <section>
              <h2>{t("Contoh tata tertib kos", "House rules for a kos")}</h2>
              <Paper text={DEFAULT_RULES} name={t("tata tertib", "house rules")} copy={t("Salin tata tertib", "Copy the rules")} />
            </section>
            <section>
              <h2>{t("Contoh kontrak rumah kontrakan", "Contract for a whole house")}</h2>
              <Paper text={house} name={t("rumah kontrakan", "whole house")} copy={t("Salin kontrak", "Copy the contract")} />
            </section>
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
        )}
      </GuidePage>
    </Suspense>
  );
}
