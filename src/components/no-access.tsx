import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/page-header";
import { BlurredAmount } from "@/components/money-blur";

// Money pages for staff: the page is there, its figures are blurred
// stand-ins (never the real data, which staff can't read anyway).
export async function NoAccessPage({ title }: { title: [string, string] }) {
  const { t } = await getT();
  const rows = ["2-1", "3-4", "1-1", "2-5"];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t(title[0], title[1])}
        subtitle={t("Data keuangan hanya untuk pemilik.", "Financial data is for owners only.")}
      />
      <section className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl border border-stone-200 bg-white px-5 py-4 sm:grid-cols-4 sm:px-6">
        {[t("Pemasukan", "Income"), t("Pengeluaran", "Expenses"), t("Sisa", "Left over"), t("Tunggakan", "Arrears")].map((label) => (
          <div key={label}>
            <p className="text-sm text-stone-600">{label}</p>
            <BlurredAmount className="mt-0.5 font-display text-xl font-semibold text-stone-900 sm:text-2xl" />
          </div>
        ))}
      </section>
      <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200" aria-hidden="true">
        {rows.map((code) => (
          <li key={code} className="flex items-center gap-3 px-4 py-4 sm:px-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-stone-100 font-display text-sm font-semibold text-stone-500 blur-[3px]">
              {code}
            </span>
            <span className="min-w-0 flex-1 select-none blur-[5px]">
              <span className="block h-4 w-32 rounded bg-stone-300" />
              <span className="mt-2 block h-3 w-44 rounded bg-stone-200" />
            </span>
            <BlurredAmount sample="Rp0.000.000" className="font-display font-semibold text-stone-900" />
          </li>
        ))}
      </ul>
    </div>
  );
}
