"use server";

import { revalidatePath } from "next/cache";
import { isHouse } from "@/lib/house";
import { getT } from "@/lib/i18n";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATE_KEYS, TEMPLATE_MAX, TEMPLATES, builtIn, unknownFills } from "@/lib/templates";

export type TemplatesState = { ok: string | null; error: string | null; key?: string };

// Owner only: save the WhatsApp wording. Text equal to the built-in wording
// (or empty) removes the saved row, so later improvements still reach it.
export async function saveTemplates(_prev: TemplatesState, formData: FormData): Promise<TemplatesState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };

  const supabase = await createClient();
  const house = await isHouse();
  for (const key of TEMPLATE_KEYS) {
    const raw = formData.get(key);
    if (raw === null) continue;
    const body = String(raw).replace(/\r\n/g, "\n").trim();
    const [titleId, titleEn] = TEMPLATES[key].title;
    if (body.length > TEMPLATE_MAX) return { ok: null, key, error: t(`${titleId}: maksimal ${TEMPLATE_MAX} huruf.`, `${titleEn}: at most ${TEMPLATE_MAX} characters.`) };
    const bad = unknownFills(key, body);
    if (bad.length) return { ok: null, key, error: t(`${titleId}: isian {${bad[0]}} tidak dikenal. Pakai tombol isian di bawah kotak.`, `${titleEn}: the fill-in {${bad[0]}} isn't known. Use the fill-in buttons below the box.`) };
    if (!body || body === builtIn(key, house)) {
      const { error } = await supabase.from("message_templates").delete().eq("key", key);
      if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
      continue;
    }
    if (body.length < 10) return { ok: null, key, error: t(`${titleId}: terlalu pendek.`, `${titleEn}: too short.`) };
    const { error } = await supabase.from("message_templates").upsert({ key, body, updated_at: new Date().toISOString() });
    if (error) return { ok: null, error: t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: t("Kata-kata pesan disimpan.", "Message wording saved."), error: null };
}
