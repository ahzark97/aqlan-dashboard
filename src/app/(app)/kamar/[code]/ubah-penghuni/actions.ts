"use server";

import { isHouse } from "@/lib/house";
import { RENT_MAX } from "@/lib/rent-term";

import { getT } from "@/lib/i18n";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser, sources } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";
import { normalizeWhatsapp } from "@/lib/phone";
import { isRoomCode } from "@/lib/rooms";
import { friendlyError } from "@/lib/db-errors";
import { readVehicles } from "@/lib/vehicles";
import { refreshRentFees, repriceOpenRent } from "@/lib/open-rent";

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
  const { t } = await getT();
  // Owners and staff may edit (RLS: staff can update tenants and tenancies).
  // Only owners touch money: staff edits leave the rent as it is.
  const user = await requireActiveUser();
  const owner = user.profile.role === "owner";
  if (!isRoomCode(code)) return { error: t("Kamar tidak dikenal.", "Unknown room.") };

  const fullName = text(formData, "full_name", 100);
  const whatsapp = normalizeWhatsapp(text(formData, "whatsapp", 30));
  const occupation = text(formData, "occupation", 80);
  const emergencyName = text(formData, "emergency_contact_name", 100);
  const emergencyPhoneRaw = text(formData, "emergency_contact_phone", 30);
  const emergencyPhone = emergencyPhoneRaw ? normalizeWhatsapp(emergencyPhoneRaw) : null;
  const notes = text(formData, "notes", 500);
  const house = await isHouse();
  const household = Number(formData.get("household")) || null;
  if (household !== null && (!Number.isInteger(household) || household < 1 || household > 30)) return { error: t("Jumlah orang 1–30.", "People living there: 1–30."), field: "household" };
  const monthlyRate = owner ? parseRupiah(formData.get("monthly_rate")) : null;

  if (fullName.length < 2) return { error: t("Isi nama lengkap penghuni.", "Enter the tenant's full name."), field: "full_name" };
  if (!whatsapp) return { error: t("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", "Invalid WhatsApp number. Example: 0812 3456 7890."), field: "whatsapp" };
  if (emergencyPhoneRaw && !emergencyPhone) return { error: t("Nomor kontak darurat tidak valid.", "Invalid emergency contact number."), field: "emergency_contact_phone" };
  if (owner && (!monthlyRate || monthlyRate < 100_000 || monthlyRate > RENT_MAX(house))) return { error: t("Harga sewa tidak valid.", "The rent isn't valid."), field: "monthly_rate" };

  const supabase = await createClient();

  // Load the tenancy and make sure it belongs to this room.
  const { data: tenancy } = await supabase
    .from((await sources()).stays)
    .select("id, tenant_id, occupant_type, monthly_rate, rooms!inner(code)")
    .eq("id", tenancyId)
    .eq("rooms.code", code)
    .in("status", ["active", "booked"])
    .maybeSingle();
  if (!tenancy) return { error: t("Data sewa tidak ditemukan. Muat ulang halaman.", "Stay not found. Reload the page.") };

  const couple = tenancy.occupant_type === "married_couple";
  const husbandName = text(formData, "husband_name", 100);
  if (couple && husbandName.length < 2) return { error: t("Isi nama suami.", "Enter the husband's name."), field: "husband_name" };

  // First, because the parking rules can refuse them.
  const vehicles = readVehicles(formData);
  if (vehicles) {
    const { error } = await supabase.rpc("set_tenant_vehicles", { p_tenant_id: tenancy.tenant_id, p_rows: vehicles });
    if (error) return { error: await friendlyError(error.message, t("Gagal menyimpan kendaraan. Coba lagi.", "Couldn't save the vehicles. Try again.")) };
    await refreshRentFees(supabase, tenancy.id);
  }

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
  if (tenantError || !tenantRows?.length) return { error: t("Gagal menyimpan data penghuni. Coba lagi.", "Couldn't save the tenant. Try again.") };

  // Who may not see the money can't write in the stays themselves (0089).
  const { error: tenancyError, data: tenancyRows } = !user.profile.finance ? await supabase.rpc("note_stay", { p_tenancy_id: tenancy.id, p_husband_name: husbandName, p_notes: notes }).then((r) => ({ error: r.error, data: [tenancy] })) : await supabase
    .from("tenancies")
    .update({
      ...(owner && monthlyRate ? { monthly_rate: monthlyRate } : {}),
      ...(house && owner ? { household } : {}),
      husband_name: couple ? husbandName : null,
      notes: notes || null,
    })
    .eq("id", tenancy.id)
    .select("id");
  if (tenancyError || !tenancyRows?.length) return { error: t("Gagal menyimpan data sewa. Coba lagi.", "Couldn't save the stay. Try again.") };

  // A new rent also applies to bills that are already made but not yet due and
  // not paid at all, with their fees and discount kept. Bills that are due or
  // partly paid stay.
  if (owner && monthlyRate && monthlyRate !== tenancy.monthly_rate) {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    if (!(await repriceOpenRent(supabase, tenancy.id, { dueAfter: today })))
      return { error: t("Sewa baru tersimpan, tapi tagihan berikutnya gagal diperbarui. Cek di Tagihan.", "The new rent is saved, but the next bill couldn't be updated. Check it in Bills.") };
  }

  revalidatePath("/", "layout");
  redirect(`/kamar/${code}`);
}
