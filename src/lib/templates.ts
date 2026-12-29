import type { SupabaseClient } from "@supabase/supabase-js";
import { houseWords } from "@/lib/i18n-shared";

// WhatsApp wording the owner can change (migration 0052). A message without a
// saved row uses the built-in wording below. Fill-ins look like {nama}.
export type TemplateKey = "pengingat" | "tamu" | "layanan" | "peringatan" | "kwitansi" | "teknisi" | "vendor" | "kontrak";
export type Templates = Partial<Record<TemplateKey, string>> & { house?: boolean };
export const TEMPLATE_KEYS: TemplateKey[] = ["pengingat", "tamu", "layanan", "peringatan", "kwitansi", "teknisi", "vendor", "kontrak"];
export const TEMPLATE_MAX = 600;

type Fill = { id: string; en: string; sample: string };
const F = {
  nama: { id: "nama depan penghuni", en: "tenant's first name", sample: "Rina" },
  kamar: { id: "kode kamar", en: "room code", sample: "2-3" },
  kos: { id: "nama kos", en: "kos name", sample: "Kos Melati" },
  jumlah: { id: "jumlah tagihan", en: "amount", sample: "Rp1.500.000" },
  orang: { id: "jumlah orang", en: "number of people", sample: "2" },
  jatuh_tempo: { id: "tanggal jatuh tempo", en: "due date", sample: "5 Jan 2027" },
  tagihan: { id: "nama tagihan", en: "what the bill is for", sample: "sewa kamar 2-3 periode 5 Jan 2027 – 4 Feb 2027" },
  bayar: { id: "kalimat cara bayar (rekening, e-wallet, QRIS)", en: "how to pay (account, e-wallet, QRIS)", sample: "Mohon transfer ke BCA 1234567890 a.n. Rina Sari dan kirim bukti transfernya ya." },
  malam: { id: "jumlah malam", en: "number of nights", sample: "2" },
  mulai: { id: "tanggal mulai menginap", en: "first night", sample: "24 Des 2026" },
  per_malam: { id: "biaya per malam", en: "price per night", sample: "Rp50.000" },
  layanan: { id: "nama layanan", en: "service name", sample: "Laundry kiloan, 4 kg" },
  tanggal: { id: "tanggal layanan", en: "service date", sample: "23 Des 2026" },
  telat: { id: "hari telat", en: "days late", sample: "9" },
  penghuni: { id: "nama lengkap penghuni", en: "tenant's full name", sample: "Rina Sari" },
  status: { id: "status (lunas / sisa)", en: "status (paid / left to pay)", sample: "LUNAS · Jatuh tempo berikutnya: 5 Feb 2027" },
  tempat: { id: "kamar atau area AC", en: "rooms or areas with the AC", sample: "kamar 2-3, area bersama" },
  vendor: { id: "nama tukang / vendor", en: "vendor name", sample: "Pak Budi" },
  pekerjaan: { id: "nama pekerjaan", en: "the job", sample: "kuras toren" },
  tautan: { id: "tautan kontrak", en: "link to the contract", sample: "https://kozin.id/kontrak?kode=…" },
  batas: { id: "tautan berlaku sampai", en: "the link works until", sample: "19 Jan 2027" },
} satisfies Record<string, Fill>;
export type FillName = keyof typeof F;

export const TEMPLATES: Record<TemplateKey, { title: [string, string]; hint: [string, string]; fills: FillName[]; body: string }> = {
  pengingat: {
    title: ["Pengingat tagihan", "Bill reminder"],
    hint: ["Tombol WhatsApp di tiap tagihan: sewa, deposit, denda, biaya bulanan.", "The WhatsApp button on every bill: rent, deposit, late fee, monthly fee."],
    fills: ["nama", "tagihan", "kamar", "kos", "jumlah", "jatuh_tempo", "bayar"],
    body: "Halo Kak {nama}, ini pengingat {tagihan} di {kos} sebesar {jumlah}, jatuh tempo {jatuh_tempo}. {bayar} Terima kasih 🙏",
  },
  tamu: {
    title: ["Tagihan tamu menginap", "Overnight guest bill"],
    hint: ["Muncul setelah mencatat tamu menginap.", "Shown after you record an overnight guest."],
    fills: ["nama", "orang", "malam", "mulai", "kamar", "kos", "jumlah", "per_malam", "bayar"],
    body: "Halo Kak {nama}, untuk tamu menginap {orang} orang, {malam} malam mulai {mulai} di kamar {kamar}, biayanya {jumlah} ({per_malam} per malam). Mohon dibayar sebelum tamu menginap ya. {bayar} Terima kasih 🙏",
  },
  layanan: {
    title: ["Tagihan layanan", "Service bill"],
    hint: ["Muncul setelah mencatat layanan (galon, laundry, air meteran…).", "Shown after you record a service (water gallon, laundry, metered water…)."],
    fills: ["nama", "kamar", "kos", "layanan", "tanggal", "jumlah", "bayar"],
    body: "Halo Kak {nama}, tagihan layanan kamar {kamar}: {layanan} ({tanggal}), totalnya {jumlah}. {bayar} Terima kasih 🙏",
  },
  peringatan: {
    title: ["Peringatan keluar paksa", "Forced move-out warning"],
    hint: ["Di Dashboard, untuk sewa yang sudah lama telat.", "On the Dashboard, for rent that is long overdue."],
    fills: ["nama", "tagihan", "kamar", "kos", "jumlah", "telat"],
    body: "Halo Kak {nama}, {tagihan} kamar {kamar} sebesar {jumlah} sudah telat {telat} hari. Mohon dilunasi paling lambat besok. Jika belum, kamar akan dikosongkan dan deposit dipakai untuk menutup tagihan, sesuai aturan kos. Terima kasih.",
  },
  kwitansi: {
    title: ["Bukti pembayaran", "Payment receipt"],
    hint: ["Muncul setelah mencatat pembayaran, untuk penghuni atau grup keluarga.", "Shown after you record a payment, for the tenant or the family group."],
    fills: ["penghuni", "nama", "kamar", "kos", "tagihan", "jumlah", "tanggal", "status"],
    body: "✅ Pembayaran diterima\nKamar {kamar} · {penghuni}\n{tagihan}\n{jumlah}, tgl {tanggal}\nStatus: {status}",
  },
  teknisi: {
    title: ["Panggil teknisi AC", "Call the AC technician"],
    hint: ["Tombol WhatsApp ke teknisi saat AC waktunya diservis (Fasilitas).", "The WhatsApp button to the technician when an AC is due for service (Facilities)."],
    fills: ["kos", "tempat"],
    body: "Halo, saya dari {kos}. AC di {tempat} sudah waktunya diservis. Kapan bisa datang? Terima kasih 🙏",
  },
  vendor: {
    title: ["Jadwalkan perawatan", "Book building upkeep"],
    hint: ["Tombol WhatsApp ke vendor perawatan gedung (kuras toren, pest control…).", "The WhatsApp button to an upkeep vendor (tank cleaning, pest control…)."],
    fills: ["vendor", "pekerjaan", "kos"],
    body: "Halo {vendor}, kami dari {kos} mau jadwalkan {pekerjaan}. Kapan bisa? Terima kasih 🙏",
  },
  kontrak: {
    title: ["Kirim kontrak", "Send a contract"],
    hint: ["Tombol Kirim kontrak di halaman kamar (paket Pro).", "The Send contract button on the room page (Pro)."],
    fills: ["nama", "kamar", "kos", "tautan", "batas"],
    body: "Halo Kak {nama}, ini kontrak sewa kamar {kamar} di {kos}. Mohon dibaca, lalu ditandatangani lewat tautan ini sebelum {batas}:\n{tautan}\nTerima kasih 🙏",
  },
};

export function fillInfo(name: FillName): Fill {
  return F[name];
}

// A kontrakan's built-in wording says "rumah".
export const builtIn = (key: TemplateKey, house = false): string => (house ? houseWords(TEMPLATES[key].body) : TEMPLATES[key].body);

export function bodyOf(key: TemplateKey, saved?: Templates): string {
  return saved?.[key]?.trim() || builtIn(key, saved?.house);
}

// Puts the values in; an empty fill-in leaves no double spaces behind.
export function fillTemplate(body: string, vars: Partial<Record<FillName, string>>): string {
  return body
    .replace(/\{([a-z_]+)\}/g, (_, name: string) => vars[name as FillName] ?? "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ([.,!?])/g, "$1")
    .trim();
}

export function samples(key: TemplateKey, house = false): Partial<Record<FillName, string>> {
  return Object.fromEntries(TEMPLATES[key].fills.map((n) => [n, house ? houseWords(F[n].sample) : F[n].sample]));
}

// Fill-ins this message doesn't know, e.g. a typo like {nma}.
export function unknownFills(key: TemplateKey, body: string): string[] {
  const allowed = new Set<string>(TEMPLATES[key].fills);
  return [...new Set([...body.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).filter((n) => !allowed.has(n)))];
}

// kos: where the kos's own details are read (sources() in lib/auth.ts).
export async function loadTemplates(supabase: SupabaseClient, source = "property_settings"): Promise<Templates> {
  const [{ data }, { data: kos }] = await Promise.all([
    supabase.from("message_templates").select("key, body"),
    supabase.from(source).select("business_category").maybeSingle(),
  ]);
  const own = Object.fromEntries((data ?? []).map((r) => [r.key, r.body])) as Templates;
  // A kontrakan's built-in wording says "rumah"; the owner's own stays as is.
  return kos?.business_category === "kontrakan" ? { ...Object.fromEntries(TEMPLATE_KEYS.map((k) => [k, builtIn(k, true)])), ...own, house: true } : own;
}
