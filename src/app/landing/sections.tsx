import Link from "next/link";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { LogoMark } from "@/components/logo";
import { Rules } from "./rules";
import { PlanTable } from "./plan-table";
import { SECTION, SectionHead } from "./section-head";
import { Glow } from "./decor";
import { StepPicture } from "./step-picture";
import { Pic } from "@/components/pic";

export function Features({ t }: { t: T }) {
  // What Kozin does besides the six rules. Only things that work today.
  const more = [
    t("Booking dan DP", "Bookings and down payments"),
    t("Deposit terpisah dari sewa", "Deposits kept apart from rent"),
    t("Biaya rutin muncul lagi tiap bulan", "Recurring costs come back every month"),
    t("Perbaikan dan servis AC", "Repairs and AC service"),
    t("Foto KTP dihapus 3 bulan setelah keluar", "ID photos deleted 3 months after move-out"),
    t("Laporan Excel dan PDF", "Excel and PDF reports"),
    t("Email harian kalau ada yang telat", "A daily email when someone is late"),
  ];
  return (
    <section id="fitur" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Kerjanya otomatis, aturannya dari Anda.", "It works automatically, by your rules.")}>
          {t("Ketuk kata berwarna emas, hasilnya langsung ikut berubah.", "Tap the gold words and watch the result change.")}
        </SectionHead>
        <Rules />
        <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2">
          {more.map((m) => <li key={m} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-stone-800 ring-1 ring-stone-200">{m}</li>)}
        </ul>
        <p className="mx-auto mt-6 max-w-2xl text-center text-stone-600">
          {t("Berikutnya: pengingat WhatsApp yang terkirim sendiri. Segera, belum ada tanggal.", "Next: WhatsApp reminders that send themselves. Coming soon, no date yet.")}
        </p>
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
          {t("Tidak perlu jago komputer. Semua bisa diubah lagi nanti.", "No tech skills needed. You can change everything later.")}
        </SectionHead>
        {/* the numbers sit on the cards' top edge, joined by a dotted path;
            on phones each step is one short row, picture left */}
        <ol className="relative grid gap-3 sm:gap-x-5 sm:gap-y-10 sm:pt-5 before:absolute before:inset-x-[12.5%] before:top-5 before:z-10 before:hidden before:border-t-4 before:border-dotted before:border-gold-500 before:-translate-y-1/2 sm:grid-cols-2 lg:grid-cols-4 lg:before:block">
          {steps.map(([title, body], i) => (
            <li key={title} className="slab relative grid grid-cols-[6.5rem_1fr] gap-3.5 rounded-2xl bg-white p-3 sm:flex sm:flex-col sm:gap-0 sm:p-5 sm:pt-10 sm:text-center">
              <span className="key key-gold key-small pointer-events-none absolute! left-1.5 top-1.5 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full font-display text-sm font-bold sm:-top-5 sm:left-[calc(50%-1.25rem)] sm:h-10 sm:w-10 sm:text-lg">{i + 1}</span>
              <div className="order-last self-center sm:order-none sm:self-auto">
                <h3 className="text-lg leading-tight">{title}</h3>
                <p className="mt-1 text-sm text-stone-600 sm:mb-6 sm:mt-2 sm:text-base">{body}</p>
              </div>
              <StepPicture t={t} step={i} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Pricing({ t, lang, open }: { t: T; lang: Lang; open: boolean }) {
  return (
    <section id="harga" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Gratis sampai 10 kamar.", "Free up to 10 rooms.")}>
          {t(
            `Kamar lebih banyak? Coba ${trialNames.join(" atau ")} gratis ${trialDays} hari, tanpa kartu kredit. Bayar hanya kalau mau lanjut.`,
            `Got more? Try ${trialNames.join(" or ")} free for ${trialDays} days, no credit card. Pay only if you want to keep it.`,
          )}
        </SectionHead>
        <div className="relative isolate">
          <Glow warm />
          <PlanCards open={open} />
        </div>
        <PlanTable t={t} />
        <EveryPlan t={t} />
        <p className="mt-6 text-center text-sm text-stone-600">
          {t("Semua harga dalam Rupiah (IDR), tanpa tambahan biaya transaksi. Baca ", "All prices are in Indonesian Rupiah (IDR), with no added transaction fee. See the ")}
          <Link href="/ketentuan" className="font-semibold text-emerald-800 underline">{t("Ketentuan layanan", "Terms of service")}</Link>
          {t(" dan ", " and the ")}
          <Link href="/pengembalian-dana" className="font-semibold text-emerald-800 underline">{t("Kebijakan pengembalian dana", "Refund policy")}</Link>.
        </p>
      </div>
    </section>
  );
}

// What makes Kozin different, in every plan, so the cards can stay short.
function EveryPlan({ t }: { t: T }) {
  const items: [string, string][] = [
    ["calendar", t("Tagih sesuai tanggal masuk tiap penghuni", "Bill on each tenant's own move-in day")],
    ["discount", t("Booking diatur sesuka Anda: harga, DP, promo, diskon", "Bookings your way: set the price, down payment, promo and discount")],
    ["piggy", t("Deposit dicatat terpisah dari uang sewa", "Deposits kept separate from rent")],
    ["shield", t("Foto KTP dihapus 3 bulan setelah penghuni keluar", "ID photos deleted 3 months after move-out")],
  ];
  return (
    <div className="slab mt-8 rounded-2xl bg-white p-6">
      <h3 className="flex items-center gap-3 text-lg"><LogoMark className="h-9 w-9 shrink-0" />{t("Di semua paket, termasuk Free", "In every plan, including Free")}</h3>
      <ul className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(([icon, label]) => (
          <li key={label} className="flex items-center gap-3 text-sm leading-snug text-stone-800">
            <Pic name={icon} className="h-12 w-12 shrink-0" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
