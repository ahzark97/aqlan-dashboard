"use server";

import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n";
import { isCleaner, requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SHORTCUT_MAX, allowedShortcuts } from "@/lib/shortcuts";

export type ShortcutsState = { ok: boolean; error: string | null };

// Any signed-in user: save their own shortcut picks (empty = built-in set).
export async function saveShortcuts(keys: string[]): Promise<ShortcutsState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  const allowed = new Set<string>(allowedShortcuts(user.profile.manages, user.profile.reports, await isCleaner()));
  const picks = [...new Set(keys)].filter((k) => allowed.has(k));
  if (picks.length > SHORTCUT_MAX) return { ok: false, error: t(`Maksimal ${SHORTCUT_MAX} jalan pintas.`, `At most ${SHORTCUT_MAX} shortcuts.`) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("user_preferences")
    .upsert({ user_id: user.id, dashboard_shortcuts: picks.length ? picks : null, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  revalidatePath("/");
  return { ok: true, error: null };
}
