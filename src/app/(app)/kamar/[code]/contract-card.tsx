import Link from "next/link";
import { ProTag } from "@/components/plan-tag";
import { FileSignature } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { signedWhen } from "@/lib/contract";
import { getT } from "@/lib/i18n";
import { planHas } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";
import { SendFile } from "@/components/send-file";
import { buttonQuiet } from "@/components/ledger";
import { StampedPdf } from "./contract-stamp";
import { ContractSend } from "./contract-send";

// Owner only: this stay's contract, from "send" to the signed PDF.
export async function ContractCard({ code, tenancyId, name, whatsapp }: { code: string; tenancyId: string; name: string; whatsapp: string }) {
  const [user, { t, lang }, supabase] = await Promise.all([getCurrentUser(), getT(), createClient()]);
  if (user.profile?.role !== "owner") return null;
  const { data, error } = await supabase.from("contracts").select("id, created_at, expires_at, signed_at, signed_name").eq("tenancy_id", tenancyId).order("created_at", { ascending: false });
  if (error) return null; // until 0066 is in the database
  // Asked for apart: fails until 0067 is in the database, and the e-meterai part stays away.
  const [{ data: stamps }, { data: rule }] = await Promise.all([
    supabase.from("contracts").select("id, stamped_at, needs_stamp").eq("tenancy_id", tenancyId),
    supabase.from("property_settings").select("contract_stamp").maybeSingle(),
  ]);
  const stampOf = (id: string) => stamps?.find((x) => x.id === id);
  const signed = (data ?? []).filter((c) => c.signed_at);
  const waiting = (data ?? []).find((c) => !c.signed_at);
  const pro = planHas(user.plan, "pro");
  const late = waiting ? new Date(waiting.expires_at) < new Date() : false;
  return (
    <div className="mt-6 border-t border-stone-200 pt-5">
      <h3 className="flex items-center gap-2 text-base text-stone-900"><FileSignature className="h-4 w-4 text-stone-500" aria-hidden="true" />{t("Kontrak", "Contract")}{!pro && <ProTag />}</h3>
      {signed.map((c) => (
        <div key={c.id} className="mt-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-emerald-800">{t(`Ditandatangani ${c.signed_name}, ${signedWhen(c.signed_at, lang)}`, `Signed by ${c.signed_name}, ${signedWhen(c.signed_at, lang)}`)}</p>
          <SendFile href={`/kamar/${code}/kontrak/${c.id}`} label={stampOf(c.id)?.stamped_at ? t("PDF bermeterai", "PDF with e-meterai") : t("Kontrak PDF", "Contract PDF")} chat={`https://wa.me/${whatsapp}`} className={buttonQuiet} />
        </div>
        {(stampOf(c.id)?.stamped_at || stampOf(c.id)?.needs_stamp || (stamps && rule?.contract_stamp !== "off")) && <StampedPdf required={Boolean(stampOf(c.id)?.needs_stamp)} id={c.id} plain={`/kamar/${code}/kontrak/${c.id}?asli=1`} stampedOn={stampedDay(stamps ?? [], c.id, lang)} canUpload={user.plan?.can_write !== false} />}
        </div>
      ))}
      {waiting && (
        <p className={"mt-2 text-sm " + (late ? "text-red-700" : "text-gold-700")}>
          {late ? t("Tautannya sudah kedaluwarsa. Kirim yang baru.", "The link has expired. Send a new one.") : t(`Menunggu tanda tangan ${name}. Tautan berlaku sampai ${signedWhen(waiting.expires_at, lang)}.`, `Waiting for ${name} to sign. The link works until ${signedWhen(waiting.expires_at, lang)}.`)}
        </p>
      )}
      {!data?.length && (
        <p className="mt-1 text-sm text-stone-600">
          {t("Penghuni membaca dan menandatangani di HP-nya, tanpa akun.", "The tenant reads and signs on their phone, no account needed.")}{" "}
          {pro ? <Link href="/pengaturan?tab=kos#s-contract" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Lihat atau ubah isinya", "See or change the text")}</Link>
          : user.profile?.role === "owner" && <Link href="/langganan" className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Lihat paket", "See plans")}</Link>}
        </p>
      )}
      {pro && <ContractSend tenancyId={tenancyId} waitingId={waiting?.id ?? null} signed={signed.length > 0} />}
    </div>
  );
}

const stampedDay = (stamps: { id: string; stamped_at: string | null }[], id: string, lang: "id" | "en") => {
  const at = stamps.find((x) => x.id === id)?.stamped_at;
  return at ? signedWhen(at, lang) : null;
};
