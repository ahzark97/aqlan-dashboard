"use client";

import { useActionState, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { SaveButton } from "@/components/save-button";
import { inputClass } from "@/components/form-fields";
import { WaBubble, WaChat } from "@/components/wa-chat";
import {
  TEMPLATE_KEYS, TEMPLATE_MAX, TEMPLATES, bodyOf, builtIn, fillInfo, fillTemplate, samples, unknownFills,
  type TemplateKey, type Templates,
} from "@/lib/templates";
import { saveTemplates, type TemplatesState } from "./templates-actions";
import { keepOnError } from "@/lib/submit";

// Who the sample message goes to; everything else goes to a tenant.
const TO: Partial<Record<TemplateKey, [string, string]>> = {
  teknisi: ["Teknisi AC", "AC technician"],
  vendor: ["Pak Budi", "Pak Budi"],
};

// The page whose button writes it.
const PLACE: Record<TemplateKey, [string, string]> = {
  pengingat: ["di Pembayaran", "in Payments"], kwitansi: ["di Pembayaran", "in Payments"], tamu: ["di halaman kamar", "on a room's page"], layanan: ["di halaman kamar", "on a room's page"],
  kontrak: ["di halaman kamar", "on a room's page"], peringatan: ["di Dashboard", "on the Dashboard"], teknisi: ["di Fasilitas", "in Facilities"], vendor: ["di Fasilitas", "in Facilities"],
};

// Owner only: the wording of the WhatsApp messages to tenants, with
// fill-in buttons, a live preview with sample data and a reset per message.
export function TemplatesForm({ saved }: { saved: Templates }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveTemplates, { ok: null, error: null } as TemplatesState);
  const [bodies, setBodies] = useState<Record<TemplateKey, string>>(
    () => Object.fromEntries(TEMPLATE_KEYS.map((k) => [k, bodyOf(k, saved)])) as Record<TemplateKey, string>,
  );
  const [open, setOpen] = useState<TemplateKey>("pengingat");
  const boxes = useRef<Partial<Record<TemplateKey, HTMLTextAreaElement | null>>>({});

  function insert(key: TemplateKey, name: string) {
    const box = boxes.current[key];
    const text = `{${name}}`;
    const body = bodies[key];
    const at = box ? box.selectionStart : body.length;
    const end = box ? box.selectionEnd : body.length;
    const next = body.slice(0, at) + text + body.slice(end);
    setBodies((b) => ({ ...b, [key]: next }));
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(at + text.length, at + text.length);
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">
        {t("Teks yang muncul saat Anda menekan tombol WhatsApp di halaman lain. Di sini hanya mengubah teksnya, tidak mengirim.", "What gets written when you press a WhatsApp button on another page. Here you only change the text; nothing is sent.")}
      </p>
      <div role="tablist" aria-label={t("Pesan", "Messages")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TEMPLATE_KEYS.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={open === k} onClick={() => setOpen(k)}
            className={"key key-small min-h-11 rounded-lg px-3 py-1.5 text-left text-[0.8125rem] font-semibold leading-tight sm:text-sm " +
              (open === k ? "key-teal key-down" : "key-plain")}>
            <span className="block">{t(...TEMPLATES[k].title)}</span>
            <span className="block text-xs font-medium opacity-75">{t(...PLACE[k])}</span>
            {bodies[k] !== builtIn(k, saved.house) && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold-500" aria-label={t("diubah", "changed")} />}
          </button>
        ))}
      </div>

      <form action={action} onSubmit={keepOnError(action)} className="space-y-3">
        {TEMPLATE_KEYS.map((k) => {
          const body = bodies[k];
          const bad = unknownFills(k, body);
          return (
            <div key={k} role="tabpanel" hidden={open !== k} className={open === k ? "grid gap-4 lg:grid-cols-2 lg:items-start" : ""}>
              <div className="space-y-3">
              <p className="text-xs text-stone-600">{t(...TEMPLATES[k].hint)}</p>
              <textarea
                ref={(el) => { boxes.current[k] = el; }}
                name={k}
                value={body}
                onChange={(e) => setBodies((b) => ({ ...b, [k]: e.target.value }))}
                rows={5}
                maxLength={TEMPLATE_MAX}
                aria-label={t(...TEMPLATES[k].title)}
                aria-invalid={bad.length > 0 || undefined}
                className={inputClass + " leading-relaxed"}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className={bad.length ? "font-semibold text-red-700" : "text-stone-500"}>
                  {bad.length
                    ? t(`Isian tidak dikenal: {${bad.join("}, {")}}`, `Unknown fill-in: {${bad.join("}, {")}}`)
                    : `${body.length}/${TEMPLATE_MAX}`}
                </span>
                {body !== builtIn(k, saved.house) && (
                  <button type="button" onClick={() => setBodies((b) => ({ ...b, [k]: builtIn(k, saved.house) }))}
                    className="key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold px-3">
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {t("Kembalikan ke bawaan", "Back to the original")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5" aria-label={t("Tambah isian", "Add a fill-in")} role="group">
                {TEMPLATES[k].fills.map((name) => (
                  <button key={name} type="button" onClick={() => insert(k, name)} title={t(fillInfo(name).id, fillInfo(name).en)}
                    className="min-h-9 rounded-full bg-stone-100 px-3 font-mono text-xs text-stone-700 hover:bg-stone-200">
                    {`{${name}}`}
                  </button>
                ))}
              </div>
              </div>
              <WaChat name={t(...(TO[k] ?? ["Rina", "Rina"]))} status={t("Contoh yang terkirim", "What gets sent (example)")}>
                <WaBubble time="07.00" className="whitespace-pre-line">{fillTemplate(body, samples(k, saved.house))}</WaBubble>
              </WaChat>
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton pending={pending} state={state} />
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </div>
  );
}
