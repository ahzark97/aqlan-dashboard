import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isRoomCode } from "@/lib/room-code";
export { ROOM_CODE, isRoomCode } from "@/lib/room-code";

// One row of the room_overview view (see 0001_init.sql). Status is worked out
// in the database: family use / maintenance first, then active tenant, then booking.
export type RoomStatus = "kosong" | "terisi" | "dipesan" | "keluarga" | "perbaikan";

export type RoomRow = {
  id: string;
  code: string;
  floor: number;
  has_couple_bed: boolean;
  blocked_reason: "family_use" | "maintenance" | null;
  notes: string | null;
  tenancy_id: string | null;
  occupant_type: "single" | "married_couple" | null;
  tenant_name: string | null;
  end_date: string | null;
  next_booking_start: string | null;
  status: RoomStatus;
};

export const STATUS_LABEL: Record<RoomStatus, string> = {
  kosong: "Kosong",
  terisi: "Terisi",
  dipesan: "Dipesan",
  keluarga: "Keluarga",
  perbaikan: "Perbaikan",
};

export const STATUS_STYLE: Record<RoomStatus, string> = {
  kosong: "bg-white text-emerald-800 ring-1 ring-inset ring-stone-300",
  terisi: "bg-brand text-cream",
  dipesan: "bg-gold-100 text-gold-700 ring-1 ring-inset ring-gold-300",
  keluarga: "bg-stone-200 text-stone-600",
  perbaikan: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
};

const COLUMNS =
  "id, code, floor, has_couple_bed, blocked_reason, notes, tenancy_id, occupant_type, tenant_name, end_date, next_booking_start, status";

// Read once per page view, however many parts of the page ask for it.
export const listRooms = cache(async (): Promise<{ rooms: RoomRow[]; error: boolean }> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("room_overview").select(COLUMNS).order("code");
  return { rooms: (data ?? []) as RoomRow[], error: Boolean(error) };
});


export async function getRoom(code: string): Promise<RoomRow | null> {
  if (!isRoomCode(code)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("room_overview").select(COLUMNS).eq("code", code).maybeSingle();
  return (data as RoomRow | null) ?? null;
}

// A room someone still lives in can be booked once they have said when they
// leave: the first day the next tenant may move in, else null. Never today,
// because a stay that starts today is a move-in, not a booking.
export function bookableFrom(room: RoomRow, today: string): string | null {
  if (room.status !== "terisi" || !room.end_date || room.next_booking_start) return null;
  if (room.end_date > today) return room.end_date;
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Rooms that can be rented (not family use). Maintenance rooms still count:
// they are rentable stock that is temporarily out.
export function rentableCount(rooms: RoomRow[]): number {
  return rooms.filter((r) => r.blocked_reason !== "family_use").length;
}
