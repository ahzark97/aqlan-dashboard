"use client";

import { useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { chooseFree } from "./actions";

export function GoFree() {
  const [state, action, pending] = useActionState(chooseFree, { error: null });
  const t = useT();
  return (
    <form action={action} className="mt-4 space-y-2">
      <button type="submit" disabled={pending} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">
        {pending ? t("Memindahkan…", "Moving…") : t("Pakai paket Free", "Use the Free plan")}
      </button>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
