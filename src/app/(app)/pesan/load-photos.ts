import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { kosFile } from "@/lib/auth";
import { PHOTO_MAX } from "@/lib/wa-library";

export type KosPhoto = { name: string; url: string };

// Links work for an hour: long enough to pick photos and send them.
export async function loadKosPhotos(supabase: Awaited<ReturnType<typeof createClient>>): Promise<KosPhoto[]> {
  const bucket = supabase.storage.from("facility-photos");
  const dir = await kosFile("pesan");
  const { data } = await bucket.list(dir, { limit: PHOTO_MAX, sortBy: { column: "created_at", order: "asc" } });
  const names = (data ?? []).map((f) => f.name).filter((n) => /\.(jpg|png|webp)$/.test(n));
  if (!names.length) return [];
  const { data: links } = await bucket.createSignedUrls(names.map((n) => `${dir}/${n}`), 3600);
  return names.flatMap((name, i) => (links?.[i]?.signedUrl ? [{ name, url: links[i].signedUrl }] : []));
}

// Photos are an extra: without them the messages still work.
export const loadPhotosSafe = (supabase: Parameters<typeof loadKosPhotos>[0]) => loadKosPhotos(supabase).catch((): KosPhoto[] => []);
