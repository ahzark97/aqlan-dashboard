import type { ReactNode } from "react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { AuthBackdrop } from "@/components/auth-backdrop";

const ICONS: Record<string, ReactNode> = {
  map: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M9 14h2v2H9zM13 14h2v2h-2z" /></>,
  wa: <><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12Z" /><path d="M8.5 10.5h7M8.5 13.5h4" /></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  staff: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="m16 11 2 2 4-4" /></>,
  bill: <><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  booking: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="m9 15 2 2 4-4" /></>,
  fix: <><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4Z" /></>,
  receipt: <><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z" /><path d="M9 8h6M9 12h6" /></>,
  guest: <><path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" /><circle cx="7" cy="11" r="2" /></>,
};
const TONES = [
  "bg-cat-online text-cat-online-ink",
  "bg-cat-pay text-cat-pay-ink",
  "bg-cat-net text-cat-net-ink",
  "bg-cat-water text-cat-water-ink",
  "bg-cat-power text-cat-power-ink",
  "bg-cat-other text-cat-other-ink",
];

export function Features({ t }: { t: T }) {
  const items: [string, string, string][] = [
    ["wa", t("Peta kamar, tagihan, dan pengingat WhatsApp", "Room map, bills and WhatsApp reminders"), t("Kamar terisi, kosong, atau dipesan terlihat sekilas. Tagihan sewa dibuat tiap bulan, pengingat tinggal kirim, dan denda telat bisa dihitung otomatis.", "Occupied, empty or booked rooms at a glance. Rent bills are made every month, reminders are ready to send, and late fees can be added automatically.")],
    ["booking", t("Harga per kamar, promo, dan booking", "Per-room prices, promos and bookings"), t("Harga putri, putra, dan pasutri, plus harga khusus untuk kamar yang lebih besar atau punya kamar mandi dalam. Promo, diskon bayar di muka, dan DP booking juga ada.", "Prices for women, men and couples, plus a special price for a bigger room or one with its own bathroom. Promos, pay-ahead discounts and booking deposits too.")],
    ["guest", t("Layanan untuk penghuni", "Services for tenants"), t("Galon, gas, laundry, atau bersih kamar ditagih lewat Kozin. Tamu menginap juga bisa ditagih per malam.", "Water refills, gas, laundry or room cleaning are billed through Kozin. Overnight guests can be charged per night too.")],
    ["staff", t("Fasilitas, perbaikan, dan staf", "Facilities, repairs and staff"), t("Catat fasilitas tiap kamar, meter listrik, dan barang rusak sampai beres. Penjaga kos bisa ikut mencatat tanpa melihat angka keuangan.", "Record each room's facilities, power meter and broken items until fixed. Your caretaker can help log them without seeing the money.")],
    ["lock", t("Dokumen penghuni aman", "Tenant documents kept safe"), t("Simpan KTP dan dokumen lain sesuai aturan kos Anda. Hanya pemilik yang bisa membukanya, dan foto KTP dihapus otomatis setelah penghuni keluar.", "Keep ID cards and other papers your kos asks for. Only owners can open them, and ID photos are deleted automatically after a tenant leaves.")],
    ["receipt", t("Bill gedung dan perawatan", "Building bills and upkeep"), t("Listrik, air, internet, gaji penjaga, sampai tagihan tahunan. Perawatan rutin seperti kuras toren juga diingatkan.", "Power, water, internet, caretaker pay and yearly bills. Regular upkeep like cleaning the water tank gets a reminder too.")],
  ];

  return (
    <section id="fitur" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">
          {t("Mengikuti cara Anda mengelola kos.", "Fits the way you run your kos.")}
        </h2>
        <Highlights t={t} />
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(([icon, title, body], i) => (
            <li key={title} className="rounded-2xl bg-stone-50 p-6 ring-1 ring-stone-200 transition-transform hover:-translate-y-1">
              <span className={"inline-flex h-12 w-12 items-center justify-center rounded-xl " + TONES[i]}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {ICONS[icon]}
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-stone-600">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// The two things Excel gets wrong most: every tenant's own due date, and
// deposits that must come back. Shown big, with a tiny picture each.
function Highlights({ t }: { t: T }) {
  const dues: [string, string, string][] = [
    ["Rina", "3-1", "5"],
    ["Ayu", "2-4", "17"],
    ["Sari & Budi", "2-1", "28"],
  ];
  const deposit: [string, string, string][] = [
    [t("Masuk", "Move in"), t("Deposit diterima", "Deposit received"), "bg-cat-pay text-cat-pay-ink"],
    [t("Tinggal", "Staying"), t("Disimpan, tidak masuk pemasukan", "Held, not counted as income"), "bg-cat-water text-cat-water-ink"],
    [t("Keluar", "Move out"), t("Dikembalikan, potongan ada alasannya", "Returned, deductions explained"), "bg-cat-online text-cat-online-ink"],
  ];
  return (
    <div className="mt-10 grid gap-5 lg:grid-cols-2">
      <div className="rounded-3xl bg-chrome p-7 text-cream ring-1 ring-black/10">
        <p className="inline-flex rounded-full bg-gold-500 px-3 py-1 text-xs font-bold text-on-gold">{t("Jatuh tempo per penghuni", "A due date per tenant")}</p>
        <h3 className="mt-4 font-display text-2xl font-extrabold">{t("Tiap penghuni punya tanggalnya sendiri.", "Every tenant keeps their own date.")}</h3>
        <p className="mt-2 text-chrome-ink/85">
          {t(
            "Masuk tanggal 17? Tagihannya tiap tanggal 17. Tanggal bisa digeser, dan penghuni bisa bayar 3, 6, atau 12 bulan sekaligus dengan potongan dari Anda.",
            "Moved in on the 17th? Billed every 17th. Dates can be moved, and tenants can pay 3, 6 or 12 months at once with a discount you set.",
          )}
        </p>
        <ul className="mt-5 space-y-2">
          {dues.map(([name, room, day]) => (
            <li key={room} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
              <span className="inline-flex h-11 w-11 flex-col items-center justify-center rounded-lg bg-cream text-chrome">
                <span className="text-[10px] font-bold uppercase leading-none">{t("tgl", "day")}</span>
                <span className="font-display text-lg font-extrabold leading-none">{day}</span>
              </span>
              <span className="flex-1 text-sm">{name} <span className="text-chrome-ink/70">· {t("kamar", "room")} {room}</span></span>
              <span className="text-xs text-chrome-ink/70">{t("tiap bulan", "monthly")}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-3xl bg-stone-50 p-7 ring-1 ring-stone-200">
        <p className="inline-flex rounded-full bg-cat-pay px-3 py-1 text-xs font-bold text-cat-pay-ink">{t("Deposit tercatat", "Deposits tracked")}</p>
        <h3 className="mt-4 font-display text-2xl font-extrabold">{t("Uang jaminan jelas dari masuk sampai keluar.", "Deposits clear from move-in to move-out.")}</h3>
        <p className="mt-2 text-stone-600">
          {t(
            "Deposit dicatat terpisah dari pemasukan, jadi Anda tahu berapa yang harus dikembalikan. Saat keluar, potongan untuk kerusakan wajib ditulis alasannya.",
            "Deposits are kept apart from income, so you know what you owe back. At move-out, any deduction needs a written reason.",
          )}
        </p>
        <ol className="mt-5 space-y-2">
          {deposit.map(([step, what, tone]) => (
            <li key={step} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-stone-200">
              <span className={"inline-flex min-w-20 justify-center rounded-lg px-2 py-1.5 text-xs font-bold " + tone}>{step}</span>
              <span className="text-sm text-stone-800">{what}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const trialPlans = PLANS.filter((p) => p.trialDays);
const trialDays = trialPlans[0]?.trialDays ?? 0;
const trialNames = trialPlans.map((p) => p.name);

export function Steps({ t }: { t: T }) {
  const steps: [string, string][] = [
    [t("Daftar", "Sign up"), t(`Buat akun dengan email. Mulai Free, atau coba ${trialNames.join(" atau ")} ${trialDays} hari.`, `Create an account with your email. Start on Free, or try ${trialNames.join(" or ")} for ${trialDays} days.`)],
    [t("Bangun kos Anda", "Build your kos"), t("Tambah lantai dan kamar, pakai kode kamar Anda sendiri, lalu isi harga dan rekening. Panduan menuntun tiap langkah.", "Add floors and rooms with your own room codes, then prices and bank account. The guide walks you through it.")],
    [t("Mulai catat", "Start recording"), t("Tambah penghuni, kirim pengingat WhatsApp, tandai lunas.", "Add tenants, send WhatsApp reminders, mark bills paid.")],
  ];
  return (
    <section className="relative overflow-hidden bg-chrome px-4 py-20 text-cream sm:px-6">
      {/* the same evening kos street as the login page, so the two feel connected */}
      <AuthBackdrop />
      <div className="relative mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Siap pakai dalam 3 langkah.", "Ready in 3 steps.")}</h2>
        <p className="mt-3 max-w-2xl text-chrome-ink/85">
          {t("Tanpa konsultasi, tanpa menunggu dibantu.", "No consultation, no waiting for help.")}
        </p>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative rounded-2xl bg-white p-6 shadow-xl shadow-black/20 ring-1 ring-stone-200">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 font-display text-lg font-extrabold text-on-gold">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold text-stone-900">{title}</h3>
              <p className="mt-2 text-stone-600">{body}</p>
              {i === 1 && <BuildingSample t={t} />}
            </li>
          ))}
        </ol>
        <p className="mt-8 inline-flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-gold-50 px-3 py-1.5 text-sm font-semibold text-gold-700 ring-1 ring-gold-100">{t("Pendaftaran segera dibuka", "Sign-up opens soon")}</span>
          <a href="#kontak" className="inline-flex min-h-11 items-center rounded-xl bg-gold-500 px-5 font-semibold text-on-gold shadow-lg shadow-black/20 hover:bg-gold-400">
            {t("Gabung daftar tunggu", "Join the waitlist")}
          </a>
        </p>
      </div>
    </section>
  );
}

export function Pricing({ t, lang }: { t: T; lang: Lang }) {
  return (
    <section id="harga" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Harga yang tumbuh bersama kos Anda.", "Pricing that grows with your kos.")}</h2>
        <p className="mt-3 max-w-2xl text-stone-600">
          {t(
            `${trialNames.join(" dan ")} bisa dicoba gratis ${trialDays} hari. Tanpa kartu kredit.`,
            `${trialNames.join(" and ")} can be tried free for ${trialDays} days. No credit card.`,
          )}
        </p>
        <PlanCards />
      </div>
    </section>
  );
}

// A tiny building under step 2, like the setup guide's rooms step (made-up kos).
function BuildingSample({ t }: { t: T }) {
  const floors: [number, [string, boolean][]][] = [
    [2, [["2-1", false], ["2-2", false], ["VIP-A", true]]],
    [1, [["1-1", false], ["1-2", false], ["1-3", false]]],
  ];
  return (
    <div aria-hidden="true" className="mt-4">
      <div className="mx-auto h-8 w-[94%] bg-brand [clip-path:polygon(4%_100%,50%_0,96%_100%)]" />
      <div className="space-y-1.5 rounded-md bg-stone-50 p-2 ring-1 ring-stone-200">
        {floors.map(([n, rooms]) => (
          <div key={n} className="flex items-center gap-1.5">
            <span className="w-7 shrink-0 rounded bg-brand py-0.5 text-center text-[10px] font-bold text-cream">L{n}</span>
            {rooms.map(([code, special]) => (
              <span key={code} className={"flex-1 rounded-md py-1 text-center font-display text-[11px] font-bold " + (special ? "bg-gold-50 text-stone-900 ring-2 ring-gold-300" : "bg-cat-online text-cat-online-ink")}>
                {code}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="mx-auto h-1.5 rounded-full bg-emerald-700/70" />
      <p className="mt-2 text-xs text-stone-600">
        <span className="font-semibold text-gold-700">VIP-A</span> · {t("kamar mandi dalam, harga khusus", "own bathroom, special price")}
      </p>
    </div>
  );
}
