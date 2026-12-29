import { isHouse, termOf } from "@/lib/house";
import { sources, isOwner } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { notFound, redirect } from "next/navigation";
import { getRoom } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { loadParking, loadVehicles } from "@/lib/vehicles";
import { EditTenantForm } from "./edit-form";

export const generateMetadata = () => titled("Ubah penghuni", "Edit tenant");

type Row = {
  id: string;
  status: "active" | "booked";
  occupant_type: "single" | "married_couple";
  husband_name: string | null;
  monthly_rate: number;
  intro_rate: number | null;
  intro_months: number;
  notes: string | null;
  tenant: {
    id: string;
    full_name: string;
    whatsapp: string;
    occupation: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
  };
};

// ?sewa=<id> edits the tenant who has booked the room next.
export default async function EditTenantPage({ params, searchParams }: PageProps<"/kamar/[code]/ubah-penghuni">) {
  const [{ code }, { sewa }] = await Promise.all([params, searchParams]);
  const [room, { t: tr }, owner] = await Promise.all([getRoom(code), getT(), isOwner()]);
  if (!room) notFound();
  const src = await sources();

  const supabase = await createClient();
  const { data } = await supabase
    .from(src.stays)
    .select(
      "id, status, occupant_type, husband_name, monthly_rate, intro_rate, intro_months, notes, tenant:tenants(id, full_name, whatsapp, occupation, emergency_contact_name, emergency_contact_phone)",
    )
    .eq("room_id", room.id)
    .in("status", ["active", "booked"])
    .order("start_date");
  const rows = (data ?? []) as unknown as Row[];
  const t = rows.find((r) => r.id === sewa) ?? rows.find((r) => r.status === "active") ?? rows[0];
  if (!t) redirect(`/kamar/${code}`);
  const [parking, vehicles] = await Promise.all([loadParking(supabase, src.kos), loadVehicles(supabase, t.tenant.id)]);

  return (
    <div className="space-y-8">
      <div>
        <BackLink href={`/kamar/${room.code}`}>
          {tr("Kamar", "Room")} {room.code}
        </BackLink>
        <div className="mt-2">
          <PageHeader pic="person" title={tr(`Ubah data penghuni ${room.code}`, `Edit tenant in ${room.code}`)} subtitle={t.tenant.full_name} />
        </div>
      </div>
      <EditTenantForm
        code={room.code}
        tenancyId={t.id}
        parking={parking}
        vehicles={vehicles}
        values={{
          fullName: t.tenant.full_name,
          whatsapp: t.tenant.whatsapp,
          occupation: t.tenant.occupation ?? "",
          emergencyName: t.tenant.emergency_contact_name ?? "",
          emergencyPhone: t.tenant.emergency_contact_phone ?? "",
          couple: t.occupant_type === "married_couple",
          husbandName: t.husband_name ?? "",
          // Staff never receive amounts, not even hidden in the page.
          monthlyRate: owner ? t.monthly_rate : 0,
          introRate: owner ? t.intro_rate : null,
          introMonths: t.intro_months,
          notes: t.notes ?? "",
          term: (await isHouse()) ? await termOf(t.id) : null,
        }}
      />
    </div>
  );
}
