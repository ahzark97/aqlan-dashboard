"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, parseRupiah, rupiah } from "@/lib/format";
import { normalizeWhatsapp } from "@/lib/phone";
import { INVOICE_COLUMNS, toInvoice, waLink } from "@/lib/invoices";
import { qtyText } from "@/lib/services";
import { ROOM_CODE } from "@/lib/rooms";

export type ServiceState = { error: string | null; field?: string; ok?: string; wa?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CODE = ROOM_CODE;

const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

async function ownerOnly() {
  const user = await requireActiveUser();
  return user.profile.role === "owner";
}

// Owner: add a service, or change one (id set).
export async function saveService(_prev: ServiceState, formData: FormData): Promise<ServiceState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mengubah layanan.", "Only an owner can change services.") };
  const id = text(formData, "id", 40);
  const kind = text(formData, "kind", 10);
  if (kind !== "upkeep" && kind !== "tenant") return { error: t("Pilih jenis layanan.", "Choose the kind of service.") };
  const name = text(formData, "name", 60);
  if (name.length < 2) return { error: t("Isi nama layanan.", "Enter the service name."), field: "svc_name" };
  const vendorName = text(formData, "vendor_name", 80);
  const phoneRaw = text(formData, "vendor_phone", 30);
  const vendorPhone = phoneRaw ? normalizeWhatsapp(phoneRaw) : null;
  if (phoneRaw && !vendorPhone) return { error: t("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.", "Invalid WhatsApp number. Example: 0812 3456 7890."), field: "svc_phone" };

  const repeat: number | null = null;
  let price: number | null = null;
  let unit: string | null = null;
  if (kind === "upkeep") {
    // Usual price (optional): pre-fills the cost when the service is recorded.
    const raw = text(formData, "unit_price", 20);
    if (raw) {
      price = parseRupiah(raw);
      if (price == null || price < 0 || price > 100_000_000) return { error: t("Harga tidak valid.", "The price isn't valid."), field: "svc_price" };
      if (price === 0) price = null;
    }
  } else {
    price = parseRupiah(text(formData, "unit_price", 20));
    if (!price || price < 500 || price > 10_000_000) return { error: t("Isi harga per satuan.", "Enter the price per unit."), field: "svc_price" };
    unit = text(formData, "unit_label", 20);
    if (!unit) return { error: t("Isi satuannya, mis. kg atau galon.", "Enter the unit, e.g. kg or gallon."), field: "svc_unit" };
  }

  const row = { kind, name, vendor_name: vendorName || null, vendor_phone: vendorPhone, repeat_months: repeat, unit_price: price, unit_label: unit };
  const supabase = await createClient();
  const { error } = id
    ? UUID.test(id)
      ? await supabase.from("services").update(row).eq("id", id)
      : { error: { message: "bad id" } }
    : await supabase.from("services").insert(row);
  if (error) return { error: t("Gagal menyimpan layanan. Coba lagi.", "Couldn't save the service. Try again.") };
  revalidatePath("/", "layout");
  return { error: null, ok: id ? t("Layanan diubah.", "Service updated.") : t("Layanan ditambahkan.", "Service added.") };
}

// Owner: hide a service from the dropdowns, or show it again. Past jobs and
// bills stay; nothing is deleted.
export async function setServiceActive(id: string, active: boolean): Promise<void> {
  if (!UUID.test(id) || !(await ownerOnly())) return;
  const supabase = await createClient();
  await supabase.from("services").update({ active }).eq("id", id);
  revalidatePath("/", "layout");
}

// Owner: delete a service. Its job list goes too; the bills and expenses
// it made stay, so totals don't change.
export async function deleteService(id: string): Promise<string | null> {
  const { t } = await getT();
  if (!UUID.test(id) || !(await ownerOnly())) return t("Hanya pemilik yang bisa menghapus.", "Only an owner can delete.");
  const supabase = await createClient();
  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) return t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.");
  revalidatePath("/", "layout");
  return null;
}

// Owner: undo a recorded job. Upkeep: its expense goes. Tenant service: its
// bill is cancelled, unless it's already paid.
export async function deleteServiceJob(id: string): Promise<string | null> {
  const { t } = await getT();
  if (!UUID.test(id) || !(await ownerOnly())) return t("Hanya pemilik yang bisa menghapus.", "Only an owner can delete.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_service_job", { p_job_id: id });
  if (error) return friendlyError(error.message, t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again."));
  revalidatePath("/", "layout");
  return null;
}

// Owner: building upkeep was done (kuras toren, pest control, …). A cost
// above 0 becomes a 'perawatan' expense on that date.
export async function recordUpkeep(_prev: ServiceState, formData: FormData): Promise<ServiceState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mencatat servis.", "Only an owner can record a service.") };
  const serviceId = text(formData, "service_id", 40);
  if (!UUID.test(serviceId)) return { error: t("Pilih servisnya.", "Choose the service."), field: "up_service" };
  const date = text(formData, "done_on", 10);
  if (!DATE.test(date)) return { error: t("Isi tanggalnya.", "Enter the date."), field: "up_date" };
  const costRaw = text(formData, "cost", 20);
  const cost = costRaw ? parseRupiah(costRaw) : 0;
  if (cost == null || cost < 0) return { error: t("Biaya tidak valid.", "The cost isn't valid."), field: "up_cost" };
  const roomCode = text(formData, "room", 10);
  const supabase = await createClient();
  let roomId: string | null = null;
  if (roomCode) {
    if (!CODE.test(roomCode)) return { error: t("Kamar tidak dikenal.", "Unknown room."), field: "up_room" };
    const { data: room } = await supabase.from("rooms").select("id").eq("code", roomCode).maybeSingle();
    if (!room) return { error: t("Kamar tidak dikenal.", "Unknown room."), field: "up_room" };
    roomId = room.id;
  }
  const { error } = await supabase.rpc("record_upkeep_job", {
    p_service_id: serviceId,
    p_done_on: date,
    p_room_id: roomId,
    p_cost: cost,
    p_note: text(formData, "note", 120) || null,
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal mencatat servis. Coba lagi.", "Couldn't record the service. Try again.")) };
  revalidatePath("/", "layout");
  return {
    error: null,
    ok: cost > 0
      ? t(`Servis tercatat. ${rupiah(cost)} masuk ke pengeluaran.`, `Service recorded. ${rupiah(cost)} added to expenses.`)
      : t("Servis tercatat.", "Service recorded."),
  };
}

// Owner or penjaga: a tenant service for the current tenant. Makes a bill due
// that day and a ready WhatsApp message (amounts only for owners).
export async function recordTenantService(code: string, tenancyId: string, _prev: ServiceState, formData: FormData): Promise<ServiceState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const serviceId = text(formData, "service_id", 40);
  if (!UUID.test(serviceId)) return { error: t("Pilih layanannya.", "Choose the service."), field: "ts_service" };
  const qty = Number(text(formData, "quantity", 8).replace(",", "."));
  if (!Number.isFinite(qty) || qty <= 0 || qty > 999) return { error: t("Isi jumlahnya, mis. 1 atau 4,5.", "Enter the amount, e.g. 1 or 4.5."), field: "ts_qty" };
  const date = text(formData, "done_on", 10);
  if (!DATE.test(date)) return { error: t("Isi tanggalnya.", "Enter the date."), field: "ts_date" };
  const supabase = await createClient();
  const { data: invoiceId, error } = await supabase.rpc("record_service_job", {
    p_service_id: serviceId,
    p_tenancy_id: tenancyId,
    p_done_on: date,
    p_quantity: Math.round(qty * 10) / 10,
    p_note: text(formData, "note", 60) || null,
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal mencatat layanan. Coba lagi.", "Couldn't record the service. Try again.")) };
  revalidatePath("/", "layout");

  if (user.profile.role !== "owner") return { error: null, ok: t("Layanan tercatat dan ditagihkan ke penghuni.", "Service recorded and billed to the tenant.") };
  const [{ data: bill }, { data: s }] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("id", String(invoiceId)).maybeSingle(),
    supabase.from("property_settings").select("bank_name, bank_account_number, bank_account_holder").maybeSingle(),
  ]);
  let wa: string | undefined;
  if (bill) {
    const inv = toInvoice(bill);
    const first = inv.tenant_name.split(" ")[0];
    const transfer =
      s?.bank_name && s?.bank_account_number
        ? ` ke ${s.bank_name} ${s.bank_account_number}${s.bank_account_holder ? ` a.n. ${s.bank_account_holder}` : ""}`
        : "";
    wa = waLink(
      `Halo Kak ${first}, tagihan layanan kamar ${code}: ${inv.description ?? ""} (${formatDate(date)}), totalnya ${rupiah(inv.amount)}. ` +
        `Mohon ditransfer${transfer} lalu kirim bukti transfernya ya. Terima kasih 🙏`,
      inv.whatsapp,
    );
  }
  return { error: null, ok: t(`Tercatat: ${qtyText(qty)} dan sudah jadi tagihan.`, `Recorded: ${qtyText(qty)}, now on the tenant's bills.`), wa };
}
