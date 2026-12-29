"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { importContext } from "@/lib/import/context";
import { FIELDS, checkRows, type Values } from "@/lib/import/tenants";
import { createClient } from "@/lib/supabase/server";

export type ImportResult = { error: string } | { error: null; id: string; tenants: { room: string; name: string }[]; rooms: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The rows as the owner saw them. They are checked here once more, against the
// rooms and prices of this moment; the database puts in all of them or none.
export async function importTenants(file: string, sent: { line: number; values: Values }[]): Promise<ImportResult> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengimpor data.", "Only an owner can import data.") };
  if (user.plan?.waiting) return { error: t("Impor terbuka setelah akses Anda dibuka.", "Importing opens once you're let in.") };
  if (!Array.isArray(sent) || !sent.length || sent.length > 300) return { error: t("Paling banyak 300 penghuni sekali impor.", "At most 300 tenants per import.") };
  const rows = sent.map((r) => ({
    line: Number.isInteger(r?.line) ? r.line : 0,
    values: Object.fromEntries(FIELDS.flatMap((f) => (typeof r?.values?.[f] === "string" ? [[f, r.values[f]!.slice(0, 200)]] : []))) as Values,
  }));
  const { rows: checked, newRooms } = checkRows(rows, await importContext());
  const wrong = checked.find((r) => !r.ready);
  if (wrong) return { error: t(`Baris ${wrong.line}: ${wrong.problems[0].text[0]}`, `Row ${wrong.line}: ${wrong.problems[0].text[1]}`) };
  const ready = checked.map((r) => r.ready!);

  const { data, error } = await (await createClient()).rpc("import_data", { p_file: String(file ?? "").slice(0, 120), p_rooms: newRooms, p_rows: ready });
  if (error) {
    console.error("import_data", error.code); // no message: it can hold what is in a row
    return { error: await friendlyError(error.message, t("Impor gagal, tidak ada yang tersimpan. Coba lagi.", "The import failed and nothing was saved. Try again.")) };
  }
  revalidatePath("/", "layout");
  return { error: null, id: String(data), tenants: ready.map((r) => ({ room: r.room, name: r.name })), rooms: newRooms.length };
}

export async function undoImport(id: string): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner" || !UUID.test(id)) return t("Hanya pemilik yang bisa membatalkan impor.", "Only an owner can undo an import.");
  const { error } = await (await createClient()).rpc("undo_import", { p_id: id });
  if (error) return friendlyError(error.message, t("Impor belum dibatalkan. Coba lagi.", "The import wasn't undone. Try again."));
  revalidatePath("/", "layout");
  return null;
}
