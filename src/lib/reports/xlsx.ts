import "server-only";
import writeXlsxFile, { type CellObject, type Row } from "write-excel-file/node";
import { formatDate } from "@/lib/format";
import type { Cell, Col, Report } from "./build";

// A report as a real Excel file: one sheet per table, amounts as numbers and
// dates as dates, so they can be added up and sorted. Also opens in Google
// Sheets. Text is written as text, never as a formula.
const TEAL = "#0e6b62", MINT = "#e8f4f1";
const MONEY = "#,##0;[Red]-#,##0";

function value(c: Cell, col: Col): CellObject | null {
  if (c === null || c === "") return null;
  if (typeof c === "number") return { type: Number, value: c, format: col.kind === "count" ? "0" : MONEY, align: "right" };
  if (col.kind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(c)) return { type: Date, value: new Date(`${c}T00:00:00Z`), format: "dd/mm/yyyy", align: "left" };
  return { type: String, value: c, wrap: col.width >= 24, alignVertical: "top" };
}

// Excel refuses these characters in a sheet name, and more than 31 of them.
const sheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);

export async function reportXlsx(r: Report): Promise<Buffer> {
  const sheets = r.sections.map((sec, n) => {
    const top: Row[] = [
      [{ type: String, value: `${r.title}: ${sec.title}`, fontWeight: "bold", fontSize: 14 }],
      [{ type: String, value: [r.kos, r.period, `dibuat ${formatDate(r.made)}`].filter(Boolean).join(", "), textColor: "#5d6b69" }],
    ];
    // The headline figures, on the first sheet only.
    if (n === 0) for (const [label, amount] of r.figures) top.push([{ type: String, value: label }, { type: Number, value: amount, format: MONEY, fontWeight: "bold", align: "right" }]);
    top.push([]);
    const heads: Row = sec.cols.map((c) => ({ type: String, value: c.head, fontWeight: "bold", textColor: "#ffffff", backgroundColor: TEAL, wrap: true, alignVertical: "center", align: c.kind === "money" || c.kind === "count" ? "right" : "left" }));
    const rows: Row[] = sec.rows.length ? sec.rows.map((row) => row.map((c, i) => value(c, sec.cols[i]))) : [[{ type: String, value: sec.empty }]];
    const total: Row[] = sec.total && sec.rows.length ? [sec.total.map((c, i) => ({ ...(value(c, sec.cols[i]) ?? {}), fontWeight: "bold", backgroundColor: MINT }) as CellObject)] : [];
    const note: Row[] = n === 0 && r.note ? [[], [{ type: String, value: r.note, textColor: "#5d6b69" }]] : [];
    return {
      sheet: sheetName(sec.name),
      data: [...top, heads, ...rows, ...total, ...note],
      columns: sec.cols.map((c) => ({ width: c.width + 2 })),
      ...(r.wide ? { orientation: "landscape" as const } : {}),
    };
  });
  return writeXlsxFile(sheets, { fontFamily: "Calibri", fontSize: 11 }).toBuffer();
}
