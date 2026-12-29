import type { CSSProperties } from "react";
import { GoldWords } from "./gold-words";
import Link from "next/link";
import { House, Lock, SlidersHorizontal, Wallet, DatabaseBackup } from "lucide-react";
import type { T } from "@/lib/i18n-shared";
import { PLANS } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { Rules } from "./rules";
import { MoreOnPhones } from "./more-on-phones";
import { PlanTable } from "./plan-table";
import { StepPicture } from "./step-pictures";
import { SECTION, SectionHead } from "./section-head";

export function Features({ t }: { t: T }) {
  return (
    <section id="fitur" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead move="light" title={t("Kozin *menyiapkan*, aturannya dari Anda.", "Kozin *prepares* it, by your rules.")}>
          {t("Ketuk", "Tap the")} <GoldWords>{t("kata berwarna emas", "gold words")}</GoldWords>{t(", hasilnya langsung ikut berubah.", " and watch the result change.")}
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
      t("Atur properti Anda", "Set up your property"),
      t(
        "Kos atau kontrakan, kamar atau rumahnya, harga sewa, dan rekening Anda.",
        "A kos or houses, its rooms or houses, rent prices and your bank account.",
      ),
    ],
    [
      t("Masukkan penghuni", "Add your tenants"),
      t(
        "Nama, foto KTP, tanggal masuk, dan deposit. Penghuni lama juga bisa.",
        "Name, KTP photo, move-in date and deposit. Current tenants too.",
      ),
    ],
    [
      t("Kirim tagihannya", "Send the bills"),
      t(
        "Muncul sendiri sebelum jatuh tempo. Kirim lewat WhatsApp, tandai lunas.",
        "They appear before they're due. Send them on WhatsApp, mark them paid.",
      ),
    ],
    [
      t("Urus sisanya di sini", "Run the rest from here"),
      t(
        "Tamu menginap dan deposit. Di paket Pro juga biaya, perbaikan, dan untung bersih.",
        "Overnight guests and deposits. On the Pro plan also costs, repairs and net profit.",
      ),
    ],
  ];
  return (
    <section className={SECTION}>
      <div className="relative mx-auto max-w-6xl">
        <SectionHead reveal="rise" title={t("Mulai dalam 4 langkah.", "Get started in 4 steps.")} />
        {/* one sheet, so the road passes behind the words, not through them.
            Each step shows a small piece of the app it leads to. */}
        <ol className="reveal slab grid overflow-hidden rounded-2xl bg-white lg:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} style={{ "--i": i * 2 + 2 } as CSSProperties} className="reveal group/step relative grid grid-cols-[7.5rem_1fr] items-center gap-x-4 p-4 max-lg:border-t max-lg:border-stone-200 max-lg:first:border-t-0 sm:grid-cols-[13rem_1fr] sm:gap-x-6 sm:p-5 lg:block lg:p-6">
              <StepPicture step={i} t={t} />
              <div>
                {/* a line through the numbers: these come one after another */}
                <div aria-hidden="true" className="relative hidden lg:mt-6 lg:block">
                  <span className={"absolute top-1/2 h-px -translate-y-1/2 bg-gold-300 " + (i === 0 ? "left-0" : "-left-6") + " " + (i === steps.length - 1 ? "right-full mr-[-2.25rem]" : "-right-6")} />
                  <span className="relative grid h-9 w-9 place-items-center rounded-full bg-gold-500 font-display text-base font-bold text-on-gold ring-4 ring-white">{i + 1}</span>
                </div>
                <h3 className="text-base leading-tight sm:text-lg lg:mt-4"><span className="text-gold-700 lg:sr-only">{i + 1}. </span>{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Why Kozin and not another app, beside the prices. The same answers, longer,
// are in the FAQ (potongan, aman, kontrakan): keep them in step.
function Reassurance({ t }: { t: T }) {
  const facts = [
    { Icon: Wallet, title: t("Uang sewa langsung ke Anda", "Rent goes straight to you"), body: t("Penghuni membayar ke rekening Anda, tidak pernah lewat Kozin.", "Tenants pay into your account, never through Kozin.") },
    { Icon: Lock, title: t("Foto KTP hanya untuk pemilik", "KTP photos are for owners only"), body: t("Di aplikasi, hanya akun pemilik yang bisa membukanya. Staf tidak bisa.", "In the app, only the owner's account can open them. Staff can't.") },
    { Icon: SlidersHorizontal, title: t("Aturannya punya Anda", "Your own rules"), body: t("Tanggal, denda, diskon, sampai kata-kata pesannya bisa Anda ubah.", "Dates, late fees, discounts, even the wording of messages: you change them.") },
    { Icon: House, title: t("Kost dan kontrakan", "Kos and rental houses"), body: t("Per kamar tiap bulan, atau per rumah sampai 36 bulan.", "By the room each month, or by the house for up to 36 months.") },
  ];
  return (
    <>
    {/* the promise that calms people most, so it is there without a tap */}
    <p className="mx-auto mt-8 flex w-fit max-w-full items-center gap-3 rounded-2xl px-4 py-2.5 glass">
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold-500 text-on-gold"><DatabaseBackup className="h-5 w-5" /></span>
      <span className="min-w-0 leading-snug">
        <span className="block font-semibold text-stone-900">{t("Data Anda bisa diunduh kapan saja", "Download your data any time")}</span>
        <span className="block text-sm text-stone-600">{t("Satu file ZIP: Excel dan foto. Di paket Pro.", "One ZIP file: Excel and photos. With Pro.")}</span>
      </span>
    </p>
    <MoreOnPhones className="mt-4 grid gap-x-6 gap-y-5 rounded-2xl p-5 glass glass-tilt sm:grid-cols-2 sm:p-6" short="max-md:[&>li:nth-child(n+2)]:hidden" label={t("Lihat 3 alasan lagi", "See 3 more reasons")}>
      {facts.map(({ Icon, title, body }) => (
        <li key={title} className="flex items-start gap-4">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-cream"><Icon className="h-5 w-5" /></span>
          <p>
            <span className="block font-semibold text-stone-900">{title}</span>
            <span className="block text-sm text-stone-600">{body}</span>
          </p>
        </li>
      ))}
    </MoreOnPhones>
    </>
  );
}

export function Pricing({ t, open }: { t: T; open: boolean }) {
  return (
    <section id="harga" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead center reveal="soft" title={t("Gratis sampai 10 kamar atau rumah.", "Free up to 10 rooms or houses.")}>
          {t(
            `Lebih banyak? Coba ${trialNames.join(" atau ")} gratis ${trialDays} hari, tanpa kartu kredit. Bayar hanya kalau mau lanjut.${open ? " Setelah daftar, akses dibuka dalam 1–3 hari kerja, dan masa coba baru dihitung sejak akses Anda dibuka." : ""}`,
            `Got more? Try ${trialNames.join(" or ")} free for ${trialDays} days, no credit card. Pay only if you want to keep it.${open ? " After you sign up, you get access within 1–3 working days, and the trial only starts once you're in." : ""}`,
          )}
        </SectionHead>
        <PlanCards open={open} />
        <Reassurance t={t} />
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
