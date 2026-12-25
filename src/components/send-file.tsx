"use client";

import { useState } from "react";
import { FileText, Loader2, Share2 } from "lucide-react";
import { useT } from "@/components/lang-provider";

// Sends a file Kozin makes (receipt, bill, report). WhatsApp links can't
// carry a file, so on a phone this opens the share sheet with the file in it,
// and on a computer it downloads the file and offers to open the chat.

const nameOf = (r: Response) => /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "kozin.pdf";

// Phones only: a computer's share window rarely has WhatsApp in it.
const canShare = (file: File) =>
  typeof navigator.canShare === "function" && window.matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [file] });

function save(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function SendFile({ href, label, text, chat, className }: { href: string; label: string; text?: string; chat?: string; className: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "saved" | "failed">("idle");
  const [ready, setReady] = useState<File | null>(null);

  async function share(file: File) {
    try {
      await navigator.share({ files: [file], ...(text ? { text } : {}) });
      setReady(null);
      setState("idle");
    } catch (e) {
      const why = e instanceof DOMException ? e.name : "";
      if (why === "AbortError") {
        setReady(null);
        setState("idle"); // closed the share sheet
      } else if (why === "NotAllowedError" && !ready) {
        setReady(file); // the tap was too long ago for the browser: tap again
        setState("idle");
      } else {
        save(file);
        setReady(null);
        setState("saved");
      }
    }
  }

  async function go() {
    if (ready) return share(ready);
    setState("busy");
    try {
      const r = await fetch(href);
      // A page instead of a file: signed out, or the plan ended.
      if (!r.ok || r.redirected || (r.headers.get("content-type") ?? "").startsWith("text/")) throw new Error(String(r.status));
      const blob = await r.blob();
      const file = new File([blob], nameOf(r), { type: blob.type });
      if (canShare(file)) return await share(file);
      save(file);
      setState("saved");
    } catch {
      setState("failed");
    }
  }

  const Icon = state === "busy" ? Loader2 : ready ? Share2 : FileText;
  return (
    <div className="space-y-1.5">
      <button type="button" onClick={go} disabled={state === "busy"} className={"gap-2 " + className}>
        <Icon className={"h-4 w-4 shrink-0" + (state === "busy" ? " animate-spin" : "")} aria-hidden="true" />
        <span aria-live="polite">{state === "busy" ? t("Menyiapkan…", "Preparing…") : ready ? t("Siap, ketuk untuk kirim", "Ready, tap to send") : label}</span>
      </button>
      {state === "saved" && (
        <p role="status" className="max-w-xs text-xs text-stone-600">
          {t("Berkas terunduh.", "File downloaded.")}{" "}
          {chat && (
            <>
              <a href={chat} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center font-semibold text-emerald-800 underline">
                {t("Buka chat WhatsApp", "Open the WhatsApp chat")}
              </a>
              {t(", lalu lampirkan berkasnya.", ", then attach the file.")}
            </>
          )}
        </p>
      )}
      {state === "failed" && (
        <p role="alert" className="max-w-xs text-xs text-red-700">
          {t("Berkas belum bisa dibuat. Muat ulang halaman lalu coba lagi.", "The file couldn't be made. Reload the page and try again.")}
        </p>
      )}
    </div>
  );
}
