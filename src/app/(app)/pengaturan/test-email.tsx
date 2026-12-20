"use client";

import { startTransition, useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { sendTestAlert, type TestEmailState } from "./actions";

export function TestEmailButton({ ready }: { ready: boolean }) {
  const [state, action, pending] = useActionState(sendTestAlert, { ok: null, error: null } as TestEmailState);
  const t = useT();
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending || !ready}
        onClick={() => startTransition(() => action())}
        className="min-h-11 rounded-full bg-white px-4 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-60"
      >
        {pending ? t("Mengirim…", "Sending…") : t("Kirim email tes sekarang", "Send a test email now")}
      </button>
      {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
    </div>
  );
}
