"use client";

import { startTransition, useActionState } from "react";
import { SignatureCanvas } from "@/components/signature-canvas";
import { useT } from "@/components/lang-provider";
import { saveSignature, type SignatureState } from "./actions";

export function SignaturePad() {
  const t = useT();
  const [state, action, pending] = useActionState<SignatureState, FormData>(saveSignature, { error: null });
  function save(png: Blob) {
    const form = new FormData();
    form.set("ttd", new File([png], "ttd.png", { type: "image/png" }));
    startTransition(() => action(form));
  }
  return <SignatureCanvas onSave={save} busy={pending} error={state.error} label={t("Simpan", "Save")} photo />;
}
