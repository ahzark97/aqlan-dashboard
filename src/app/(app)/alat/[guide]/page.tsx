import { notFound } from "next/navigation";
import { Content as Collect } from "@/app/cara-menagih-sewa-kos/content";
import { Content as Contract } from "@/app/contoh-kontrak-kos/content";
import { Content as Calculate } from "@/app/kalkulator-kos/content";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

const TITLE: Record<string, [string, string]> = {
  kalkulator: ["Kalkulator untung", "Profit calculator"],
  menagih: ["Cara menagih sewa", "How to collect rent"],
  kontrak: ["Contoh kontrak dan tata tertib", "Sample contract and rules"],
};
export async function generateMetadata({ params }: PageProps<"/alat/[guide]">) {
  const [id, en] = TITLE[(await params).guide] ?? ["Alat & panduan", "Tools & guides"];
  return titled(id, en);
}

// The calculator starts with the kos's own rooms and usual rent, for those who
// may see the money.
async function ownNumbers() {
  if (!(await getCurrentUser()).profile?.finance) return undefined;
  const supabase = await createClient();
  const [{ count }, { count: lived }, { data: s }] = await Promise.all([
    supabase.from("rooms").select("id", { count: "exact", head: true }),
    supabase.from("tenancies").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("property_settings").select("rate_single, rent_months").maybeSingle(),
  ]);
  if (!count || !s?.rate_single) return undefined;
  return { rooms: count, rent: Math.round(Number(s.rate_single) / (Number(s.rent_months) || 1)), full: Math.min(100, Math.round(((lived ?? 0) / count) * 20) * 5) };
}

export default async function ToolPage({ params }: PageProps<"/alat/[guide]">) {
  const { guide } = await params;
  if (!(guide in TITLE)) notFound();
  const [{ t }, start] = await Promise.all([getT(), guide === "kalkulator" ? ownNumbers() : undefined]);
  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <BackLink href="/alat">{t("Alat & panduan", "Tools & guides")}</BackLink>
        <div className="mt-2"><PageHeader pic={guide === "kalkulator" ? "safe" : "mail"} title={t(...TITLE[guide])} subtitle={start ? t("Jumlah kamar, sewa, dan yang terisi diambil dari kos Anda. Ubah sesuka Anda, tidak ada yang tersimpan.", "Rooms, rent and occupancy come from your kos. Change anything: nothing is saved.") : undefined} /></div>
      </div>
      <div className="slab space-y-8 rounded-2xl bg-white p-4 leading-relaxed text-stone-700 sm:p-7 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:text-stone-900">
        {guide === "kalkulator" ? <Calculate t={t} start={start} app /> : guide === "menagih" ? <Collect t={t} app /> : <Contract t={t} app />}
      </div>
    </div>
  );
}
