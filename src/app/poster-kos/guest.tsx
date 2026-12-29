"use client";

import { useState } from "react";
import { PosterStudio } from "@/app/(app)/poster/studio";
import { Field, inputClass } from "@/components/form-fields";
import { keepDraft } from "@/lib/start-draft";
import { useT } from "@/components/lang-provider";

// The poster maker for visitors: nothing typed here leaves the browser.
export function GuestPoster({ rules, join }: { rules: string; join: string }) {
  const t = useT();
  const [name, setName] = useState("");
  return (
    <div className="space-y-4">
      <div className="max-w-sm">
        <Field label={t("Nama kos (opsional)", "Name of your kos (optional)")} htmlFor="po-kos"><input id="po-kos" value={name} maxLength={40} autoComplete="off" placeholder="Kos Melati" onChange={(e) => { setName(e.target.value); keepDraft({ kos: e.target.value.trim() || undefined }); }} className={inputClass} /></Field>
      </div>
      <PosterStudio kos={{ guest: true, join, name, logo: null, rules, only: "", phone: "", house: false, wifi: null }} />
    </div>
  );
}
