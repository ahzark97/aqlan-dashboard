// What an owner's own list means in Kozin: which column is what, and whether
// each row can go in. The page and the server use the same check, and the
// database checks again (0090). docs/IMPORT-SPEC.md. No server imports here.
import { normalizeWhatsapp } from "../phone";
import { RENT_MAX, isRentMonths } from "../rent-term";
import { isRoomCode } from "../room-code";

export const FIELDS = ["name", "whatsapp", "room", "start", "rent", "deposit", "unpaid", "gender", "husband", "end", "months", "household", "occupation", "contact", "contact_phone"] as const;
export type FieldKey = (typeof FIELDS)[number];
export type Values = Partial<Record<FieldKey, string>>;
type Words = [string, string]; // Indonesian, English

export const LABEL: Record<FieldKey, Words> = {
  name: ["Nama penghuni", "Tenant's name"], whatsapp: ["WhatsApp", "WhatsApp"], room: ["Kamar", "Room"], start: ["Tanggal masuk", "Move-in date"],
  rent: ["Harga sewa", "Rent"], deposit: ["Deposit", "Deposit"], unpaid: ["Status bayar", "Payment status"], gender: ["Putri / putra / pasutri", "Woman / man / couple"],
  husband: ["Nama suami", "Husband's name"], end: ["Tanggal keluar", "Move-out date"], months: ["Lama sewa (bulan)", "Rent period (months)"], household: ["Jumlah orang", "People"],
  occupation: ["Pekerjaan", "Occupation"], contact: ["Kontak darurat", "Emergency contact"], contact_phone: ["Nomor darurat", "Emergency number"],
};
export const NEEDED: FieldKey[] = ["name", "whatsapp", "room", "start", "rent"];
export const fieldsFor = (house: boolean) => FIELDS.filter((f) => (house ? f !== "gender" && f !== "husband" : f !== "months" && f !== "household"));

// The heads people use, most telling first. A longer match wins, so "nomor
// kamar" is the room and "no hp darurat" the emergency number.
const HEADS: Record<FieldKey, string[]> = {
  contact_phone: ["nomor darurat", "no darurat", "hp darurat", "telp darurat", "wa darurat", "no hp darurat", "nomor kontak darurat", "hp orang tua", "no hp ortu", "emergency number", "emergency phone"],
  contact: ["kontak darurat", "nama darurat", "nama kontak darurat", "orang tua", "nama ortu", "wali", "keluarga", "emergency contact"],
  husband: ["nama suami", "suami", "husband"],
  room: ["kamar", "no kamar", "nomor kamar", "kode kamar", "nama kamar", "room", "room number", "unit", "no unit", "rumah", "no rumah", "blok"],
  end: ["tanggal keluar", "tgl keluar", "keluar", "tanggal selesai", "habis kontrak", "akhir sewa", "sampai", "check out", "checkout", "end date", "move out"],
  start: ["tanggal masuk", "tgl masuk", "masuk", "mulai", "mulai sewa", "tanggal mulai", "tgl mulai", "awal sewa", "check in", "checkin", "start date", "move in", "sejak"],
  deposit: ["deposit", "uang jaminan", "jaminan", "depo"],
  unpaid: ["status bayar", "status pembayaran", "status", "pembayaran", "lunas", "bayar", "paid", "payment status", "tunggakan"],
  rent: ["harga sewa", "sewa", "harga", "tarif", "biaya sewa", "sewa per bulan", "harga per bulan", "harga kamar", "uang sewa", "rent", "price", "monthly rent"],
  gender: ["jenis kelamin", "gender", "kelamin", "jk", "l p", "p l", "tipe penghuni", "tipe"],
  months: ["lama sewa", "masa sewa", "durasi", "durasi sewa", "periode", "rent period"],
  household: ["jumlah orang", "jumlah penghuni", "orang", "people"],
  occupation: ["pekerjaan", "kerja", "profesi", "kantor", "kampus", "occupation", "job"],
  whatsapp: ["whatsapp", "wa", "no wa", "nomor wa", "nomor whatsapp", "no hp", "nomor hp", "hp", "handphone", "telepon", "telp", "no telp", "nomor telepon", "kontak", "phone"],
  name: ["nama", "nama penghuni", "nama lengkap", "penghuni", "penyewa", "nama penyewa", "nama anak kos", "name", "tenant", "full name"],
};
export const tidy = (s: string) => s.toLowerCase().replace(/\([^)]*\)|\brp\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
type Heads = Record<string, string[]>;
function fieldOf(head: string, heads: Heads): { field: string; sure: number } | null {
  const h = ` ${tidy(head)} `;
  let best: { field: string; sure: number } | null = null;
  for (const [field, list] of Object.entries(heads))
    for (const w of list) if (h.includes(` ${w} `)) {
      const sure = w.length + (h.length === w.length + 2 ? 100 : 0);
      if (!best || sure > best.sure) best = { field, sure };
    }
  return best;
}

export type Layout = { head: number; columns: (string | null)[] }; // head: -1 = no row of heads
// Finds the row with the heads (there is often a title above it) and what each column is.
export function layoutOf(rows: string[][], heads: Heads, fields: readonly string[]): Layout {
  const allowed = new Set(fields), width = Math.max(0, ...rows.map((r) => r.length));
  const read = (row: string[]) => {
    const found = Array.from({ length: width }, (_, i) => { const f = row[i] ? fieldOf(row[i], heads) : null; return f && allowed.has(f.field) ? f : null; });
    return found.map((f, i) => (f && !found.some((o, j) => o && j !== i && o.field === f.field && (o.sure > f.sure || (o.sure === f.sure && j < i))) ? f.field : null));
  };
  let head = -1, columns: (string | null)[] = Array(width).fill(null);
  rows.slice(0, 15).forEach((row, i) => {
    const c = read(row), n = c.filter(Boolean).length;
    if (n >= 2 && n > columns.filter(Boolean).length) { head = i; columns = c; }
  });
  return { head, columns };
}
export function guessLayout(rows: string[][], house: boolean): Layout {
  const { head, columns } = layoutOf(rows, HEADS, fieldsFor(house));
  // "Cara bayar" or "Tanggal bayar" isn't a status: only keep a column that says so.
  const paid = columns.indexOf("unpaid"), said = paid < 0 ? [] : rows.slice(head + 1).map((r) => r[paid]).filter(Boolean);
  if (paid >= 0 && said.filter((v) => toUnpaid(v) !== null).length * 2 < said.length) columns[paid] = null;
  return { head, columns };
}

const MONTHS = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
const ENGLISH: Record<string, string> = { may: "mei", aug: "agu", ags: "agu", agt: "agu", oct: "okt", dec: "des", nop: "nov", peb: "feb" };
export function toDate(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  const make = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, m - 1, d));
    return y >= 2000 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  };
  if (/^\d{5}(\.\d+)?$/.test(s)) { const n = Math.floor(Number(s)); return n > 36525 && n < 73050 ? new Date(Date.UTC(1899, 11, 30) + n * 864e5).toISOString().slice(0, 10) : null; } // how Excel keeps a date
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[t ].*)?$/);
  if (m) return make(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?: .*)?$/);
  if (m) return +m[2] > 12 ? make(+m[3], +m[1], +m[2]) : make(+m[3], +m[2], +m[1]); // day first, as in Indonesia
  m = s.match(/^(?:[a-z']+, ?)?(\d{1,2})[-/. ]([a-z]{3,9})[-/., ]+(\d{4}|\d{2})$/);
  if (m) { const k = m[2].slice(0, 3), i = MONTHS.indexOf(ENGLISH[k] ?? k); return i < 0 ? null : make(+m[3], i + 1, +m[1]); }
  return null;
}

export function toMoney(raw: string): number | null {
  const s = raw.toLowerCase().replace(/rp\.?|idr|\s|\/.*$|,-+$/g, "");
  const short = s.match(/^(\d+(?:[.,]\d+)?)(jt|juta|rb|ribu|k|m)$/);
  if (short) return Math.round(Number(short[1].replace(",", ".")) * (/^(jt|juta|m)$/.test(short[2]) ? 1e6 : 1e3));
  if (/^\d+$/.test(s)) return Number(s);
  if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(s)) return Number(s.replace(/[.,]\d{1,2}$/, "").replace(/[.,]/g, ""));
  if (/^\d+[.,]\d{1,2}$/.test(s)) return Math.round(Number(s.replace(",", ".")));
  return null;
}

export function toWho(raw: string): "female" | "male" | "couple" | null {
  const s = tidy(raw);
  if (/\b(pasutri|suami istri|couple|menikah)\b/.test(s)) return "couple";
  if (/^(p|f|pr|perempuan|wanita|putri|cewek|cewe|female|woman)$/.test(s)) return "female";
  if (/^(l|m|lk|laki|laki laki|pria|putra|cowok|cowo|male|man)$/.test(s)) return "male";
  return null;
}
// true: the latest rent isn't paid yet. null: can't tell.
export function toUnpaid(raw: string): boolean | null {
  const s = tidy(raw);
  if (/\b(belum|blm|nunggak|menunggak|telat|unpaid|not paid|late|tidak|no)\b/.test(s)) return true;
  if (/\b(lunas|sudah|sdh|paid|ya|yes|ok)\b/.test(s)) return false;
  return null;
}

export type KnownRoom = { code: string; free: boolean };
// "Kamar 3.1" and "31" are both the room 3-1 when there is exactly one like it.
export function toRoom(raw: string, rooms: KnownRoom[]): string | null {
  const s = raw.trim().replace(/^(kamar|kmr|room|rumah|unit|no|nomor|blok)\b[.\s:]*/i, "").trim();
  const code = s.replace(/[\s./_]+/g, "-").replace(/[^A-Za-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "");
  const same = rooms.find((r) => r.code.toLowerCase() === code.toLowerCase());
  if (same) return same.code;
  const bare = (c: string) => c.replace(/-/g, "").toLowerCase();
  const like = rooms.filter((r) => bare(r.code) === bare(code));
  return like.length === 1 ? like[0].code : isRoomCode(code) ? code : null;
}
// 3-1 and 301 are on floor 3; B2 is in the second row of houses.
export function floorOf(code: string, house: boolean): number {
  const n = Number(code.match(/^(\d{1,2})-/)?.[1] ?? code.match(/^(\d{1,2})\d{2}$/)?.[1] ?? NaN);
  if (n >= 0 && n <= 30) return n;
  return house && /^[A-Za-z]-?\d/.test(code) ? code.toUpperCase().charCodeAt(0) - 64 : 1;
}

export type Context = {
  today: string;
  house: boolean;
  rooms: KnownRoom[];
  roomsLeft: number | null; // how many more the plan holds; null = no limit
  types: string[]; // kos types: putri, putra, campur, pasutri
  rent: { single: number | null; putra: number | null; couple: number | null }; // price list, for rows without a price
  months: number;
};
export type Ready = { line: number; name: string; whatsapp: string; room: string; start: string; rent: number; deposit: number; end: string | null; gender: "female" | "male" | null; husband: string | null; months: number; household: number | null; occupation: string | null; contact: string | null; contact_phone: string | null; unpaid: boolean };
export type Problem = { field: string; text: Words };
export type Checked = { line: number; ready: Ready | null; problems: Problem[]; notes: Words[]; left: boolean }; // left: moved out before today

export function checkRows(rows: { line: number; values: Values }[], c: Context): { rows: Checked[]; newRooms: { code: string; floor: number }[] } {
  const known = new Map(c.rooms.map((r) => [r.code.toLowerCase(), r]));
  const taken = new Map<string, number>(), fresh = new Map<string, { code: string; floor: number }>();
  const mayBe = (who: string) => c.house || !c.types.length || c.types.includes(who) || (who !== "pasutri" && c.types.includes("campur"));
  const checked = rows.map(({ line, values: v }): Checked => {
    const problems: Problem[] = [], notes: Words[] = [];
    const bad = (field: FieldKey, id: string, en: string) => { problems.push({ field, text: [id, en] }); return null; };
    const has = (k: FieldKey) => (v[k] ?? "").trim();

    const name = has("name").replace(/\s+/g, " ").slice(0, 100);
    if (name.length < 2) bad("name", "Isi nama penghuni.", "Enter the tenant's name.");
    const whatsapp = normalizeWhatsapp(has("whatsapp").split(/[/,;]/)[0]) ?? bad("whatsapp", has("whatsapp") ? "Nomor tidak valid. Contoh: 0812 3456 7890." : "Isi nomor WhatsApp.", has("whatsapp") ? "Not a valid number. Example: 0812 3456 7890." : "Enter the WhatsApp number.");

    const start = toDate(has("start")) ?? bad("start", "Isi tanggal lengkap, misalnya 17/03/2026.", "Enter a full date, for example 17/03/2026.");
    if (start && start > c.today) bad("start", "Tanggalnya belum lewat. Penghuni baru ditambah dari halaman kamar.", "This date hasn't come yet. Add new tenants from the room's page.");
    const end = has("end") ? toDate(has("end")) ?? bad("end", "Tanggal tidak terbaca.", "Can't read this date.") : null;
    const left = !!end && end <= c.today;
    if (left) bad("end", "Sudah keluar. Impor lewat bagian Penghuni lama.", "Already moved out. Import them under Past tenants.");

    const who = has("gender") ? toWho(has("gender")) : null;
    const husband = c.house ? "" : has("husband").slice(0, 100), couple = !c.house && (who === "couple" || !!husband);
    if (couple && husband.length < 2) bad("husband", "Isi nama suami.", "Enter the husband's name.");
    if (couple && !mayBe("pasutri")) bad("gender", "Kos ini tidak menerima pasutri. Ubah di Data Kos.", "This kos doesn't take couples. Change it in Kos Details.");
    let gender = couple || c.house ? null : who === "female" || who === "male" ? who : null;
    if (!gender && !couple && !c.house) gender = c.types.length && !c.types.includes("campur") ? (c.types.includes("putra") ? (c.types.includes("putri") ? null : "male") : c.types.includes("putri") ? "female" : null) : null;
    if (gender === "male" && !mayBe("putra")) bad("gender", "Kos ini tidak menerima putra. Ubah di Data Kos.", "This kos doesn't take men. Change it in Kos Details.");
    if (gender === "female" && !mayBe("putri")) bad("gender", "Kos ini tidak menerima putri. Ubah di Data Kos.", "This kos doesn't take women. Change it in Kos Details.");

    const list = couple ? c.rent.couple : gender === "male" ? c.rent.putra ?? c.rent.single : c.rent.single;
    let rent = has("rent") ? toMoney(has("rent")) : list;
    if (!has("rent") && rent) notes.push(["Harga sewa dari daftar harga Anda.", "Rent taken from your price list."]);
    if (!rent || rent < 100_000 || rent > RENT_MAX(c.house)) rent = bad("rent", "Isi harga sewa lengkap, misalnya 1.500.000.", "Enter the full rent, for example 1.500.000.");
    const deposit = has("deposit") && !/^-+$/.test(has("deposit")) ? toMoney(has("deposit")) : 0;
    if (deposit === null || deposit > 50_000_000) bad("deposit", "Deposit tidak terbaca.", "Can't read the deposit.");
    const unpaid = has("unpaid") ? toUnpaid(has("unpaid")) : false;
    if (unpaid === null) bad("unpaid", "Tulis lunas atau belum.", "Write paid or unpaid.");

    const months = c.house && has("months") ? (/tahun|year|thn/i.test(has("months")) ? 12 : 1) * Number(has("months").match(/\d+/)?.[0] ?? NaN) : c.house ? c.months : 1;
    if (!isRentMonths(months)) bad("months", "Lama sewa 1 sampai 36 bulan.", "The rent period is 1 to 36 months.");
    const household = c.house && has("household") ? Number(has("household").match(/\d+/)?.[0] ?? NaN) : null;
    if (household !== null && !(household >= 1 && household <= 30)) bad("household", "Jumlah orang 1 sampai 30.", "People: 1 to 30.");
    const contactPhone = has("contact_phone") ? normalizeWhatsapp(has("contact_phone")) : null;
    if (has("contact_phone") && !contactPhone) notes.push(["Nomor darurat tidak valid, jadi dikosongkan.", "The emergency number isn't valid, so it's left empty."]);

    const room = toRoom(has("room"), c.rooms), key = room?.toLowerCase() ?? "";
    if (!room) bad("room", has("room") ? "Kode kamar: huruf, angka, atau strip, paling panjang 12." : "Isi kamarnya.", has("room") ? "Room codes use letters, digits or dashes, at most 12." : "Enter the room.");
    else if (!left) {
      if (known.has(key) && !known.get(key)!.free) bad("room", `Kamar ${room} sudah terisi atau tidak disewakan di Kozin.`, `Room ${room} is already taken or not for rent in Kozin.`);
      else if (taken.has(key)) bad("room", `Kamar ${room} sudah dipakai di baris ${taken.get(key)}. Satu kamar untuk satu penghuni.`, `Room ${room} is already used in row ${taken.get(key)}. One tenant per room.`);
      else {
        taken.set(key, line);
        if (!known.has(key) && !problems.length) {
          if (c.roomsLeft !== null && fresh.size >= c.roomsLeft) bad("room", `Paket Anda tidak memuat kamar baru lagi, jadi ${room} belum bisa dibuat.`, `Your plan holds no more rooms, so ${room} can't be made.`);
          else { fresh.set(key, { code: room, floor: floorOf(room, c.house) }); notes.push([`Kamar ${room} dibuat baru.`, `Room ${room} is new.`]); }
        }
      }
    }
    if (problems.length) return { line, ready: null, problems, notes, left };
    return { line, problems, notes, left, ready: { line, name, whatsapp: whatsapp!, room: room!, start: start!, rent: rent!, deposit: deposit!, end, gender, husband: couple ? husband : null, months, household, occupation: has("occupation").slice(0, 80) || null, contact: has("contact").slice(0, 100) || null, contact_phone: contactPhone, unpaid: unpaid! } };
  });
  return { rows: checked, newRooms: [...fresh.values()] };
}

// The rows under the heads, with what the owner called each column.
export type Row = { line: number; values: Record<string, string | undefined> };
export function toValues(rows: string[][], layout: Layout, some: string[] = ["name", "room", "whatsapp"]): Row[] {
  return rows.flatMap((row, i) => {
    if (i <= layout.head) return [];
    const values: Row["values"] = {};
    layout.columns.forEach((f, x) => { if (f && row[x]) values[f] = row[x].slice(0, 200); });
    // an empty row, or the total under the list
    if (!some.some((f) => values[f])) return [];
    if (/^(total|jumlah|grand total)\b/i.test(row.find(Boolean) ?? "")) return [];
    return [{ line: i + 1, values }];
  });
}
