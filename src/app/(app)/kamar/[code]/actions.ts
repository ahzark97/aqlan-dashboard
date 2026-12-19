"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type RoomFormState = { ok: boolean; error: string | null };

const AVAILABILITY = { rentable: null, maintenance: "maintenance", family_use: "family_use" } as const;

export async function updateRoom(code: string, _prev: RoomFormState, formData: FormData): Promise<RoomFormState> {
  // Both owners may edit rooms (RLS: staff can update rooms). Re-check the session here.
  await requireActiveUser();
  if (!/^[0-9]-[0-9]+$/.test(code)) return { ok: false, error: "Kamar tidak dikenal." };

  const availabilityKey = String(formData.get("availability") ?? "rentable");
  if (!(availabilityKey in AVAILABILITY)) return { ok: false, error: "Status kamar tidak valid." };
  const blockedReason = AVAILABILITY[availabilityKey as keyof typeof AVAILABILITY];
  const hasCoupleBed = formData.get("has_couple_bed") === "on";
  const notes = String(formData.get("notes") ?? "").trim();
  if (notes.length > 500) return { ok: false, error: "Catatan maksimal 500 karakter." };

  const supabase = await createClient();

  // A room with someone living in it can't be taken out of rent.
  if (blockedReason) {
    const { data: room } = await supabase.from("room_overview").select("tenancy_id").eq("code", code).maybeSingle();
    if (room?.tenancy_id) {
      return { ok: false, error: "Kamar ini masih ada penghuninya. Selesaikan sewanya dulu sebelum mengubah status." };
    }
  }

  const { data, error } = await supabase
    .from("rooms")
    .update({ blocked_reason: blockedReason, has_couple_bed: hasCoupleBed, notes: notes || null })
    .eq("code", code)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, error: "Gagal menyimpan. Coba lagi, atau periksa akses akun Anda." };
  }

  revalidatePath("/", "layout");
  return { ok: true, error: null };
}
