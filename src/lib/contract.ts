// The digital contract (migration 0066, docs/CONTRACT-SPEC.md). The text is
// the owner's; these are only what a new kos starts with. In Indonesian, like
// everything a tenant receives.

type Fill = { id: string; en: string; sample: string };
export const FILLS = {
  penghuni: { id: "nama lengkap penghuni (pasutri: istri dan suami)", en: "tenant's full name (couples: both)", sample: "Rina Sari" },
  pemilik: { id: "nama Anda", en: "your name", sample: "Ratna Dewi" },
  kos: { id: "nama kos", en: "kos name", sample: "Kos Melati" },
  alamat: { id: "alamat kos", en: "kos address", sample: "Jl. Contoh No. 1, Jakarta" },
  kamar: { id: "kode kamar", en: "room code", sample: "2-3" },
  mulai: { id: "tanggal masuk", en: "move-in date", sample: "5 Jan 2027" },
  sewa: { id: "sewa per bulan", en: "rent per month", sample: "Rp1.500.000" },
  tanggal: { id: "tanggal jatuh tempo tiap bulan", en: "due day each month", sample: "5" },
  deposit: { id: "jumlah deposit", en: "deposit", sample: "Rp500.000" },
} satisfies Record<string, Fill>;
export type FillName = keyof typeof FILLS;
export const FILL_NAMES = Object.keys(FILLS) as FillName[];
export const BODY_MAX = 15_000;
export const RULES_MAX = 8_000;

export const DEFAULT_BODY = `PERJANJIAN SEWA KAMAR KOS

1. Para pihak
{pemilik} (Pemilik) menyewakan kamar {kamar} di {kos}, {alamat}, kepada {penghuni} (Penghuni).

2. Masa sewa
Sewa mulai {mulai}, berjalan per bulan, dan berlanjut sampai salah satu pihak mengakhirinya.

3. Sewa
Sewa {sewa} per bulan, dibayar paling lambat tanggal {tanggal} setiap bulan.

4. Deposit
Deposit {deposit}. Deposit dikembalikan setelah Penghuni keluar, dikurangi sewa yang belum dibayar dan biaya memperbaiki kerusakan di luar pemakaian wajar.

5. Keluar
Penghuni memberi tahu Pemilik paling lambat 30 hari sebelum keluar, mengembalikan semua kunci, dan mengosongkan kamar.

6. Kamar dan barang
Penghuni menjaga kamar dan barang di dalamnya, dan segera memberi tahu Pemilik kalau ada yang rusak. Kamar tidak boleh disewakan lagi ke orang lain.

7. Peraturan kos
Penghuni sudah membaca dan setuju mengikuti peraturan kos yang terlampir.

8. Kalau ada masalah
Kedua pihak menyelesaikannya dengan musyawarah lebih dulu.`;

export const DEFAULT_RULES = `1. Jaga ketenangan setelah jam 22.00.
2. Tamu menginap diberitahukan dulu ke pemilik atau penjaga.
3. Jaga kebersihan kamar dan area bersama. Buang sampah di tempatnya.
4. Dilarang membawa atau memakai narkoba dan barang terlarang lainnya.
5. Matikan listrik, air, dan kompor setelah dipakai.
6. Kunci pintu dan gerbang setiap kali keluar masuk.`;

export const bodyText = (saved: string | null | undefined) => saved?.trim() || DEFAULT_BODY;
// '' is a choice: no house rules. Only null means nothing was written yet.
export const rulesText = (saved: string | null | undefined) => saved ?? DEFAULT_RULES;

export const fillContract = (text: string, vars: Record<FillName, string>) =>
  text.replace(/\{([a-z_]+)\}/g, (all, name: string) => vars[name as FillName] ?? all);
export const SAMPLE = Object.fromEntries(FILL_NAMES.map((n) => [n, FILLS[n].sample])) as Record<FillName, string>;
export const unknownContractFills = (text: string) =>
  [...new Set([...text.matchAll(/\{([^{}\n]*)\}/g)].map((m) => m[1]).filter((n) => !(n in FILLS)))];

// What contract_open() gives, and what the PDF needs.
export type Contract = {
  kos: string;
  room: string;
  tenant: string;
  body: string;
  rules: string;
  fingerprint: string;
  owner: string;
  owner_signature: string;
  sent_at: string;
  signed_name: string | null;
  tenant_signature: string | null;
  signed_at: string | null;
  stamped_at?: string | null; // there is a version with e-meterai (0067)
  needs_stamp?: boolean; // sent while the owner requires e-meterai (0067)
};

// "27 Des 2026, 14.05 WIB"
export const signedWhen = (iso: string, lang: "id" | "en" = "id") =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date(iso)) + " WIB";

// Lines that are headings: all capitals, or "3. Sewa" with its text below.
export function contractParts(text: string): { head: "title" | "point" | null; text: string }[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  return lines.map((raw, i) => {
    const line = raw.trim();
    const next = lines[i + 1]?.trim();
    const title = line.length > 3 && line === line.toUpperCase() && /[A-Z]{3}/.test(line) && !/^\d/.test(line);
    const point = /^\d+\.\s\S/.test(line) && line.length < 60 && !/[.;:]$/.test(line) && Boolean(next) && !/^\d+\.\s/.test(next!);
    return { head: title ? "title" : point ? "point" : null, text: line };
  });
}

// The owner's rule for e-meterai on contracts (property_settings.contract_stamp).
export const STAMP_RULES = ["off", "optional", "required"] as const;
export type StampRule = (typeof STAMP_RULES)[number];
export const stampRule = (v: unknown): StampRule | null => STAMP_RULES.find((x) => x === v) ?? null;
