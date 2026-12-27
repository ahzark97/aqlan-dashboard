import Image from "next/image";
import Link from "next/link";
import { Lightbulb, MessageCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/invoices";
import { weekFrom } from "@/lib/dues";
import { planHas } from "@/lib/plan";

// Top of the Dashboard: a greeting for the time of day in Jakarta and
// today's to-do as chips that open the right page. Staff get their to-do
// list right below instead (staff-tasks.tsx).
export async function Greeting({ owner }: { owner: boolean }) {
  const [user, { t }, supabase] = await Promise.all([getCurrentUser(), getT(), createClient()]);
  const today = todayJakarta();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()),
  );

  // Unpaid operating costs: past due, or due from today to a week ahead.
  const costs = () => supabase.from("expenses").select("id", { count: "exact", head: true }).is("paid_on", null);

  const [late, lateBills, bills, fixes, kos] = await Promise.all([
    owner
      ? supabase.from("invoice_overview").select("id", { count: "exact", head: true }).eq("status_label", "Terlambat")
      : Promise.resolve({ count: 0 }),
    owner ? costs().lt("due_date", today) : Promise.resolve({ count: 0 }),
    owner ? costs().gte("due_date", today).lte("due_date", weekFrom(today)) : Promise.resolve({ count: 0 }),
    owner ? supabase.from("facility_items").select("id", { count: "exact", head: true }).neq("condition", "tersedia") : Promise.resolve({ count: 0 }),
    owner ? supabase.from("property_settings").select("caretaker_name, caretaker_phone").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  // Owners: a quick WhatsApp to the caretaker (staff have it in their shortcuts).
  const caretaker = kos.data?.caretaker_name?.trim() || t("penjaga kos", "the caretaker");
  const chat = !owner
    ? null
    : kos.data?.caretaker_phone
      ? { href: `https://wa.me/${kos.data.caretaker_phone}`, label: t(`Chat ${caretaker}`, `Chat ${caretaker}`), external: true }
      : { href: "/pengaturan?tab=tim#s-commission", label: t(`Isi WA ${caretaker}`, `Add ${caretaker}'s WhatsApp`), external: false };

  const part = hour < 11 ? "pagi" : hour < 15 ? "siang" : hour < 18 ? "sore" : "malam";
  const hello: Record<string, string> = {
    pagi: t("Selamat pagi", "Good morning"),
    siang: t("Selamat siang", "Good afternoon"),
    sore: t("Selamat sore", "Good afternoon"),
    malam: t("Selamat malam", "Good evening"),
  };
  const first = user.profile?.fullName.split(" ")[0] ?? "";
  // Dark outside from 18:00 to 05:00: the night picture, otherwise the morning one.
  const night = hour >= 18 || hour < 5;

  // Late tenants are listed right under this card, so they get no button here.
  const lateRent = late.count ?? 0;
  const costsLate = lateBills.count ?? 0;
  const costsOpen = costsLate + (bills.count ?? 0);
  const chips = [
    costsOpen > 0 && {
      href: "/bill",
      tone: costsLate ? "bg-red-100 text-red-800 ring-red-200" : "bg-cat-power text-cat-power-ink ring-gold-200",
      text:
        t(`${costsOpen} biaya operasional${costsLate ? "" : " perlu dibayar"}`, `${costsOpen} operating cost${costsOpen === 1 ? "" : "s"} to pay`) +
        (costsLate ? t(`, ${costsLate} telat`, `, ${costsLate} late`) : ""),
    },
    (fixes.count ?? 0) > 0 && {
      href: "/fasilitas#issues",
      tone: "bg-cat-water text-cat-water-ink ring-stone-200",
      text: t(`${fixes.count} barang perlu diperbaiki`, `${fixes.count} item${fixes.count === 1 ? "" : "s"} to fix`),
    },
  ].filter(Boolean) as { href: string; tone: string; text: string }[];

  return (
    <section className="relative isolate flex items-center gap-3 overflow-hidden rounded-2xl bg-chrome px-4 py-4 text-cream sm:px-6">
      {/* A kos street at sunrise or at night; the left fades into the card so the text stays readable. */}
      <Image
        src={night ? "/greeting/night.webp" : "/greeting/morning.webp"}
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 60rem, 100vw"
        className="pointer-events-none object-cover object-right"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-chrome via-chrome/85 to-chrome/20 sm:via-chrome/60 sm:to-transparent"
      />
      <div className="relative min-w-0 flex-1 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
        <p className="font-display text-xl font-bold sm:text-2xl">
          {hello[part]}
          {first && `, ${first}`}
        </p>
        {chips.length === 0 ? (
          <p className="mt-0.5 text-sm text-chrome-ink/85 sm:mt-0">
            {!owner
              ? planHas(user.plan, "pro")
                ? t("Tugas Anda ada di bawah.", "Your to-do list is below.")
                : t("Selamat bekerja.", "Have a good day.")
              : lateRent > 0
              ? t(`${lateRent} tagihan penghuni terlambat, lihat di bawah.`, `${lateRent} tenant bill${lateRent === 1 ? " is" : "s are"} late, see below.`)
              : t("Semua beres hari ini. Tidak ada yang perlu dikejar.", "All clear today. Nothing to chase.")}
          </p>
        ) : (
          <ul aria-label={t("Yang perlu diurus hari ini", "To look at today")} className="mt-2.5 flex flex-wrap gap-2 sm:mt-0">
            {chips.map((c) => (
              <li key={c.text}>
                <Link href={c.href} className={"inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-semibold ring-1 hover:brightness-95 " + c.tone}>
                  {c.text}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {chat && (
        <a
          href={chat.href}
          aria-label={chat.label}
          title={chat.label}
          {...(chat.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-chrome/70 text-sm font-semibold text-cream ring-1 ring-cream/40 hover:bg-chrome sm:self-center sm:px-4"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span className="max-sm:sr-only">{chat.label}</span>
        </a>
      )}
    </section>
  );
}

// One small tip a day, at the bottom of the Dashboard.
export async function DailyTip({ owner }: { owner: boolean }) {
  const { t } = await getT();
  // A small tip that changes each day, about things people often miss.
  const tips: [string, string][] = owner
    ? [
        ["Ketuk \"Atur\" di Jalan pintas untuk menyusun tombol favorit Anda.", "Tap \"Customize\" on Shortcuts to arrange your favourite buttons."],
        ["Air, parkir, atau wifi ditagih tiap bulan? Tambahkan di Pengaturan → Biaya bulanan.", "Water, parking or wifi every month? Add it under Settings → Monthly fees."],
        ["Penghuni mau bayar di muka? Atur diskon 2–12 bulan di Pengaturan.", "Tenants paying ahead? Set 2–12 month discounts in Settings."],
        ["Kata-kata pesan WhatsApp bisa diubah sesuai gaya kos Anda, di menu Pesan & email.", "WhatsApp wording can match your kos's style, under Messages & email."],
        ["Bayar lewat DANA atau QRIS? Pilih cara bayar saat menandai lunas.", "Paid by DANA or QRIS? Pick how when you mark a bill paid."],
        ["Email harian bisa dikirim di jam yang Anda pilih.", "The daily email can go out at the hour you choose."],
        ["Barang kamar hilang? Tandai kondisinya \"Hilang\" di Fasilitas.", "Something missing from a room? Mark it \"Missing\" in Facilities."],
      ]
    : [
        ["Ketuk \"Atur\" di Jalan pintas untuk menyusun tombol favorit Anda.", "Tap \"Customize\" on Shortcuts to arrange your favourite buttons."],
        ["Nomor meter token listrik ada di Fasilitas, tinggal salin.", "Electricity meter numbers are in Facilities, ready to copy."],
        ["Barang kamar hilang? Tandai kondisinya \"Hilang\" di Fasilitas.", "Something missing from a room? Mark it \"Missing\" in Facilities."],
        ["Galon, laundry, atau air meteran dicatat dari halaman kamar.", "Water gallons, laundry or metered water are recorded from the room page."],
      ];
  const dayNo = Math.floor(Date.parse(todayJakarta() + "T00:00:00Z") / 86_400_000);
  const tip = tips[dayNo % tips.length];
  return (
    <p className="flex items-start gap-2 px-1 text-sm text-stone-600">
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
      <span>{t(...tip)}</span>
    </p>
  );
}
