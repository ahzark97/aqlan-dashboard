import Link from "next/link";
import type { ReactNode } from "react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { LogoMark } from "@/components/logo";
import { FeatureTiles } from "./feature-tiles";
import { SECTION, SectionHead } from "./section-head";
import { Glow } from "./decor";
import { BillSample, FRAME, TenantSample } from "@/components/step-art";
import { BadgePercent, CalendarDays, PiggyBank, ShieldCheck } from "lucide-react";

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
  // The app's main jobs: a title, one line, and tags of two or three words.
  const items: [string, string, string, string[]][] = [
    ["map", t("Kamar & penghuni", "Rooms & tenants"), t("Semua kamar dalam satu peta.", "Every room on one map."),
      [t("Peta per lantai", "Map by floor"), t("Data & dokumen", "Details & papers"), t("Pindah kamar", "Room changes"), t("Dokumen pasutri", "Couples' papers")]],
    ["wa", t("Tagihan WhatsApp", "WhatsApp bills"), t("Dibuat otomatis tiap bulan.", "Made for you every month."),
      [t("Pengingat sekali ketuk", "One-tap reminders"), t("Denda telat", "Late fees"), t("Air, parkir, wifi", "Water, parking, wifi"), t("Pesan bisa diubah", "Your own wording")]],
    ["booking", t("Harga fleksibel", "Flexible prices"), t("Beda kamar, beda harga.", "Different room, different price."),
      [t("Putri, putra, pasutri", "Women, men, couples"), t("Kamar khusus", "Special rooms"), t("Promo", "Promos"), t("Diskon bayar di muka", "Pay-ahead discounts")]],
    ["chart", t("Biaya & laporan", "Costs & reports"), t("Tahu untung tiap bulan.", "Know your profit every month."),
      [t("Listrik, air, gaji", "Power, water, pay"), t("Pemasukan per kamar", "Income per room"), t("Unduh ke Excel", "Excel download")]],
    ["fix", t("Fasilitas", "Facilities"), t("Barang dan perbaikan tercatat.", "Items and repairs on record."),
      [t("Barang + foto", "Items + photos"), t("Biaya perbaikan", "Repair costs"), t("Galon & laundry", "Water & laundry"), t("Tamu menginap", "Overnight guests")]],
    ["lock", t("Aman untuk staf", "Safe for staff"), t("Uang hanya dilihat pemilik.", "Only the owner sees the money."),
      [t("Akun staf", "Staff accounts"), t("KTP terkunci", "Locked ID photos"), t("Foto KTP lama dihapus", "Old ID photos deleted")]],
  ];
  return (
    <section id="fitur" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Mengikuti cara Anda mengelola kos.", "Fits the way you run your kos.")} />
        <Highlights t={t} />
        <FeatureTiles
          items={items.map(([icon, title, line, tags], i) => ({
            title, line, tags, tone: TONES[i],
            icon: (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {ICONS[icon]}
              </svg>
            ),
          }))}
        />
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
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="flex flex-col rounded-2xl bg-white p-6 ring-1 ring-stone-200">
        <h3 className="text-lg">{t("Tiap penghuni punya tanggalnya sendiri.", "Every tenant keeps their own date.")}</h3>
        <p className="mt-2 text-stone-600">
          {t(
            "Masuk tanggal 17? Tagihannya tiap tanggal 17. Tanggal bisa digeser.",
            "Moved in on the 17th? Billed every 17th. Dates can be moved.",
          )}
        </p>
        <ul className="mt-auto space-y-2 pt-5">
          {dues.map(([name, room, day]) => (
            <li key={room} className="flex min-h-15 items-center gap-3 rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
              <span className="inline-flex h-11 w-11 flex-col items-center justify-center rounded-lg bg-brand text-cream">
                <span className="text-[11px] font-bold uppercase leading-none">{t("tgl", "day")}</span>
                <span className="font-display text-lg font-bold leading-none">{day}</span>
              </span>
              <span className="flex-1 text-sm">{name} <span className="text-stone-600">· {t("kamar", "room")} {room}</span></span>
              <span className="text-xs text-stone-600">{t("tiap bulan", "monthly")}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col rounded-2xl bg-white p-6 ring-1 ring-stone-200">
        <h3 className="text-lg">{t("Uang jaminan jelas dari masuk sampai keluar.", "Deposits clear from move-in to move-out.")}</h3>
        <p className="mt-2 text-stone-600">
          {t(
            "Dicatat terpisah dari pemasukan, jadi Anda tahu berapa yang harus dikembalikan.",
            "Kept apart from income, so you know what you owe back.",
          )}
        </p>
        <ol className="mt-auto space-y-2 pt-5">
          {deposit.map(([step, what, tone]) => (
            <li key={step} className="flex min-h-15 items-center gap-3 rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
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

export function Steps({ t, open }: { t: T; open: boolean }) {
  const steps: [string, string][] = [
    [
      t("Atur kos Anda", "Set up your kos"),
      t(
        "Isi nama kos, lantai dan kamar, harga sewa, dan rekening bank. Bisa diubah kapan saja.",
        "Add your kos name, floors and rooms, rent prices and bank account. Change it any time.",
      ),
    ],
    [
      t("Masukkan penghuni", "Add your tenants"),
      t(
        "Ketuk kamar, isi nama, foto KTP, tanggal masuk, dan deposit. Penghuni lama juga bisa dimasukkan.",
        "Tap a room, add their name, KTP photo, move-in date and deposit. Current tenants can be added too.",
      ),
    ],
    [
      t("Tagih tiap bulan", "Bill every month"),
      t(
        "Tagihan dibuat otomatis tiap bulan. Kirim lewat WhatsApp, tandai lunas saat uang masuk.",
        "Bills are made for you every month. Send them by WhatsApp, mark them paid when the money comes in.",
      ),
    ],
  ];
  return (
    <section className={SECTION}>
      <div className="relative mx-auto max-w-6xl">
        <SectionHead mark={<LogoMark className="h-14 w-14" />} title={t("Siap pakai dalam 3 langkah.", "Ready in 3 steps.")}>
          {t("Anda atur sendiri, dan semua bisa diubah lagi nanti.", "You do it yourself, and everything can be changed later.")}
        </SectionHead>
        {/* the numbers sit on the cards' top edge, joined by a dotted path */}
        <ol className="relative grid gap-x-5 gap-y-10 pt-5 before:absolute before:inset-x-[16%] before:top-5 before:z-10 before:hidden before:border-t-4 before:border-dotted before:border-gold-500 before:-translate-y-1/2 md:grid-cols-3 md:before:block">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative flex flex-col rounded-2xl bg-white p-6 pt-10 text-center ring-1 ring-stone-200">
              <span className="absolute -top-5 left-1/2 z-20 inline-flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full bg-gold-500 font-display text-lg font-bold text-on-gold">{i + 1}</span>
              <h3 className="text-lg">{title}</h3>
              <p className="mb-6 mt-2 text-stone-600">{body}</p>
              {/* Pictures share one frame and one height, pinned to the bottom, so
                  the three line up whatever the length of the text above. */}
              <div className={"mt-auto flex min-h-52 flex-col justify-center text-left " + FRAME}>
                {i === 0 && <BuildingSample t={t} />}
                {i === 1 && <TenantSample t={t} className="" bare />}
                {i === 2 && <BillSample t={t} className="" bare />}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-center">
          <a href={open ? "/daftar" : "#kontak"} className="inline-flex min-h-12 items-center rounded-xl bg-gold-500 px-6 font-semibold text-on-gold hover:bg-gold-400">
            {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
          </a>
        </p>
      </div>
    </section>
  );
}

export function Pricing({ t, lang, open }: { t: T; lang: Lang; open: boolean }) {
  return (
    <section id="harga" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Harga yang tumbuh bersama kos Anda.", "Pricing that grows with your kos.")}>
          {t(
            `${trialNames.join(" dan ")} bisa dicoba gratis ${trialDays} hari, tanpa kartu kredit. Setelah itu, lanjut bayar atau pindah ke Free (maks. 10 kamar).`,
            `${trialNames.join(" and ")} can be tried free for ${trialDays} days, no credit card. After that, pay to continue or move to Free (up to 10 rooms).`,
          )}
        </SectionHead>
        <div className="relative isolate">
          <Glow warm />
          <PlanCards open={open} />
        </div>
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
  const items: [ReactNode, string][] = [
    [<CalendarDays key="d" />, t("Tagih sesuai tanggal masuk tiap penghuni", "Bill on each tenant's own move-in day")],
    [<BadgePercent key="p" />, t("Penghuni bayar 2–12 bulan di muka, Anda beri potongan", "Tenants pay 2–12 months ahead, for a discount you set")],
    [<PiggyBank key="k" />, t("Deposit tidak tercampur uang sewa", "Deposits never mixed with rent money")],
    [<ShieldCheck key="s" />, t("Foto KTP dihapus 3 bulan setelah keluar, saat Anda membuka Dashboard", "ID photos deleted 3 months after move-out, when you open the Dashboard")],
  ];
  return (
    <div className="mt-5 rounded-2xl bg-white p-6 ring-1 ring-stone-200">
      <h3 className="flex items-center gap-3 text-lg"><LogoMark className="h-9 w-9 shrink-0" />{t("Di semua paket, termasuk Free", "In every plan, including Free")}</h3>
      <ul className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {items.map(([icon, label]) => (
          <li key={label} className="flex items-center gap-3 text-sm leading-snug text-stone-800">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 ring-1 ring-stone-200 [&>svg]:h-5 [&>svg]:w-5">
              {icon}
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

// A tiny building under step 1, like the setup guide's rooms step (made-up kos).
function BuildingSample({ t }: { t: T }) {
  const floors: [number, [string, boolean][]][] = [
    [2, [["2-1", false], ["2-2", false], ["VIP-A", true]]],
    [1, [["1-1", false], ["1-2", false], ["1-3", false]]],
  ];
  return (
    <div aria-hidden="true">
      <div className="mx-auto h-8 w-[94%] bg-brand [clip-path:polygon(4%_100%,50%_0,96%_100%)]" />
      <div className="space-y-1.5 rounded-md bg-white p-2 ring-1 ring-stone-200">
        {floors.map(([n, rooms]) => (
          <div key={n} className="flex items-center gap-1.5">
            <span className="w-7 shrink-0 rounded bg-brand py-0.5 text-center text-[11px] font-bold text-cream">L{n}</span>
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
