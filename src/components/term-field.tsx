"use client";

import { Select } from "@/components/select";
import { useState } from "react";
import { useT } from "@/components/lang-provider";
import { Field, inputClass } from "@/components/form-fields";
import { RENT_MONTHS, isRentMonths, termText } from "@/lib/rent-term";

// How long one rent period of a kontrakan is: a common length, or any number
// of months up to 36.
export function TermField({ value, onChange, error }: { value: number; onChange: (months: number) => void; error?: string | null }) {
  const t = useT();
  const [other, setOther] = useState(!RENT_MONTHS.some((m) => m === value));
  return (
    <Field label={t("Lama tiap masa sewa", "Length of a rent period")} htmlFor="rent_months_pick" error={error}>
      <div className="flex gap-2">
        <Select id="rent_months_pick" value={other ? "other" : value} className={inputClass}
          onChange={(e) => { const o = e.target.value === "other"; setOther(o); if (!o) onChange(Number(e.target.value)); }}>
          {RENT_MONTHS.map((m) => <option key={m} value={m}>{termText(m, t)}</option>)}
          <option value="other">{t("Lainnya", "Other")}</option>
        </Select>
        {other && (
          <input type="number" inputMode="numeric" min={1} max={36} required defaultValue={value} aria-label={t("Berapa bulan, 1 sampai 36", "How many months, 1 to 36")}
            onChange={(e) => { const n = Number(e.target.value); if (isRentMonths(n)) onChange(n); }} className={inputClass + " max-w-24"} />
        )}
      </div>
      <input type="hidden" name="rent_months" value={value} />
    </Field>
  );
}
