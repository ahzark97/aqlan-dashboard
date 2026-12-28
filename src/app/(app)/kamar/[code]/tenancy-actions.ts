"use server";

import { isHouse } from "@/lib/house";
import { RENT_MAX } from "@/lib/rent-term";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { sendNotices } from "@/lib/notices";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, parseRupiah, rupiah } from "@/lib/format";
import { INVOICE_COLUMNS, payAsk, toInvoice, todayJakarta, waLink } from "@/lib/invoices";
import { bodyOf, fillTemplate } from "@/lib/templates";
import { ROOM_CODE } from "@/lib/rooms";
import { loadBank } from "@/lib/payout";

export type ActionState = { error: string | null };

const CODE = ROOM_CODE;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

async function ownerOnly() {
  const user = await requireActiveUser();
  return user.profile.role === "owner";
}

function done(code: string, target = code): never {
  revalidatePath("/", "layout");
  redirect(`/kamar/${target}`);
}

export async function checkIn(code: string, tenancyId: string): Promise<ActionState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("check_in", { p_tenancy_id: tenancyId });
  if (error) return { error: await friendlyError(error.message, t("Gagal check-in. Coba lagi.", "Couldn't check in. Try again.")) };
  done(code);
}

export async function cancelBooking(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa membatalkan pesanan.", "Only an owner can cancel a booking.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 3) return { error: t("Tulis alasan pembatalan.", "Write the reason for cancelling.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", {
    p_tenancy_id: tenancyId,
    p_reason: reason,
    p_refund_dp: formData.get("refund_dp") === "on",
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal membatalkan pesanan. Coba lagi.", "Couldn't cancel the booking. Try again.")) };
  done(code);
}

export async function moveRoom(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa memindahkan penghuni.", "Only an owner can move a tenant.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const target = String(formData.get("new_room") ?? "");
  const date = String(formData.get("move_date") ?? "");
  const rateRaw = String(formData.get("new_rate") ?? "").trim();
  const newRate = rateRaw ? parseRupiah(rateRaw) : null;
  if (!CODE.test(target) || target === code) return { error: t("Pilih kamar tujuan.", "Choose the new room.") };
  if (!DATE.test(date)) return { error: t("Isi tanggal pindah.", "Enter the move date.") };
  if (rateRaw && (!newRate || newRate < 100_000 || newRate > RENT_MAX(await isHouse()))) return { error: t("Harga sewa baru tidak valid.", "The new rent isn't valid.") };

  const supabase = await createClient();
  const { data: room } = await supabase.from("room_overview").select("id, status").eq("code", target).maybeSingle();
  if (!room || room.status !== "kosong") return { error: t(`Kamar ${target} tidak kosong.`, `Room ${target} isn't empty.`) };

  const { error } = await supabase.rpc("move_room", {
    p_tenancy_id: tenancyId,
    p_new_room_id: room.id,
    p_move_date: date,
    p_new_rate: newRate,
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal memindahkan penghuni. Coba lagi.", "Couldn't move the tenant. Try again.")) };
  done(code, target);
}

export async function moveOut(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mencatat penghuni keluar.", "Only an owner can record a move-out.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const date = String(formData.get("end_date") ?? "");
  const returned = parseRupiah(formData.get("deposit_returned"));
  const note = String(formData.get("deduction_note") ?? "").trim().slice(0, 300);
  if (!DATE.test(date)) return { error: t("Isi tanggal keluar.", "Enter the move-out date.") };
  if (returned == null) return { error: t("Isi deposit yang dikembalikan (boleh 0).", "Enter the deposit returned (0 is fine).") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("move_out", {
    p_tenancy_id: tenancyId,
    p_end_date: date,
    p_deposit_returned: returned,
    p_deduction_note: note || null,
    p_keys_returned: formData.get("keys_returned") === "on",
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal mencatat penghuni keluar. Coba lagi.", "Couldn't record the move-out. Try again.")) };
  done(code);
}

// Owner only: the day a tenant said they'll leave, or empty to clear it. The
// Dashboard reminds the owner; no rent bills are made from that day on.
export async function planMoveOut(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mengatur rencana keluar.", "Only an owner can plan a move-out.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const date = formData.get("clear") ? null : String(formData.get("planned_date") ?? "");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  if (date !== null && (!DATE.test(date) || date < today)) return { error: t("Pilih hari ini atau tanggal sesudahnya.", "Pick today or a later date.") };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tenancies")
    .update({ end_date: date, notice_given_on: date ? today : null })
    .eq("id", tenancyId)
    .eq("status", "active")
    .select("id");
  if (error || !data?.length) return { error: error?.code === "23514" ? t("Tanggal keluar harus sesudah tanggal masuk.", "The move-out must be after the move-in date.") : await friendlyError(error?.message ?? "", t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  done(code);
}

// Owner only: fix a deposit recorded as paid by mistake, or remove it.
export async function correctDeposit(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mengoreksi deposit.", "Only an owner can correct a deposit.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const mode = String(formData.get("mode") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (mode !== "unpaid" && mode !== "none") return { error: t("Pilih salah satu koreksi.", "Choose one correction.") };
  if (reason.length < 3) return { error: t("Tulis alasan koreksi.", "Write the reason for the correction.") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("correct_deposit", { p_tenancy_id: tenancyId, p_mode: mode, p_reason: reason });
  if (error) {
    if (error.code === "PGRST202") return { error: t("Database belum diperbarui (migrasi 0008). Hubungi pengembang.", "The database isn't updated yet (migration 0008). Contact the developer.") };
    return { error: await friendlyError(error.message, t("Gagal mengoreksi deposit. Coba lagi.", "Couldn't correct the deposit. Try again.")) };
  }
  done(code);
}

export type GuestState = { error: string | null; field?: string; ok?: string; wa?: string };

// An overnight guest: nights x people x the rate in Pengaturan, due on the first
// night (paid before the guest stays). Owner or staff may record it; the database function adds
// the bill (staff can't write bills directly).
export async function recordGuestStay(code: string, tenancyId: string, _prev: GuestState, formData: FormData): Promise<GuestState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const start = String(formData.get("start") ?? "");
  if (!DATE.test(start)) return { error: t("Pilih tanggal malam pertama.", "Choose the first night."), field: "start" };
  const nights = Number(String(formData.get("nights") ?? "").trim());
  if (!Number.isInteger(nights) || nights < 1 || nights > 31) {
    return { error: t("Jumlah malam harus 1 sampai 31.", "Nights must be 1 to 31."), field: "nights" };
  }
  const note = String(formData.get("note") ?? "").trim().slice(0, 60);
  // "where" is empty for the tenant's own room, else the room they rent by the day.
  const other = String(formData.get("where") ?? "") === "other";
  const room = other ? String(formData.get("room") ?? "") : code;
  const people = Number(formData.get("people") ?? 1);
  if (!Number.isInteger(people) || people < 1 || people > (other ? 2 : 10)) return { error: other ? t("Pilih 1 atau 2 orang.", "Choose 1 or 2 people.") : t("Jumlah orang harus 1 sampai 10.", "People must be 1 to 10."), field: "people" };
  if (other && !CODE.test(room)) return { error: t("Pilih kamarnya.", "Choose the room."), field: "room" };
  const supabase = await createClient();
  const stay = { p_tenancy_id: tenancyId, p_start_date: start, p_nights: nights, p_note: note || null };
  let { data: invoiceId, error } = other
    ? await supabase.rpc("record_relative_stay", { ...stay, p_room_code: room, p_people: people })
    : await supabase.rpc("record_guest_stay", { ...stay, p_people: people });
  // Until 0078 is in the database: the stay without the number of people.
  if (!other && error?.code === "PGRST202") ({ data: invoiceId, error } = await supabase.rpc("record_guest_stay", stay));
  if (error) return { error: await friendlyError(error.message, t("Gagal mencatat tamu. Coba lagi.", "Couldn't record the guest. Try again.")) };
  revalidatePath("/", "layout");

  // A ready WhatsApp message for the tenant: amount, pay before the stay.
  const [{ data: bill }, s] = await Promise.all([
    supabase.from("invoice_overview").select(INVOICE_COLUMNS).eq("id", String(invoiceId)).maybeSingle(),
    loadBank(supabase),
  ]);
  let wa: string | undefined;
  // "Sudah dibayar": the payment is recorded along with the stay (owner only).
  const how = String(formData.get("paid") ?? "");
  let paid = false;
  if (bill && (how === "cash" || how === "transfer") && (await ownerOnly())) {
    const { error: payError } = await supabase.rpc("record_payment", { p_invoice_id: String(invoiceId), p_amount: toInvoice(bill).amount, p_paid_on: todayJakarta(), p_method: how });
    paid = !payError;
    if (paid) after(() => sendNotices().catch((e) => console.error("notices:", e)));
    if (payError) return { error: t("Tamunya sudah tercatat, tapi pembayarannya belum. Tandai lunas di Pembayaran.", "The guest is recorded, but the payment isn't. Mark it paid in Payments.") };
  }
  if (bill && !paid) {
    const inv = toInvoice(bill);
    const first = inv.tenant_name.split(" ")[0];
    const text = fillTemplate(bodyOf("tamu", s.templates), {
      nama: first,
      orang: String(people),
      malam: String(nights),
      mulai: formatDate(start),
      kamar: room,
      kos: s.kos || "kos",
      jumlah: rupiah(inv.amount),
      per_malam: rupiah(Math.round(inv.amount / nights)),
      bayar: payAsk(s).trim(),
    });
    wa = waLink(text, inv.whatsapp);
  }
  return {
    error: null,
    ok:
      (other
        ? t(`Kerabat di kamar ${room}: ${people} orang, ${nights} hari. `, `Relatives in room ${room}: ${people} ${people === 1 ? "person" : "people"}, ${nights} day${nights === 1 ? "" : "s"}. `)
        : t(`Tamu ${people} orang, ${nights} malam tercatat. `, `${people} guest${people === 1 ? "" : "s"} recorded for ${nights} night${nights === 1 ? "" : "s"}. `)) +
      (paid ? t("Lunas, kwitansinya ada di Pembayaran.", "Paid; the receipt is in Payments.") : t("Bayar sebelum menginap.", "Payment is due before the stay.")),
    wa,
  };
}

// Owner only, and only while the bill is unpaid: the room is free again.
export async function cancelGuestStay(stayId: string): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa menghapus.", "Only an owner can delete this.") };
  if (!UUID.test(stayId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_guest_stay", { p_stay_id: stayId });
  if (error) return { error: await friendlyError(error.message, t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.")) };
  revalidatePath("/", "layout");
  return { error: null };
}

export type DueState = { error: string | null; ok?: string };

// Owner moves a tenant's due date. The first unpaid rent bill and every one
// after it follow the new date; paid bills stay as they were.
export async function changeDueDate(code: string, tenancyId: string, _prev: DueState, formData: FormData): Promise<DueState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mengubah jatuh tempo.", "Only an owner can change the due date.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const due = String(formData.get("due") ?? "");
  if (!DATE.test(due)) return { error: t("Pilih tanggal jatuh tempo.", "Choose the due date.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_due_date", { p_tenancy_id: tenancyId, p_due: due });
  if (error) return { error: await friendlyError(error.message, t("Gagal mengubah jatuh tempo. Coba lagi.", "Couldn't change the due date. Try again.")) };
  revalidatePath("/", "layout");
  const day = Number(due.slice(8, 10));
  return { error: null, ok: t(`Jatuh tempo sekarang setiap tanggal ${day}.`, `Now due on day ${day} of each month.`) };
}

export type ForceQuote = { deposit: number; debt: number; covered: number; refund: number; stillOwed: number } | { error: string };

// What a forced move-out on this date would do, without saving anything.
export async function quoteForceMoveOut(tenancyId: string, date: string): Promise<ForceQuote> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik.", "Owner only.") };
  if (!UUID.test(tenancyId) || !DATE.test(date)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("force_move_out_quote", { p_tenancy_id: tenancyId, p_end_date: date });
  const r = Array.isArray(data) ? data[0] : null;
  if (error || !r) return { error: t("Rincian belum bisa dihitung.", "Couldn't work out the details.") };
  return { deposit: Number(r.deposit), debt: Number(r.debt), covered: Number(r.covered), refund: Number(r.refund), stillOwed: Number(r.still_owed) };
}

// Owner ends a stay for not paying: the deposit covers unpaid bills first.
export async function forceMoveOut(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { t } = await getT();
  if (!(await ownerOnly())) return { error: t("Hanya pemilik yang bisa mencatat keluar paksa.", "Only an owner can record a forced move-out.") };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: t("Data tidak dikenal.", "Unknown record.") };
  const date = String(formData.get("force_end_date") ?? "");
  const reason = String(formData.get("force_reason") ?? "").trim().slice(0, 300);
  if (!DATE.test(date)) return { error: t("Isi tanggal keluar.", "Enter the move-out date.") };
  if (!reason) return { error: t("Tulis alasan keluar paksa.", "Write the reason for the forced move-out.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("force_move_out", {
    p_tenancy_id: tenancyId,
    p_end_date: date,
    p_reason: reason,
    p_keys_returned: formData.get("force_keys_returned") === "on",
  });
  if (error) return { error: await friendlyError(error.message, t("Gagal mencatat keluar paksa. Coba lagi.", "Couldn't record the forced move-out. Try again.")) };
  done(code);
}
