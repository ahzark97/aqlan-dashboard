"use server";

import { isHouse } from "@/lib/house";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { BODY_MAX, RULES_MAX, bodyText, rulesText, stampRule, unknownContractFills } from "@/lib/contract";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export type ContractTextState = { ok: string | null; error: string | null };

// Owner only. Text equal to the built-in one is saved as "none", so later
// improvements still reach it. Contracts already sent keep their own copy.
export async function saveContractText(_prev: ContractTextState, form: FormData): Promise<ContractTextState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { ok: null, error: t("Hanya pemilik yang boleh mengubah pengaturan.", "Only an owner may change settings.") };
  const read = (name: string) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();
  const body = read("body"), rules = read("rules");
  if (body.length < 50) return { ok: null, error: t("Isi kontrak terlalu pendek.", "The contract is too short.") };
  if (body.length > BODY_MAX || rules.length > RULES_MAX) return { ok: null, error: t("Teksnya terlalu panjang.", "The text is too long.") };
  const bad = unknownContractFills(body + "\n" + rules);
  if (bad.length) return { ok: null, error: t(`Isian {${bad[0]}} tidak dikenal. Pakai tombol isian di atas kotak.`, `The fill-in {${bad[0]}} isn't known. Use the fill-in buttons above the box.`) };
  const house = await isHouse();
  const stamp = stampRule(form.get("contract_stamp"));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("property_settings")
    .update({ contract_body: body === bodyText(null, house) ? null : body, house_rules: rules === rulesText(null, house) ? null : rules, ...(stamp && { contract_stamp: stamp }) })
    .not("property_name", "is", null)
    .select("property_name");
  if (error || !data?.length) return { ok: null, error: await friendlyError(error?.message ?? "", t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  revalidatePath("/", "layout");
  return { ok: t("Tersimpan. Dipakai untuk kontrak berikutnya.", "Saved. Used for the next contract."), error: null };
}
