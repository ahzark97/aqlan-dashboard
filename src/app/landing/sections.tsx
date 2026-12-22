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
    ["wa", t("Peta kamar, tagihan, dan pengingat WhatsApp", "Room map, bills and WhatsApp reminders"), t("Kamar terisi, kosong, atau dipesan terlihat sekilas di peta kos. Tagihan sewa dibuat tiap bulan, dan pengingat lengkap dengan nominal dan rekening tinggal kirim.", "Occupied, empty or booked rooms at a glance on the kos map. Rent bills are made every month, and reminders with the amount and bank account are ready to send.")],
    ["booking", t("Booking, deposit, dan tamu menginap", "Bookings, deposits and overnight guests"), t("DP booking masuk ke bulan pertama, deposit dikembalikan atau dipotong dengan alasan saat keluar. Biaya tamu per malam ditagih sebelum tamu menginap.", "A booking down payment counts toward month one, and the deposit is returned or partly kept with a reason at move-out. Overnight guest fees are collected before the stay.")],
    ["bill", t("Token listrik dan barang rusak", "Electricity tokens and repairs"), t("Nomor meter tiap kamar siap disalin saat isi token. Barang rusak dicatat per kamar, dengan foto barang dan biaya perbaikan, sampai beres.", "Each room's meter number, ready to copy when topping up. Broken items are logged per room, with a photo and the repair cost, until sorted.")],
    ["lock", t("Dokumen penghuni aman", "Tenant documents kept safe"), t("KTP, KK, dan untuk pasutri KTP suami dan istri plus buku nikah atau KK. Hanya pemilik yang bisa membukanya, dan foto KTP dihapus otomatis 3 bulan setelah penghuni keluar.", "KTP, family card, and for couples both KTPs plus a marriage book or family card. Only owners can open them, and ID photos are deleted automatically 3 months after a tenant moves out.")],
    ["staff", t("Penjaga kos ikut membantu", "Your caretaker helps too"), t("Penjaga dan petugas kebersihan bisa isi token, catat barang rusak, dan lihat kamar, sementara angka keuangan tetap tersembunyi. Chat penjaga cukup satu ketukan dari Dashboard.", "Caretakers and cleaners can top up tokens, log repairs and see rooms while the money stays hidden. Chatting the caretaker is one tap from the Dashboard.")],
    ["receipt", t("Bill gedung dan gaji penjaga", "Building bills and caretaker's pay"), t("Listrik, air, internet, gaji penjaga, sampai tagihan tahunan, dengan tanggal jatuh tempo masing-masing. Yang terlewat masuk email pagi.", "Power, water, internet, the caretaker's pay and yearly bills, each with its due date. Anything overdue goes into the morning email.")],
  ];
  return (
    <section id="fitur" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">
          {t("Dibuat untuk cara kos dikelola di Indonesia.", "Made for how a kos is run in Indonesia.")}
        </h2>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

const basicTrial = PLANS.find((p) => p.id === "basic")?.trialDays ?? 0;

export function Steps({ t }: { t: T }) {
  const steps: [string, string][] = [
    [t("Daftar dengan email", "Sign up with your email"), t(`Buat akun pemilik dalam satu menit. Mulai dari Free, atau coba Basic gratis ${basicTrial} hari.`, `Create an owner account in a minute. Start on Free, or try Basic free for ${basicTrial} days.`)],
    [t("Ikuti panduan setup", "Follow the setup guide"), t("Kenalkan kos Anda dulu: putri, putra, Texas (campur) atau pasutri, alamat, titik peta dan logo. Lalu tambah kamar per lantai, atur harga sewa, isi rekening, dan undang staf (Basic ke atas).", "Introduce your kos first: women, men, mixed (Texas) or couples, the address, map pin and logo. Then add rooms floor by floor, set rents, enter the bank account and invite staff (Basic and up).")],
    [t("Mulai catat, dari HP atau laptop", "Start recording, on phone or laptop"), t("Masukkan penghuni yang sudah tinggal, lalu kirim pengingat WhatsApp dan tandai lunas.", "Enter the tenants who already live there, then send WhatsApp reminders and mark bills as paid.")],
  ];
  return (
    <section className="relative overflow-hidden bg-chrome px-4 py-20 text-cream sm:px-6">
      {/* the same evening kos street as the login page, so the two feel connected */}
      <AuthBackdrop />
      <div className="relative mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("Siapkan sendiri dalam tiga langkah.", "Set it up yourself in three steps.")}</h2>
        <p className="mt-3 max-w-2xl text-chrome-ink/85">
          {t("Tidak perlu konsultasi atau menunggu dibantu. Panduan setup menuntun Anda dari kamar pertama.", "No consultation and no waiting for help. The setup guide walks you through from the first room.")}
        </p>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative rounded-2xl bg-white p-6 shadow-xl shadow-black/20 ring-1 ring-stone-200">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 font-display text-lg font-extrabold text-on-gold">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold text-stone-900">{title}</h3>
              <p className="mt-2 text-stone-600">{body}</p>
              {i === 1 && <KosCardSample t={t} />}
            </li>
          ))}
        </ol>
        <p className="mt-8 inline-flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-gold-50 px-3 py-1.5 text-sm font-semibold text-gold-700 ring-1 ring-gold-100">{t("Pendaftaran segera dibuka", "Sign-up opens soon")}</span>
          <a href="#kontak" className="inline-flex min-h-11 items-center rounded-xl bg-gold-500 px-5 font-semibold text-on-gold shadow-lg shadow-black/20 hover:bg-gold-400">
            {t("Kabari saya saat dibuka", "Tell me when it opens")}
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
            PLANS.filter((p) => p.trialDays).map((p) => `${p.name} bisa dicoba gratis ${p.trialDays} hari`).join(", ") + ". Tanpa kartu kredit.",
            PLANS.filter((p) => p.trialDays).map((p) => `${p.name} can be tried free for ${p.trialDays} days`).join(", ") + ". No credit card.",
          )}
        </p>
        <PlanCards />
      </div>
    </section>
  );
}

// A sample kos card (made-up kos) under step 2, the way the setup guide shows it.
function KosCardSample({ t }: { t: T }) {
  return (
    <div aria-hidden="true" className="mt-4 flex items-center gap-3 rounded-xl bg-[#fffdf8] p-3 text-[#1c1917] shadow-[0_8px_20px_-10px_rgba(11,62,66,0.35)] ring-1 ring-[#e8dfd0]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0e4b50] font-display text-sm font-extrabold text-[#f6f0e5]">KM</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm font-extrabold text-[#0e4b50]">Kost Melati</span>
        <span className="mt-1 flex flex-wrap gap-1">
          <span className="rounded-full bg-[#fbe4ec] px-2 py-0.5 text-[11px] font-semibold text-[#9d2b5a]">{t("Putri", "Women")}</span>
          <span className="rounded-full bg-[#e4f3ea] px-2 py-0.5 text-[11px] font-semibold text-[#1f6b45]">{t("Pasutri", "Couples")}</span>
        </span>
      </span>
    </div>
  );
}
