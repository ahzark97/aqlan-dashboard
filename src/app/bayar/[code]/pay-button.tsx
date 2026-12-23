"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { pay, type PayState } from "./actions";

export function PayButton({ code, label }: { code: string; label: string }) {
  const t = useT();
  // bind, not an arrow function: the button then works before the page's
  // JavaScript has loaded.
  const [state, action, pending] = useActionState<PayState>(pay.bind(null, code), { error: null });
  return (
    <form action={action} className="space-y-3">
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 text-base font-semibold text-cream hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? t("Membuka…", "Opening…") : label}
      </button>
    </form>
  );
}
