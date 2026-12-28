"use client";

import { Select } from "@/components/select";
import { useT } from "@/components/lang-provider";
import { useActionState, useEffect, useRef, useState } from "react";
import { keepOnError } from "@/lib/submit";
import { shrinkImage } from "@/lib/shrink-image";
import { inputClass } from "@/components/form-fields";
import { saveDocument, type DocState } from "./document-actions";

export const DOC_LABEL: Record<string, [string, string]> = {
  ktp_tenant: ["KTP penghuni", "Tenant's KTP"],
  ktp_husband: ["KTP suami", "Husband's KTP"],
  marriage_book: ["Buku nikah", "Marriage book"],
  kk: ["Kartu Keluarga", "Family card (KK)"],
  other: ["Dokumen lain", "Other document"],
};

export type DocItem = { id: string; type: string; url: string | null; verified: boolean };

export function DocumentManager({
  code,
  tenantId,
  tenancyId,
  couple,
  house = false,
  docs,
}: {
  code: string;
  tenantId: string;
  tenancyId: string;
  couple: boolean;
  house?: boolean; // a kontrakan: a husband's papers can be added, never "missing"
  docs: DocItem[];
}) {
  const [state, action, pending] = useActionState(saveDocument.bind(null, code, tenantId, tenancyId), { error: null } as DocState);
  const [type, setType] = useState<string | null>(null); // null = form closed
  const [preview, setPreview] = useState<{ name: string; url: string | null } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const tr = useT();
  // The result already seen when the form was last opened, so an old
  // "saved" message doesn't keep the form closed.
  const [seen, setSeen] = useState<DocState | null>(null);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const types = ["ktp_tenant", ...(couple || house ? ["ktp_husband", "marriage_book"] : []), "kk", "other"];
  const label = (t: string) =>
    t === "ktp_tenant" && couple ? tr("KTP istri", "Wife's KTP") : DOC_LABEL[t] ? tr(DOC_LABEL[t][0], DOC_LABEL[t][1]) : t;
  const replacing = type !== null && type !== "other" && docs.some((d) => d.type === type);
  // A couple's proof of marriage may be the marriage book or the KK.
  const missing = types.filter(
    (t) => t !== "other" && t !== "kk" && (couple || t === "ktp_tenant") && !docs.some((d) => d.type === t) && !(t === "marriage_book" && docs.some((d) => d.type === "kk")),
  );

  function open(t: string) {
    setType(t);
    setSeen(state);
    setPreview(null);
    formRef.current?.reset();
  }

  async function prepare(data: FormData) {
    const f = data.get("file");
    if (f instanceof File && f.size > 0) {
      setPreparing(true);
      try {
        data.set("file", await shrinkImage(f));
      } finally {
        setPreparing(false);
      }
    }
    return data;
  }

  // After a successful save, close the form (the page reloads the list).
  const saved = Boolean(state.ok) && !pending && state !== seen;

  return (
    <div className="mt-6 border-t border-stone-200 pt-4">
      <h3 className="text-base text-stone-700">{tr("Dokumen", "Documents")}</h3>

      {missing.length > 0 && (
        <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200">
          {tr("Belum ada", "Missing")}: {missing.map(label).join(", ")}.
        </p>
      )}

      <ul className="mt-2 space-y-2">
        {docs.map((d) => (
          <li key={d.id} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-1.5 ring-1 ring-stone-200">
            <span className="text-sm text-stone-800">
              {label(d.type)} {d.verified && <span className="text-emerald-700" aria-label={tr("sudah dicocokkan", "checked")}>✓</span>}
            </span>
            <span className="flex gap-1">
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer"
                  className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold">
                  {tr("Lihat", "View")}
                </a>
              )}
              {d.type !== "other" && (
                <button type="button" onClick={() => open(d.type)}
                  className="key key-plain key-small min-h-11 rounded-lg px-3 text-sm font-semibold">
                  {tr("Ganti", "Replace")}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      {saved && <p role="status" className="mt-2 text-sm text-emerald-800">{state.ok}</p>}

      {type === null || saved ? (
        <button type="button" onClick={() => open(missing[0] ?? "kk")}
          className="key key-plain key-small mt-3 min-h-11 rounded-lg px-4 text-sm font-semibold">
          + {tr("Tambah dokumen", "Add document")}
        </button>
      ) : (
        <form ref={formRef} onSubmit={keepOnError(action, prepare)} className="mt-3 space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="space-y-1.5">
            <label htmlFor="doc_type" className="block text-sm font-medium text-stone-700">
              {tr("Jenis dokumen", "Document type")}
            </label>
            <Select id="doc_type" name="doc_type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {types.map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </Select>
            {replacing && <p className="text-xs text-stone-600">{tr("Menggantikan foto yang sekarang. Foto lama akan dihapus.", "This replaces the current photo. The old photo will be deleted.")}</p>}
          </div>

          <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-3 text-center hover:border-emerald-400 has-[input:focus-visible]:border-gold-500">
            {preview?.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file
              <img src={preview.url} alt={tr("Pratinjau dokumen", "Document preview")} className="h-28 w-full rounded-lg object-contain" />
            ) : (
              <span className="text-sm text-stone-600">{preview?.name ?? tr("Ketuk untuk memotret atau memilih file", "Tap to take a photo or choose a file")}</span>
            )}
            {preview && <span className="text-xs font-semibold text-emerald-800 underline underline-offset-2">{tr("Ganti foto", "Change photo")}</span>}
            <input type="file" name="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPreview(f ? { name: f.name, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null } : null);
              }} />
          </label>

          <label className="flex min-h-11 items-start gap-3 text-sm text-stone-800">
            <input type="checkbox" name="checked" required className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
            {tr("Saya sudah mencocokkan foto dengan dokumen aslinya.", "I have checked the photo against the original document.")}
          </label>

          {state.error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending || preparing}
              className="key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold">
              {preparing
                ? tr("Menyiapkan foto…", "Preparing photo…")
                : pending
                  ? tr("Menyimpan…", "Saving…")
                  : replacing
                    ? tr("Ganti dokumen", "Replace document")
                    : tr("Simpan dokumen", "Save document")}
            </button>
            <button type="button" onClick={() => setType(null)}
              className="key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold">
              {tr("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
      {docs.some((d) => d.url) && <p className="mt-2 text-xs text-stone-600">{tr("Tautan foto berlaku 5 menit. Muat ulang halaman untuk membuka lagi.", "Photo links last 5 minutes. Reload the page to open them again.")}</p>}
    </div>
  );
}
