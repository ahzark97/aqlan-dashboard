// How often a standing bill repeats: every 1–12 months.
export function everyLabel(n: number, t: (id: string, en: string) => string) {
  return n === 1 ? t("Tiap bulan", "Every month") : n === 12 ? t("Tiap tahun", "Every year") : t(`Tiap ${n} bulan`, `Every ${n} months`);
}
