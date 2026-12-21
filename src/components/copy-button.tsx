"use client";

import { useT } from "@/components/lang-provider";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

// Older copy method for browsers that block the clipboard API.
function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

// Copies a ready-made message so it can be pasted into a WhatsApp group.
// If the browser refuses, the text is shown so it can be copied by hand.
export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "done" | "manual">("idle");

  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = legacyCopy(text);
    }
    if (ok) {
      setState("done");
      setTimeout(() => setState("idle"), 2500);
    } else {
      setState("manual");
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={copy}
        className={
          (className ? "gap-1.5 " + className : null) ??
          "inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-emerald-800 ring-1 ring-stone-300 hover:bg-stone-50"
        }
      >
        {state === "done" ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />}
        <span aria-live="polite">{state === "done" ? t("Tersalin, tinggal paste", "Copied, ready to paste") : label}</span>
      </button>
      {state === "manual" && (
        <div className="space-y-1">
          <p className="text-sm text-stone-700">
            {t(
              "Browser menolak menyalin otomatis. Tekan lama teks di bawah, pilih semua, lalu salin.",
              "The browser blocked automatic copying. Long-press the text below, select all, then copy.",
            )}
          </p>
          <textarea
            readOnly
            value={text}
            rows={Math.min(14, text.split("\n").length + 1)}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-stone-900"
          />
        </div>
      )}
    </div>
  );
}
