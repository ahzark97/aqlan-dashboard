import { notFound } from "next/navigation";
import { Content as Collect } from "@/app/cara-menagih-sewa-kos/content";
import { Content as Contract } from "@/app/contoh-kontrak-kos/content";
import { Content as Advertise } from "@/app/teks-iklan-kos/content";
import { Content as Receipt } from "@/app/kwitansi-kos/content";
import { Content as Calculate } from "@/app/kalkulator-kos/content";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser, sources } from "@/lib/auth";
import { HAS, type Ad } from "@/lib/ad-text";
import { formatWhatsapp } from "@/lib/phone";
import { listRooms } from "@/lib/rooms";
import { getT, titled } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

const TITLE: Record<string, [string, string]> = {
  iklan: ["Teks iklan kos", "Kos adverts"],
  kwitansi: ["Kwitansi manual", "Manual receipt"],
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

// The advert starts with what Kozin knows about this kos. Prices only for who
// may see the money.
async function ownAdvert(): Promise<Partial<Ad>> {
  const supabase = await createClient();
  const money = (await getCurrentUser()).profile?.finance === true, src = await sources();
  const [{ data: s }, { rooms }, { data: items }] = await Promise.all([
    supabase.from(src.kos).select("property_name, kos_types, rate_single, security_deposit_amount, caretaker_phone").maybeSingle(),
    listRooms(),
    supabase.from("facility_types").select("name, facility_items!inner(id)"),
  ]);
  const types = (s?.kos_types ?? []) as string[], names = (items ?? []).map((i) => i.name as string);
  const has = HAS.filter((h) => names.some((n) => h.match.test(n))).map((h) => h.id);
  const who = types.includes("campur") || (types.includes("putri") && types.includes("putra")) ? "Campur" : types.includes("putra") ? "Putra" : types.includes("putri") ? (types.includes("pasutri") ? "Putri dan pasutri" : "Putri") : types.includes("pasutri") ? "Pasutri" : "Campur";
  return {
    kos: s?.property_name ?? "", who, empty: rooms.filter((r) => r.status === "kosong").length, ...(has.length ? { has } : {}),
    price: money ? Number(s?.rate_single ?? 0) : 0, deposit: money ? Number(s?.security_deposit_amount ?? 0) : 0,
    phone: s?.caretaker_phone ? formatWhatsapp(s.caretaker_phone).replace(/^\+62\s?/, "0") : "",
  };
}

export default async function ToolPage({ params }: PageProps<"/alat/[guide]">) {
  const { guide } = await params;
  if (!(guide in TITLE)) notFound();
  const [{ t }, user, start, advert] = await Promise.all([getT(), getCurrentUser(), guide === "kalkulator" ? ownNumbers() : undefined, guide === "iklan" ? ownAdvert() : undefined]);
  const kos = guide === "kwitansi" ? (await (await createClient()).from((await sources()).kos).select("property_name").maybeSingle()).data?.property_name : undefined;
  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <BackLink href="/alat">{t("Alat & panduan", "Tools & guides")}</BackLink>
        <div className="mt-2"><PageHeader pic={guide === "kalkulator" ? "safe" : guide === "kwitansi" ? "receipt" : guide === "iklan" ? "door" : "mail"} title={t(...TITLE[guide])} subtitle={guide === "kwitansi" ? t("Untuk tagihan di Kozin, kwitansinya sudah jadi sendiri di menu Tagihan.", "Bills in Kozin already get their own receipt, under Bills.") : start ? t("Jumlah kamar, sewa, dan yang terisi diambil dari kos Anda. Ubah sesuka Anda, tidak ada yang tersimpan.", "Rooms, rent and occupancy come from your kos. Change anything: nothing is saved.") : undefined} /></div>
      </div>
      <div className="slab space-y-8 rounded-2xl bg-white p-4 leading-relaxed text-stone-700 sm:p-7 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:text-stone-900">
        {guide === "iklan" ? <Advertise t={t} start={advert} app /> : guide === "kwitansi" ? <Receipt t={t} kos={kos ?? ""} by={user.profile?.fullName ?? ""} app /> : guide === "kalkulator" ? <Calculate t={t} start={start} app /> : guide === "menagih" ? <Collect t={t} app /> : <Contract t={t} app />}
      </div>
    </div>
  );
}
