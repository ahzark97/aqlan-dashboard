import "server-only";
import { word } from "@/lib/i18n-shared";
import { INVOICE_COLUMNS, invoiceTitle, toInvoice, todayJakarta } from "@/lib/invoices";
import { methodName } from "@/lib/pay-methods";
import { bodyText, rulesText } from "@/lib/contract";
import { conditionLabel, type Condition } from "@/lib/facilities";
import { isHouse } from "@/lib/house";
import type { createClient } from "@/lib/supabase/server";
import type { Cell, Col, Report, Section } from "./build";

// Everything a kos has in Kozin: one Excel file with a sheet per subject, and
// the list of photos and papers that go beside it in the ZIP. The browser
// fetches the pictures itself, so a large kos doesn't run into the server's
// limits. WiFi passwords are left out.
type Db = Awaited<ReturnType<typeof createClient>>;
export type BackupFile = { name: string; url: string };
export type Backup = { name: string; excel: string; files: BackupFile[]; texts: { name: string; text: string }[]; unreadable: number };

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
const jakartaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
const jakarta = (at: string) => jakartaDay.format(new Date(at));
const rp = (n: number) => `Rp${Number(n).toLocaleString("id-ID")}`;
const ext = (path: string) => path.match(/\.([a-z0-9]{2,5})$/i)?.[1].toLowerCase() ?? "jpg";

export async function buildBackup(supabase: Db, ids: boolean): Promise<Backup> {
  const today = todayJakarta();
  type Named = { full_name: string } | null;
  type Coded = { code: string } | null;
  type Off = { kind: string; value: number };
  const [settings, rooms, tenants, stays, invoices, payments, costs, items, events, photos, contracts, docs, vehicles, guests, jobs, services, tasks, withPhoto, withDone, discounts, roomRates, fees, prepay, vehicleTypes, house] = await Promise.all([
    supabase.from("property_settings").select("*").maybeSingle().then((r) => { if (r.error) throw new Error(r.error.message); return r.data; }),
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
    all<{ kind: string; plate: string | null; note: string | null; since: string; tenant: Named }>((a, b) => supabase.from("tenant_vehicles").select("kind, plate, note, since, tenant:tenants(full_name)").order("since").order("id").range(a, b)),
    all<{ tenancy_id: string; start_date: string; nights: number; rate: number; note: string | null; room_id: string | null; people: number | null; cancelled_on: string | null }>((a, b) => supabase.from("guest_stays").select("tenancy_id, start_date, nights, rate, note, room_id, people, cancelled_on").order("start_date").order("id").range(a, b)),
    all<{ service_id: string; done_on: string; room_id: string | null; tenancy_id: string | null; quantity: number | null; amount: number; note: string | null }>((a, b) => supabase.from("service_jobs").select("service_id, done_on, room_id, tenancy_id, quantity, amount, note").order("done_on").order("id").range(a, b)),
    all<{ id: string; kind: string; name: string; unit_price: number | null; unit_label: string | null; repeat_months: number | null; active: boolean }>((a, b) => supabase.from("services").select("id, kind, name, unit_price, unit_label, repeat_months, active").order("sort").order("id").range(a, b)),
    all<{ id: string; source: string; title: string; note: string | null; due_on: string | null; repeat: string | null; status: string; created_at: string; done_at: string | null; done_note: string | null; room_id: string | null }>((a, b) => supabase.from("tasks").select("id, source, title, note, due_on, repeat, status, created_at, done_at, done_note, room_id").order("created_at").order("id").range(a, b)),
    // Only which tasks have a photo; the pictures are fetched one by one.
    all<{ id: string }>((a, b) => supabase.from("tasks").select("id").not("photo", "is", null).order("id").range(a, b)),
    all<{ id: string }>((a, b) => supabase.from("tasks").select("id").not("done_photo", "is", null).order("id").range(a, b)),
    all<Off & { tenancy_id: string; name: string; from_period: number; to_period: number; source: string }>((a, b) => supabase.from("rent_discounts").select("tenancy_id, name, kind, value, from_period, to_period, source").order("created_at").order("id").range(a, b)),
    all<{ room_id: string; rate_single: number | null; rate_putra: number | null; rate_couple: number | null }>((a, b) => supabase.from("room_rates").select("room_id, rate_single, rate_putra, rate_couple").order("room_id").range(a, b)),
    all<{ name: string; amount: number; active: boolean }>((a, b) => supabase.from("monthly_fees").select("name, amount, active").order("sort_order").order("id").range(a, b)),
    all<Off & { months: number }>((a, b) => supabase.from("prepay_rules").select("months, kind, value").order("months").range(a, b)),
    all<{ name: string; monthly_fee: number; places: number | null }>((a, b) => supabase.from("vehicle_types").select("name, monthly_fee, places").order("sort_order").order("id").range(a, b)),
    isHouse(),
  ]);
  // Whose task it is, and rooms by the day. Before 0094 and 0095 there is nothing to know.
  const [kinds, given, team, daily] = await Promise.all([
    all<{ id: string; job: string }>((a, b) => supabase.from("tasks").select("id, job").not("job", "is", null).order("id").range(a, b)).catch((e: Error) => { if (/job/.test(e.message)) return []; throw e; }),
    all<{ id: string; for_id: string }>((a, b) => supabase.from("tasks").select("id, for_id").not("for_id", "is", null).order("id").range(a, b)).catch((e: Error) => { if (/for_id/.test(e.message)) return []; throw e; }),
    all<{ id: string; full_name: string }>((a, b) => supabase.from("profiles").select("id, full_name").order("id").range(a, b)),
    all<{ room_id: string; guest_name: string; whatsapp: string; people: number; start_date: string; days: number; rate: number; amount: number; paid_on: string; note: string | null; cancelled_on: string | null; kept: boolean }>((a, b) => supabase.from("day_rents").select("room_id, guest_name, whatsapp, people, start_date, days, rate, amount, paid_on, note, cancelled_on, kept").order("start_date").order("id").range(a, b)).catch((e: Error) => { if (/day_rents/.test(e.message)) return []; throw e; }),
  ]);
  const JOB: Record<string, string> = { clean: "Kebersihan", money: "Keuangan", home: "Keamanan & rumah tangga", repair: "Perbaikan" }, jobOf = new Map(kinds.map((x) => [x.id, JOB[x.job] ?? x.job]));
  const person = new Map(team.map((p) => [p.id, p.full_name])), forWhom = new Map(given.map((x) => [x.id, person.get(x.for_id) ?? null]));

  const kos = settings?.property_name?.trim() || "Kos";
  const slug = kos.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kos";
  const bills = invoices.map(toInvoice), bill = new Map(bills.map((b) => [b.id, b]));
  const stay = new Map(stays.map((s) => [s.id, s]));
  const place = (r: Coded, note?: string | null) => r?.code ?? (note || "Area bersama");
  const EVENT: Record<string, string> = { pembelian: "Pembelian", pemeriksaan: "Dicek", perbaikan: "Perbaikan", penggantian: "Penggantian", issue_reported: "Laporan rusak" };
  const code = new Map(rooms.map((r) => [r.id, r.code])), service = new Map(services.map((s) => [s.id, s]));
  const lives = (id: string | null) => { const s = id ? stay.get(id) : null; return { room: s?.room?.code ?? null, name: s?.tenant?.full_name ?? null }; };
  const off = (d: Off) => (d.kind === "percent" ? `${d.value}%` : (d.kind === "fixed_rate" ? "Sewa jadi " : "") + rp(d.value));
  const SOURCE: Record<string, string> = { manual: "Dari pemilik", campaign: "Promo", prepay: "Bayar di muka" };
  const TASK: Record<string, string> = { open: "Belum", doing: "Dikerjakan", done: "Selesai" };
  const REPEAT: Record<string, string> = { week: "Tiap minggu", month: "Tiap bulan", quarter: "Tiap 3 bulan", half: "Tiap 6 bulan", year: "Tiap tahun" };
  const LATE: Record<string, string> = { none: "Tidak ada", once: "Sekali", daily: "Per hari" };
  const s = (settings ?? {}) as Record<string, unknown>;
  const price = (name: string, v: unknown, note: string | null = null): Cell[] | null => (v == null ? null : [name, amount(v), note]);
  const prices = [
    price(house ? "Sewa rumah" : "Sewa per orang (putri)", s.rate_single), price("Sewa per orang (putra)", s.rate_putra), house ? null : price("Sewa pasutri", s.rate_couple),
    price("DP booking", s.booking_dp_amount), price("Deposit", s.security_deposit_amount),
    ...(house ? [] : [price("Tamu menginap", s.guest_fee_per_night, "Per orang per malam"), price("Sewa harian kerabat, 1 orang", s.relative_day_rate_one, "Per hari"), price("Sewa harian kerabat, 2 orang", s.relative_day_rate_two, "Per hari")]),
    s.late_fee_kind && s.late_fee_kind !== "none" ? price("Denda telat", s.late_fee_amount, LATE[String(s.late_fee_kind)] ?? null) : ["Denda telat", null, "Tidak ada"],
    price("Batas denda", s.late_fee_cap), price("Komisi agen", s.agent_commission_amount),
    ...roomRates.flatMap((r) => [price(`Harga khusus ${house ? "rumah" : "kamar"} ${code.get(r.room_id) ?? ""}`, r.rate_single), price(`Harga khusus ${house ? "rumah" : "kamar"} ${code.get(r.room_id) ?? ""}, putra`, r.rate_putra), price(`Harga khusus ${house ? "rumah" : "kamar"} ${code.get(r.room_id) ?? ""}, pasutri`, r.rate_couple)]),
    ...fees.map((f) => price(`Biaya bulanan: ${f.name}`, f.amount, f.active ? "Per bulan" : "Tidak aktif")),
    ...vehicleTypes.map((v) => price(`Parkir: ${v.name}`, v.monthly_fee, "Per bulan" + (v.places == null ? "" : `, ${v.places} tempat`))),
    ...services.filter((x) => x.unit_price != null).map((x) => price(`Layanan: ${x.name}`, x.unit_price, `Per ${x.unit_label ?? "kali"}${x.active ? "" : ", tidak aktif"}`)),
    ...prepay.map((r) => ["Potongan bayar di muka", r.kind === "percent" ? null : amount(r.value), `${r.months} bulan${r.kind === "percent" ? `, ${r.value}%` : ""}`]),
  ].filter((r): r is Cell[] => r !== null);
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
    sheet("Kendaraan", [text("Penghuni", 26), text("Kendaraan", 16), text("Plat nomor", 16), text("Catatan", 30), date("Sejak")],
      vehicles.map((v) => [v.tenant?.full_name ?? null, v.kind, v.plate, v.note, v.since])),
    sheet("Tamu & sewa harian", [date("Mulai"), text("Jenis", 18), text("Kamar", 10), text("Penghuni", 26), count("Malam"), count("Orang"), money("Tarif per malam"), text("Catatan", 30), text("Status", 14)],
      guests.map((g) => { const l = lives(g.tenancy_id); return [g.start_date, g.room_id ? "Sewa harian" : "Tamu menginap", g.room_id ? (code.get(g.room_id) ?? null) : l.room, l.name, g.nights, g.people, amount(g.rate), g.note, g.cancelled_on ? "Dibatalkan" : "Tercatat"]; })),
    sheet("Sewa harian umum", [date("Mulai"), count("Hari"), text("Kamar", 10), text("Tamu", 26), text("WhatsApp", 18), count("Orang"), money("Harga per hari"), money("Dibayar"), date("Tanggal bayar"), text("Catatan", 30), text("Status", 26)],
      daily.map((d) => [d.start_date, d.days, code.get(d.room_id) ?? null, d.guest_name, d.whatsapp, d.people, amount(d.rate), amount(d.amount), d.paid_on, d.note, d.cancelled_on ? (d.kept ? "Dibatalkan, uang tidak kembali" : "Dibatalkan, uang dikembalikan") : "Tercatat"])),
    sheet("Layanan", [date("Tanggal"), text("Layanan", 26), text("Kamar", 10), text("Penghuni", 26), text("Banyaknya", 14), money("Jumlah"), text("Catatan", 34)],
      jobs.map((j) => { const l = lives(j.tenancy_id), x = service.get(j.service_id); return [j.done_on, x?.name ?? null, (j.room_id && code.get(j.room_id)) || l.room, l.name, j.quantity == null ? null : `${Number(j.quantity).toLocaleString("id-ID")} ${x?.unit_label ?? ""}`.trim(), amount(j.amount), j.note]; })),
    sheet("Tugas", [date("Dibuat"), text("Tugas", 34), text("Jenis", 22), text("Dari", 12), text("Untuk", 20), text("Tempat", 14), date("Untuk tanggal"), text("Berulang", 14), text("Status", 12), date("Selesai"), text("Catatan", 34), text("Catatan hasil", 34)],
      tasks.map((x) => [jakarta(x.created_at), x.title, jobOf.get(x.id) ?? null, x.source === "report" ? "Penghuni" : "Tim", forWhom.get(x.id) ?? null, x.room_id ? (code.get(x.room_id) ?? null) : null, x.due_on, x.repeat ? (REPEAT[x.repeat] ?? x.repeat) : null, TASK[x.status] ?? x.status, x.done_at ? jakarta(x.done_at) : null, x.note, x.done_note])),
    sheet("Diskon", [text("Kamar", 10), text("Penghuni", 26), text("Diskon", 28), text("Potongan", 20), count("Dari bulan ke"), count("Sampai ke"), text("Asal", 16)],
      discounts.map((d) => { const l = lives(d.tenancy_id); return [l.room, l.name, d.name, off(d), d.from_period, d.to_period, SOURCE[d.source] ?? d.source]; })),
    sheet("Harga", [text("Harga", 34), money("Jumlah"), text("Keterangan", 30)], prices),
  ];
  // A kontrakan has houses, not rooms.
  if (house) for (const x of sections) { x.name = x.title = x.name.replace("Kamar", "Rumah"); x.cols = x.cols.map((c) => ({ ...c, head: c.head.replace("Kamar", "Rumah") })); }
  const report: Report = { title: "Backup data", kos, period: "", made: today, figures: [], sections, note: "Semua data dari Kozin. Kata sandi WiFi tidak ikut.", file: `kozin-${slug}`, wide: true };

  // The photos and papers, by private bucket.
  const who = (id: string) => { const s = stay.get(id); return `${s?.room?.code ?? "kamar"} ${s?.tenant?.full_name ?? ""}`.trim(); };
  const wanted: Record<string, { path: string; name: string }[]> = {
    "payment-proofs": [
      ...payments.filter((p) => p.proof_path).map((p) => { const b = bill.get(p.invoice_id); return { path: p.proof_path!, name: `bukti-bayar/${p.paid_on} ${b?.room_code ?? ""} ${b?.tenant_name ?? ""}.${ext(p.proof_path!)}` }; }),
      ...costs.filter((c) => c.proof_path).map((c) => ({ path: c.proof_path!, name: `struk-biaya/${c.paid_on ?? c.period_month ?? ""} ${c.description.replace(/\//g, "-")}.${ext(c.proof_path!)}` })),
    ],
    "facility-photos": [
      ...photos.map((p) => ({ path: p.path, name: `foto-kamar/${who(p.tenancy_id)} - ${p.spot.replace(/\//g, "-")} - ${p.moment === "in" ? "1 masuk" : "2 keluar"} ${jakarta(p.created_at)}.${ext(p.path)}` })),
      ...items.filter((i) => i.photo_path).map((i) => ({ path: i.photo_path!, name: `fasilitas/${place(i.room, i.location_note).replace(/\//g, "-")} ${i.type.name.replace(/\//g, "-")}.${ext(i.photo_path!)}` })),
    ],
    "kos-logo": settings?.logo_path ? [{ path: settings.logo_path, name: `logo.${ext(settings.logo_path)}` }] : [],
    "tenant-docs": docs.map((d) => ({ path: d.storage_path, name: `dokumen-penghuni/${(tenants.find((p) => p.id === d.tenant_id)?.full_name ?? "Penghuni").replace(/\//g, "-")} - ${DOC[d.doc_type] ?? d.doc_type}.${ext(d.storage_path)}` })),
  };
  const files: BackupFile[] = contracts.map((c) => ({ name: `kontrak/${who(c.tenancy_id)}.pdf`, url: `/kamar/${stay.get(c.tenancy_id)?.room?.code ?? "-"}/kontrak/${c.id}` }));
  const task = new Map(tasks.map((x) => [x.id, x]));
  const shot = (id: string, done: boolean) => { const x = task.get(id); return { name: `tugas/${x ? jakarta((done && x.done_at) || x.created_at) : ""} ${(x?.title ?? "Tugas").replace(/\//g, "-")} - ${done ? "2 hasil" : "1 awal"}.jpg`, url: `/tugas/foto/${id}${done ? "?selesai=1" : ""}` }; };
  files.push(...withPhoto.map((x) => shot(x.id, false)), ...withDone.map((x) => shot(x.id, true)));
  const texts = [{ name: "teks/kontrak.txt", text: bodyText(s.contract_body as string | null, house) }, { name: "teks/tata-tertib.txt", text: rulesText(s.house_rules as string | null, house) }].filter((x) => x.text.trim());
  let unreadable = 0;
  for (const [bucket, list] of Object.entries(wanted)) {
    for (let i = 0; i < list.length; i += 200) {
      const part = list.slice(i, i + 200);
      const { data } = await supabase.storage.from(bucket).createSignedUrls(part.map((x) => x.path), 3600);
      part.forEach((x, n) => { const url = data?.[n]?.signedUrl; if (url) files.push({ name: x.name, url }); else unreadable++; });
    }
  }
  const { reportXlsx } = await import("./xlsx");
  return { name: `kozin-${slug}-${today}`, excel: (await reportXlsx(report)).toString("base64"), files, texts, unreadable };
}
