import type { T } from "@/lib/i18n-shared";

// Small made-up pictures of two everyday jobs, drawn from the Figma file
// "Kozin – landing illustrations". Sample people and amounts only. Used under
// the landing page's steps; any page can reuse them (e.g. an empty state).

// The stone card the pictures sit in; pass `bare` when the caller frames it.
export const FRAME = "rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200";

// An empty room becomes occupied, with the new tenant's card under it.
export function TenantSample({ t, className = "mt-4", bare = false }: { t: T; className?: string; bare?: boolean }) {
  return (
    <div aria-hidden="true" className={"space-y-2.5 " + (bare ? "" : FRAME + " ") + className}>
      <div className="flex items-center gap-2">
        <span className="flex h-14 w-16 flex-col items-center justify-center rounded-lg border-[1.5px] border-dashed border-stone-400 bg-white text-stone-500">
          <span className="font-display text-sm font-bold">1-2</span>
          <span className="text-[10px] font-medium">{t("kosong", "empty")}</span>
        </span>
        <span className="font-bold text-gold-500">→</span>
        <span className="flex h-14 w-16 flex-col items-center justify-center rounded-lg bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">
          <span className="font-display text-sm font-bold">1-2</span>
          <span className="text-[10px] font-medium">{t("terisi", "occupied")}</span>
        </span>
      </div>
      <div className="space-y-1.5 rounded-xl bg-white p-2.5 ring-1 ring-stone-200">
        <p className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <span className="h-5 w-5 rounded-full bg-gold-500" />
          Rina
        </p>
        <p className="flex flex-wrap gap-1">
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">KTP ✓</span>
          <span className="rounded-full bg-gold-50 px-2 py-0.5 text-[11px] font-bold text-gold-700">{t("Masuk 17 Des", "Moved in 17 Dec")}</span>
        </p>
        <p className="flex items-center gap-1.5 text-xs text-stone-500">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--color-chart-1)" }} />
          {t("Deposit diterima · disimpan terpisah", "Deposit received · kept apart")}
        </p>
      </div>
    </div>
  );
}

// A rent bill on the tenant's own day, marked paid, after a WhatsApp reminder.
export function BillSample({ t, className = "mt-4", bare = false }: { t: T; className?: string; bare?: boolean }) {
  return (
    <div aria-hidden="true" className={"space-y-2.5 " + (bare ? "" : FRAME + " ") + className}>
      <div className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 ring-1 ring-stone-200">
        <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-brand text-cream">
          <span className="text-[9px] font-bold leading-none">{t("tgl", "day")}</span>
          <span className="font-display text-sm font-extrabold leading-none">17</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-stone-900">{t("Sewa Januari · 1-2", "January rent · 1-2")}</span>
          <span className="block text-xs text-stone-500">Rp1.800.000</span>
        </span>
        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--color-chart-1)" }}>
          {t("Lunas ✓", "Paid ✓")}
        </span>
      </div>
      <p className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm bg-cat-online px-2.5 py-1.5 text-xs text-cat-online-ink">
        {t("Halo Rina, sewa kamar 1-2 jatuh tempo 17 Jan. Terima kasih 🙏", "Hi Rina, rent for room 1-2 is due on 17 Jan. Thank you 🙏")}
      </p>
    </div>
  );
}
