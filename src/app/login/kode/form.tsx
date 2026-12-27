"use client";

import { useActionState } from "react";
import { CodeInput } from "@/components/code-input";
import { useT } from "@/components/lang-provider";
import { enterCode, type CodeState } from "./actions";

export function CodeForm({ toPassword }: { toPassword: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(enterCode.bind(null, toPassword), { error: null } as CodeState);
  return (
    <form action={action} className="space-y-4" noValidate>
      <CodeInput autoFocus />
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="key key-teal flex w-full items-center justify-center rounded-xl px-5 py-3 text-base font-semibold">
        {pending ? t("Memeriksa…", "Checking…") : t("Lanjut", "Continue")}
      </button>
    </form>
  );
}
