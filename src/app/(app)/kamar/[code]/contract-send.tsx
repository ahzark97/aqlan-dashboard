"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Copy } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { WhatsAppIcon, buttonQuiet } from "@/components/ledger";
import { cancelContract, sendContract, type ContractState } from "./contract-actions";

export function ContractSend({ tenancyId, waitingId, signed }: { tenancyId: string; waitingId: string | null; signed: boolean }) {
  const t = useT();
  const [busy, start] = useTransition();
  const [state, setState] = useState<ContractState>({ error: null });
  const [copied, setCopied] = useState(false);
  const [ask, popup] = useAsk();

  function send() {
    // Opened on the tap itself: a window opened after waiting gets blocked.
    const chat = window.open("", "_blank");
    start(async () => {
      const r = await sendContract(tenancyId).catch((): ContractState => ({ error: t("Tidak terhubung. Coba lagi.", "No connection. Try again.") }));
      setState(r);
      if (r.wa && chat) {
        chat.opener = null;
        chat.location.href = r.wa;
      } else chat?.close();
    });
  }

  return (
    <div className="mt-3 space-y-2">
      {popup}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => waitingId ? ask({ title: t("Kirim ulang kontrak?", "Send the contract again?"), body: t("Penghuni mendapat tautan baru, dan tautan lama langsung tidak berlaku.", "The tenant gets a new link, and the old one stops working at once."), yes: t("Ya, kirim ulang", "Yes, send again"), danger: false, run: send }) : send()} disabled={busy} className={waitingId || signed ? buttonQuiet : "key key-green key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold [&_svg]:fill-current"}>
          <WhatsAppIcon />
          {busy ? t("Menyiapkan…", "Preparing…") : waitingId ? t("Kirim ulang", "Send again") : signed ? t("Kirim kontrak baru", "Send a new contract") : t("Kirim kontrak", "Send contract")}
        </button>
        {waitingId && !state.link && (
          <button type="button" disabled={busy} onClick={() => ask({ title: t("Batalkan kontrak ini?", "Cancel this contract?"), body: t("Tautan yang sudah dikirim ke penghuni langsung tidak berlaku.", "The link the tenant has stops working at once."), yes: t("Ya, batalkan", "Yes, cancel it"), run: () => start(async () => setState(await cancelContract(waitingId))) })} className="key key-plain key-danger key-small min-h-11 rounded-lg px-3 text-sm font-semibold">
            {t("Batalkan", "Cancel")}
          </button>
        )}
      </div>
      {waitingId && !state.link && !signed && <p className="text-xs text-stone-600">{t("Kirim ulang membuat tautan baru; yang lama tidak berlaku lagi.", "Sending again makes a new link; the old one stops working.")}</p>}
      {state.link && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          <span className="min-w-0 flex-1 basis-56">{t("Tautan siap. Tekan kirim di WhatsApp.", "The link is ready. Press send in WhatsApp.")}</span>
          <a href={state.wa} target="_blank" rel="noopener noreferrer" className={buttonQuiet}><WhatsAppIcon />{t("Buka lagi", "Open again")}</a>
          <button type="button" className={buttonQuiet} onClick={() => navigator.clipboard.writeText(state.link!).then(() => setCopied(true), () => {})}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}{copied ? t("Tersalin", "Copied") : t("Salin tautan", "Copy link")}
          </button>
        </div>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}{" "}
          {state.needsSignature && <Link href="/akun/tanda-tangan" className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">{t("Buat tanda tangan", "Add your signature")}</Link>}
        </p>
      )}
    </div>
  );
}
