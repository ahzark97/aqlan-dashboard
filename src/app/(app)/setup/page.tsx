import Link from "next/link";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getT, titled } from "@/lib/i18n";
import { isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/invoices";
import { KosForm, type KosDefaults } from "./kos-form";
import { KosCard } from "./kos-card";

export const generateMetadata = () => titled("Panduan setup", "Setup guide");

// The setup guide. Only step 1 (the kos profile) exists so far; the later
// steps are listed so the owner sees what is coming. Everything here lives in
// the single property_settings row and can be changed again from this page.
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!(await isOwner())) return <NoAccessPage title={["Panduan setup", "Setup guide"]} />;
  const [{ t, lang }, { saved }] = await Promise.all([getT(), searchParams]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("property_settings")
    .select("property_name, property_address, business_category, kos_types, opening_date, latitude, longitude, logo_path")
    .maybeSingle();

  let logoUrl: string | null = null;
  if (data?.logo_path) {
    const { data: signed } = await supabase.storage.from("kos-logo").createSignedUrl(data.logo_path, 60 * 60);
    logoUrl = signed?.signedUrl ?? null;
  }

  const defaults: KosDefaults = {
    name: data?.property_name ?? "",
    address: data?.property_address ?? "",
    category: data?.business_category ?? "kos",
    types: (data?.kos_types ?? []) as KosDefaults["types"],
    opening: data?.opening_date ?? "",
    coords: data?.latitude != null && data?.longitude != null ? `${Number(data.latitude)}, ${Number(data.longitude)}` : "",
    logoUrl,
  };

  const steps = [
    t("Data kos", "Kos details"),
    t("Kamar per lantai", "Rooms by floor"),
    t("Harga sewa dan deposit", "Rent and deposit"),
    t("Rekening transfer", "Transfer account"),
    t("Undang staf", "Invite staff"),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader title={t("Panduan setup", "Setup guide")} subtitle={t("Langkah 1 dari 5 · kenalan dulu dengan kos Anda", "Step 1 of 5 · let's meet your kos")} />

      <ol className="grid grid-cols-5 gap-1.5" aria-label={t("Langkah setup", "Setup steps")}>
        {steps.map((s, i) => (
          <li key={s} aria-current={i === 0 ? "step" : undefined}>
            <span className={"block h-2 rounded-full " + (i === 0 ? (saved ? "bg-emerald-600" : "bg-gold-500") : "bg-stone-200")} />
            <span className={"mt-1.5 block text-xs font-semibold " + (i === 0 ? "text-stone-900" : "text-stone-500")}>
              {i + 1}. {s}
              {i > 0 && <span className="block font-normal">{t("segera", "soon")}</span>}
            </span>
          </li>
        ))}
      </ol>

      {saved ? (
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
          <div className="space-y-4">
            <h2 className="font-display text-2xl text-emerald-800 sm:text-3xl">{t("Kartu kos jadi!", "Your kos card is ready!")}</h2>
            <p className="text-stone-700">
              {t(
                "Semua data ini bisa diubah kapan saja dari Panduan setup, juga lewat Pengaturan. Langkah berikutnya, kamar per lantai, sedang disiapkan.",
                "You can change all of this any time from the setup guide, also via Settings. The next step, rooms by floor, is being built.",
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover">
                {t("Ke Dashboard", "Go to Dashboard")}
              </Link>
              <Link href="/setup" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 font-semibold text-stone-800 ring-1 ring-stone-300 hover:ring-stone-400">
                {t("Ubah data kos", "Edit kos details")}
              </Link>
            </div>
          </div>
          <div className="motion-safe:animate-[kos-pop_500ms_cubic-bezier(.2,1.4,.4,1)_both]">
            <KosCard
              lang={lang}
              today={todayJakarta()}
              data={{
                name: defaults.name,
                address: defaults.address,
                category: defaults.category,
                types: defaults.types,
                opening: defaults.opening,
                coords: data?.latitude != null && data?.longitude != null ? { lat: Number(data.latitude), lng: Number(data.longitude) } : null,
                logoUrl,
              }}
            />
          </div>
        </section>
      ) : (
        <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-7">
          <h2 className="text-xl">{t("Halo! Ceritakan sedikit tentang kos Anda", "Hi! Tell us a little about your kos")}</h2>
          <p className="mt-1 text-sm text-stone-600">
            {t(
              "Isinya langsung jadi kartu kos. Nama kos muncul di pesan WhatsApp dan laporan; jenis penghuni menentukan siapa yang bisa didaftarkan.",
              "What you type becomes your kos card right away. The kos name appears in WhatsApp messages and reports; tenant types decide who can be registered.",
            )}
          </p>
          <div className="mt-6">
            <KosForm defaults={defaults} today={todayJakarta()} />
          </div>
        </section>
      )}
    </div>
  );
}
