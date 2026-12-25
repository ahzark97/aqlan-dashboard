"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleCheck, FileText, Loader2, Share2, X, type LucideIcon } from "lucide-react";
import { WhatsAppIcon } from "@/components/ledger";
import { useT } from "@/components/lang-provider";

// Sends a file Kozin makes (receipt, bill, report). WhatsApp links can't
// carry a file, so on a phone this opens the share sheet with the file in it,
// and on a computer it downloads the file and offers to open the chat.

const nameOf = (r: Response) => /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "kozin.pdf";

async function download(href: string): Promise<File> {
  const r = await fetch(href);
  // A page instead of a file: signed out, or the plan ended.
  if (!r.ok || r.redirected || (r.headers.get("content-type") ?? "").startsWith("text/")) throw new Error(String(r.status));
  const blob = await r.blob();
  return new File([blob], nameOf(r), { type: blob.type });
}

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

// href: where the file comes from. make: or a file made on the spot.
export function SendFile({ href, make, icon, label, text, chat, className }: { href?: string; make?: () => Promise<File>; icon?: LucideIcon; label: string; text?: string; chat?: string; className: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "saved" | "failed">("idle");
  const [ready, setReady] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");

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
      const file = make ? await make() : await download(href ?? "");
      setFileName(file.name);
      if (canShare(file)) return await share(file);
      save(file);
      setState("saved");
    } catch {
      setState("failed");
    }
  }

  const Icon = state === "busy" ? Loader2 : ready ? Share2 : (icon ?? FileText);
  return (
    <>
      <button type="button" onClick={go} disabled={state === "busy"} className={"gap-2 " + className}>
        <Icon className={"h-4 w-4 shrink-0" + (state === "busy" ? " animate-spin" : "")} aria-hidden="true" />
        <span aria-live="polite">{state === "busy" ? t("Menyiapkan…", "Preparing…") : ready ? t("Siap, ketuk untuk kirim", "Ready, tap to send") : label}</span>
      </button>
      {state === "saved" && (
        <Notice onClose={() => setState("idle")} stay={Boolean(chat)}>
          <p role="status" className="flex items-center gap-2 pr-10 font-semibold text-stone-900">
            <CircleCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            {chat ? t("PDF sudah diunduh. Kirim ke WhatsApp:", "PDF downloaded. Send it on WhatsApp:") : t("Berkas terunduh.", "File downloaded.")}
          </p>
          {chat && (
            <ol className="mt-3 space-y-3">
              <li className="flex items-center gap-3">
                <Step n={1} />
                <a href={chat} target="_blank" rel="noopener noreferrer" className="key key-green key-small inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold [&_svg]:fill-current">
                  <WhatsAppIcon />
                  {t("Buka chat WhatsApp", "Open the WhatsApp chat")}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Step n={2} />
                <p className="min-w-0 flex-1 pt-0.5 text-sm text-stone-800">
                  {t("Di chat itu, lampirkan berkas ini dari folder Unduhan:", "In that chat, attach this file from your Downloads folder:")}
                  <span className="mt-1.5 flex items-center gap-2 rounded-lg bg-stone-50 px-2.5 py-2 font-semibold text-stone-900 ring-1 ring-stone-200">
                    <FileText className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span className="min-w-0 break-all">{fileName}</span>
                  </span>
                </p>
              </li>
            </ol>
          )}
        </Notice>
      )}
      {state === "failed" && (
        <Notice onClose={() => setState("idle")} stay>
          <p role="alert" className="pr-10 text-sm text-red-700">
            {t("Berkas belum bisa dibuat. Muat ulang halaman lalu coba lagi.", "The file couldn't be made. Reload the page and try again.")}
          </p>
        </Notice>
      )}
    </>
  );
}

function Step({ n }: { n: number }) {
  return <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-50 text-sm font-bold text-emerald-800 ring-1 ring-emerald-200">{n}</span>;
}

// At the bottom of the screen, not beside the button, so a list never jumps.
// One at a time: a new one closes the one before. stay: there is something
// to do, so it waits for the owner instead of leaving by itself.
function Notice({ onClose, stay, children }: { onClose: () => void; stay: boolean; children: React.ReactNode }) {
  const t = useT();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const shut = () => close.current();
    const key = (e: KeyboardEvent) => e.key === "Escape" && shut();
    window.dispatchEvent(new Event("kozin:notice"));
    window.addEventListener("kozin:notice", shut);
    window.addEventListener("keydown", key);
    const timer = stay ? undefined : setTimeout(shut, 8_000);
    return () => {
      window.removeEventListener("kozin:notice", shut);
      window.removeEventListener("keydown", key);
      clearTimeout(timer);
    };
  }, [stay]);
  return createPortal(
    <div className="fixed inset-x-4 bottom-28 z-50 mx-auto max-w-md rounded-2xl bg-white p-4 shadow-2xl ring-2 ring-emerald-600 lg:bottom-6 lg:left-72">
      {children}
      <button type="button" onClick={onClose} aria-label={t("Tutup", "Close")} className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-lg text-stone-600 hover:bg-stone-100">
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}
