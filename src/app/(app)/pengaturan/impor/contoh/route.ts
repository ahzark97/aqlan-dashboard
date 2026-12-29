import { NextResponse, type NextRequest } from "next/server";
import writeXlsxFile, { type CellObject } from "write-excel-file/node";
import { getCurrentUser } from "@/lib/auth";
import { isHouse } from "@/lib/house";
import { kindOf } from "@/lib/import/kinds";
import type { FieldKey } from "@/lib/import/tenants";
import { todayJakarta } from "@/lib/invoices";

// The empty list to fill in, with two made-up tenants to show how.
const SAMPLE: Record<FieldKey, [string, string]> = {
  name: ["Contoh: Rina Sari", "Contoh: Budi Santoso"], whatsapp: ["0812 0000 0001", "0812 0000 0002"], room: ["1-1", "1-2"], start: ["", ""], rent: ["1500000", "1600000"], deposit: ["500000", ""],
  unpaid: ["Lunas", "Belum"], gender: ["Putri", "Pasutri"], husband: ["", "Budi Santoso"], end: ["", ""], months: ["12", "1"], household: ["4", "2"], occupation: ["Karyawan", ""], contact: ["Ibu Sari", ""], contact_phone: ["0812 0000 0003", ""],
};
// The other lists: two made-up rows each. "@n" is a date n days ago.
const MORE: Record<string, Record<string, [string, string]>> = {
  past: { name: ["Contoh: Sinta Dewi", "Contoh: Agus Salim"], whatsapp: ["0812 0000 0004", "0812 0000 0005"], room: ["1-1", "1-2"], start: ["@700", "@600"], end: ["@400", "@300"], rent: ["1400000", "1500000"], gender: ["Putri", "Putra"], husband: ["", ""], occupation: ["Mahasiswa", ""] },
  costs: { date: ["@40", "@35"], amount: ["750000", "350000"], category: ["Listrik gedung", "Internet"], name: ["Contoh: token listrik", "Contoh: WiFi"], notes: ["", ""] },
  items: { item: ["Kasur", "Dispenser"], room: ["1-1", "Dapur"], quantity: ["1", "2"], condition: ["Baik", "Perlu perbaikan"], bought: ["@500", ""], price: ["900000", ""], notes: ["Contoh", "Contoh"] },
};
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  const kind = kindOf(request.nextUrl.searchParams.get("jenis")), house = await isHouse(), fields = kind.fields(house) as FieldKey[], year = Number(todayJakarta().slice(0, 4)) - 1;
  const cell = (f: FieldKey, n: 0 | 1): CellObject | null => {
    const other = MORE[kind.id]?.[f]?.[n];
    if (other?.startsWith("@")) return { type: Date, value: new Date(Date.parse(todayJakarta()) - Number(other.slice(1)) * 864e5), format: "dd/mm/yyyy", align: "left" };
    if (other !== undefined) return other === "" ? null : /^\d{3,}$/.test(other) ? { type: Number, value: Number(other), format: "#,##0" } : { type: String, value: house && f === "room" && /^1-/.test(other) ? `A${n + 1}` : other };
    if (f === "start") return { type: Date, value: new Date(Date.UTC(year, n ? 7 : 2, n ? 5 : 17)), format: "dd/mm/yyyy", align: "left" };
    const v = house && f === "room" ? ["A1", "A2"][n] : f === "name" && n && !house ? "Contoh: Dewi Lestari" : SAMPLE[f][n];
    return v === "" ? null : f === "rent" || f === "deposit" ? { type: Number, value: Number(v), format: "#,##0" } : { type: String, value: v };
  };
  const data = [fields.map((f): CellObject => ({ type: String, value: house ? kind.label(f)[0].replace("Kamar", "Rumah") : kind.label(f)[0], fontWeight: "bold", textColor: "#ffffff", backgroundColor: "#0e6b62" })), ...([0, 1] as const).map((n) => fields.map((f) => cell(f, n)))];
  const file = await writeXlsxFile([{ sheet: kind.tab[0], data, columns: fields.map((f) => ({ width: f === "name" || (f as string) === "item" ? 28 : 19 })) }], { fontFamily: "Calibri", fontSize: 11 }).toBuffer();
  return new NextResponse(new Uint8Array(file), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="contoh-impor-kozin.xlsx"'.replace("impor", `impor-${kind.slug}`), "Cache-Control": "private, no-store" } });
}
