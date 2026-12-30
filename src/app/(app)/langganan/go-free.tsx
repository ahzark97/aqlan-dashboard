"use client";

import { startTransition, useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { chooseFree } from "./actions";

export function GoFree({ main, others }: { main: string; others: number }) {
  const [state, action, pending] = useActionState(chooseFree, { error: null });
  const [ask, popup] = useAsk();
  const t = useT();
  return (
    <form action={action} className="mt-4 space-y-2"
        onSubmit={(e) => { e.preventDefault(); ask({
          title: t("Pindah ke paket Free?", "Move to the Free plan?"),
          body: (others ? t(`Hanya ${main} yang tetap bisa diubah, ${others} properti lain hanya bisa dilihat. `, `Only ${main} can still be changed; your ${others} other ${others === 1 ? "property is" : "properties are"} view only. `) : "") + t("Biaya operasional, Fasilitas, Tugas, Laporan, dan akun staf terkunci. Datanya tetap tersimpan, dan terbuka lagi kalau Anda kembali ke Pro.", "Operating costs, Facilities, Tasks, Reports and staff accounts are locked. The data is kept, and opens again when you go back to Pro."),
          yes: t("Ya, pakai Free", "Yes, use Free"),
          run: () => startTransition(() => action()),
        }); }}>
      <button type="submit" disabled={pending} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">
        {pending ? t("Memindahkan…", "Moving…") : t("Pakai paket Free", "Use the Free plan")}
      </button>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {popup}
    </form>
  );
}
