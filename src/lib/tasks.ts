import type { T } from "@/lib/i18n-shared";

// Tasks and tenant reports (migration 0070, docs/TASKS-SPEC.md).
export type TaskStatus = "open" | "doing" | "done";
export const REPORT_KINDS = ["air", "listrik", "ac", "internet", "lainnya"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export const REPEATS = ["week", "month", "quarter", "half", "year"] as const;
export type Repeat = (typeof REPEATS)[number];

export const kindText = (k: ReportKind, t: T) => ({ air: t("Air", "Water"), listrik: t("Listrik", "Power"), ac: "AC", internet: "Internet", lainnya: t("Lainnya", "Other") })[k];
export const repeatText = (r: Repeat, t: T) =>
  ({ week: t("tiap minggu", "every week"), month: t("tiap bulan", "every month"), quarter: t("tiap 3 bulan", "every 3 months"), half: t("tiap 6 bulan", "every 6 months"), year: t("tiap tahun", "every year") })[r];
export const statusText = (s: TaskStatus, t: T) => ({ open: t("Diterima", "Received"), doing: t("Dikerjakan", "In progress"), done: t("Selesai", "Done") })[s];

export type TaskRow = {
  id: string;
  source: "own" | "report";
  kind: ReportKind | null;
  title: string;
  note: string | null;
  room: string | null;
  due: string | null;
  repeat: Repeat | null;
  status: TaskStatus;
  createdAt: string;
  doneAt: string | null;
  doneBy: string | null;
  doneNote: string | null;
  forId: string | null; // one person's task; null = for everyone (0094)
  photo: boolean;
  donePhoto: boolean;
};
