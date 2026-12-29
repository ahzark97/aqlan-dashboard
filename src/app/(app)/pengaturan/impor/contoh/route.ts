import { NextResponse } from "next/server";
import writeXlsxFile, { type CellObject } from "write-excel-file/node";
import { getCurrentUser } from "@/lib/auth";
import { isHouse } from "@/lib/house";
import { LABEL, fieldsFor, type FieldKey } from "@/lib/import/tenants";
import { todayJakarta } from "@/lib/invoices";

// The empty list to fill in, with two made-up tenants to show how.
const SAMPLE: Record<FieldKey, [string, string]> = {
  name: ["Contoh: Rina Sari", "Contoh: Budi Santoso"], whatsapp: ["0812 0000 0001", "0812 0000 0002"], room: ["1-1", "1-2"], start: ["", ""], rent: ["1500000", "1600000"], deposit: ["500000", ""],
  unpaid: ["Lunas", "Belum"], gender: ["Putri", "Pasutri"], husband: ["", "Budi Santoso"], end: ["", ""], months: ["12", "1"], household: ["4", "2"], occupation: ["Karyawan", ""], contact: ["Ibu Sari", ""], contact_phone: ["0812 0000 0003", ""],
};
export async function GET() {
  const user = await getCurrentUser();
  if (user.profile?.role !== "owner") return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  const house = await isHouse(), fields = fieldsFor(house), year = Number(todayJakarta().slice(0, 4)) - 1;
  const cell = (f: FieldKey, n: 0 | 1): CellObject | null => {
    if (f === "start") return { type: Date, value: new Date(Date.UTC(year, n ? 7 : 2, n ? 5 : 17)), format: "dd/mm/yyyy", align: "left" };
    const v = house && f === "room" ? ["A1", "A2"][n] : f === "name" && n && !house ? "Contoh: Dewi Lestari" : SAMPLE[f][n];
    return v === "" ? null : f === "rent" || f === "deposit" ? { type: Number, value: Number(v), format: "#,##0" } : { type: String, value: v };
  };
  const data = [fields.map((f): CellObject => ({ type: String, value: house ? LABEL[f][0].replace("Kamar", "Rumah") : LABEL[f][0], fontWeight: "bold", textColor: "#ffffff", backgroundColor: "#0e6b62" })), ...([0, 1] as const).map((n) => fields.map((f) => cell(f, n)))];
  const file = await writeXlsxFile([{ sheet: "Penghuni", data, columns: fields.map((f) => ({ width: f === "name" ? 28 : 19 })) }], { fontFamily: "Calibri", fontSize: 11 }).toBuffer();
  return new NextResponse(new Uint8Array(file), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="contoh-impor-kozin.xlsx"', "Cache-Control": "private, no-store" } });
}
