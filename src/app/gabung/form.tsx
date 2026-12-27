"use client";

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { joinKos, type JoinState } from "./actions";
import { keepOnError } from "@/lib/submit";

export function JoinForm({ code, name: invited }: { code: string; name: string }) {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinKos, { error: null });
  const [name, setName] = useState(invited);
  const t = useT();
  return (
    <form action={action} onSubmit={keepOnError(action)} className="space-y-4" noValidate>
      <input type="hidden" name="kode" value={code} />
      <div className="space-y-1.5">
        <label htmlFor="jn-nama" className="block text-sm font-medium text-stone-700">{t("Nama Anda", "Your name")}</label>
        <input
          id="jn-nama"
          name="nama"
          autoComplete="name"
          maxLength={60}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
        />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="key key-teal flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-base font-semibold">
        {pending ? t("Bergabung…", "Joining…") : t("Gabung", "Join")}
      </button>
    </form>
  );
}
