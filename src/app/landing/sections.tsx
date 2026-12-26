import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { LogoMark } from "@/components/logo";
import { FeatureTiles } from "./feature-tiles";
import { SECTION, SectionHead } from "./section-head";
import { Glow } from "./decor";
import { StepPicture } from "./step-picture";
import { Pic } from "@/components/pic";

export function Features({ t }: { t: T }) {
  // The app's main jobs: a title, one line, and what it does in plain words.
  // "Segera:" / "Coming soon:" = planned, not built; shown with a clock.
  // Take the word off once it's live, and drop the point if it's dropped.
  const items: [string, string, string, string[]][] = [
    ["rooms", t("Kamar & penghuni", "Rooms & tenants"), t("Lihat kamar mana yang kosong dan siapa tinggal di mana.", "See which rooms are empty and who lives where."), [
      t("Status tiap kamar: terisi, kosong, dipesan, perbaikan", "Every room's status: occupied, empty, booked, in repair"),
      t("Harga tiap kamar bisa beda", "A different price for each room"),
      t("KTP dan dokumen sesuai aturan Anda", "ID and documents, by your own rules"),
      t("Masuk, pindah kamar, sampai keluar", "Moving in, changing rooms and moving out"),
      t("Segera: kalender kamar", "Coming soon: room calendar"),
      t("Segera: scan KTP, data terisi sendiri", "Coming soon: scan an ID to fill in the form"),
    ]],
    ["bills", t("Tagihan WhatsApp", "WhatsApp bills"), t("Pesannya sudah tertulis, Anda tinggal kirim.", "The message is already written. You just send it."), [
      t("Pengingat sewa, sekali ketuk", "Rent reminders in one tap"),
      t("Biaya bulanan ikut ditagih, misalnya parkir atau wifi", "Monthly extras billed too, like parking or wifi"),
      t("Denda telat sesuai aturan Anda", "Late fees by your own rule"),
      t("Kata-katanya bisa Anda ubah", "Wording you can change"),
      t("Kwitansi dan tagihan PDF dengan logo Anda", "PDF receipts and bills with your logo"),
      t("Segera: terkirim otomatis", "Coming soon: sent automatically"),
    ]],
    ["prices", t("Booking & harga", "Bookings & prices"), t("Semua diatur sesuai kos Anda.", "Set up the way your kos works."), [
      t("DP dan deposit saat booking", "Down payment and deposit at booking"),
      t("Diskon sewa dalam persen atau rupiah", "Rent discounts in percent or rupiah"),
      t("Harga promo di bulan-bulan pertama", "A promo price for the first months"),
      t("Diskon bayar 2–12 bulan di muka", "Discounts for paying 2–12 months ahead"),
      t("Segera: kontrak digital", "Coming soon: digital contract"),
    ]],
    ["profit", t("Untung & biaya", "Profit & costs"), t("Uang masuk, uang keluar, dan sisanya.", "Money in, money out, and what's left."), [
      t("Biaya operasional tercatat, misalnya listrik atau gaji penjaga", "Operating costs tracked, such as power or caretaker's pay"),
      t("Jenis biaya bisa Anda buat sendiri", "Cost types you can make yourself"),
      t("Pemasukan tiap kamar", "Income from each room"),
      t("Untung bersih tiap bulan", "Net profit every month"),
      t("Laporan dalam bentuk Excel atau PDF", "Reports in Excel or PDF"),
    ]],
    ["repairs", t("Fasilitas & perbaikan", "Facilities & repairs"), t("Keran bocor tidak terlupa lagi.", "No leaking tap gets forgotten."), [
      t("Isi tiap kamar, dengan foto", "What's in each room, with photos"),
      t("Jadwal servis AC dan gedung", "AC and building service dates"),
      t("Biaya tiap perbaikan", "What each repair cost"),
      t("Tagih galon, laundry, tamu menginap", "Bill water refills, laundry, overnight guests"),
      t("Segera: beri tugas ke penjaga", "Coming soon: give your caretaker tasks"),
    ]],
    ["safe", t("Akun penjaga", "Caretaker's login"), t("Mereka bekerja, uang Anda tetap rahasia.", "They do the work, your money stays private."), [
      t("Lihat kamar, penghuni, dan fasilitas", "Sees rooms, tenants and facilities"),
      t("Daftar otomatis: perbaikan, servis AC, cek kamar", "Repairs, AC service and room checks, listed for them"),
      t("Angka uang disembunyikan, kecuali Anda izinkan", "Money figures are hidden unless you allow it"),
      t("Foto KTP hanya untuk pemilik", "ID photos are for owners only"),
      t("Segera: peran staf dan riwayat perubahan", "Coming soon: staff roles and change history"),
    ]],
  ];
  return (
    <section id="fitur" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Paham urusan kos sehari-hari.", "Made for how a kos really runs.")} />
        <FeatureTiles
          items={items.map(([pic, title, line, tags]) => ({ pic, title, line, tags }))}
          dates={<DueDates t={t} />}
          deposit={<Deposit t={t} />}
        />
      </div>
    </section>
  );
}

// The two things Excel gets wrong most, big in the grid: every tenant's own
// due date, drawn on a month, and deposits that must come back. The people
// are the ones in the demo (ROOMS in demo.tsx), with the same dates.
const WIDE = "slab flex h-full flex-col rounded-3xl bg-white p-5 sm:p-7";

function DueDates({ t }: { t: T }) {
  const dues: [string, string, number][] = [["Rina", "3-1", 5], ["Ayu", "2-4", 17], ["Dewi", "2-2", 28]];
  return (
    <div className={WIDE}>
      <h3 className="text-xl sm:text-2xl">{t("Masuk tanggal 17, ditagih tanggal 17.", "Moved in on the 17th, billed on the 17th.")}</h3>
      <p className="mt-2 text-stone-600">{t("Tiap penghuni punya tanggalnya sendiri, dan Anda bisa menggesernya.", "Every tenant keeps their own date, and you can move it.")}</p>
      <div className="relative mx-6 my-auto h-40 sm:mx-8">
        <div aria-hidden="true" className="absolute inset-x-0 top-[5.25rem] flex items-end justify-between">
          {Array.from({ length: 31 }, (_, i) => (
            <span key={i} className={"w-0.5 rounded-full " + (i % 7 === 0 ? "h-4 bg-stone-400" : "h-2.5 bg-stone-300")} />
          ))}
        </div>
        <ul>
          {dues.map(([name, room, day]) => (
            <li key={room} className="absolute top-5 flex w-24 -translate-x-1/2 flex-col items-center text-center" style={{ left: `${((day - 1) / 30) * 100}%` }}>
              <span className="inline-flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-brand text-cream shadow-[0_3px_0_0_var(--color-key-side)]">
                <span className="text-[10px] font-bold uppercase leading-none">{t("tgl", "day")}</span>
                <span className="font-display text-xl font-bold leading-none">{day}</span>
              </span>
              <span aria-hidden="true" className="h-8 w-0.5 bg-gold-500" />
              <span className="mt-1 text-sm font-semibold leading-tight">{name}</span>
              <span className="text-xs text-stone-600">{t("kamar", "room")} {room}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Deposit({ t }: { t: T }) {
  const steps: [string, string, string][] = [
    [t("Masuk", "Move in"), t("Deposit diterima", "Deposit received"), "bg-gold-100 text-gold-700"],
    [t("Tinggal", "Staying"), t("Disimpan, tidak masuk pemasukan", "Held, not counted as income"), "bg-stone-200 text-stone-800"],
    [t("Keluar", "Move out"), t("Dikembalikan, potongan ada alasannya", "Returned, deductions explained"), "bg-cat-online text-cat-online-ink"],
  ];
  return (
    <div className={WIDE}>
      <h3 className="text-xl sm:text-2xl">{t("Deposit itu titipan, bukan pemasukan.", "A deposit is held money, not income.")}</h3>
      <p className="mt-2 text-stone-600">{t("Kozin mencatatnya terpisah, jadi Anda selalu tahu berapa yang harus dikembalikan.", "Kozin keeps it separate, so you always know how much to give back.")}</p>
      <ol className="my-auto grid gap-2.5 pt-6 sm:grid-cols-3 sm:gap-6">
        {steps.map(([step, what, tone], i) => (
          <li key={step} className="relative flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200 sm:flex-col sm:items-start sm:gap-2.5 sm:p-4">
            <span className={"inline-flex min-w-20 justify-center rounded-lg px-2.5 py-1.5 text-xs font-bold " + tone}>{step}</span>
            <span className="text-sm leading-snug text-stone-800">{what}</span>
            {i < 2 && <ChevronRight aria-hidden="true" className="absolute -right-[1.4rem] top-1/2 hidden h-5 w-5 -translate-y-1/2 text-gold-500 sm:block" />}
          </li>
        ))}
      </ol>
    </div>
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
