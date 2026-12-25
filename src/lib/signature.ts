import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentUser, kosFile } from "@/lib/auth";

// An owner's own signature, printed on the receipts and bills they send.
// Kept in the private payment-proofs bucket, which only owners can open, one
// picture per owner. No column needed: the name follows from the account.
export const SIGNATURE_BUCKET = "payment-proofs";

// The place it is saved to first. The second is where the first kos kept it
// before each kos had its own folder (migration 0058).
export async function signaturePaths(): Promise<string[]> {
  const { id } = await getCurrentUser();
  const file = `ttd/${id}.png`;
  return [...new Set([await kosFile(file), file])];
}

export async function loadFile(supabase: SupabaseClient, bucket: string, path: string): Promise<Uint8Array | null> {
  const { data } = await supabase.storage.from(bucket).download(path);
  return data ? new Uint8Array(await data.arrayBuffer()) : null;
}

export async function loadSignature(supabase: SupabaseClient): Promise<Uint8Array | null> {
  for (const path of await signaturePaths()) {
    const file = await loadFile(supabase, SIGNATURE_BUCKET, path);
    if (file) return file;
  }
  return null;
}

export const isPng = (b: Uint8Array) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

// For the "add your signature" hint. A look in the folder, never an error: if
// storage doesn't answer, the hint simply stays away.
export async function hasSignature(supabase: SupabaseClient): Promise<boolean> {
  const found = await Promise.all(
    (await signaturePaths()).map(async (path) => {
      const cut = path.lastIndexOf("/");
      const { data, error } = await supabase.storage.from(SIGNATURE_BUCKET).list(path.slice(0, cut));
      return Boolean(error) || (data ?? []).some((f) => f.name === path.slice(cut + 1));
    }),
  );
  return found.some(Boolean);
}
