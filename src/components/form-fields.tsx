"use client";

import { useLang, useT } from "@/components/lang-provider";
import { useState, type ReactNode } from "react";
import { dotted } from "@/lib/money-client";

export const inputClass =
  "block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 aria-invalid:border-red-500 aria-invalid:ring-4 aria-invalid:ring-red-500/10";

// Label + control + (optional) the error that belongs to this field.
export function Field({
  label,
  htmlFor,
  error,
  wide,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | null;
  /** Takes the whole row of a two-column form. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={"space-y-1.5" + (wide ? " sm:col-span-2" : "")}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// The error for one field, if the last save failed on that field.
export function errorFor(state: { error: string | null; field?: string }, id: string) {
  return state.field === id ? state.error : null;
}

export function invalidProps(state: { error: string | null; field?: string }, id: string) {
  return state.field === id
    ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` }
    : {};
}

const LONG_DATE = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const LONG_DATE_EN = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// <input type="date"> shows dates in the browser's own order (12/20/2026 on
// some computers), so the date is also written out underneath in Indonesian.
export function DateInput({
  id,
  name,
  defaultValue,
  min,
  max,
  required,
  invalid,
}: {
  id: string;
  name: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  required?: boolean;
  invalid?: object;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const t = useT();
  const lang = useLang();
  const written = /^\d{4}-\d{2}-\d{2}$/.test(value) ? (lang === "en" ? LONG_DATE_EN : LONG_DATE).format(new Date(value + "T00:00:00Z")) : null;
  return (
    <>
      <input
        id={id}
        name={name}
        type="date"
        required={required}
        min={min}
        max={max}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={inputClass}
        {...invalid}
      />
      <p className="text-xs text-stone-500" aria-live="polite">
        {written ?? t("Belum dipilih", "Not chosen yet")}
      </p>
    </>
  );
}

export function MoneyInput({
  id,
  name,
  defaultValue,
  required = true,
  placeholder,
  invalid,
}: {
  id: string;
  name: string;
  defaultValue?: number | null;
  required?: boolean;
  placeholder?: string;
  invalid?: object;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm text-stone-500">
        Rp
      </span>
      <input
        id={id}
        name={name}
        inputMode="numeric"
        required={required}
        autoComplete="off"
        placeholder={placeholder}
        onInput={(e) => dotted(e.currentTarget)}
        defaultValue={defaultValue == null ? "" : defaultValue.toLocaleString("id-ID")}
        className={inputClass + " pl-10"}
        {...invalid}
      />
    </div>
  );
}

export function FormError({ state }: { state: { error: string | null; field?: string } }) {
  // Field errors show next to their field; this repeats them at the button so
  // the person sees why nothing happened.
  return state.error ? (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      {state.error}
    </p>
  ) : null;
}
