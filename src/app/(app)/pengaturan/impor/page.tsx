import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { NoAccessPage } from "@/components/no-access";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser, isOwner } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { getT, titled } from "@/lib/i18n";
import { importContext } from "@/lib/import/context";
import { KINDS, kindOf, type KindId } from "@/lib/import/kinds";
import { planHas } from "@/lib/plan";
import { NeedsPlan } from "@/components/needs-plan";
import { TabBar } from "@/components/tab-bar";
import { createClient } from "@/lib/supabase/server";
import { Importer } from "./importer";
import { UndoImport } from "./undo";

export const generateMetadata = () => titled("Impor data", "Import data");

export default async function ImportPage({ searchParams }: PageProps<"/pengaturan/impor">) {
  if (!(await isOwner())) return <NoAccessPage title={["Impor data", "Import data"]} />;
  const { plan } = await getCurrentUser(), kind = kindOf((await searchParams).jenis);
  if (plan?.can_write === false) redirect("/langganan");
  const [{ t, lang }, context, { data: past }] = await Promise.all([
    getT(), importContext(kind.id),
    (await createClient()).from("imports").select("*").is("undone_at", null).order("created_at", { ascending: false }).limit(5),
  ]);
  const since = new Date(new Date(context.today + "T00:00:00+07:00").getTime() - 6 * 864e5).toISOString();
  const recent = (past ?? []).filter((p) => p.created_at >= since);
  // imports.kind and .items came with 0092; before that every import was of tenants
  const of = (p: { kind?: KindId; items?: number; tenants: number }) => { const k = KINDS[p.kind ?? "tenants"], n = k.id === "tenants" ? p.tenants : p.items ?? 0; return `${n} ${t(k.many[0], n === 1 ? k.one[1] : k.many[1])}`; };
  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/pengaturan?tab=kos">{t("Pengaturan", "Settings")}</BackLink>
        <div className="mt-2"><PageHeader pic="person" title={t("Impor data", "Import data")} subtitle={t("Pindahkan catatan Anda dari Excel, Google Sheets, atau aplikasi lain. Kolomnya dikenali sendiri.", "Bring your records from Excel, Google Sheets or another app. The columns are recognised for you.")} /></div>
      </div>
      <TabBar label={t("Yang diimpor", "What to import")} tabs={Object.values(KINDS).map((k) => ({ href: k.id === "tenants" ? "/pengaturan/impor" : `/pengaturan/impor?jenis=${k.slug}`, label: t(...k.tab), short: t(...k.short), on: k.id === kind.id }))} />
      {kind.pro && !planHas(plan, "pro") ? <NeedsPlan what={kind.tab} about={kind.about} /> : <Importer key={kind.id} id={kind.id} context={context} />}
      {recent.length > 0 && (
        <section className="slab rounded-2xl bg-white p-4 sm:p-5">
          <h2 className="text-lg">{t("Impor terakhir", "Recent imports")}</h2>
          <p className="mt-0.5 text-sm text-stone-600">{t("Bisa dibatalkan 7 hari, selama belum ada catatan baru untuk isinya.", "Can be undone for 7 days, while nothing new is recorded for what's in it.")}</p>
          <ul className="mt-2 divide-y divide-stone-100">
            {recent.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="min-w-0"><span className="block truncate font-medium">{p.file_name || t("Tempelan", "Pasted")}</span><span className="block text-sm text-stone-600">{formatDate(new Date(Date.parse(p.created_at) + 7 * 36e5).toISOString().slice(0, 10), lang)}, {of(p)}{p.rooms ? t(`, ${p.rooms} kamar baru`, `, ${p.rooms} new rooms`) : ""}</span></span>
                <UndoImport id={p.id} what={of(p)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
