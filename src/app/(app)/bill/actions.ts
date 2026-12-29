"use server";

import { getT } from "@/lib/i18n";
import { friendlyError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { getCurrentUser, requireActiveUser, kosFile } from "@/lib/auth";
import { brandLogo, type BrandLogo } from "@/lib/brand-logo";
import { createClient } from "@/lib/supabase/server";
import { dayInMonth, parseRupiah } from "@/lib/format";
import { MAX_NAME, categoryNamed } from "@/lib/expense-categories";

export type BillState = { error: string | null; field?: string; ok?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const MAX_FILE = 5 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const typeName = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

// The category picked in the form: an expense_categories id, or "new:Name" for one
// that is made now. A null id is "Lainnya".
// The database checks it exists and keeps the old enum in step.
async function readCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  formData: FormData,
  field: string,
  t: (id: string, en: string) => string,
): Promise<{ id: string | null } | BillState> {
  const v = String(formData.get("category_id") ?? "");
  if (!v.startsWith("new:")) return { id: UUID_RE.test(v) ? v : null };
  const name = typeName(v.slice(4));
  if (name.length < 2) return { error: t("Isi nama jenisnya, minimal 2 huruf.", "Name the type, at least 2 letters."), field: `${field}-new` };
  const id = await categoryNamed(supabase, name);
  return id ? { id } : { error: t("Jenis baru gagal disimpan. Coba lagi.", "Couldn't save the new type. Try again."), field: `${field}-new` };
}

// Owner only: add, rename, hide or delete a type. Reports follow the name.
export async function saveCategory(id: string | null, _prev: BillState, formData: FormData): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner())) return { error: t("Hanya pemilik yang bisa mengatur jenis biaya.", "Only an owner can manage cost types.") };
  const field = id ? `type-${id}` : "type-new";
  const name = typeName(formData.get("name"));
  if (name.length < 2) return { error: t("Isi nama jenisnya, minimal 2 huruf.", "Name the type, at least 2 letters."), field };
  const supabase = await createClient();
  if (!id) {
    return (await categoryNamed(supabase, name))
      ? done(t(`${name} ditambahkan.`, `${name} added.`))
      : { error: t("Gagal menambah. Coba lagi.", "Couldn't add. Try again."), field };
  }
  if (!UUID_RE.test(id)) return { error: t("Jenis tidak dikenal.", "Unknown type.") };
  const { error } = await supabase.from("expense_categories").update({ name }).eq("id", id);
  if (error?.code === "23505") return { error: t("Nama jenis itu sudah ada.", "A type with that name already exists."), field };
  if (error) return { error: await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")), field };
  return done(t("Tersimpan.", "Saved."));
}

export async function hideCategory(id: string, hidden: boolean): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner())) return { error: t("Hanya pemilik yang bisa mengatur jenis biaya.", "Only an owner can manage cost types.") };
  if (!UUID_RE.test(id)) return { error: t("Jenis tidak dikenal.", "Unknown type.") };
  const supabase = await createClient();
  const { error } = await supabase.from("expense_categories").update({ hidden }).eq("id", id);
  if (error) return { error: await friendlyError(error.message, t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  return done(t("Tersimpan.", "Saved."));
}

// Its costs move to "Lainnya" first, so no money leaves the reports.
export async function deleteCategory(id: string): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner())) return { error: t("Hanya pemilik yang bisa mengatur jenis biaya.", "Only an owner can manage cost types.") };
  if (!UUID_RE.test(id)) return { error: t("Jenis tidak dikenal.", "Unknown type.") };
  const supabase = await createClient();
  const { data: rows } = await supabase.from("expense_categories").select("id, builtin").or(`id.eq.${id},builtin.eq.lainnya`);
  const other = rows?.find((r) => r.builtin === "lainnya");
  const failed = t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.");
  if (!other || rows?.find((r) => r.id === id)?.builtin !== null) return { error: failed };
  for (const table of ["expenses", "recurring_bills"]) {
    const { error } = await supabase.from(table).update({ category_id: other.id }).eq("category_id", id);
    if (error) return { error: await friendlyError(error.message, failed) };
  }
  const { error } = await supabase.from("expense_categories").delete().eq("id", id);
  if (error) return { error: await friendlyError(error.message, failed) };
  return done(t("Jenis dihapus.", "Type deleted."));
}

// Every 1–12 months, and one month the bill falls due (1–12, or null until
// the owner sets it). A bill that isn't monthly is only created in its months.
// Is a bill that repeats every `interval` months, due in `dueMonth`, due in month m?
function dueIn(interval: number, dueMonth: number | null, m: number) {
  return interval === 1 || (dueMonth != null && (m - dueMonth + 12) % interval === 0);
}

function readCycle(
  formData: FormData,
  field: string,
  t: (id: string, en: string) => string,
):
  | { interval: number; dueMonth: number | null }
  | BillState {
  const n = Number(formData.get("interval"));
  const interval = Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
  if (interval === 1) return { interval, dueMonth: null };
  const raw = String(formData.get("due_month") ?? "").trim();
  const dueMonth = raw ? Number(raw) : null;
  if (dueMonth !== null && (!Number.isInteger(dueMonth) || dueMonth < 1 || dueMonth > 12))
    return {
      error: t("Pilih bulan jatuh tempo.", "Choose the due month."),
      field,
    };
  return { interval, dueMonth };
}

// Paid the month after (December's pay on 2 January)? Only sent when the
// database knows it (0062) and the bill is monthly.
function readNextMonth(formData: FormData): { due_next_month?: boolean } {
  const v = formData.get("due_next_month");
  return v === null ? {} : { due_next_month: v === "1" && Number(formData.get("interval")) === 1 };
}

const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

// The due date for this month's open bill after its day was set. A day that
// has already passed never makes a bill late: it keeps the date it had.
function dueDate(month: string, day: number, nextMonth: boolean | undefined, had: string | null): { due: string | null; kept: boolean } {
  const due = dayInMonth(month, day, nextMonth ? 1 : 0);
  const today = todayIso();
  const kept = due < today && (!had || had >= today);
  return { due: kept ? had : due, kept };
}

const savedForNextMonth = (t: (id: string, en: string) => string, day: number, interval: number) =>
  interval === 1
    ? t(
        `Tersimpan. Tanggal ${day} bulan ini sudah lewat, jadi berlaku mulai bulan depan. Tagihan bulan ini dibayar bulan depan? Pilih "Bulan berikutnya".`,
        `Saved. Day ${day} has already passed this month, so it starts next month. Is this month's bill paid next month? Choose "The month after".`,
      )
    : t(`Tersimpan. Tanggal ${day} bulan ini sudah lewat, jadi berlaku mulai tagihan berikutnya.`, `Saved. Day ${day} has already passed this month, so it starts with the next bill.`);

function done(ok: string): BillState {
  revalidatePath("/bill");
  revalidatePath("/");
  return { error: null, ok };
}

async function owner(): Promise<boolean> {
  const user = await requireActiveUser();
  return user.profile.role === "owner";
}

// Fill in or change the amount and due date of an unpaid bill.
export async function saveBill(
  id: string,
  prefix: string,
  _prev: BillState,
  formData: FormData,
): Promise<BillState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(id))
    return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0)
    return {
      error: t("Isi nominal tagihan.", "Enter the bill amount."),
      field: `${prefix}-amount`,
    };
  const due = String(formData.get("due_date") ?? "");
  if (due && !DATE.test(due))
    return {
      error: t("Tanggal jatuh tempo tidak valid.", "The due date isn't valid."),
      field: `${prefix}-due`,
    };

  const supabase = await createClient();
  const { error } = await supabase
    .from("expenses")
    .update({ amount, due_date: due || null })
    .eq("id", id);
  if (error)
    return {
      error: await friendlyError(
        error.message,
        t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again."),
      ),
    };
  return done(t("Tersimpan.", "Saved."));
}

// Mark a bill paid, optionally with a receipt photo.
export async function payBill(
  id: string,
  prefix: string,
  _prev: BillState,
  formData: FormData,
): Promise<BillState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!UUID.test(id))
    return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0)
    return {
      error: t("Isi nominal yang dibayar.", "Enter the amount paid."),
      field: `${prefix}-pay-amount`,
    };
  const paidOn = String(formData.get("paid_on") ?? "");
  if (!DATE.test(paidOn))
    return {
      error: t("Isi tanggal bayar.", "Enter the payment date."),
      field: `${prefix}-paid-on`,
    };

  const file = formData.get("proof");
  const proof = file instanceof File && file.size > 0 ? file : null;
  if (proof && !TYPES[proof.type])
    return {
      error: t(
        "Struk harus berupa foto (JPG, PNG, WebP) atau PDF.",
        "The receipt must be a photo (JPG, PNG, WebP) or a PDF.",
      ),
      field: `${prefix}-proof`,
    };
  if (proof && proof.size > MAX_FILE)
    return {
      error: t(
        "Ukuran struk maksimal 5 MB.",
        "The receipt can be at most 5 MB.",
      ),
      field: `${prefix}-proof`,
    };

  const supabase = await createClient();
  let proofPath: string | null = null;
  if (proof) {
    proofPath = await kosFile(`bills/${id}/${crypto.randomUUID()}.${TYPES[proof.type]}`);
    const { error: upErr } = await supabase.storage
      .from("payment-proofs")
      .upload(proofPath, proof, { contentType: proof.type });
    if (upErr)
      return {
        error: t(
          "Struk gagal diunggah. Coba lagi, atau simpan tanpa struk.",
          "The receipt couldn't upload. Try again, or save without it.",
        ),
        field: `${prefix}-proof`,
      };
  }

  const update: Record<string, unknown> = { amount, paid_on: paidOn };
  if (proofPath) update.proof_path = proofPath;
  const { error } = await supabase.from("expenses").update(update).eq("id", id);
  if (error) {
    if (proofPath)
      await supabase.storage.from("payment-proofs").remove([proofPath]);
    const msg = await friendlyError(
      error.message,
      t(
        "Gagal mencatat pembayaran. Coba lagi.",
        "Couldn't record the payment. Try again.",
      ),
    );
    return {
      error: msg,
      field: /tanggal/i.test(msg) ? `${prefix}-paid-on` : undefined,
    };
  }
  return done(t("Tercatat lunas.", "Recorded as paid."));
}

// Owner only: put right a bill marked paid by mistake. Either it isn't paid
// yet (with the day it will be), or it was paid with another amount or date.
export async function fixPaidBill(
  id: string,
  prefix: string,
  _prev: BillState,
  formData: FormData,
): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner()))
    return { error: t("Hanya pemilik yang bisa mengubah biaya yang sudah lunas.", "Only an owner can change a paid cost.") };
  if (!UUID.test(id)) return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const supabase = await createClient();
  const failed = t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.");

  if (formData.get("what") === "unpaid") {
    const due = String(formData.get("due_date") ?? "");
    if (due && !DATE.test(due))
      return { error: t("Tanggal tidak valid.", "The date isn't valid."), field: `${prefix}-fix-due` };
    const { error } = await supabase.from("expenses").update({ paid_on: null, due_date: due || null }).eq("id", id);
    if (error) return { error: await friendlyError(error.message, failed) };
    return done(t("Jadi belum dibayar.", "Now marked as not paid."));
  }

  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0)
    return { error: t("Isi nominal yang dibayar.", "Enter the amount paid."), field: `${prefix}-fix-amount` };
  const paidOn = String(formData.get("paid_on") ?? "");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  if (!DATE.test(paidOn))
    return { error: t("Isi tanggal bayar.", "Enter the payment date."), field: `${prefix}-fix-paid` };
  if (paidOn > today)
    return {
      error: t("Tanggal bayar belum lewat. Pilih \"Belum dibayar\" dan isi rencana bayarnya.", "That date hasn't come yet. Choose \"Not paid yet\" and enter the planned date."),
      field: `${prefix}-fix-paid`,
    };
  const { data: old } = await supabase.from("expenses").select("amount, paid_on").eq("id", id).maybeSingle();
  if (!old) return { error: t("Tagihan tidak ditemukan.", "Bill not found.") };
  // The database keeps a paid bill as it is, so it is opened first.
  const opened = await supabase.from("expenses").update({ paid_on: null }).eq("id", id);
  if (opened.error) return { error: await friendlyError(opened.error.message, failed) };
  const { error } = await supabase.from("expenses").update({ amount, paid_on: paidOn }).eq("id", id);
  if (error) {
    await supabase.from("expenses").update(old).eq("id", id);
    return { error: await friendlyError(error.message, failed) };
  }
  return done(t("Tersimpan.", "Saved."));
}

// A one-off bill this month (e.g. pump repair, gas refill).
export async function addBill(
  month: string,
  _prev: BillState,
  formData: FormData,
): Promise<BillState> {
  const { t } = await getT();
  await requireActiveUser();
  if (!/^\d{4}-\d{2}-01$/.test(month))
    return { error: t("Bulan tidak dikenal.", "Unknown month.") };
  const description = String(formData.get("description") ?? "")
    .trim()
    .slice(0, 80);
  if (!description)
    return {
      error: t("Isi nama tagihan.", "Enter the bill name."),
      field: "new-description",
    };
  const amount = parseRupiah(formData.get("amount"));
  if (!amount || amount <= 0)
    return {
      error: t("Isi nominal tagihan.", "Enter the bill amount."),
      field: "new-amount",
    };
  const due = String(formData.get("due_date") ?? "");
  if (due && !DATE.test(due))
    return {
      error: t("Tanggal tidak valid.", "The date isn't valid."),
      field: "new-due",
    };
  const paidNow = formData.get("paid_now") === "on";

  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const picked = await readCategory(supabase, formData, "new-category", t);
  if ("error" in picked) return picked;
  const { error } = await supabase.from("expenses").insert({
    category: "lainnya",
    ...(picked.id ? { category_id: picked.id } : {}),
    description,
    period_month: month,
    amount,
    due_date: due || null,
    paid_on: paidNow ? (due && due <= today ? due : today) : null,
  });
  if (error)
    return {
      error: await friendlyError(
        error.message,
        t(
          "Gagal menambah tagihan. Coba lagi.",
          "Couldn't add the bill. Try again.",
        ),
      ),
    };
  return done(t("Tagihan ditambahkan.", "Bill added."));
}

// Owner only: remove a one-off bill entered by mistake.
export async function deleteBill(
  id: string,
  _prev: BillState,
): Promise<BillState> {
  const { t } = await getT();
  void _prev;
  if (!(await owner()))
    return {
      error: t(
        "Hanya pemilik yang bisa menghapus tagihan.",
        "Only an owner can delete bills.",
      ),
    };
  if (!UUID.test(id))
    return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("expenses")
    .select("recurring_bill_id, proof_path")
    .eq("id", id)
    .maybeSingle();
  if (!row) return { error: t("Tagihan tidak ditemukan.", "Bill not found.") };
  if (row.recurring_bill_id)
    return {
      error: t(
        "Tagihan rutin tidak dihapus. Nonaktifkan di bagian Tagihan rutin.",
        "Recurring bills aren't deleted. Turn them off under Recurring bills.",
      ),
    };
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error)
    return {
      error: await friendlyError(
        error.message,
        t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again."),
      ),
    };
  if (row.proof_path)
    await supabase.storage.from("payment-proofs").remove([row.proof_path]);
  return done(t("Tagihan dihapus.", "Bill deleted."));
}

// Owner only: change a standing bill's usual amount and due day. This
// month's bill is updated too while it is still unpaid.
export async function saveRecurring(
  id: string,
  _prev: BillState,
  formData: FormData,
): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner()))
    return {
      error: t(
        "Hanya pemilik yang bisa mengubah tagihan rutin.",
        "Only an owner can change recurring bills.",
      ),
    };
  if (!UUID.test(id))
    return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const rawAmount = String(formData.get("default_amount") ?? "").trim();
  const amount = rawAmount ? parseRupiah(rawAmount) : null;
  if (rawAmount && (!amount || amount <= 0))
    return {
      error: t("Nominal tidak valid.", "The amount isn't valid."),
      field: `rec-${id}-amount`,
    };
  const rawDay = String(formData.get("due_day") ?? "").trim();
  const day = rawDay ? Number(rawDay) : null;
  if (rawDay && (!Number.isInteger(day) || day! < 1 || day! > 31)) {
    return {
      error: t("Tanggal jatuh tempo 1–31.", "The due day must be 1–31."),
      field: `rec-${id}-day`,
    };
  }
  const cycle = readCycle(formData, `rec-${id}-month`, t);
  if ("error" in cycle) return cycle;
  const next = readNextMonth(formData);
  if (next.due_next_month && !day)
    return { error: t("Isi tanggal jatuh temponya.", "Enter the due day."), field: `rec-${id}-day` };
  const active = formData.get("is_active") === "on";
  const accountNumber =
    String(formData.get("account_number") ?? "")
      .trim()
      .slice(0, 40) || null;
  // The provider picks the bill's icon.
  const accountName = String(formData.get("account_name") ?? "")
    .trim()
    .slice(0, 80);
  if (!accountName) return { error: t("Isi penyedianya (mis. Hostinger).", "Enter the provider (e.g. Hostinger)."), field: `rec-${id}-accname` };

  const supabase = await createClient();
  const picked = await readCategory(supabase, formData, `rec-${id}-category`, t);
  if ("error" in picked) return picked;
  // As it was, to see whether the due date itself is being changed.
  const month = todayIso().slice(0, 8) + "01";
  const [{ data: was }, { data: wasBill }] = await Promise.all([
    supabase.from("recurring_bills").select("*").eq("id", id).maybeSingle(),
    supabase.from("expenses").select("due_date, paid_on").eq("recurring_bill_id", id).eq("period_month", month).maybeSingle(),
  ]);
  const { error } = await supabase
    .from("recurring_bills")
    .update({
      ...(picked.id ? { category_id: picked.id } : {}),
      default_amount: amount,
      due_day: day,
      interval_months: cycle.interval,
      due_month: cycle.dueMonth,
      ...next,
      is_active: active,
      account_number: accountNumber,
      account_name: accountName,
    })
    .eq("id", id);
  if (error)
    return {
      error: await friendlyError(
        error.message,
        t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again."),
      ),
    };

  // A new type counts for this bill's earlier months too, so the reports
  // don't split one bill over two types.
  if (picked.id) {
    const { error: typeError } = await supabase.from("expenses").update({ category_id: picked.id }).eq("recurring_bill_id", id).neq("category_id", picked.id);
    if (typeError) return { error: await friendlyError(typeError.message, t("Jenis di tagihan lama gagal diubah. Coba lagi.", "Couldn't change the type on earlier bills. Try again.")) };
  }

  // Carry the change into this month's bill if it hasn't been paid yet.
  // A yearly bill only has a row in its due month; make sure it exists if
  // that month is now.
  await supabase.rpc("generate_monthly_bills");
  // A bill that is now yearly and due in another month shouldn't sit in
  // this month's list: drop this month's row while it is still unpaid and
  // has no receipt.
  if (cycle.interval > 1 && !dueIn(cycle.interval, cycle.dueMonth, Number(month.slice(5, 7)))) {
    await supabase
      .from("expenses")
      .delete()
      .eq("recurring_bill_id", id)
      .eq("period_month", month)
      .is("paid_on", null)
      .is("proof_path", null);
  }
  const sync: Record<string, unknown> = {};
  if (amount) sync.amount = amount;
  const moved = !wasBill || was?.due_day !== day || Boolean(was?.due_next_month) !== Boolean(next.due_next_month);
  const date = day && moved && !wasBill?.paid_on ? dueDate(month, day, next.due_next_month, wasBill?.due_date ?? null) : null;
  if (date) sync.due_date = date.due;
  if (Object.keys(sync).length) {
    await supabase
      .from("expenses")
      .update(sync)
      .eq("recurring_bill_id", id)
      .eq("period_month", month)
      .is("paid_on", null);
  }
  if (date?.kept) return done(savedForNextMonth(t, day!, cycle.interval));
  return done(t("Tagihan rutin tersimpan.", "Recurring bill saved."));
}

// Owner only: add a new standing bill (e.g. sampah, keamanan).
export async function addRecurring(
  _prev: BillState,
  formData: FormData,
): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner()))
    return {
      error: t(
        "Hanya pemilik yang bisa menambah tagihan rutin.",
        "Only an owner can add recurring bills.",
      ),
    };
  const name = String(formData.get("name") ?? "")
    .trim()
    .slice(0, 60);
  if (!name)
    return {
      error: t("Isi nama tagihan.", "Enter the bill name."),
      field: "rec-new-name",
    };
  // The provider's name picks the bill's icon.
  const accountName = String(formData.get("account_name") ?? "")
    .trim()
    .slice(0, 80);
  if (!accountName)
    return {
      error: t("Isi penyedianya (mis. Hostinger).", "Enter the provider (e.g. Hostinger)."),
      field: "rec-new-accname",
    };
  const rawAmount = String(formData.get("default_amount") ?? "").trim();
  const amount = rawAmount ? parseRupiah(rawAmount) : null;
  if (rawAmount && (!amount || amount <= 0))
    return {
      error: t("Nominal tidak valid.", "The amount isn't valid."),
      field: "rec-new-amount",
    };
  const rawDay = String(formData.get("due_day") ?? "").trim();
  const day = rawDay ? Number(rawDay) : null;
  if (rawDay && (!Number.isInteger(day) || day! < 1 || day! > 31))
    return {
      error: t("Tanggal jatuh tempo 1–31.", "The due day must be 1–31."),
      field: "rec-new-day",
    };
  const cycle = readCycle(formData, "rec-new-month", t);
  if ("error" in cycle) return cycle;
  const next = readNextMonth(formData);
  if (next.due_next_month && !day)
    return { error: t("Isi tanggal jatuh temponya.", "Enter the due day."), field: "rec-new-day" };

  const supabase = await createClient();
  const picked = await readCategory(supabase, formData, "rec-new-category", t);
  if ("error" in picked) return picked;
  const { data: made, error } = await supabase.from("recurring_bills").insert({
    name,
    account_number:
      String(formData.get("account_number") ?? "")
        .trim()
        .slice(0, 40) || null,
    account_name: accountName,
    category: "lainnya",
    ...(picked.id ? { category_id: picked.id } : {}),
    default_amount: amount,
    due_day: day,
    interval_months: cycle.interval,
    due_month: cycle.dueMonth,
    ...next,
  }).select("id").maybeSingle();
  if (error) {
    if (error.code === "23505")
      return {
        error: t(
          "Nama tagihan itu sudah ada.",
          "A bill with that name already exists.",
        ),
        field: "rec-new-name",
      };
    return {
      error: await friendlyError(
        error.message,
        t("Gagal menambah. Coba lagi.", "Couldn't add. Try again."),
      ),
    };
  }
  await supabase.rpc("generate_monthly_bills");
  // Added after this month's day: this month's bill starts without a date
  // instead of being late at once.
  const month = todayIso().slice(0, 8) + "01";
  if (made && day && dueDate(month, day, next.due_next_month, null).kept) {
    const { data: rows } = await supabase.from("expenses").update({ due_date: null }).eq("recurring_bill_id", made.id).eq("period_month", month).is("paid_on", null).select("id");
    if (rows?.length) return done(savedForNextMonth(t, day, cycle.interval));
  }
  return done(t("Tagihan rutin ditambahkan.", "Recurring bill added."));
}

// Owner only: delete a standing bill. Its unpaid bills go with it; paid
// ones stay in the reports as ordinary bills (the link is cleared by the
// database, ON DELETE SET NULL).
export async function deleteRecurring(id: string, _prev: BillState): Promise<BillState> {
  const { t } = await getT();
  void _prev;
  if (!(await owner()))
    return { error: t("Hanya pemilik yang bisa menghapus tagihan rutin.", "Only an owner can delete recurring bills.") };
  if (!UUID.test(id)) return { error: t("Tagihan tidak dikenal.", "Unknown bill.") };
  const supabase = await createClient();
  const { data: open } = await supabase
    .from("expenses")
    .select("id, proof_path")
    .eq("recurring_bill_id", id)
    .is("paid_on", null);
  const { error: billsError } = await supabase.from("expenses").delete().eq("recurring_bill_id", id).is("paid_on", null);
  if (billsError)
    return { error: await friendlyError(billsError.message, t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.")) };
  const proofs = (open ?? []).map((r) => r.proof_path).filter((p): p is string => Boolean(p));
  if (proofs.length) await supabase.storage.from("payment-proofs").remove(proofs);
  const { error } = await supabase.from("recurring_bills").delete().eq("id", id);
  if (error) return { error: await friendlyError(error.message, t("Gagal menghapus. Coba lagi.", "Couldn't delete. Try again.")) };
  return done(t("Tagihan rutin dihapus.", "Recurring bill deleted."));
}

// The icon a bill will get, shown while the provider is being typed.
export async function previewLogo(category: string, name: string, provider: string): Promise<BrandLogo | null> {
  await getCurrentUser();
  return brandLogo(String(category), String(name).slice(0, 60), String(provider).slice(0, 80));
}

// Owner only: from how much higher a bill is pointed out (0085).
export async function saveBillAlert(percent: number): Promise<BillState> {
  const { t } = await getT();
  if (!(await owner())) return { error: t("Hanya pemilik yang bisa mengubah ini.", "Only an owner can change this.") };
  if (!Number.isInteger(percent) || percent < 0 || percent > 200) return { error: t("Pilih batasnya.", "Choose a limit.") };
  const supabase = await createClient();
  const { data, error } = await supabase.from("property_settings").update({ bill_alert_percent: percent }).not("property_name", "is", null).select("bill_alert_percent");
  if (error || !data?.length) return { error: await friendlyError(error?.message ?? "", t("Gagal menyimpan. Coba lagi.", "Couldn't save. Try again.")) };
  return done(t("Tersimpan.", "Saved."));
}
