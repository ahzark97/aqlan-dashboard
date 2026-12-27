import { Suspense } from "react";
import Image from "next/image";
import { CircleCheck } from "lucide-react";
import { ContractText } from "@/components/contract-text";
import { LangProvider } from "@/components/lang-provider";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/logo";
import { SendFile } from "@/components/send-file";
import { ThemeSwitch } from "@/components/theme-switch";
import { AuthShell } from "@/app/login/shell";
import { signedWhen, type Contract } from "@/lib/contract";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { inviteCode } from "@/lib/signup";
import { createClient } from "@/lib/supabase/server";
import { SignForm } from "./sign-form";

// For tenants, without an account. The code in the address is the key: never
// pass it on to other sites, never let a search engine keep it.
export const generateMetadata = async () => ({ ...(await titled("Kontrak kos", "Kos contract")), referrer: "no-referrer" as const, robots: { index: false } });

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ContractPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: Search }) {
  const [lang, { kode }, supabase] = await Promise.all([getLang(), searchParams, createClient()]);
  const t = makeT(lang);
  const code = inviteCode(kode);
  const { data } = code ? await supabase.rpc("contract_open", { p_token: code }) : { data: null };
  const c = data as Contract | null;
  if (!code || !c) {
    return (
      <AuthShell lang={lang} title={t("Tautan ini tidak berlaku", "This link doesn't work")} intro={t("Mungkin sudah kedaluwarsa atau diganti dengan yang baru. Minta tautan baru ke pemilik kos.", "It may have expired or been replaced. Ask the kos owner for a new one.")}>
        {null}
      </AuthShell>
    );
  }
  const signature = (png: string, alt: string) => (
    // The picture fills a box of fixed size, whatever shape the signature has.
    <span className="relative block h-28 max-w-72 overflow-hidden rounded-xl ring-1 ring-stone-200" style={{ background: "#fff" }}>
      <Image unoptimized fill src={`data:image/png;base64,${png}`} alt={alt} className="object-contain p-3" />
    </span>
  );
  return (
    <LangProvider lang={lang}>
      <main className="flex-1 bg-chrome px-4 py-8 sm:py-12">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="flex justify-center"><Logo size="lg" tone="light" /></div>
          <article className="slab rounded-2xl bg-white p-5 sm:p-8">
            <h1 className="text-2xl text-stone-900">{t(`Kontrak kamar ${c.room}`, `Contract for room ${c.room}`)}</h1>
            <p className="mb-5 mt-1 text-sm text-stone-600">
              {t(`${c.kos}, untuk ${c.tenant}. Baca sampai selesai, lalu tanda tangan di bawah.`, `${c.kos}, for ${c.tenant}. Read to the end, then sign below.`)}
              {lang === "en" && " The contract itself is in Indonesian."}
            </p>
            {c.signed_at && (
              <div role="status" className="mb-6 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">
                <p className="flex items-center gap-2 font-semibold"><CircleCheck className="h-5 w-5 shrink-0" aria-hidden="true" />{t("Sudah ditandatangani. Terima kasih!", "Signed. Thank you!")}</p>
                <p className="mb-3 mt-1">{t("Pemilik kos sudah menerima salinannya. Simpan PDF Anda juga; tautan ini berlaku 30 hari.", "The kos owner has their copy. Save your PDF too; this link works for 30 days.")}</p>
                {c.needs_stamp && !c.stamped_at && <p className="mb-3">{t("Pemilik masih akan menempelkan e-meterai. Buka tautan ini lagi nanti untuk versi bermeterai.", "The owner still has to add e-meterai. Open this link again later for that version.")}</p>}
                <SendFile href={`/kontrak/pdf?kode=${code}`} label={c.stamped_at ? t("Simpan PDF bermeterai", "Save the PDF with e-meterai") : t("Simpan PDF", "Save the PDF")} className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold" />
              </div>
            )}
            <div lang="id">
              <ContractText text={c.body} />
              {c.rules.trim() && (
                <div className="mt-6 border-t border-stone-200 pt-5">
                  <h3 className="mb-2 font-bold text-stone-900">PERATURAN PROPERTI</h3>
                  <ContractText text={c.rules} />
                </div>
              )}
            </div>
            <div className="mt-6 grid gap-4 border-t border-stone-200 pt-5 text-sm sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-stone-600">{t("Pemilik", "Owner")}</p>
                {signature(c.owner_signature, t(`Tanda tangan ${c.owner}`, `${c.owner}'s signature`))}
                <p className="font-semibold text-stone-900">{c.owner}</p>
                <p className="text-xs text-stone-600">{signedWhen(c.sent_at, lang)}</p>
              </div>
              {c.signed_at && c.tenant_signature && (
                <div className="space-y-1.5">
                  <p className="text-stone-600">{t("Penghuni", "Tenant")}</p>
                  {signature(c.tenant_signature, t(`Tanda tangan ${c.signed_name}`, `${c.signed_name}'s signature`))}
                  <p className="font-semibold text-stone-900">{c.signed_name}</p>
                  <p className="text-xs text-stone-600">{signedWhen(c.signed_at, lang)}</p>
                </div>
              )}
            </div>
            {!c.signed_at && (
              <section aria-labelledby="ct-sign" className="mt-6 border-t border-stone-200 pt-5">
                <h2 id="ct-sign" className="mb-3 text-lg">{t("Tanda tangan Anda", "Your signature")}</h2>
                <SignForm code={code} tenant={c.tenant} />
              </section>
            )}
          </article>
          <div className="flex justify-center gap-2"><ThemeSwitch /><LangSwitch /></div>
        </div>
      </main>
    </LangProvider>
  );
}
