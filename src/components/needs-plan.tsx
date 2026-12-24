import Link from "next/link";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/page-header";
import { isOwner } from "@/lib/auth";

// Shown instead of a feature the kos's plan doesn't include.
export async function NeedsPlan({ what, plan = "Basic" }: { what: [string, string]; plan?: string }) {
  const [{ t }, owner] = await Promise.all([getT(), isOwner()]);
  return (
    <div className="slab flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5">
      <p className="min-w-0 text-stone-700">
        {t(`${what[0]} ada di paket ${plan} ke atas.`, `${what[1]} come${what[1].endsWith("s") ? "" : "s"} with ${plan} and up.`)}
        {!owner && t(" Hubungi pemilik kos.", " Ask the kos owner.")}
      </p>
      {owner && (
        <Link href="/langganan" className="key key-teal key-small inline-flex min-h-11 shrink-0 items-center rounded-xl px-5 font-semibold">
          {t("Lihat paket", "See plans")}
        </Link>
      )}
    </div>
  );
}

export async function NeedsPlanPage({ title }: { title: [string, string] }) {
  const { t } = await getT();
  return (
    <div className="space-y-6">
      <PageHeader pic="shield" title={t(title[0], title[1])} />
      <NeedsPlan what={title} />
    </div>
  );
}
