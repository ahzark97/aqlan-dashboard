import Image from "next/image";
import Link from "next/link";
import { Lightbulb, MessageCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/invoices";

// Top of the Dashboard: a greeting for the time of day in Jakarta and
// today's to-do as chips that open the right page. Staff never see money
// items, only facilities.
export async function Greeting({ owner }: { owner: boolean }) {
  const [user, { t }, supabase] = await Promise.all([getCurrentUser(), getT(), createClient()]);
  const today = todayJakarta();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()),
  );
  const week = new Date(today + "T00:00:00Z");
  week.setUTCDate(week.getUTCDate() + 7);

  // Unpaid building costs: past due, or due from today to a week ahead.
  const costs = () => supabase.from("expenses").select("id", { count: "exact", head: true }).is("paid_on", null);

  const [late, lateBills, bills, fixes, kos] = await Promise.all([
    owner
      ? supabase.from("invoice_overview").select("id", { count: "exact", head: true }).eq("status_label", "Terlambat")
      : Promise.resolve({ count: 0 }),
    owner ? costs().lt("due_date", today) : Promise.resolve({ count: 0 }),
    owner ? costs().gte("due_date", today).lte("due_date", week.toISOString().slice(0, 10)) : Promise.resolve({ count: 0 }),
    supabase.from("facility_items").select("id", { count: "exact", head: true }).neq("condition", "tersedia"),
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

  // A small tip that changes each day, about things people often miss.
  const tips: [string, string][] = owner
    ? [
        ["Ketuk \"Atur\" di Jalan pintas untuk menyusun tombol favorit Anda.", "Tap \"Customize\" on Shortcuts to arrange your favourite buttons."],
        ["Air, parkir, atau wifi ditagih tiap bulan? Tambahkan di Pengaturan → Biaya bulanan.", "Water, parking or wifi every month? Add it under Settings → Monthly fees."],
        ["Penghuni mau bayar di muka? Atur diskon 2–12 bulan di Pengaturan.", "Tenants paying ahead? Set 2–12 month discounts in Settings."],
        ["Kata-kata pesan WhatsApp bisa diubah sesuai gaya kos Anda, di Pengaturan → Pesan.", "WhatsApp wording can match your kos's style: Settings → Messages."],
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
  const dayNo = Math.floor(Date.parse(today + "T00:00:00Z") / 86_400_000);
  const tip = tips[dayNo % tips.length];

  const chips = [
    (late.count ?? 0) > 0 && {
      href: "/pembayaran",
      tone: "bg-red-100 text-red-800 ring-red-200",
      text: t(`${late.count} sewa terlambat`, `${late.count} late rent`),
    },
    (lateBills.count ?? 0) > 0 && {
      href: "/bill",
      tone: "bg-red-100 text-red-800 ring-red-200",
      text: t(`${lateBills.count} biaya gedung terlambat`, `${lateBills.count} late building cost${lateBills.count === 1 ? "" : "s"}`),
    },
    (bills.count ?? 0) > 0 && {
      href: "/bill",
      tone: "bg-cat-power text-cat-power-ink ring-gold-200",
      text: t(`${bills.count} biaya gedung jatuh tempo minggu ini`, `${bills.count} building cost${bills.count === 1 ? "" : "s"} due this week`),
    },
    (fixes.count ?? 0) > 0 && {
      href: "/fasilitas#issues",
      tone: "bg-cat-water text-cat-water-ink ring-stone-200",
      text: t(`${fixes.count} barang perlu diperbaiki`, `${fixes.count} item${fixes.count === 1 ? "" : "s"} to fix`),
    },
  ].filter(Boolean) as { href: string; tone: string; text: string }[];

  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-chrome px-5 py-6 sm:min-h-44 text-cream sm:px-7 sm:py-7">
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
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-chrome via-chrome/80 to-chrome/10 sm:via-chrome/60 sm:to-transparent"
      />
      <p className="relative font-display text-2xl font-bold sm:text-3xl">
        {hello[part]}
        {first && `, ${first}`}
      </p>
      {chips.length === 0 ? (
        <p className="relative mt-1 text-chrome-ink/85">{t("Semua beres hari ini. Tidak ada yang perlu dikejar.", "All clear today. Nothing to chase.")}</p>
      ) : (
        <>
          <p className="relative mt-1 text-chrome-ink/85">{t("Yang perlu diurus hari ini:", "To look at today:")}</p>
          <ul className="relative mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <li key={c.text}>
                <Link href={c.href} className={"inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ring-1 hover:brightness-95 " + c.tone}>
                  {c.text}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="relative mt-4 flex max-w-md items-start gap-2 text-xs leading-relaxed text-chrome-ink/75">
        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" aria-hidden="true" />
        <span>{t(...tip)}</span>
      </p>
      {chat && (
        <a
          href={chat.href}
          {...(chat.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="relative mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-cream/15 px-4 text-sm font-semibold text-cream ring-1 ring-cream/40 backdrop-blur-sm hover:bg-cream/25"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {chat.label}
        </a>
      )}
    </section>
  );
}
