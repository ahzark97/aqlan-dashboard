"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { normalizeWhatsapp } from "@/lib/phone";

export type EditTenantState = { error: string | null; field?: string };

function text(formData: FormData, name: string, max = 120): string {
  return String(formData.get(name) ?? "").trim().slice(0, max);
}

export async function updateTenant(
  code: string,
  tenancyId: string,
  _prev: EditTenantState,
  formData: FormData,
): Promise<EditTenantState> {
  // Owners and staff may edit (RLS: staff can update tenants and tenancies).
  await requireActiveUser();
  if (!/^[0-9]-[0-9]+$/.test(code)) return { error: "Kamar tidak dikenal." };

  const fullName = text(formData, "full_name", 100);
  const whatsapp = normalizeWhatsapp(text(formData, "whatsapp", 30));
  const occupation = text(formData, "occupation", 80);
  const emergencyName = text(formData, "emergency_contact_name", 100);
  const emergencyPhoneRaw = text(formData, "emergency_contact_phone", 30);
  const emergencyPhone = emergencyPhoneRaw ? normalizeWhatsapp(emergencyPhoneRaw) : null;
  const notes = text(formData, "notes", 500);
  const monthlyRate = parseRupiah(formData.get("monthly_rate"));

  if (fullName.length < 2) return { error: "Isi nama lengkap penghuni.", field: "full_name" };
  if (!whatsapp) return { error: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", field: "whatsapp" };
  if (emergencyPhoneRaw && !emergencyPhone) return { error: "Nomor kontak darurat tidak valid.", field: "emergency_contact_phone" };
  if (!monthlyRate || monthlyRate < 100_000 || monthlyRate > 50_000_000) return { error: "Harga sewa per bulan tidak valid.", field: "monthly_rate" };

  const supabase = await createClient();

  // Load the tenancy and make sure it belongs to this room.
  const { data: tenancy } = await supabase
    .from("tenancies")
    .select("id, tenant_id, occupant_type, monthly_rate, intro_months, rooms!inner(code)")
    .eq("id", tenancyId)
    .eq("rooms.code", code)
    .in("status", ["active", "booked"])
    .maybeSingle();
  if (!tenancy) return { error: "Data sewa tidak ditemukan. Muat ulang halaman." };

  const couple = tenancy.occupant_type === "married_couple";
  const husbandName = text(formData, "husband_name", 100);
  if (couple && husbandName.length < 2) return { error: "Isi nama suami.", field: "husband_name" };

  const { error: tenantError, data: tenantRows } = await supabase
    .from("tenants")
    .update({
      full_name: fullName,
      whatsapp,
      occupation: occupation || null,
      emergency_contact_name: emergencyName || null,
      emergency_contact_phone: emergencyPhone,
    })
    .eq("id", tenancy.tenant_id)
    .select("id");
  if (tenantError || !tenantRows?.length) return { error: "Gagal menyimpan data penghuni. Coba lagi." };

  const { error: tenancyError, data: tenancyRows } = await supabase
    .from("tenancies")
    .update({
      monthly_rate: monthlyRate,
      husband_name: couple ? husbandName : null,
      notes: notes || null,
    })
    .eq("id", tenancy.id)
    .select("id");
  if (tenancyError || !tenancyRows?.length) return { error: "Gagal menyimpan data sewa. Coba lagi." };

  // A new rent also applies to bills that are already made but not yet due and
  // not paid at all. Bills that are due, partly paid or in the promo months stay.
  if (monthlyRate !== tenancy.monthly_rate) {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    await supabase
      .from("invoices")
      .update({ amount: monthlyRate })
      .eq("tenancy_id", tenancy.id)
      .eq("kind", "rent")
      .eq("status", "unpaid")
      .gt("due_date", today)
      .gt("period_index", tenancy.intro_months);
  }

  revalidatePath("/", "layout");
  redirect(`/kamar/${code}`);
}
