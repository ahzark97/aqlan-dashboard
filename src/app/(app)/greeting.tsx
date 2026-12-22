import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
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

  const [late, bills, fixes, kos] = await Promise.all([
    owner
      ? supabase.from("invoice_overview").select("id", { count: "exact", head: true }).eq("status_label", "Terlambat")
      : Promise.resolve({ count: 0 }),
    owner
      ? supabase
          .from("expenses")
          .select("id", { count: "exact", head: true })
          .is("paid_on", null)
          .not("due_date", "is", null)
          .lte("due_date", week.toISOString().slice(0, 10))
      : Promise.resolve({ count: 0 }),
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

  const chips = [
    (late.count ?? 0) > 0 && {
      href: "/pembayaran",
      tone: "bg-red-100 text-red-800 ring-red-200",
      text: t(`${late.count} sewa terlambat`, `${late.count} late rent`),
    },
    (bills.count ?? 0) > 0 && {
      href: "/bill",
      tone: "bg-cat-power text-cat-power-ink ring-gold-200",
      text: t(`${bills.count} bill jatuh tempo minggu ini`, `${bills.count} bill${bills.count === 1 ? "" : "s"} due this week`),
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
      <p className="relative font-display text-2xl font-extrabold sm:text-3xl">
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
              <li key={c.href}>
                <Link href={c.href} className={"inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ring-1 hover:brightness-95 " + c.tone}>
                  {c.text}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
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
