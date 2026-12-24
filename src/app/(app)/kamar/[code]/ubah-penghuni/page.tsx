import { isOwner } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getRoom } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { EditTenantForm } from "./edit-form";

export const generateMetadata = () => titled("Ubah penghuni", "Edit tenant");

type Row = {
  id: string;
  occupant_type: "single" | "married_couple";
  husband_name: string | null;
  monthly_rate: number;
  intro_rate: number | null;
  intro_months: number;
  notes: string | null;
  tenant: {
    full_name: string;
    whatsapp: string;
    occupation: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
  };
};

export default async function EditTenantPage({ params }: PageProps<"/kamar/[code]/ubah-penghuni">) {
  const { code } = await params;
  const [room, { t: tr }, owner] = await Promise.all([getRoom(code), getT(), isOwner()]);
  if (!room) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("tenancies")
    .select(
      "id, occupant_type, husband_name, monthly_rate, intro_rate, intro_months, notes, tenant:tenants(full_name, whatsapp, occupation, emergency_contact_name, emergency_contact_phone)",
    )
    .eq("room_id", room.id)
    .in("status", ["active", "booked"])
    .order("start_date")
    .limit(1)
    .maybeSingle();
  const t = data as unknown as Row | null;
  if (!t) redirect(`/kamar/${code}`);

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/kamar/${room.code}`} className="text-sm font-medium text-emerald-700 hover:underline">
          ← {tr("Kamar", "Room")} {room.code}
        </Link>
        <div className="mt-2">
          <PageHeader pic="person" title={tr(`Ubah data penghuni ${room.code}`, `Edit tenant in ${room.code}`)} subtitle={t.tenant.full_name} />
        </div>
      </div>
      <EditTenantForm
        code={room.code}
        tenancyId={t.id}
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
        }}
      />
    </div>
  );
}
