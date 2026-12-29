"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { taskPhoto } from "@/lib/task-photo";
import { JOBS, REPEATS, readJobPeople, type Job, type Repeat, type TaskStatus } from "@/lib/tasks";

export type TaskState = { error: string | null; ok?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Owner or staff add a task; only the owner changes one (id set).
export async function saveTask(id: string | null, _prev: TaskState, form: FormData): Promise<TaskState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (id && (!UUID.test(id) || !user.profile.manages)) return { error: t("Hanya pemilik yang bisa mengubah tugas.", "Only an owner can change a task.") };
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().replace(/[ \t]+/g, " ").slice(0, max);
  const title = text("title", 80), note = text("note", 500), room = text("room", 40), due = text("due_on", 10), repeat = text("repeat", 10);
  if (title.length < 2) return { error: t("Tulis tugasnya.", "Write the task.") };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: t("Tanggalnya tidak valid.", "The date isn't valid.") };
  if (repeat && !REPEATS.includes(repeat as Repeat)) return { error: t("Pilih kapan diulang.", "Choose when it repeats.") };
  if (repeat && !due) return { error: t("Tugas berulang perlu tanggal pertama.", "A repeating task needs its first date.") };
  if (room && !UUID.test(room)) return { error: t("Kamar tidak dikenal.", "Unknown room.") };
  const person = text("for", 40); // only sent by the form for a new task
  if (person && (!UUID.test(person) || !user.profile.manages)) return { error: t("Pilih orangnya lagi.", "Choose the person again.") };
  const job = text("job", 10);
  if (job && !JOBS.includes(job as Job)) return { error: t("Pilih jenis tugasnya lagi.", "Choose the kind of task again.") };
  const supabase = await createClient();
  // Staff don't choose who; their task goes to whoever does that work.
  const doer = !id && job && !user.profile.manages ? readJobPeople((await supabase.rpc("job_people")).data)?.[job as Job] : null;
  const forId = person || doer;
  const row = { title, note: note || null, room_id: room || null, due_on: due || null, repeat: repeat || null, ...(form.has("job") ? { job: job || null } : {}), ...(forId ? { for_id: forId } : {}) };
  const { error } = id ? await supabase.from("tasks").update(row).eq("id", id) : await supabase.from("tasks").insert(row);
  if (error) return { error: await friendlyError(error.message, t("Tugas belum tersimpan. Coba lagi.", "The task wasn't saved. Try again.")) };
  revalidatePath("/", "layout");
  return { error: null, ok: id ? t("Tugas diubah.", "Task changed.") : t(`"${title}" ditambahkan.`, `"${title}" added.`) };
}

// Start, finish (with an optional note and photo) or reopen.
export async function setTask(id: string, status: TaskStatus, form?: FormData): Promise<TaskState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(id)) return { error: t("Tugas tidak dikenal.", "Unknown task.") };
  const photo = form ? await taskPhoto(form.get("photo")) : null;
  if (photo === "bad") return { error: t("Fotonya tidak bisa dibaca. Coba foto lain.", "That photo can't be read. Try another.") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task", { p_id: id, p_status: status, p_note: String(form?.get("note") ?? "").trim().slice(0, 300) || null, p_photo: photo });
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  revalidatePath("/", "layout");
  return { error: null };
}

// Whose task it is: one person's, or everyone's (null). Tenant reports too.
export async function giveTask(id: string, person: string | null): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (!user.profile.manages || !UUID.test(id) || (person && !UUID.test(person))) return t("Hanya pemilik atau admin yang bisa membagi tugas.", "Only an owner or admin can give out tasks.");
  const { error } = await (await createClient()).from("tasks").update({ for_id: person }).eq("id", id);
  if (error) return friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again."));
  revalidatePath("/", "layout");
  return null;
}

export async function deleteTask(id: string): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (!user.profile.manages || !UUID.test(id)) return t("Hanya pemilik yang bisa menghapus tugas.", "Only an owner can delete a task.");
  const { error } = await (await createClient()).from("tasks").delete().eq("id", id);
  if (error) return t("Belum terhapus. Coba lagi.", "Not deleted. Try again.");
  revalidatePath("/", "layout");
  return null;
}

// Owner: tenants may report problems from their room's QR code, or not.
export async function setReports(on: boolean): Promise<TaskState> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner") return { error: t("Hanya pemilik yang boleh mengubah ini.", "Only an owner may change this.") };
  const { error } = await (await createClient()).rpc("set_reports", { p_on: on });
  if (error) return { error: await friendlyError(error.message, t("Belum tersimpan. Coba lagi.", "Not saved. Try again.")) };
  revalidatePath("/", "layout");
  return { error: null };
}

export async function newReportLink(roomId: string): Promise<string | null> {
  const { t } = await getT();
  const user = await requireActiveUser();
  if (user.profile.role !== "owner" || !UUID.test(roomId)) return t("Hanya pemilik yang boleh mengubah ini.", "Only an owner may change this.");
  const { error } = await (await createClient()).rpc("new_report_link", { p_room_id: roomId });
  if (error) return t("QR baru belum jadi. Coba lagi.", "The new QR wasn't made. Try again.");
  revalidatePath("/tugas/qr");
  return null;
}
