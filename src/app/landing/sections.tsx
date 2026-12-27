import Link from "next/link";
import type { T } from "@/lib/i18n-shared";
import { PLANS } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { Rules } from "./rules";
import { PlanTable } from "./plan-table";
import { SECTION, SectionHead } from "./section-head";

export function Features({ t }: { t: T }) {
  return (
    <section id="fitur" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Kerjanya otomatis, aturannya dari Anda.", "It works automatically, by your rules.")}>
          {t("Ketuk kata berwarna emas, hasilnya langsung ikut berubah.", "Tap the gold words and watch the result change.")}
        </SectionHead>
        <Rules />
      </div>
    </section>
  );
}

const trialPlans = PLANS.filter((p) => p.trialDays);
const trialDays = trialPlans[0]?.trialDays ?? 0;
const trialNames = trialPlans.map((p) => p.name);

export function Steps({ t }: { t: T }) {
  const steps: [string, string][] = [
    [
      t("Atur kos Anda", "Set up your kos"),
      t(
        "Isi nama kos, lantai dan kamar, harga sewa, dan rekening Anda.",
        "Add your kos name, floors and rooms, rent prices and bank account.",
      ),
    ],
    [
      t("Masukkan penghuni", "Add your tenants"),
      t(
        "Ketuk kamarnya, isi nama, foto KTP, tanggal masuk, dan deposit. Penghuni lama juga bisa.",
        "Tap a room and add the name, KTP photo, move-in date and deposit. Current tenants too.",
      ),
    ],
    [
      t("Kirim tagihannya", "Send the bills"),
      t(
        "Tagihan sewa muncul tiap bulan. Kirim lewat WhatsApp, tandai lunas saat dibayar.",
        "Rent bills appear every month. Send them on WhatsApp, mark them paid when the money comes in.",
      ),
    ],
    [
      t("Urus sisanya di sini", "Run the rest from here"),
      t(
        "Catat biaya operasional, perbaikan, tamu menginap, dan penghuni keluar. Untung bersihnya terhitung sendiri.",
        "Record operating costs, repairs, overnight guests and move-outs. Your net profit adds itself up.",
      ),
    ],
  ];
  return (
    <section className={SECTION}>
      <div className="relative mx-auto max-w-6xl">
        <SectionHead title={t("Mulai dalam 4 langkah.", "Get started in 4 steps.")}>
          {t("Bisa pakai WhatsApp? Berarti bisa pakai Kozin. Salah isi? Ubah saja kapan pun.", "If you can use WhatsApp, you can use Kozin. Typed something wrong? Fix it anytime.")}
        </SectionHead>
        {/* one sheet, so the road passes behind the words, not through them */}
        <ol className="slab grid gap-px overflow-hidden rounded-2xl bg-stone-200 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[1.75rem_1fr] gap-x-3 bg-white p-5 sm:block sm:p-6">
              <span className="font-display text-2xl font-bold leading-tight text-gold-700 sm:text-4xl">{i + 1}</span>
              <div>
                <h3 className="text-lg leading-tight sm:mt-5">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Pricing({ t, open }: { t: T; open: boolean }) {
  return (
    <section id="harga" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead center title={t("Gratis sampai 10 kamar.", "Free up to 10 rooms.")}>
          {t(
            `Kamar lebih banyak? Coba ${trialNames.join(" atau ")} gratis ${trialDays} hari, tanpa kartu kredit. Bayar hanya kalau mau lanjut.`,
            `Got more? Try ${trialNames.join(" or ")} free for ${trialDays} days, no credit card. Pay only if you want to keep it.`,
          )}
        </SectionHead>
        <PlanCards open={open} />
        <PlanTable t={t} />
        <p className="mx-auto mt-6 max-w-3xl text-balance text-center text-sm leading-relaxed text-stone-600">
          {t("Segera = sedang direncanakan, belum ada tanggal, dan belum termasuk di harga sekarang. ", "Soon = planned, with no date yet, and not part of today's price. ")}
          {t("Semua harga dalam Rupiah (IDR), tanpa tambahan biaya transaksi. Baca ", "All prices are in Indonesian Rupiah (IDR), with no added transaction fee. See the ")}
          <Link href="/ketentuan" className="font-semibold text-emerald-800 underline">{t("Ketentuan layanan", "Terms of service")}</Link>
          {t(" dan ", " and the ")}
          <Link href="/pengembalian-dana" className="font-semibold text-emerald-800 underline">{t("Kebijakan pengembalian dana", "Refund policy")}</Link>.
        </p>
      </div>
    </section>
  );
}
