import { Suspense } from "react";
import { AuthShell } from "@/app/login/shell";
import { shortDate } from "@/lib/format";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { createClient } from "@/lib/supabase/server";
import { kindText, statusText, type ReportKind, type TaskStatus } from "@/lib/tasks";
import { ReportForm } from "./form";

// For tenants, from the QR code in their room, without an account. The code
// in the address is the key: never pass it on, never let it be indexed.
export const generateMetadata = async () => ({ ...(await titled("Lapor masalah", "Report a problem")), referrer: "no-referrer" as const, robots: { index: false } });

type Params = Promise<{ code: string }>;
type Open = { kos: string; room: string; reports: { kind: ReportKind; title: string; status: TaskStatus; at: string; done_at: string | null }[] };

export default function ReportPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body params={params} />
    </Suspense>
  );
}

const STEPS: TaskStatus[] = ["open", "doing", "done"];

async function Body({ params }: { params: Params }) {
  const [lang, { code }, supabase] = await Promise.all([getLang(), params, createClient()]);
  const t = makeT(lang);
  const { data } = /^[0-9a-f]{32}$/.test(code) ? await supabase.rpc("report_open", { p_code: code }) : { data: null };
  const x = data as Open | null;
  if (!x) {
    return (
      <AuthShell lang={lang} title={t("QR ini tidak berlaku", "This QR code doesn't work")} intro={t("Mungkin sudah diganti atau dimatikan pemilik. Hubungi pemilik atau penjaga langsung.", "It may have been replaced or switched off. Contact the owner or caretaker directly.")}>
        {null}
      </AuthShell>
    );
  }
  return (
    <AuthShell lang={lang} title={t("Ada yang rusak?", "Something broken?")} intro={t(`${x.kos}, ${x.room}. Laporan langsung masuk ke daftar tugas pengelola.`, `${x.kos}, ${x.room}. Your report goes straight to the building's to-do list.`)}>
      <ReportForm code={code} />
      {x.reports.length > 0 && (
        <section aria-labelledby="mine" className="mt-6 border-t border-stone-200 pt-5">
          <h2 id="mine" className="mb-3 text-base">{t("Laporan Anda", "Your reports")}</h2>
          <ul className="space-y-4">
            {x.reports.map((r, i) => {
              const at = STEPS.indexOf(r.status);
              return (
                <li key={i}>
                  <p className="break-words text-sm font-semibold text-stone-900">{r.title}</p>
                  <p className="text-xs text-stone-600">{kindText(r.kind, t)}, {shortDate(r.at.slice(0, 10), lang)}</p>
                  <div aria-hidden="true" className="mt-2 grid grid-cols-3 gap-1">{STEPS.map((s, k) => <span key={s} className={"h-1.5 rounded-full " + (k <= at ? "bg-emerald-600" : "bg-stone-200")} />)}</div>
                  <p className="mt-1 text-xs font-semibold text-emerald-800">{statusText(r.status, t)}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </AuthShell>
  );
}
