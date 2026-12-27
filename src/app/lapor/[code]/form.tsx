"use client";

import { useActionState, useState } from "react";
import { Camera } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { inputClass } from "@/components/form-fields";
import { shrinkImage } from "@/lib/shrink-image";
import { keepOnError } from "@/lib/submit";
import { REPORT_KINDS, kindText, type ReportKind } from "@/lib/tasks";
import { sendReport, type ReportState } from "./actions";

export function ReportForm({ code }: { code: string }) {
  const t = useT();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [title, setTitle] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState(async (prev: ReportState, form: FormData) => {
    const r = await sendReport(code, prev, form);
    if (r.ok) { setKind(null); setTitle(""); setPhoto(null); setRound((n) => n + 1); }
    return r;
  }, { error: null, ok: null } as ReportState);
  return (
    <form
      onSubmit={keepOnError(action, async (data) => {
        const f = data.get("photo");
        if (f instanceof File && f.size > 0) data.set("photo", await shrinkImage(f));
        return data;
      })}
      className="space-y-3"
    >
      <input type="hidden" name="kind" value={kind ?? ""} />
      <div role="radiogroup" aria-label={t("Jenis masalah", "Kind of problem")} className="flex flex-wrap gap-1.5">
        {REPORT_KINDS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={"key key-small min-h-11 rounded-full px-4 text-sm font-semibold " + (kind === k ? "key-teal key-down" : "key-plain")}>{kindText(k, t)}</button>
        ))}
      </div>
      <textarea name="title" value={title} onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))} required minLength={5} maxLength={80} rows={2}
        aria-label={t("Apa masalahnya?", "What's wrong?")} placeholder={t("mis. Keran kamar mandi bocor", "e.g. The bathroom tap leaks")} className={inputClass} />
      <label key={round} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 text-sm font-medium text-stone-700 focus-within:ring-2 focus-within:ring-brand">
        <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{photo ?? t("Tambah foto (opsional)", "Add a photo (optional)")}</span>
        <input type="file" name="photo" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0]?.name ?? null)} />
      </label>
      {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm font-medium text-emerald-800">{state.ok}</p>}
      <button type="submit" disabled={pending} className="key key-teal min-h-12 w-full rounded-xl px-5 font-semibold">{pending ? t("Mengirim…", "Sending…") : t("Kirim laporan", "Send the report")}</button>
    </form>
  );
}
