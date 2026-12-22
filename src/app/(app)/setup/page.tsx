import Link from "next/link";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getT, titled } from "@/lib/i18n";
import { isOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { KosForm } from "./kos-form";

export const generateMetadata = () => titled("Panduan setup", "Setup guide");

// The setup wizard. Only step 1 (kos details) exists so far; the later steps
// are listed so the owner sees what is coming.
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!(await isOwner())) return <NoAccessPage title={["Panduan setup", "Setup guide"]} />;
  const [{ t }, { saved }] = await Promise.all([getT(), searchParams]);
  const supabase = await createClient();
  const { data } = await supabase.from("property_settings").select("property_name, property_address, kos_type").maybeSingle();

  const steps = [
    t("Data kos", "Kos details"),
    t("Kamar per lantai", "Rooms by floor"),
    t("Harga sewa dan deposit", "Rent and deposit"),
    t("Rekening transfer", "Transfer account"),
    t("Undang staf", "Invite staff"),
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader title={t("Panduan setup", "Setup guide")} subtitle={t("Langkah 1 dari 5", "Step 1 of 5")} />

      <ol className="flex flex-wrap gap-2" aria-label={t("Langkah setup", "Setup steps")}>
        {steps.map((s, i) => (
          <li key={s} aria-current={i === 0 ? "step" : undefined}
            className={"rounded-full px-3 py-1.5 text-sm font-semibold " + (i === 0 ? "bg-brand text-cream" : "bg-stone-100 text-stone-500")}>
            {i + 1}. {s}
            {i > 0 && <span className="ml-1 font-normal">· {t("segera", "soon")}</span>}
          </li>
        ))}
      </ol>

      {saved ? (
        <section className="space-y-4 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-100">
          <h2 className="text-lg text-emerald-800">{t("Data kos tersimpan", "Kos details saved")}</h2>
          <p className="text-sm text-emerald-900">
            {t("Langkah berikutnya, kamar per lantai, sedang disiapkan. Sementara itu, kamar bisa diatur dari halaman Kamar.",
              "The next step, rooms by floor, is being built. Meanwhile, rooms can be set up from the Kamar page.")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-cream hover:bg-brand-hover">
              {t("Ke Dashboard", "Go to Dashboard")}
            </Link>
            <Link href="/setup" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 font-semibold text-stone-800 ring-1 ring-stone-300">
              {t("Ubah data kos", "Edit kos details")}
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
          <h2 className="text-lg">{t("Data kos", "Kos details")}</h2>
          <p className="mt-1 text-sm text-stone-600">
            {t("Nama kos muncul di pesan WhatsApp dan laporan. Jenis kos menentukan siapa yang bisa didaftarkan.", "The kos name appears in WhatsApp messages and reports. The kos type decides who can be registered.")}
          </p>
          <div className="mt-5">
            <KosForm defaults={{ name: data?.property_name ?? "", address: data?.property_address ?? "", type: data?.kos_type ?? null }} />
          </div>
        </section>
      )}
    </div>
  );
}
