import "server-only";
import { word } from "@/lib/i18n-shared";
import { INVOICE_COLUMNS, invoiceTitle, toInvoice, todayJakarta } from "@/lib/invoices";
import { methodName } from "@/lib/pay-methods";
import { conditionLabel, type Condition } from "@/lib/facilities";
import type { createClient } from "@/lib/supabase/server";
import type { Cell, Col, Report, Section } from "./build";

// Everything a kos has in Kozin: one Excel file with a sheet per subject, and
// the list of photos and papers that go beside it in the ZIP. The browser
// fetches the pictures itself, so a large kos doesn't run into the server's
// limits. WiFi passwords are left out.
type Db = Awaited<ReturnType<typeof createClient>>;
export type BackupFile = { name: string; url: string };
export type Backup = { name: string; excel: string; files: BackupFile[]; unreadable: number };

const PAGE = 1000; // the database gives at most this many rows at once
type Page = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
async function all<T>(ask: (from: number, to: number) => Page): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await ask(from, from + PAGE - 1);
    // Half a backup that looks whole is worse than none.
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if ((data ?? []).length < PAGE) return out;
  }
}

const text = (head: string, width: number): Col => ({ head, kind: "text", width });
const money = (head: string): Col => ({ head, kind: "money", width: 16 });
const date = (head: string): Col => ({ head, kind: "date", width: 14 });
const count = (head: string): Col => ({ head, kind: "count", width: 10 });
const amount = (v: unknown): Cell => (v == null ? null : Number(v));
const sheet = (name: string, cols: Col[], rows: Cell[][]): Section => ({ name, title: name, cols, rows, empty: "Belum ada data." });

const DOC: Record<string, string> = { ktp_tenant: "KTP", ktp_husband: "KTP suami", marriage_book: "Buku nikah atau KK", other: "Dokumen lain" };
const STATUS: Record<string, string> = { active: "Tinggal", booked: "Dipesan", ended: "Sudah keluar" };
const BLOCKED: Record<string, string> = { maintenance: "Perbaikan", family_use: "Keluarga" };
const ext = (path: string) => path.match(/\.([a-z0-9]{2,5})$/i)?.[1].toLowerCase() ?? "jpg";

export async function buildBackup(supabase: Db, ids: boolean): Promise<Backup> {
  const today = todayJakarta();
  type Named = { full_name: string } | null;
  type Coded = { code: string } | null;
  const [settings, rooms, tenants, stays, invoices, payments, costs, items, events, photos, contracts, docs] = await Promise.all([
    supabase.from("property_settings").select("property_name, logo_path").maybeSingle().then((r) => r.data),
    all<{ id: string; code: string; floor: number; blocked_reason: string | null; has_couple_bed: boolean; electricity_meter_no: string | null; notes: string | null }>((a, b) => supabase.from("rooms").select("id, code, floor, blocked_reason, has_couple_bed, electricity_meter_no, notes").order("code").range(a, b)),
    all<{ id: string; full_name: string; whatsapp: string; occupation: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null }>((a, b) => supabase.from("tenants").select("id, full_name, whatsapp, occupation, emergency_contact_name, emergency_contact_phone").order("full_name").order("id").range(a, b)),
    all<{ id: string; tenant_id: string; status: string; start_date: string; end_date: string | null; monthly_rate: number; deposit_amount: number; deposit_returned_amount: number | null; deposit_deduction_note: string | null; room: Coded; tenant: Named }>((a, b) => supabase.from("tenancies").select("id, tenant_id, status, start_date, end_date, monthly_rate, deposit_amount, deposit_returned_amount, deposit_deduction_note, room:rooms(code), tenant:tenants(full_name)").order("start_date").order("id").range(a, b)),
    all<Record<string, unknown>>((a, b) => supabase.from("invoice_overview").select(INVOICE_COLUMNS).order("due_date").order("id").range(a, b)),
    all<{ id: string; invoice_id: string; amount: number; paid_on: string; method: string; method_label: string | null; reference: string | null; proof_path: string | null; voided_at: string | null }>((a, b) => supabase.from("payments").select("id, invoice_id, amount, paid_on, method, method_label, reference, proof_path, voided_at").order("paid_on").order("id").range(a, b)),
    all<{ id: string; description: string; period_month: string | null; amount: number | null; due_date: string | null; paid_on: string | null; proof_path: string | null; type: { name: string } | null }>((a, b) => supabase.from("expenses").select("id, description, period_month, amount, due_date, paid_on, proof_path, type:expense_categories(name)").order("period_month").order("id").range(a, b)),
    all<{ id: string; condition: Condition; purchased_on: string | null; last_checked_on: string | null; location_note: string | null; notes: string | null; photo_path: string | null; type: { name: string }; room: Coded }>((a, b) => supabase.from("facility_items").select("id, condition, purchased_on, last_checked_on, location_note, notes, photo_path, type:facility_types!inner(name), room:rooms(code)").order("id").range(a, b)),
    all<{ event_type: string; event_date: string; cost: number | null; notes: string | null; item: { type: { name: string }; room: Coded } | null }>((a, b) => supabase.from("facility_events").select("event_type, event_date, cost, notes, item:facility_items(type:facility_types(name), room:rooms(code))").order("event_date").order("id").range(a, b)),
    all<{ tenancy_id: string; moment: string; spot: string; path: string; created_at: string }>((a, b) => supabase.from("room_photos").select("tenancy_id, moment, spot, path, created_at").order("created_at").order("id").range(a, b))
      // until 0085 is in the database there is no such table
      .catch((e: Error) => { if (/room_photos/.test(e.message)) return []; throw e; }),
    all<{ id: string; tenancy_id: string }>((a, b) => supabase.from("contracts").select("id, tenancy_id").not("signed_at", "is", null).order("id").range(a, b)),
    ids ? all<{ tenant_id: string; doc_type: string; storage_path: string }>((a, b) => supabase.from("tenant_documents").select("tenant_id, doc_type, storage_path").order("id").range(a, b)) : [],
  ]);

  const kos = settings?.property_name?.trim() || "Kos";
  const slug = kos.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kos";
  const bills = invoices.map(toInvoice), bill = new Map(bills.map((b) => [b.id, b]));
  const stay = new Map(stays.map((s) => [s.id, s]));
  const place = (r: Coded, note?: string | null) => r?.code ?? (note || "Area bersama");
  const EVENT: Record<string, string> = { pembelian: "Pembelian", pemeriksaan: "Dicek", perbaikan: "Perbaikan", penggantian: "Penggantian", issue_reported: "Laporan rusak" };
  const same = (id: string, _en: string) => { void _en; return id; };

  const sections: Section[] = [
    sheet("Kamar", [text("Kamar", 10), count("Lantai"), text("Ditutup karena", 16), text("Nomor meter listrik", 20), text("Catatan", 40)],
      rooms.map((r) => [r.code, r.floor, r.blocked_reason ? (BLOCKED[r.blocked_reason] ?? r.blocked_reason) : null, r.electricity_meter_no, r.notes])),
    sheet("Penghuni", [text("Nama", 26), text("WhatsApp", 18), text("Pekerjaan", 20), text("Kontak darurat", 24), text("Nomor darurat", 18)],
      tenants.map((p) => [p.full_name, p.whatsapp, p.occupation, p.emergency_contact_name, p.emergency_contact_phone])),
    sheet("Masa sewa", [text("Kamar", 10), text("Penghuni", 26), text("Status", 14), date("Masuk"), date("Keluar"), money("Sewa"), money("Deposit"), money("Deposit kembali"), text("Alasan potongan", 30)],
      stays.map((s) => [s.room?.code ?? null, s.tenant?.full_name ?? null, STATUS[s.status] ?? s.status, s.start_date, s.end_date, amount(s.monthly_rate), amount(s.deposit_amount), amount(s.deposit_returned_amount), s.deposit_deduction_note])),
    sheet("Tagihan", [text("Kamar", 10), text("Penghuni", 26), text("Tagihan", 40), date("Jatuh tempo"), money("Jumlah"), money("Sudah dibayar"), money("Sisa"), text("Status", 16)],
      bills.map((b) => [b.room_code, b.tenant_name, invoiceTitle(b), b.due_date, amount(b.amount), amount(b.paid_amount), amount(b.remaining), b.status === "void" ? "Dibatalkan" : word(b.status_label, "id")])),
    sheet("Pembayaran", [date("Tanggal"), text("Kamar", 10), text("Penghuni", 26), text("Untuk", 40), money("Jumlah"), text("Cara bayar", 16), text("Referensi", 22), text("Status", 14)],
      payments.map((p) => { const b = bill.get(p.invoice_id); return [p.paid_on, b?.room_code ?? null, b?.tenant_name ?? null, b ? invoiceTitle(b) : null, amount(p.amount), methodName(p.method, p.method_label, same), p.reference, p.voided_at ? "Dibatalkan" : "Tercatat"]; })),
    sheet("Biaya", [date("Bulan"), text("Biaya", 34), text("Jenis", 22), money("Jumlah"), date("Jatuh tempo"), date("Dibayar")],
      costs.map((c) => [c.period_month, c.description, c.type?.name ?? null, amount(c.amount), c.due_date, c.paid_on])),
    sheet("Fasilitas", [text("Tempat", 16), text("Barang", 28), text("Kondisi", 14), date("Dibeli"), date("Terakhir dicek"), text("Catatan", 40)],
      items.map((i) => [place(i.room, i.location_note), i.type.name, conditionLabel(i.condition), i.purchased_on, i.last_checked_on, i.notes])),
    sheet("Riwayat fasilitas", [date("Tanggal"), text("Tempat", 16), text("Barang", 28), text("Kejadian", 16), money("Biaya"), text("Catatan", 40)],
      events.map((e) => [e.event_date, place(e.item?.room ?? null), e.item?.type?.name ?? null, EVENT[e.event_type] ?? e.event_type, amount(e.cost), e.notes])),
  ];
  const report: Report = { title: "Backup data", kos, period: "", made: today, figures: [], sections, note: "Semua data dari Kozin. Kata sandi WiFi tidak ikut.", file: `kozin-${slug}`, wide: true };

  // The photos and papers, by private bucket.
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
  const who = (id: string) => { const s = stay.get(id); return `${s?.room?.code ?? "kamar"} ${s?.tenant?.full_name ?? ""}`.trim(); };
  const wanted: Record<string, { path: string; name: string }[]> = {
    "payment-proofs": [
      ...payments.filter((p) => p.proof_path).map((p) => { const b = bill.get(p.invoice_id); return { path: p.proof_path!, name: `bukti-bayar/${p.paid_on} ${b?.room_code ?? ""} ${b?.tenant_name ?? ""}.${ext(p.proof_path!)}` }; }),
      ...costs.filter((c) => c.proof_path).map((c) => ({ path: c.proof_path!, name: `struk-biaya/${c.paid_on ?? c.period_month ?? ""} ${c.description.replace(/\//g, "-")}.${ext(c.proof_path!)}` })),
    ],
    "facility-photos": [
      ...photos.map((p) => ({ path: p.path, name: `foto-kamar/${who(p.tenancy_id)} - ${p.spot.replace(/\//g, "-")} - ${p.moment === "in" ? "1 masuk" : "2 keluar"} ${day.format(new Date(p.created_at))}.${ext(p.path)}` })),
      ...items.filter((i) => i.photo_path).map((i) => ({ path: i.photo_path!, name: `fasilitas/${place(i.room, i.location_note).replace(/\//g, "-")} ${i.type.name.replace(/\//g, "-")}.${ext(i.photo_path!)}` })),
    ],
    "kos-logo": settings?.logo_path ? [{ path: settings.logo_path, name: `logo.${ext(settings.logo_path)}` }] : [],
    "tenant-docs": docs.map((d) => ({ path: d.storage_path, name: `dokumen-penghuni/${(tenants.find((p) => p.id === d.tenant_id)?.full_name ?? "Penghuni").replace(/\//g, "-")} - ${DOC[d.doc_type] ?? d.doc_type}.${ext(d.storage_path)}` })),
  };
  const files: BackupFile[] = contracts.map((c) => ({ name: `kontrak/${who(c.tenancy_id)}.pdf`, url: `/kamar/${stay.get(c.tenancy_id)?.room?.code ?? "-"}/kontrak/${c.id}` }));
  let unreadable = 0;
  for (const [bucket, list] of Object.entries(wanted)) {
    for (let i = 0; i < list.length; i += 200) {
      const part = list.slice(i, i + 200);
      const { data } = await supabase.storage.from(bucket).createSignedUrls(part.map((x) => x.path), 3600);
      part.forEach((x, n) => { const url = data?.[n]?.signedUrl; if (url) files.push({ name: x.name, url }); else unreadable++; });
    }
  }
  const { reportXlsx } = await import("./xlsx");
  return { name: `kozin-${slug}-${today}`, excel: (await reportXlsx(report)).toString("base64"), files, unreadable };
}
