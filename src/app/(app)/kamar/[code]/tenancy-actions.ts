"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseRupiah } from "@/lib/format";

export type ActionState = { error: string | null };

const CODE = /^[0-9]-[0-9]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

// Messages raised by our own database functions are written for the owner,
// in Indonesian; pass those through and hide anything technical.
function friendly(message: string, fallback: string): string {
  return /^[A-Z][a-z]/.test(message) && !/violates|permission|syntax|column|relation/i.test(message)
    ? message
    : fallback;
}

async function ownerOnly() {
  const user = await requireActiveUser();
  return user.profile.role === "owner";
}

function done(code: string, target = code): never {
  revalidatePath("/", "layout");
  redirect(`/kamar/${target}`);
}

export async function checkIn(code: string, tenancyId: string): Promise<ActionState> {
  await requireActiveUser();
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: "Data tidak dikenal." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("check_in", { p_tenancy_id: tenancyId });
  if (error) return { error: friendly(error.message, "Gagal check-in. Coba lagi.") };
  done(code);
}

export async function cancelBooking(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await ownerOnly())) return { error: "Hanya pemilik yang bisa membatalkan pesanan." };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: "Data tidak dikenal." };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 3) return { error: "Tulis alasan pembatalan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", {
    p_tenancy_id: tenancyId,
    p_reason: reason,
    p_refund_dp: formData.get("refund_dp") === "on",
  });
  if (error) return { error: friendly(error.message, "Gagal membatalkan pesanan. Coba lagi.") };
  done(code);
}

export async function moveRoom(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await ownerOnly())) return { error: "Hanya pemilik yang bisa memindahkan penghuni." };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: "Data tidak dikenal." };
  const target = String(formData.get("new_room") ?? "");
  const date = String(formData.get("move_date") ?? "");
  const rateRaw = String(formData.get("new_rate") ?? "").trim();
  const newRate = rateRaw ? parseRupiah(rateRaw) : null;
  if (!CODE.test(target) || target === code) return { error: "Pilih kamar tujuan." };
  if (!DATE.test(date)) return { error: "Isi tanggal pindah." };
  if (rateRaw && (!newRate || newRate < 100_000 || newRate > 50_000_000)) return { error: "Harga sewa baru tidak valid." };

  const supabase = await createClient();
  const { data: room } = await supabase.from("room_overview").select("id, status").eq("code", target).maybeSingle();
  if (!room || room.status !== "kosong") return { error: `Kamar ${target} tidak kosong.` };

  const { error } = await supabase.rpc("move_room", {
    p_tenancy_id: tenancyId,
    p_new_room_id: room.id,
    p_move_date: date,
    p_new_rate: newRate,
  });
  if (error) return { error: friendly(error.message, "Gagal memindahkan penghuni. Coba lagi.") };
  done(code, target);
}

export async function moveOut(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await ownerOnly())) return { error: "Hanya pemilik yang bisa mencatat penghuni keluar." };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: "Data tidak dikenal." };
  const date = String(formData.get("end_date") ?? "");
  const returned = parseRupiah(formData.get("deposit_returned"));
  const note = String(formData.get("deduction_note") ?? "").trim().slice(0, 300);
  if (!DATE.test(date)) return { error: "Isi tanggal keluar." };
  if (returned == null) return { error: "Isi deposit yang dikembalikan (boleh 0)." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("move_out", {
    p_tenancy_id: tenancyId,
    p_end_date: date,
    p_deposit_returned: returned,
    p_deduction_note: note || null,
    p_keys_returned: formData.get("keys_returned") === "on",
  });
  if (error) return { error: friendly(error.message, "Gagal mencatat penghuni keluar. Coba lagi.") };
  done(code);
}

// Owner only: fix a deposit recorded as paid by mistake, or remove it.
export async function correctDeposit(code: string, tenancyId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await ownerOnly())) return { error: "Hanya pemilik yang bisa mengoreksi deposit." };
  if (!CODE.test(code) || !UUID.test(tenancyId)) return { error: "Data tidak dikenal." };
  const mode = String(formData.get("mode") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (mode !== "unpaid" && mode !== "none") return { error: "Pilih salah satu koreksi." };
  if (reason.length < 3) return { error: "Tulis alasan koreksi." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("correct_deposit", { p_tenancy_id: tenancyId, p_mode: mode, p_reason: reason });
  if (error) {
    if (error.code === "PGRST202") return { error: "Database belum diperbarui (migrasi 0008). Hubungi pengembang." };
    return { error: friendly(error.message, "Gagal mengoreksi deposit. Coba lagi.") };
  }
  done(code);
}
