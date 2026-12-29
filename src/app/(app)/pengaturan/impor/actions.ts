"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { importContext } from "@/lib/import/context";
import { KINDS, type KindId, type View } from "@/lib/import/kinds";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";

export type ImportResult = { error: string } | { error: null; count: number; tenants: { room: string; name: string }[]; rooms: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The rows as the owner saw them. They are checked here once more, against the
// rooms and prices of this moment; the database puts in all of them or none.
export async function importRows(id: KindId, file: string, sent: { line: number; values: Record<string, string | undefined> }[]): Promise<ImportResult> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang bisa mengimpor data.", "Only an owner can import data.") };
  if (user.plan?.waiting) return { error: t("Impor terbuka setelah akses Anda dibuka.", "Importing opens once you're let in.") };
  const kind = Object.hasOwn(KINDS, String(id)) ? KINDS[id] : null;
  if (!kind) return { error: t("Jenis impor tidak dikenal.", "Unknown kind of import.") };
  if (kind.pro && !planHas(user.plan, "pro")) return { error: t("Ini ada di paket Pro ke atas.", "This comes with Pro and up.") };
  if (!Array.isArray(sent) || !sent.length || sent.length > kind.max) return { error: t(`Paling banyak ${kind.max} baris sekali impor.`, `At most ${kind.max} rows per import.`) };
  const context = await importContext(kind.id), fields = kind.fields(context.house);
  const rows = sent.map((r) => ({
    line: Number.isInteger(r?.line) ? r.line : 0,
    values: Object.fromEntries(fields.flatMap((f) => (typeof r?.values?.[f] === "string" ? [[f, r.values[f]!.slice(0, 200)]] : []))) as Record<string, string>,
  }));
  const { rows: checked, made } = kind.check(rows, context);
  const wrong = checked.find((r) => !r.ready);
  if (wrong) { const why = wrong.problems[0]?.text ?? wrong.aside!; return { error: t(`Baris ${wrong.line}: ${why[0]}`, `Row ${wrong.line}: ${why[1]}`) }; }
  const ready = checked.map((r) => r.ready!);

  const db = await createClient(), name = String(file ?? "").slice(0, 120);
  const { error } = kind.id === "tenants" ? await db.rpc("import_data", { p_file: name, p_rooms: made.rooms, p_rows: ready }) : await db.rpc("import_more", { p_kind: kind.id, p_file: name, p_rows: ready });
  if (error) {
    console.error("import", kind.id, error.code); // no message: it can hold what is in a row
    return { error: await friendlyError(error.message, t("Impor gagal, tidak ada yang tersimpan. Coba lagi.", "The import failed and nothing was saved. Try again.")) };
  }
  revalidatePath("/", "layout");
  const people = (v: View | undefined) => (v ? [{ room: v.badge, name: v.title }] : []);
  return { error: null, count: ready.length, tenants: kind.id === "tenants" ? checked.flatMap((r) => people(r.view)) : [], rooms: made.rooms.length };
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
