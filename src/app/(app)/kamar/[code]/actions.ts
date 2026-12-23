"use server";

import { getT } from "@/lib/i18n";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isRoomCode } from "@/lib/rooms";

export type RoomFormState = { ok: boolean; error: string | null };

const AVAILABILITY = { rentable: null, maintenance: "maintenance", family_use: "family_use" } as const;

export async function updateRoom(code: string, _prev: RoomFormState, formData: FormData): Promise<RoomFormState> {
  // Both owners may edit rooms (RLS: staff can update rooms). Re-check the session here.
  await requireActiveUser();
  const { t } = await getT();
  if (!isRoomCode(code)) return { ok: false, error: t("Kamar tidak dikenal.", "Unknown room.") };

  const availabilityKey = String(formData.get("availability") ?? "rentable");
  if (!(availabilityKey in AVAILABILITY)) return { ok: false, error: t("Status kamar tidak valid.", "Invalid room status.") };
  const blockedReason = AVAILABILITY[availabilityKey as keyof typeof AVAILABILITY];
  const hasCoupleBed = formData.get("has_couple_bed") === "on";
  const notes = String(formData.get("notes") ?? "").trim();
  if (notes.length > 500) return { ok: false, error: t("Catatan maksimal 500 karakter.", "Notes can be at most 500 characters.") };

  const supabase = await createClient();

  // A room with someone living in it can't be taken out of rent.
  if (blockedReason) {
    const { data: room } = await supabase.from("room_overview").select("tenancy_id").eq("code", code).maybeSingle();
    if (room?.tenancy_id) {
      return { ok: false, error: t("Kamar ini masih ada penghuninya. Selesaikan sewanya dulu sebelum mengubah status.", "Someone still lives in this room. End the stay before changing its status.") };
    }
  }

  const { data, error } = await supabase
    .from("rooms")
    .update({ blocked_reason: blockedReason, has_couple_bed: hasCoupleBed, notes: notes || null })
    .eq("code", code)
    .select("id");

  if (error || !data?.length) {
    return { ok: false, error: t("Gagal menyimpan. Coba lagi, atau periksa akses akun Anda.", "Couldn't save. Try again, or check your account's access.") };
  }

  revalidatePath("/", "layout");
  return { ok: true, error: null };
}
