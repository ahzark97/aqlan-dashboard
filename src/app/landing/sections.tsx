import Link from "next/link";
import type { ReactNode } from "react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { AuthBackdrop } from "@/components/auth-backdrop";
import { BillSample, FRAME, TenantSample } from "@/components/step-art";
import { BadgePercent, CalendarDays, Hash, HeartHandshake, LayoutGrid, MessageSquareText, PiggyBank, ShieldCheck } from "lucide-react";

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
  // The app's main jobs, each as a plain promise plus three things it does.
  const items: [string, string, string, string[]][] = [
    ["map", t("Kamar dan penghuni", "Rooms and tenants"), t("Lihat kamar kosong, terisi, atau dipesan dalam satu peta.", "See empty, occupied and booked rooms on one map."), [
      t("Peta kamar per lantai", "Room map by floor"),
      t("Data dan dokumen tiap penghuni", "Each tenant's details and papers"),
      t("Masuk, pindah kamar, dan keluar", "Move in, change rooms, move out"),
    ]],
    ["wa", t("Tagihan dan pengingat WhatsApp", "Bills and WhatsApp reminders"), t("Tagihan sewa dibuat otomatis tiap bulan.", "Rent bills are made for you every month.")
    , [
      t("Jatuh tempo sesuai tanggal masuk", "Due on each tenant's move-in day"),
      t("Pengingat WA sekali ketuk", "One-tap WhatsApp reminder"),
      t("Denda telat bila Anda mau", "Late fees, if you want them"),
      t("Air, parkir, wifi ikut tagihan sewa", "Water, parking, wifi added to the rent bill"),
      t("Kata-kata pesan WhatsApp bisa Anda ubah", "WhatsApp wording you can change"),
    ]],
    ["booking", t("Harga yang fleksibel", "Flexible prices"), t("Satu kos, harga bisa berbeda sesuai kamar dan penghuni.", "One kos, prices that differ by room and tenant."), [
      t("Harga putri, putra, dan pasutri", "Prices for women, men and couples"),
      t("Harga khusus kamar besar atau KM dalam", "Special price for big or en-suite rooms"),
      t("Promo dan diskon bayar di muka", "Promos and pay-ahead discounts"),
    ]],
    ["chart", t("Bill dan laporan keuangan", "Costs and money reports"), t("Tahu pemasukan, pengeluaran, dan laba tiap bulan.", "Know your income, costs and profit every month."), [
      t("Listrik, air, internet, gaji penjaga", "Power, water, internet, caretaker pay"),
      t("Pemasukan per kamar", "Income per room"),
      t("Unduh laporan ke Excel (CSV)", "Download the report for Excel (CSV)"),
      t("Bill bulanan, 3 bulanan, atau tahunan", "Costs billed monthly, every 3 months or yearly"),
    ]],
    ["fix", t("Fasilitas dan layanan", "Facilities and services"), t("Isi tiap kamar tercatat, kerusakan diurus sampai beres.", "Every room's items recorded, repairs followed until fixed."), [
      t("Barang per kamar, dengan foto", "Items per room, with photos"),
      t("Catatan perbaikan dan biayanya", "Repair log with costs"),
      t("Galon, laundry, tamu menginap ditagih", "Water refills, laundry, guests billed"),
      t("Tambah barang sendiri, tandai yang hilang", "Add your own items, mark what's missing"),
    ]],
    ["lock", t("Aman, dan staf bisa bantu", "Safe, and staff can help"), t("Dokumen penghuni terkunci, uang hanya dilihat pemilik.", "Tenant papers locked away, money seen by owners only."), [
      t("KTP di penyimpanan privat", "ID cards in private storage"),
      t("Foto KTP dihapus 3 bulan setelah keluar", "ID photos deleted 3 months after move-out"),
      t("Akun staf tanpa angka keuangan", "Staff accounts without the money"),
    ]],
  ];


  return (
    <section id="fitur" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">
          {t("Mengikuti cara Anda mengelola kos.", "Fits the way you run your kos.")}
        </h2>
        <Highlights t={t} />
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(([icon, title, body, points], i) => (
            <li key={title} className="rounded-2xl bg-stone-50 p-6 ring-1 ring-stone-200 transition-transform hover:-translate-y-1">
              <span className={"inline-flex h-12 w-12 items-center justify-center rounded-xl " + TONES[i]}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {ICONS[icon]}
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-1.5 text-stone-600">{body}</p>
              <ul className="mt-4 space-y-2">
                {points.map((point) => (
                  <li key={point} className="flex gap-2 text-sm text-stone-800">
                    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    {point}
                  </li>
                ))}
              </ul>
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
            "Masuk tanggal 17? Tagihannya tiap tanggal 17. Tanggal bisa digeser, dan penghuni bisa bayar 2 sampai 12 bulan sekaligus dengan potongan dari Anda.",
            "Moved in on the 17th? Billed every 17th. Dates can be moved, and tenants can pay 2 to 12 months at once with a discount you set.",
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
    <section className="relative overflow-hidden bg-chrome px-4 py-20 text-cream sm:px-6">
      {/* the same evening kos street as the login page, so the two feel connected */}
      <AuthBackdrop />
      <div className="relative mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Siap pakai dalam 3 langkah.", "Ready in 3 steps.")}</h2>
        <p className="mt-3 max-w-2xl text-chrome-ink/85">
          {t("Anda atur sendiri, tanpa menunggu dibantu. Semua bisa diubah lagi nanti.", "You do it yourself, no waiting for help. Everything can be changed later.")}
        </p>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative flex flex-col rounded-2xl bg-white p-6 shadow-xl shadow-black/20 ring-1 ring-stone-200">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 font-display text-lg font-extrabold text-on-gold">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold text-stone-900">{title}</h3>
              <p className="mb-6 mt-2 text-stone-600">{body}</p>
              {/* Pictures share one frame and one height, pinned to the bottom, so
                  the three line up whatever the length of the text above. */}
              <div className={"mt-auto flex min-h-52 flex-col justify-center " + FRAME}>
                {i === 0 && <BuildingSample t={t} />}
                {i === 1 && <TenantSample t={t} className="" bare />}
                {i === 2 && <BillSample t={t} className="" bare />}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8 inline-flex flex-wrap items-center gap-3">
          {!open && <span className="rounded-full bg-gold-50 px-3 py-1.5 text-sm font-semibold text-gold-700 ring-1 ring-gold-100">{t("Pendaftaran segera dibuka", "Sign-up opens soon")}</span>}
          <a href={open ? "/daftar" : "#kontak"} className="inline-flex min-h-11 items-center rounded-xl bg-gold-500 px-5 font-semibold text-on-gold shadow-lg shadow-black/20 hover:bg-gold-400">
            {open ? t("Daftar gratis", "Sign up free") : t("Gabung daftar tunggu", "Join the waitlist")}
          </a>
        </p>
      </div>
    </section>
  );
}

export function Pricing({ t, lang, open }: { t: T; lang: Lang; open: boolean }) {
  return (
    <section id="harga" className="scroll-mt-20 bg-white px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Harga yang tumbuh bersama kos Anda.", "Pricing that grows with your kos.")}</h2>
        <p className="mt-3 max-w-2xl text-stone-600">
          {t(
            `${trialNames.join(" dan ")} bisa dicoba gratis ${trialDays} hari, tanpa kartu kredit. Setelah itu, lanjut bayar atau pindah ke Free.`,
            `${trialNames.join(" and ")} can be tried free for ${trialDays} days, no credit card. After that, pay to continue or move to Free.`,
          )}
        </p>
        <PlanCards open={open} />
        <p className="mt-6 text-sm text-stone-600">
          {t("Semua harga dalam Rupiah (IDR), tanpa tambahan biaya transaksi. Baca ", "All prices are in Indonesian Rupiah (IDR), with no added transaction fee. See the ")}
          <Link href="/ketentuan" className="font-semibold text-emerald-800 underline">{t("Ketentuan layanan", "Terms of service")}</Link>
          {t(" dan ", " and the ")}
          <Link href="/pengembalian-dana" className="font-semibold text-emerald-800 underline">{t("Kebijakan pengembalian dana", "Refund policy")}</Link>.
        </p>
        <EveryPlan t={t} />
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
    [<ShieldCheck key="s" />, t("Foto KTP terhapus sendiri 3 bulan setelah keluar", "ID photos delete themselves 3 months after move-out")],
    [<HeartHandshake key="c" />, t("Pasutri wajib lengkap dokumen sebelum masuk", "Couples can't move in without their papers")],
    [<Hash key="h" />, t("Kamar VIP? Beri kode dan harga sendiri", "A VIP room? Give it its own code and price")],
    [<MessageSquareText key="m" />, t("Pesan WhatsApp pakai kata-kata Anda", "WhatsApp messages in your own words")],
    [<LayoutGrid key="g" />, t("Pilih 6 jalan pintas di Dashboard", "Pick your 6 Dashboard shortcuts")],
  ];
  return (
    <div className="mt-8 rounded-2xl bg-stone-50 p-6 ring-1 ring-stone-200 sm:p-7">
      <h3 className="font-display text-lg font-extrabold">{t("Di semua paket, termasuk Free", "In every plan, including Free")}</h3>
      <ul className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([icon, label]) => (
          <li key={label} className="flex items-center gap-3 text-[0.95rem] leading-snug text-stone-800">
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
