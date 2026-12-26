import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Lang, T } from "@/lib/i18n-shared";
import { PLANS, SITE } from "@/lib/site";
import { PlanCards } from "./plan-cards";
import { LogoMark } from "@/components/logo";
import { FeatureList, type Feature } from "./feature-list";
import { PlanTable } from "./plan-table";
import { SECTION, SectionHead } from "./section-head";
import { Glow } from "./decor";
import { StepPicture } from "./step-picture";
import { Pic } from "@/components/pic";

export function Features({ t }: { t: T }) {
  // The app's main jobs. "auto" may only list what Kozin already does by
  // itself; planned things go in "soon". Move them once they're live.
  const items: Feature[] = [
    {
      pic: "bills",
      title: t("Tagihan & WhatsApp", "Bills & WhatsApp"),
      line: t("Tagihan dan pesannya sudah siap, Anda tinggal kirim.", "The bill and its message are ready. You just send it."),
      auto: [t("Tagihan sewa dibuat tiap bulan", "Rent bills made every month"), t("Tanggalnya ikut tanggal masuk tiap penghuni", "Due on each tenant's own move-in day"), t("Nama, kamar, dan jumlah terisi di pesannya", "Name, room and amount filled in for you")],
      yours: [t("Kata-kata pesan WhatsApp", "The WhatsApp wording"), t("Biaya tambahan, misalnya parkir atau wifi", "Extras, like parking or wifi"), t("Aturan denda telat", "Your late fee rule")],
      soon: [t("pesan terkirim sendiri", "messages that send themselves")],
      art: <DueDates t={t} />,
    },
    {
      pic: "profit",
      title: t("Untung & biaya", "Profit & costs"),
      line: t("Uang masuk, uang keluar, dan sisanya untuk Anda.", "Money in, money out, and what's left for you."),
      auto: [t("Untung bersih dihitung tiap bulan", "Net profit worked out every month"), t("Biaya rutin muncul lagi tiap bulan", "Recurring costs come back every month"), t("Email harian kalau ada yang telat bayar", "A daily email when someone is late")],
      yours: [t("Jenis biaya buatan sendiri", "Your own cost types"), t("Tanggal jatuh tempo tiap biaya", "The due date of each cost"), t("Laporan dalam Excel atau PDF", "Reports in Excel or PDF")],
      soon: [],
    },
    {
      pic: "rooms",
      title: t("Kamar & penghuni", "Rooms & tenants"),
      line: t("Kamar mana yang kosong dan siapa tinggal di mana.", "Which rooms are empty and who lives where."),
      auto: [t("Status kamar berubah saat penghuni masuk atau keluar", "Room status changes when tenants move in or out"), t("Foto KTP dihapus 3 bulan setelah penghuni keluar", "ID photos deleted 3 months after move-out")],
      yours: [t("Nama dan harga tiap kamar", "Each room's name and price"), t("Dokumen yang wajib diisi", "Which documents are required"), t("Jenis kos: putri, putra, campur, atau pasutri", "Women, men, mixed or couples")],
      soon: [t("kalender kamar", "room calendar"), t("scan KTP", "ID scan")],
    },
    {
      pic: "prices",
      title: t("Booking & deposit", "Bookings & deposits"),
      line: t("Deposit itu titipan, jadi tidak tercampur pemasukan.", "A deposit is held money, so it stays out of your income."),
      auto: [t("Deposit dicatat terpisah dari sewa", "Deposits kept apart from rent"), t("Diskon langsung terhitung di tagihan", "Discounts worked out on the bill")],
      yours: [t("Jumlah DP dan deposit", "Down payment and deposit amounts"), t("Diskon persen atau rupiah, harga promo", "Percent or rupiah discounts, promo prices"), t("Potongan bayar 2–12 bulan di muka", "Discounts for paying 2–12 months ahead")],
      soon: [t("kontrak digital", "digital contract")],
      art: <Deposit t={t} />,
    },
    {
      pic: "repairs",
      title: t("Fasilitas & perbaikan", "Facilities & repairs"),
      line: t("Keran bocor dan servis AC tidak terlupa lagi.", "No leaking tap or AC service gets forgotten."),
      auto: [t("Tanda kalau AC sudah waktunya diservis", "A mark when an AC is due for service"), t("Biaya perbaikan masuk ke laporan", "Repair costs go into your report")],
      yours: [t("Barang di tiap kamar, dengan foto", "What's in each room, with photos"), t("Jarak antar servis AC", "How often ACs are serviced"), t("Layanan seperti galon dan laundry", "Services like water refills and laundry")],
      soon: [t("beri tugas ke penjaga", "give your caretaker tasks")],
    },
    {
      pic: "safe",
      title: t("Akun penjaga", "Caretaker's login"),
      line: t("Mereka bekerja, uang Anda tetap rahasia.", "They do the work, your money stays private."),
      auto: [t("Daftar tugas: perbaikan, servis AC, cek kamar", "A to-do list: repairs, AC service, room checks"), t("Angka uang disembunyikan", "Money figures are hidden")],
      yours: [t("Siapa yang boleh lihat keuangan", "Who may see the money"), t("Kapan aksesnya dihentikan", "When their access stops")],
      soon: [t("peran staf dan riwayat perubahan", "staff roles and change history")],
    },
  ];
  return (
    <section id="fitur" className={SECTION}>
      <div className="mx-auto max-w-6xl">
        <SectionHead title={t("Kerjanya otomatis, aturannya dari Anda.", "It works automatically, by your rules.")}>
          {t("Pilih fitur untuk melihat apa yang Kozin kerjakan sendiri dan apa yang bisa Anda atur.", "Pick a feature to see what Kozin does by itself and what you can customize.")}
        </SectionHead>
        <FeatureList items={items} />
        <p className="mx-auto mt-8 max-w-2xl text-center text-stone-600">
          {t("Tujuan kami: makin banyak urusan kos yang jalan sendiri, mulai dari pengingat WhatsApp.", "Where we're heading: more of your kos running by itself, starting with WhatsApp reminders.")}
        </p>
      </div>
    </section>
  );
}

// The two things Excel gets wrong most, drawn in the panel: every tenant's own
// due date, drawn on a month, and deposits that must come back. The people
// are the ones in the demo (ROOMS in demo.tsx), with the same dates.

function DueDates({ t }: { t: T }) {
  const dues: [string, string, number][] = [["Rina", "3-1", 5], ["Ayu", "2-4", 17], ["Dewi", "2-2", 28]];
  return (
    <div className="w-full">
      <div className="relative mx-6 h-40 sm:mx-8">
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
    <div className="w-full">
      <ol className="grid gap-2.5 sm:grid-cols-3 sm:gap-6">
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
