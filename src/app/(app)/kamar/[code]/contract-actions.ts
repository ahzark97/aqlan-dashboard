"use server";

import { isHouse, termOf } from "@/lib/house";
import { addMonths, termText } from "@/lib/rent-term";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { bodyText, fillContract, rulesText } from "@/lib/contract";
import { friendlyError } from "@/lib/db-errors";
import { formatDate, rupiah } from "@/lib/format";
import { getT } from "@/lib/i18n";
import { waLink } from "@/lib/invoices";
import { loadSignature } from "@/lib/signature";
import { SITE_URL } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { bodyOf, fillTemplate, loadTemplates } from "@/lib/templates";

// link: shown once; only its hash is stored.
export type ContractState = { error: string | null; link?: string; wa?: string; needsSignature?: boolean };
const UUID = /^[0-9a-f-]{36}$/i;

type Stay = {
  id: string; occupant_type: string; husband_name: string | null; start_date: string; billing_start: string | null; monthly_rate: number; deposit_amount: number;
  room: { code: string }; tenant: { full_name: string; whatsapp: string };
};

// Fills in the owner's text, freezes it with their signature and gives back a
// WhatsApp message with the link. The owner still presses send.
export async function sendContract(tenancyId: string): Promise<ContractState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengirim kontrak.", "Only an owner can send a contract.") };
  if (!UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const [{ data }, { data: s }, signature, templates] = await Promise.all([
    supabase.from("tenancies")
      .select("id, occupant_type, husband_name, start_date, billing_start, monthly_rate, deposit_amount, room:rooms!inner(code), tenant:tenants!inner(full_name, whatsapp)")
      .eq("id", tenancyId).in("status", ["active", "booked"]).maybeSingle(),
    supabase.from("property_settings").select("property_name, property_address, contract_body, house_rules").maybeSingle(),
    loadSignature(supabase),
    loadTemplates(supabase),
  ]);
  const stay = data as unknown as Stay | null;
  if (!stay || !s) return { error: t("Belum bisa dikirim. Muat ulang halaman lalu coba lagi.", "Can't send it yet. Reload the page and try again.") };
  if (!signature) return { error: t("Pasang tanda tangan Anda dulu, supaya kontraknya sah dari kedua pihak.", "Add your own signature first, so both sides have signed."), needsSignature: true };

  const house = await isHouse();
  const { months } = await termOf(stay.id);
  const id = (text: string) => text; // contracts are always in Indonesian
  const vars = {
    penghuni: stay.occupant_type === "married_couple" && stay.husband_name ? `${stay.tenant.full_name} dan ${stay.husband_name}` : stay.tenant.full_name,
    pemilik: user.profile.fullName,
    kos: s.property_name,
    alamat: s.property_address?.trim() || "alamat kos",
    kamar: stay.room.code,
    mulai: formatDate(stay.start_date),
    sewa: rupiah(Number(stay.monthly_rate)),
    tanggal: String(Number((stay.billing_start ?? stay.start_date).slice(8, 10))),
    lama: termText(months, id),
    selesai: formatDate(new Date(Date.parse(addMonths(stay.billing_start ?? stay.start_date, months) + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10)),
    deposit: Number(stay.deposit_amount) > 0 ? rupiah(Number(stay.deposit_amount)) : "tidak ada",
  };
  const { data: code, error } = await supabase.rpc("send_contract", {
    p_tenancy_id: stay.id,
    p_body: fillContract(bodyText(s.contract_body, house), vars),
    p_rules: fillContract(rulesText(s.house_rules, house), vars),
    p_signature: Buffer.from(signature).toString("base64"),
  });
  if (error || !code) return { error: await friendlyError(error?.message ?? "", t("Kontrak belum bisa dibuat. Coba lagi.", "The contract couldn't be made. Try again.")) };

  const origin = (await headers()).get("origin") ?? "";
  const link = `${/^http:\/\/localhost:\d+$/.test(origin) ? origin : SITE_URL}/kontrak?kode=${code}`;
  const until = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(Date.now() + 14 * 86_400_000));
  let text = fillTemplate(bodyOf("kontrak", templates), { nama: stay.tenant.full_name.split(" ")[0], kamar: stay.room.code, kos: s.property_name, tautan: link, batas: formatDate(until) });
  if (!text.includes(link)) text += `\n${link}`; // the owner's own wording may have left it out
  revalidatePath("/", "layout");
  return { error: null, link, wa: waLink(text, stay.tenant.whatsapp) };
}

// The PDF that came back from an e-meterai service, or nothing to take it away.
export async function saveStamped(id: string, form: FormData | null): Promise<ContractState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengunggah kontrak.", "Only an owner can upload a contract.") };
  if (!UUID.test(id)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  let pdf: string | null = null;
  if (form) {
    const file = form.get("pdf");
    const bytes = file instanceof File && file.size > 0 && file.size <= 3_000_000 ? Buffer.from(await file.arrayBuffer()) : null;
    if (!bytes || bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return { error: t("Berkasnya harus PDF, paling besar 3 MB.", "The file must be a PDF of at most 3 MB.") };
    pdf = bytes.toString("base64");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_contract_stamped", { p_id: id, p_pdf: pdf });
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  revalidatePath("/", "layout");
  return { error: null };
}

export async function cancelContract(id: string): Promise<ContractState> {
  const { t } = await getT();
  await requireActiveUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("contracts").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: await friendlyError(error?.message ?? "", t("Belum bisa dibatalkan. Mungkin sudah ditandatangani, muat ulang halaman.", "Couldn't cancel it. It may be signed already; reload the page.")) };
  revalidatePath("/", "layout");
  return { error: null };
}
