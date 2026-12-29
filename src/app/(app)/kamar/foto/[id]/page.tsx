import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { RoomPhotos } from "../../room-photos";

export const generateMetadata = () => titled("Foto sebelum dan sesudah", "Before and after photos");

// The photos of one stay, also long after it ended (from Penghuni lama).
export default async function StayPhotosPage({ params }: PageProps<"/kamar/foto/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ t, lang }, supabase] = await Promise.all([getT(), createClient()]);
  const { data } = await supabase.from("tenancies").select("status, start_date, end_date, room:rooms(code), tenant:tenants(full_name)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as unknown as { status: string; start_date: string; end_date: string | null; room: { code: string }; tenant: { full_name: string } };
  return (
    <div className="space-y-5">
      <div>
        {s.status === "ended" ? <BackLink href="/kamar/riwayat">{t("Penghuni lama", "Past tenants")}</BackLink> : <BackLink href={`/kamar/${s.room.code}`}>{t(`Kamar ${s.room.code}`, `Room ${s.room.code}`)}</BackLink>}
        <div className="mt-2"><PageHeader pic="door" title={`${s.tenant.full_name}, ${s.room.code}`} subtitle={`${formatDate(s.start_date, lang)}${s.end_date ? ` – ${formatDate(s.end_date, lang)}` : ""}`} /></div>
      </div>
      <RoomPhotos tenancyId={id} bare />
    </div>
  );
}
