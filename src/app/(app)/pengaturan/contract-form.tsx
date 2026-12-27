"use client";

import { useActionState, useRef, useState } from "react";
import { FileSignature, RotateCcw } from "lucide-react";
import { useHouse, useT } from "@/components/lang-provider";
import { ContractText } from "@/components/contract-text";
import { SaveButton } from "@/components/save-button";
import { inputClass } from "@/components/form-fields";
import { BODY_MAX, FILLS, FILL_NAMES, RULES_MAX, SAMPLE, STAMP_RULES, bodyText, fillContract, rulesText, unknownContractFills, type StampRule } from "@/lib/contract";
import { saveContractText, type ContractTextState } from "./contract-actions";
import { keepOnError } from "@/lib/submit";

type Part = "body" | "rules" | "look";

// Owner only: the contract and house rules every new contract starts from.
export function ContractForm({ body: savedBody, rules: savedRules, stamp: savedStamp }: { body: string; rules: string; stamp: StampRule | null }) {
  const t = useT();
  const house = useHouse();
  const [state, action, pending] = useActionState(saveContractText, { ok: null, error: null } as ContractTextState);
  const [text, setText] = useState({ body: savedBody, rules: savedRules });
  const [stamp, setStamp] = useState(savedStamp);
  const stampText: Record<StampRule, [string, string]> = {
    off: [t("Tidak dipakai", "Not used"), t("Bagian e-meterai tidak ditampilkan.", "The e-meterai part isn't shown.")],
    optional: [t("Opsional", "Optional"), t("Panduan dan tempat unggah tersedia di halaman kamar.", "A guide and upload are on the room page.")],
    required: [t("Wajib", "Required"), t("Kontrak ditandai belum lengkap sampai versi bermeterai diunggah.", "A contract counts as incomplete until the version with e-meterai is uploaded.")],
  };
  const [part, setPart] = useState<Part>("body");
  const boxes = useRef<Record<"body" | "rules", HTMLTextAreaElement | null>>({ body: null, rules: null });
  const start = { body: bodyText(null, house), rules: rulesText(null, house) };
  const tabs: [Part, string][] = [["body", t("Isi kontrak", "Contract")], ["rules", t("Peraturan properti", "House rules")], ["look", t("Lihat contoh", "Preview")]];

  function insert(name: string) {
    if (part === "look") return;
    const box = boxes.current[part], fill = `{${name}}`, now = text[part];
    const from = box?.selectionStart ?? now.length, to = box?.selectionEnd ?? now.length;
    setText({ ...text, [part]: now.slice(0, from) + fill + now.slice(to) });
    requestAnimationFrame(() => { box?.focus(); box?.setSelectionRange(from + fill.length, from + fill.length); });
  }

  return (
    <section id="s-contract" className="slab scroll-mt-6 space-y-3 rounded-2xl bg-white p-5">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-online text-cat-online-ink"><FileSignature className="h-4 w-4" aria-hidden="true" /></span>
        <div>
          <h2 className="text-lg">{t("Kontrak dan peraturan properti", "Contract and house rules")}</h2>
          <p className="text-xs text-stone-600">
            {t("Dikirim dari halaman kamar dan ditandatangani penghuni di HP-nya. Isian dalam {kurung} terisi otomatis.", "Sent from the room page and signed by the tenant on their phone. Fill-ins in {braces} fill themselves in.")}
          </p>
        </div>
      </div>
      <p className="rounded-xl bg-gold-50 px-4 py-3 text-sm text-stone-800 ring-1 ring-gold-200">
        {t("Teks bawaan ini contoh, bukan nasihat hukum. Sesuaikan dengan kos Anda, dan minta ahli hukum memeriksanya sebelum dipakai.", "The built-in text is an example, not legal advice. Adapt it to your kos and have a lawyer check it before you use it.")}
      </p>
      <div role="tablist" aria-label={t("Bagian kontrak", "Contract parts")} className="grid grid-cols-3 gap-1 rounded-2xl bg-seg p-1">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={part === id} onClick={() => setPart(id)}
            className={"min-h-11 rounded-xl px-2 text-sm font-semibold transition-colors " + (part === id ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")}>
            {label}
          </button>
        ))}
      </div>
      <form action={action} onSubmit={keepOnError(action)} className="space-y-3">
        {part !== "look" && (
          <div role="group" aria-label={t("Tambah isian", "Add a fill-in")} className="flex flex-wrap gap-1.5">
            {FILL_NAMES.map((n) => (
              <button key={n} type="button" onClick={() => insert(n)} title={t(FILLS[n].id, FILLS[n].en)} className="min-h-9 rounded-full bg-stone-100 px-3 font-mono text-xs text-stone-700 hover:bg-stone-200">{`{${n}}`}</button>
            ))}
          </div>
        )}
        {(["body", "rules"] as const).map((k) => {
          const bad = unknownContractFills(text[k]);
          return (
            <div key={k} hidden={part !== k} className="space-y-2">
              <textarea ref={(el) => { boxes.current[k] = el; }} name={k} value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })}
                maxLength={k === "body" ? BODY_MAX : RULES_MAX} aria-label={k === "body" ? t("Isi kontrak", "Contract") : t("Peraturan properti", "House rules")}
                aria-invalid={bad.length > 0 || undefined} className={inputClass + " no-scrollbar [field-sizing:content] min-h-72 leading-relaxed"} rows={14} />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className={bad.length ? "font-semibold text-red-700" : "text-stone-500"}>
                  {bad.length ? t(`Isian tidak dikenal: {${bad.join("}, {")}}`, `Unknown fill-in: {${bad.join("}, {")}}`) : k === "rules" ? t("Kosongkan kalau tidak perlu.", "Leave empty if you don't need them.") : ""}
                </span>
                {text[k] !== start[k] && (
                  <button type="button" onClick={() => setText({ ...text, [k]: start[k] })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-stone-700 hover:bg-stone-100">
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {t("Kembalikan ke bawaan", "Back to the original")}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {part === "look" && (
          <div className="space-y-5 rounded-xl p-4 ring-1 ring-stone-200 sm:p-6">
            <ContractText text={fillContract(text.body, SAMPLE)} />
            {text.rules.trim() && (
              <div className="border-t border-stone-200 pt-4">
                <h3 className="mb-2 font-bold text-stone-900">PERATURAN PROPERTI</h3>
                <ContractText text={fillContract(text.rules, SAMPLE)} />
              </div>
            )}
          </div>
        )}
        {stamp && (
          <fieldset className="space-y-1.5 border-t border-stone-200 pt-3">
            <legend className="float-left mb-1.5 w-full text-sm font-semibold text-stone-800">{t("E-meterai di kontrak", "E-meterai on contracts")}</legend>
            <div className="clear-both flex gap-1 rounded-2xl bg-seg p-1">
              {STAMP_RULES.map((k) => (
                <label key={k} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl px-1 text-center text-sm font-semibold text-stone-600 hover:text-stone-900 has-checked:bg-key has-checked:text-emerald-800 has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-emerald-600">
                  <input type="radio" name="contract_stamp" value={k} checked={stamp === k} onChange={() => setStamp(k)} className="sr-only" />
                  {stampText[k][0]}
                </label>
              ))}
            </div>
            <p className="text-xs text-stone-600">{stampText[stamp][1]} {t("Berlaku untuk kontrak berikutnya.", "Applies to the next contracts.")}</p>
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton pending={pending} state={state} />
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
