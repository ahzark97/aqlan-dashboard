// The lists an owner can bring: who lives there, who lived there, costs and
// facilities. Each kind says which columns it knows, how a row is checked and
// how it is shown; the page, the server and the sample file all read this.
// docs/IMPORT-SPEC.md. No server imports here. Tested in tests/import.test.mjs.
import { formatDate, rupiah } from "../format";
import { normalizeWhatsapp } from "../phone";
import { RENT_MAX } from "../rent-term";
import { isRoomCode } from "../room-code";
import { LABEL, NEEDED, checkRows, fieldsFor, guessLayout, layoutOf, tidy, toDate, toMoney, toRoom, toValues, toWho, type Context, type Layout, type Problem, type Ready, type Row, type Values } from "./tenants";

type Words = [string, string]; // Indonesian, English
export type KindId = "tenants" | "past" | "costs" | "items";
export type Known = { stays?: { room: string; start: string; end: string | null }[]; categories?: { name: string; builtin: string | null }[]; costs?: string[]; types?: string[]; items?: string[]; common?: { name: string; en: string }[] };
export type ImportContext = Context & Known;
export type View = { badge: string; title: string; line: Words; amount?: number; side?: Words; warn?: boolean };
export type Line = { line: number; ready: object | null; problems: Problem[]; notes: Words[]; aside?: Words; view?: View }; // aside: left out by itself, and why
export type Result = { rows: Line[]; made: { rooms: { code: string; floor: number }[]; other: string[] } };

export type Kind = {
  id: KindId; slug: string; pro: boolean; max: number;
  tab: Words; short: Words; one: Words; many: Words; // "penghuni", "tenants"
  pick: Words; about: Words; limit: Words; // limit: what can't come along, said before choosing a file
  made?: Words; confirm: Words[]; done: Words; see: { href: string; label: Words };
  fields: (house: boolean) => readonly string[]; label: (f: string) => Words; needed: (c: ImportContext) => string[];
  layout: (rows: string[][], house: boolean) => Layout; values: (rows: string[][], l: Layout) => Row[]; check: (rows: Row[], c: ImportContext) => Result;
};

const text = (r: Row, k: string, max = 200) => (r.values[k] ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const DATE: Words = ["Isi tanggal lengkap, misalnya 17/03/2026.", "Enter a full date, for example 17/03/2026."];
const span = (a: string, b: string, l: "id" | "en") => `${formatDate(a, l)} – ${formatDate(b, l)}`;
// A row's problems and remarks, collected while it is read.
function reading() {
  const problems: Problem[] = [], notes: Words[] = [];
  return { problems, notes, bad: (field: string, id: string, en: string) => { problems.push({ field, text: [id, en] }); return null; } };
}

// ---- who lives there now
const tenants: Kind = {
  id: "tenants", slug: "penghuni", pro: false, max: 300, tab: ["Penghuni", "Tenants"], short: ["Penghuni", "Tenants"], one: ["penghuni", "tenant"], many: ["penghuni", "tenants"],
  pick: ["Pilih daftar penghuni Anda", "Choose your tenant list"],
  about: ["Excel (.xlsx) atau CSV, dengan nama, WhatsApp, kamar, tanggal masuk, dan harga sewa. Urutan dan nama kolomnya bebas.", "Excel (.xlsx) or CSV, with name, WhatsApp, room, move-in date and rent. Columns can be in any order, with any name."],
  limit: ["Foto KTP tidak bisa ikut dari file. Setelah impor, unggah fotonya per kamar kapan sempat.", "ID photos can't come from a file. After importing, upload them per room when you can."],
  confirm: [["Sewa yang sudah jatuh tempo dicatat lunas, kecuali yang bertanda belum bayar.", "Rent already due is recorded as paid, except where it says unpaid."], ["Foto KTP belum ada. Unggah nanti di kamar masing-masing.", "ID photos are still missing. Upload them later in each room."]],
  done: ["Tagihan berikutnya muncul sendiri sesuai tanggal masuk masing-masing.", "The next bills appear by themselves, by each move-in date."], see: { href: "/kamar", label: ["Lihat semua kamar", "See all rooms"] },
  fields: fieldsFor, label: (f) => LABEL[f as keyof typeof LABEL], needed: (c) => NEEDED.filter((f) => !(f === "rent" && c.rent.single)),
  layout: guessLayout, values: (rows, l) => toValues(rows, l),
  check(rows, c) {
    const { rows: got, newRooms } = checkRows(rows as { line: number; values: Values }[], c);
    return { made: { rooms: newRooms, other: [] }, rows: got.map(({ line, ready: r, problems, notes, left }) => ({ line, ready: r, problems, notes, aside: left ? ["sudah keluar, impor lewat Penghuni lama", "already moved out, import under Past tenants"] as Words : undefined, view: r ? tenantView(r) : undefined })) };
  },
};
const tenantView = (r: Ready): View => ({
  badge: r.room, title: r.name + (r.husband ? ` & ${r.husband}` : ""), amount: r.rent, side: r.unpaid ? ["belum bayar", "unpaid"] : ["lunas", "paid"], warn: r.unpaid,
  line: [`Masuk ${formatDate(r.start, "id")}${r.deposit ? `, deposit ${rupiah(r.deposit)}` : ""}`, `Moved in ${formatDate(r.start, "en")}${r.deposit ? `, deposit ${rupiah(r.deposit)}` : ""}`],
});

// ---- who lived there before
const PAST = ["name", "whatsapp", "room", "start", "end", "rent", "gender", "husband", "occupation"] as const;
const past: Kind = {
  id: "past", slug: "lama", pro: false, max: 1000, tab: ["Penghuni lama", "Past tenants"], short: ["Lama", "Past"], one: ["penghuni lama", "past tenant"], many: ["penghuni lama", "past tenants"],
  pick: ["Pilih daftar penghuni lama", "Choose your past tenants"],
  about: ["Nama, WhatsApp, kamar, tanggal masuk, dan tanggal keluar. Harga sewanya boleh kosong.", "Name, WhatsApp, room, move-in date and move-out date. The rent can be left out."],
  limit: ["Hanya riwayat tinggalnya. Pembayaran dan deposit lama tidak dibuat, supaya laporan bulan lalu tidak berubah.", "Only who stayed and when. Old payments and deposits aren't made, so reports of past months don't change."],
  confirm: [["Masuk ke riwayat penghuni. Tidak ada tagihan yang dibuat.", "They go into the tenant history. No bills are made."]],
  done: ["Semuanya ada di riwayat penghuni.", "They are all in the tenant history."], see: { href: "/kamar/riwayat", label: ["Lihat penghuni lama", "See past tenants"] },
  fields: (house) => PAST.filter((f) => !house || (f !== "gender" && f !== "husband")), label: (f) => LABEL[f as keyof typeof LABEL], needed: () => ["name", "whatsapp", "room", "start", "end"],
  layout: (rows, house) => { const l = guessLayout(rows, house), ok = new Set(past.fields(house)); return { ...l, columns: l.columns.map((f) => (f && ok.has(f) ? f : null)) }; },
  values: (rows, l) => toValues(rows, l),
  check(rows, c) {
    const free = c.stays ?? [], here: { room: string; start: string; end: string; line: number }[] = [];
    return { made: { rooms: [], other: [] }, rows: rows.map((r) => {
      const { problems, notes, bad } = reading();
      const name = text(r, "name", 100), rawPhone = text(r, "whatsapp"), husband = c.house ? "" : text(r, "husband", 100), who = toWho(text(r, "gender"));
      if (name.length < 2) bad("name", "Isi nama penghuni.", "Enter the tenant's name.");
      const whatsapp = normalizeWhatsapp(rawPhone.split(/[/,;]/)[0]) ?? bad("whatsapp", rawPhone ? "Nomor tidak valid. Contoh: 0812 3456 7890." : "Isi nomor WhatsApp.", rawPhone ? "Not a valid number. Example: 0812 3456 7890." : "Enter the WhatsApp number.");
      const start = toDate(text(r, "start")) ?? bad("start", ...DATE), rawEnd = text(r, "end"), end = toDate(rawEnd);
      if (!rawEnd || (end && end > c.today)) return { line: r.line, ready: null, problems: [], notes: [], aside: ["masih tinggal, impor lewat Penghuni", "still living there, import under Tenants"] };
      if (!end) bad("end", ...DATE);
      if (start && end && end <= start) bad("end", "Tanggal keluar harus setelah tanggal masuk.", "The move-out date must be after the move-in date.");
      const room = toRoom(text(r, "room"), c.rooms), known = room && c.rooms.some((x) => x.code === room);
      if (!known) bad("room", room ? `Kamar ${room} belum ada di Kozin.` : "Isi kamarnya.", room ? `Room ${room} isn't in Kozin yet.` : "Enter the room.");
      else if (start && end) {
        const crosses = (x: { start: string; end: string | null }) => x.start < end && (x.end === null || x.end > start);
        const twin = here.find((x) => x.room === room && crosses(x));
        if (free.some((x) => x.room === room && crosses(x))) bad("room", `Kamar ${room} ditempati orang lain pada tanggal itu.`, `Someone else lived in room ${room} on those dates.`);
        else if (twin) bad("room", `Kamar ${room} bertabrakan dengan baris ${twin.line}.`, `Room ${room} overlaps with row ${twin.line}.`);
        else here.push({ room, start, end, line: r.line });
      }
      let rent = text(r, "rent") ? toMoney(text(r, "rent")) : c.rent.single;
      if (!text(r, "rent") && rent) notes.push(["Harga sewa dari daftar harga Anda.", "Rent taken from your price list."]);
      if (!rent || rent < 100_000 || rent > RENT_MAX(c.house)) rent = bad("rent", "Isi harga sewa lengkap, misalnya 1.500.000.", "Enter the full rent, for example 1.500.000.");
      if (problems.length) return { line: r.line, ready: null, problems, notes };
      return { line: r.line, problems, notes, ready: { line: r.line, name, whatsapp, room, start, end, rent, husband: husband.length > 1 ? husband : null, gender: who === "couple" || husband.length > 1 || c.house ? null : who, occupation: text(r, "occupation", 80) || null },
        view: { badge: room!, title: name, amount: rent!, line: [span(start!, end!, "id"), span(start!, end!, "en")] } };
    }) };
  },
};

// ---- operating costs
const COSTS: Record<string, { label: Words; heads: string[] }> = {
  date: { label: ["Tanggal bayar", "Payment date"], heads: ["tanggal", "tgl", "tanggal bayar", "tgl bayar", "date", "paid on", "waktu"] },
  amount: { label: ["Jumlah", "Amount"], heads: ["jumlah", "nominal", "biaya", "harga", "total", "pengeluaran", "keluar", "debit", "kredit", "amount", "cost", "price", "rp"] },
  category: { label: ["Jenis biaya", "Kind of cost"], heads: ["jenis", "kategori", "jenis biaya", "jenis pengeluaran", "kelompok", "category", "type"] },
  name: { label: ["Untuk apa", "What for"], heads: ["keterangan", "nama", "uraian", "deskripsi", "keperluan", "nama biaya", "nama tagihan", "untuk", "item", "description", "expense", "rincian"] },
  notes: { label: ["Catatan", "Notes"], heads: ["catatan", "note", "notes"] },
};
// What people call the built-in kinds.
const KINDS_OF_COST: [string, RegExp][] = [
  ["listrik_gedung", /\b(listrik|pln|token|electricity|power)\b/], ["air_pam", /\b(air|pam|pdam|palyja|aetra|water)\b/], ["internet", /\b(internet|wifi|indihome|biznet|first ?media|myrepublic)\b/],
  ["gaji_penjaga", /\b(gaji|upah|penjaga|honor|thr|salary|wages?)\b/], ["komisi", /\b(komisi|commission)\b/],
  ["perawatan", /\b(perawatan|perbaikan|servis|service|renovasi|tukang|cat|bocor|repairs?|maintenance)\b/], ["layanan_online", /\b(kozin|langganan|subscription|hosting|domain)\b/],
];
export const costKey = (date: string, amount: number, name: string) => `${date}|${amount}|${name.trim().toLowerCase()}`;
function categoryFor(said: string, name: string, c: ImportContext): { name: string; fresh: boolean } {
  const all = c.categories ?? [], same = all.find((x) => tidy(x.name) === tidy(said));
  if (said && same) return { name: same.name, fresh: false };
  // The words someone wrote decide; "Air minum galon" isn't the PAM bill.
  const w = tidy(said || name), hit = /\b(minum|galon)\b/.test(w) ? undefined : KINDS_OF_COST.find(([, re]) => re.test(w)), built = hit && all.find((x) => x.builtin === hit[0]);
  if (built) return { name: built.name, fresh: false };
  if (said.length >= 2) return { name: said.slice(0, 40).trim(), fresh: true };
  return { name: all.find((x) => x.builtin === "lainnya")?.name ?? "Lainnya", fresh: false };
}
const costs: Kind = {
  id: "costs", slug: "biaya", pro: true, max: 1000, tab: ["Biaya", "Costs"], short: ["Biaya", "Costs"], one: ["biaya", "cost"], many: ["biaya", "costs"],
  pick: ["Pilih catatan biaya Anda", "Choose your list of costs"],
  about: ["Tanggal, jumlah, dan untuk apa. Jenisnya (listrik, air, gaji) dikenali dari kata-katanya.", "Date, amount and what for. The kind (power, water, wages) is recognised from the words."],
  limit: ["Semua dicatat sudah dibayar pada tanggalnya, dan ikut dihitung di Laporan bulan itu. Foto nota tidak bisa ikut dari file.", "All of them count as paid on their date and show in that month's report. Receipt photos can't come from a file."],
  made: ["Jenis biaya baru", "New kinds of cost"], confirm: [["Laporan bulan-bulan itu ikut berubah.", "The reports of those months change."]],
  done: ["Semuanya sudah dihitung di Laporan.", "They all count in Reports."], see: { href: "/bill", label: ["Buka Biaya operasional", "Open Operating costs"] },
  fields: () => Object.keys(COSTS), label: (f) => COSTS[f].label, needed: () => ["date", "amount", "name"],
  layout(rows) {
    const l = layoutOf(rows, Object.fromEntries(Object.entries(COSTS).map(([k, v]) => [k, v.heads])), Object.keys(COSTS));
    // A list with only a "Jenis" column: that is what the cost was for.
    if (!l.columns.includes("name") && l.columns.includes("category")) l.columns[l.columns.indexOf("category")] = "name";
    return l;
  },
  values: (rows, l) => toValues(rows, l, ["name", "amount", "category"]),
  check(rows, c) {
    const there = new Set(c.costs ?? []), fresh = new Map<string, string>();
    return { rows: rows.map((r) => {
      const { problems, notes, bad } = reading();
      const date = toDate(text(r, "date")) ?? bad("date", ...DATE), amount = toMoney(text(r, "amount").replace(/^\((.*)\)$|^-/, "$1")), name = text(r, "name", 80) || text(r, "category", 80);
      if (date && date > c.today) bad("date", "Tanggal ini belum lewat. Impor hanya untuk biaya yang sudah dibayar.", "This date hasn't come yet. Only costs already paid are imported.");
      if (!amount || amount > 10_000_000_000) bad("amount", "Isi jumlahnya, misalnya 350.000.", "Enter the amount, for example 350.000.");
      if (!name) bad("name", "Isi untuk apa biayanya.", "Enter what the cost was for.");
      if (problems.length) return { line: r.line, ready: null, problems, notes };
      if (there.has(costKey(date!, amount!, name))) return { line: r.line, ready: null, problems: [], notes: [], aside: ["sudah ada di Kozin", "already in Kozin"] };
      let kind = categoryFor(text(r, "category", 60), name, c);
      if (kind.fresh) { const k = kind.name.toLowerCase(); if (!fresh.has(k)) fresh.set(k, kind.name); kind = { name: fresh.get(k)!, fresh: true }; }
      return { line: r.line, problems, notes, ready: { line: r.line, date, amount, name, category: kind.name, notes: text(r, "notes") || null }, view: { badge: formatDate(date!, "id").replace(/ \d{4}$/, ""), title: name, amount: amount!, line: [`${kind.name}, ${date!.slice(0, 4)}`, `${kind.name}, ${date!.slice(0, 4)}`] } };
    }), made: { rooms: [], other: [...fresh.values()] } };
  },
};

// ---- facilities
const ITEMS: Record<string, { label: Words; heads: string[] }> = {
  item: { label: ["Barang", "Item"], heads: ["barang", "nama barang", "nama", "item", "inventaris", "aset", "fasilitas", "asset"] },
  room: { label: ["Kamar atau tempat", "Room or place"], heads: ["kamar", "no kamar", "nomor kamar", "lokasi", "tempat", "ruang", "ruangan", "posisi", "rumah", "unit", "room", "location", "place"] },
  quantity: { label: ["Jumlah", "Quantity"], heads: ["jumlah", "qty", "banyaknya", "banyak", "unit barang", "quantity"] },
  condition: { label: ["Kondisi", "Condition"], heads: ["kondisi", "keadaan", "status", "condition"] },
  bought: { label: ["Tanggal beli", "Bought on"], heads: ["tanggal beli", "tgl beli", "tanggal pembelian", "dibeli", "beli", "purchase date", "bought"] },
  price: { label: ["Harga beli", "Price paid"], heads: ["harga", "harga beli", "nilai", "price", "cost"] },
  notes: { label: ["Catatan", "Notes"], heads: ["catatan", "keterangan", "merek", "merk", "tipe", "notes", "brand"] },
};
const CONDITION: [string, RegExp, Words][] = [
  ["hilang", /\b(hilang|missing|lost)\b/, ["hilang", "missing"]], ["perlu_penggantian", /\b(ganti|diganti|penggantian|replace|rusak berat|mati)\b/, ["perlu diganti", "to replace"]],
  ["perlu_perbaikan", /\b(rusak|perbaikan|perbaiki|servis|repair|broken|bocor|kurang|jelek)\b/, ["perlu diperbaiki", "to repair"]], ["tersedia", /\b(baik|bagus|ok|oke|normal|baru|layak|good|new|tersedia|ada)\b/, ["baik", "good"]],
];
export const itemKey = (item: string, where: string) => `${item.trim().toLowerCase()}|${where.trim().toLowerCase()}`;
const items: Kind = {
  id: "items", slug: "barang", pro: true, max: 1000, tab: ["Fasilitas", "Facilities"], short: ["Barang", "Items"], one: ["barang", "item"], many: ["barang", "items"],
  pick: ["Pilih daftar barang Anda", "Choose your list of items"],
  about: ["Nama barang dan kamarnya. Jumlah, kondisi, tanggal beli, dan harga boleh ikut. Barang di dapur atau teras juga bisa.", "The item and its room. Quantity, condition, purchase date and price can come along. Items in the kitchen or terrace work too."],
  limit: ["Harga beli hanya jadi catatan di barangnya, tidak masuk ke Biaya operasional. Foto barang ditambah nanti.", "The price is only a note on the item and doesn't go into Operating costs. Add photos of items later."],
  made: ["Jenis barang baru", "New kinds of item"], confirm: [],
  done: ["Barangnya ada di kamar dan tempat masing-masing.", "The items are in their rooms and places."], see: { href: "/fasilitas", label: ["Buka Fasilitas", "Open Facilities"] },
  fields: () => Object.keys(ITEMS), label: (f) => ITEMS[f].label, needed: () => ["item", "room"],
  layout: (rows) => layoutOf(rows, Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, v.heads])), Object.keys(ITEMS)),
  values: (rows, l) => toValues(rows, l, ["item"]),
  check(rows, c) {
    const there = new Set(c.items ?? []), fresh = new Map<string, string>();
    return { rows: rows.map((r) => {
      const { problems, notes, bad } = reading();
      const raw = text(r, "item", 60), where = text(r, "room", 80), common = c.common?.find((x) => tidy(x.name) === tidy(raw) || tidy(x.en) === tidy(raw));
      const item = c.types?.find((x) => tidy(x) === tidy(raw)) ?? c.types?.find((x) => x === common?.name) ?? common?.name ?? raw;
      if (raw.length < 2) bad("item", "Isi nama barangnya.", "Enter the item.");
      const code = toRoom(where, c.rooms), room = code && c.rooms.some((x) => x.code === code) ? code : null;
      if (!where) bad("room", "Isi kamar atau tempatnya, misalnya dapur.", "Enter the room or place, for example kitchen.");
      // "Kamar 9-9" that doesn't exist is a mistake; "Dapur" or "Lantai 2" is a place.
      else if (!room && (/^(kamar|kmr|room|rumah|unit)\b/i.test(where) || (/\d/.test(where) && isRoomCode(where)))) bad("room", `Kamar ${code ?? where} belum ada di Kozin.`, `Room ${code ?? where} isn't in Kozin yet.`);
      const quantity = text(r, "quantity") ? Number(text(r, "quantity").match(/\d+/)?.[0] ?? NaN) : 1;
      if (!(quantity >= 1 && quantity <= 50)) bad("quantity", "Jumlah 1 sampai 50.", "Quantity: 1 to 50.");
      const said = text(r, "condition"), state = CONDITION.find(([, re]) => re.test(tidy(said))) ?? CONDITION[3];
      if (said && !CONDITION.some(([, re]) => re.test(tidy(said)))) notes.push([`Kondisi "${said}" dicatat baik.`, `Condition "${said}" is recorded as good.`]);
      const bought = text(r, "bought") ? toDate(text(r, "bought")) : null, price = text(r, "price") ? toMoney(text(r, "price")) : null;
      if (text(r, "bought") && (!bought || bought > c.today)) bad("bought", ...DATE);
      if (text(r, "price") && price === null) bad("price", "Harga tidak terbaca.", "Can't read the price.");
      if (problems.length) return { line: r.line, ready: null, problems, notes };
      if (there.has(itemKey(item, room ?? where))) return { line: r.line, ready: null, problems: [], notes: [], aside: ["sudah ada di Kozin", "already in Kozin"] };
      if (!c.types?.includes(item) && !fresh.has(item.toLowerCase())) fresh.set(item.toLowerCase(), item);
      const name = fresh.get(item.toLowerCase()) ?? item;
      return { line: r.line, problems, notes, ready: { line: r.line, item: name, item_en: common?.en ?? null, room, place: room ? null : where, quantity, condition: state[0], bought, price, notes: text(r, "notes") || null },
        view: { badge: room ?? "", title: name + (quantity > 1 ? ` (${quantity})` : ""), amount: price || undefined, warn: state[0] !== "tersedia", side: state[2], line: [room ? `Kamar ${room}` : where, room ? `Room ${room}` : where] } };
    }), made: { rooms: [], other: [...fresh.values()] } };
  },
};

export const KINDS: Record<KindId, Kind> = { tenants, past, costs, items };
export const kindOf = (slug: unknown): Kind => Object.values(KINDS).find((k) => k.slug === slug) ?? tenants;
