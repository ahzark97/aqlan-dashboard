import type { T } from "@/lib/i18n-shared";

// The emails an owner can switch off: key, name, when or what. The settings
// form and the demo on the landing page both show this list.
export const emailKinds = (t: T, recap = true): [string, string, string][] => [
  ["daily", t("Email pagi", "Morning email"), t("Sewa dan biaya yang telat", "Late rent and costs")],
  ...(recap ? ([
    ["recap", t("Rekap malam", "Evening recap"), t("Pembayaran, kerusakan, dan siapa yang masuk atau keluar besok", "Payments, repairs, and who moves in or out tomorrow")],
    ["reports", t("Penghuni melapor kerusakan", "A tenant reports a problem"), t("Langsung, saat laporan QR masuk", "At once, when a QR report comes in")],
  ] as [string, string, string][]) : []),
  ["tomorrow", t("Biaya jatuh tempo besok", "Costs due tomorrow"), t("Di email pagi", "In the morning email")],
  ["repairs", t("Barang yang rusak", "Things to repair"), t("Di email pagi", "In the morning email")],
  ["staff", t("Staf baru bergabung", "A staff member joined"), t("Ke email akun Anda", "To your account's email")],
  ["ending", t("Paket hampir habis", "Plan about to end"), t("Ke email akun Anda", "To your account's email")],
];
