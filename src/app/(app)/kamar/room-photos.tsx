import { Camera } from "lucide-react";
import { Fold } from "@/components/ledger";
import { NeedsPlan } from "@/components/needs-plan";
import { sources, getCurrentUser } from "@/lib/auth";
import { shortDate } from "@/lib/format";
import { isHouse } from "@/lib/house";
import { getT } from "@/lib/i18n";
import { todayJakarta } from "@/lib/invoices";
import { planHas } from "@/lib/plan";
import { HOUSE_SPOTS, SPOTS, spotsFor, type Moment, type RoomPhoto } from "@/lib/room-photos";
import { createClient } from "@/lib/supabase/server";
import { PhotoPairs } from "./photo-pairs";

type Row = { id: string; moment: Moment; spot: string; path: string; created_at: string };

// Photos of a room when the tenant came and when they left, side by side.
// bare: only the photos, without the closed section around them.
export async function RoomPhotos({ tenancyId, title, bare = false, id = "foto" }: { tenancyId: string; title?: string; bare?: boolean; id?: string }) {
  const [{ t, lang }, supabase, user, house] = await Promise.all([getT(), createClient(), getCurrentUser(), isHouse()]);
  const [{ data, error }, { data: last }] = await Promise.all([
    supabase.from("room_photos").select("id, moment, spot, path, created_at").eq("tenancy_id", tenancyId).order("created_at"),
    // The spots of the latest stay with photos, so the owner's own list comes back.
    supabase.from("room_photos").select("spot, tenancy_id").neq("tenancy_id", tenancyId).order("created_at", { ascending: false }).limit(12),
  ]);
  if (error) return null; // until 0085 is in the database
  const name = title ?? t("Foto sebelum dan sesudah", "Before and after photos");
  if (!planHas(user.plan, "pro") && !data.length)
    return user.profile?.role === "owner" ? <NeedsPlan what={["Foto sebelum dan sesudah", "Before and after photos"]} about={["Foto kamar saat penghuni masuk dan keluar, tampil berdampingan. Jelas kalau ada potongan deposit.", "Photos of the room at move-in and move-out, side by side. Clear proof when part of a deposit is kept."]} /> : null;

  const rows = data as Row[];
  const { data: signed } = rows.length ? await supabase.storage.from("facility-photos").createSignedUrls(rows.map((r) => r.path), 1800) : { data: [] };
  const owner = user.profile?.role === "owner";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
  // Staff: the same day rule as the database, a little early rather than late.
  const yesterday = new Date(Date.parse(todayJakarta() + "T00:00:00+07:00")).toISOString();
  const photos: RoomPhoto[] = rows.map((r, i) => ({ id: r.id, moment: r.moment, spot: r.spot, url: signed?.[i]?.signedUrl ?? null, on: shortDate(day.format(new Date(r.created_at)), lang), mayChange: owner || r.created_at >= yesterday }));
  const before = ((last ?? []) as { spot: string; tenancy_id: string }[]).filter((x, _, all) => x.tenancy_id === all[0].tenancy_id).map((x) => x.spot).reverse();
  const usual = before.length ? [...new Set(before)] : (house ? HOUSE_SPOTS : SPOTS).map(([id]) => id);
  const spots = spotsFor(rows.map((r) => r.spot), usual);
  const pairs = <PhotoPairs tenancyId={tenancyId} spots={spots} photos={photos} />;
  if (bare) return <section className="slab rounded-2xl bg-white">{pairs}</section>;
  return (
    <Fold Icon={Camera} tone="bg-cat-pay text-cat-pay-ink" id={id} title={name}
      note={photos.length ? t(`${photos.length} foto`, `${photos.length} photo${photos.length === 1 ? "" : "s"}`) : t("Belum ada", "None yet")}>
      {pairs}
    </Fold>
  );
}

// An empty room whose tenant just left: there is still time for the photos.
export async function LastStayPhotos({ roomId }: { roomId: string }) {
  const [{ t }, supabase] = await Promise.all([getT(), createClient()]);
  const since = new Date(Date.parse(todayJakarta()) - 14 * 86_400_000).toISOString().slice(0, 10);
  const src = await sources();
  const { data } = await supabase.from(src.stays).select("id, tenant:tenants(full_name)").eq("room_id", roomId).eq("status", "ended").gte("end_date", since).order("end_date", { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;
  const who = (data.tenant as unknown as { full_name: string } | null)?.full_name ?? "";
  return <RoomPhotos id="foto-lama" tenancyId={data.id} title={t(`Foto kamar setelah ${who} keluar`, `Room photos after ${who} left`)} />;
}
