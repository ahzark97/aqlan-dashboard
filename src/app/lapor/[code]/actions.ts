"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { sendNotices } from "@/lib/notices";
import { createClient } from "@/lib/supabase/server";
import { taskPhoto } from "@/lib/task-photo";
import { REPORT_KINDS, type ReportKind } from "@/lib/tasks";

export type ReportState = { error: string | null; ok: string | null };

// Anyone with a room's QR code. The database checks the code, that reports
// are on, and how many there already are.
export async function sendReport(code: string, _prev: ReportState, form: FormData): Promise<ReportState> {
  const { t } = await getT(false);
  const fail = (error: string): ReportState => ({ error, ok: null });
  if (!/^[0-9a-f]{32}$/.test(code)) return fail(t("QR ini tidak berlaku.", "This QR code doesn't work."));
  const kind = String(form.get("kind") ?? "");
  if (!REPORT_KINDS.includes(kind as ReportKind)) return fail(t("Pilih jenis masalahnya.", "Choose the kind of problem."));
  const title = String(form.get("title") ?? "").trim().replace(/\s+/g, " ");
  if (title.length < 5 || title.length > 80) return fail(t("Tulis masalahnya, 5 sampai 80 huruf.", "Describe it in 5 to 80 characters."));
  const photo = await taskPhoto(form.get("photo"));
  if (photo === "bad") return fail(t("Fotonya tidak bisa dibaca. Coba foto lain, atau kirim tanpa foto.", "That photo can't be read. Try another, or send it without one."));
  const { error } = await (await createClient()).rpc("report_send", { p_code: code, p_kind: kind, p_title: title, p_photo: photo });
  if (error) return fail(await friendlyError(error.message, t("Belum terkirim. Coba lagi.", "Not sent. Try again.")));
  after(() => sendNotices().catch((e) => console.error("notices:", e))); // tell the owner at once
  revalidatePath(`/lapor/${code}`);
  return { error: null, ok: t("Terkirim. Anda bisa melihat statusnya di bawah.", "Sent. You can follow it below.") };
}
