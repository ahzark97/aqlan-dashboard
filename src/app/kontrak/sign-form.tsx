"use client";

import { startTransition, useActionState, useState } from "react";
import { inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { SignatureCanvas } from "@/components/signature-canvas";
import { signContract, type SignState } from "./actions";

export function SignForm({ code, tenant }: { code: string; tenant: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<SignState, FormData>(signContract, { error: null });
  const [name, setName] = useState(tenant);
  const [agreed, setAgreed] = useState(false);
  function save(png: Blob) {
    const form = new FormData();
    form.set("kode", code);
    form.set("nama", name);
    form.set("setuju", agreed ? "on" : "");
    form.set("ttd", new File([png], "ttd.png", { type: "image/png" }));
    startTransition(() => action(form));
  }
  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm text-stone-900 ring-1 ring-stone-300 has-checked:bg-emerald-50 has-checked:ring-2 has-checked:ring-emerald-600">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
        {t("Saya sudah membaca kontrak dan peraturan properti di atas, dan saya setuju.", "I have read the contract and house rules above, and I agree.")}
      </label>
      <div className="space-y-1.5">
        <label htmlFor="ct-nama" className="block text-sm font-medium text-stone-700">{t("Nama lengkap", "Full name")}</label>
        <input id="ct-nama" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className={inputClass} />
      </div>
      <SignatureCanvas onSave={save} busy={pending} error={state.error} label={t("Tanda tangani", "Sign")} disabled={!agreed || name.trim().length < 2} />
      {!agreed && <p className="text-xs text-stone-600">{t("Centang persetujuan di atas dulu.", "Tick the box above first.")}</p>}
    </div>
  );
}
