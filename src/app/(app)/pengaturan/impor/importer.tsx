"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { Check, ChevronRight, ClipboardPaste, Download, FileSpreadsheet, IdCard, Info, Package, TriangleAlert } from "lucide-react";
import { Field, inputClass } from "@/components/form-fields";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { Select } from "@/components/select";
import { rupiah } from "@/lib/format";
import { KINDS, type ImportContext, type KindId } from "@/lib/import/kinds";
import { ReadError, readFile, readText, type Sheet } from "@/lib/import/read";
import type { Layout } from "@/lib/import/tenants";
import { importRows, type ImportResult } from "./actions";

const SHOW = 40; // ready rows shown before "show all"

// Choose a file or paste, look, correct, import. The file stays on this device:
// only the rows the owner agrees to are sent.
export function Importer({ id, context }: { id: KindId; context: ImportContext }) {
  const t = useT();
  const kind = KINDS[id];
  const [ask, popup] = useAsk();
  const [file, setFile] = useState("");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [at, setAt] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [fixes, setFixes] = useState<Record<number, Record<string, string>>>({});
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [all, setAll] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Extract<ImportResult, { error: null }> | null>(null);
  const [busy, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const fields = kind.fields(context.house);

  const rows = useMemo(() => sheets[at]?.rows ?? [], [sheets, at]);
  const list = useMemo(() => (layout ? kind.values(rows, layout) : []), [rows, layout, kind]);
  const kept = useMemo(() => list.filter((r) => !skipped.has(r.line)).map((r) => ({ line: r.line, values: { ...r.values, ...fixes[r.line] } })), [list, skipped, fixes]);
  const { rows: checked, made } = useMemo(() => kind.check(kept, context), [kept, context, kind]);
  const gone = checked.filter((r) => r.aside), wrong = checked.filter((r) => !r.ready && !r.aside), ready = checked.filter((r) => r.ready && !r.aside);
  const missing = layout ? kind.needed(context).filter((f) => !layout.columns.includes(f)) : [];
  const count = (n: number) => `${n} ${t(kind.many[0], n === 1 ? kind.one[1] : kind.many[1])}`;

  function open(name: string, read: () => Sheet[]) {
    setError(null); setDone(null); setFixes({}); setSkipped(new Set()); setAll(false);
    try {
      const got = read().filter((s) => s.rows.some((r) => r.some(Boolean)));
      if (!got.length) return setError(t("File ini kosong.", "This file is empty."));
      // the sheet that looks most like this kind of list
      const best = got.map((s) => kind.layout(s.rows, context.house)), score = best.map((l) => l.columns.filter(Boolean).length), i = score.indexOf(Math.max(...score));
      setSheets(got); setAt(i); setLayout(best[i]); setFile(name); setPasting(false);
      setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      const why = e instanceof ReadError ? e.why : "not-table";
      setError({
        "old-xls": t("Ini format Excel lama (.xls). Buka di Excel, pilih Simpan sebagai .xlsx, lalu coba lagi.", "This is the old Excel format (.xls). Open it in Excel, save it as .xlsx, then try again."),
        locked: t("File ini dikunci kata sandi. Simpan salinan tanpa kata sandi, lalu coba lagi.", "This file has a password. Save a copy without one, then try again."),
        "too-big": t("File ini terlalu besar (maksimal 5 MB). Hapus gambar di dalamnya, atau tempel isinya.", "This file is too big (5 MB at most). Remove the pictures in it, or paste its cells."),
        "not-table": t("File ini tidak bisa dibaca sebagai tabel. Pakai Excel (.xlsx) atau CSV.", "This file can't be read as a table. Use Excel (.xlsx) or CSV."),
      }[why]);
    }
  }
  const take = async (f: File | undefined) => { if (f) { const data = new Uint8Array(await f.arrayBuffer().catch(() => new ArrayBuffer(0))); open(f.name, () => readFile(data)); } };
  const reset = () => { setSheets([]); setLayout(null); setFile(""); setError(null); setDone(null); };

  const send = () => start(async () => {
    setError(null);
    const lines = new Set(gone.map((r) => r.line));
    const res = await importRows(id, file, kept.filter((r) => !lines.has(r.line))).catch(() => ({ error: t("Koneksi terputus. Muat ulang halaman ini dulu dan lihat Impor terakhir: kalau ada di sana, datanya sudah masuk.", "The connection dropped. Reload this page and look at Recent imports: if it's there, the data came in.") }) as ImportResult);
    if (res.error === null) { setSheets([]); setLayout(null); setDone(res); } else setError(res.error);
    setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  });

  const alert = error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>;
  if (done) return (
    <section ref={top} className="slab scroll-mt-24 space-y-4 rounded-2xl bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800"><Check className="h-6 w-6" strokeWidth={3} /></span>
        <div><h2 className="text-xl">{t(`${count(done.count)} sudah masuk`, `Imported: ${count(done.count)}`)}</h2>
          <p className="text-sm text-stone-600">{done.rooms ? t(`${done.rooms} kamar baru dibuat. `, `${done.rooms} new rooms were made. `) : ""}{t(...kind.done)}</p></div>
      </div>
      {done.tenants.length > 0 && <div>
        <p className="font-semibold">{t("Tinggal foto KTP-nya", "Only the ID photos are left")}</p>
        <p className="text-sm text-stone-600">{t("Foto tidak bisa ikut dari file. Buka kamarnya dan unggah kapan sempat.", "Photos can't come from a file. Open the room and upload them when you can.")}</p>
        <ul className="mt-2 flex flex-wrap gap-2">{done.tenants.map((x) => <li key={x.room}><Link href={`/kamar/${x.room}`} className="key key-plain key-small inline-flex min-h-11 max-w-60 items-center gap-2 rounded-lg px-3 text-sm"><b>{x.room}</b><span className="truncate">{x.name}</span></Link></li>)}</ul>
      </div>}
      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-stone-100 pt-4">
        <Link href={kind.see.href} className="key key-teal inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold">{t(...kind.see.label)}</Link>
      </div>
      <div className="border-t border-stone-100 pt-4">
        <p className="text-sm text-stone-600">{t("Punya daftar lain?", "Have another list?")}</p>
        <div className="mt-2 flex flex-wrap gap-2">{Object.values(KINDS).filter((k) => k.id !== id).map((k) => <Link key={k.id} href={`/pengaturan/impor?jenis=${k.slug}`} className="key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold">{t(...k.tab)}<ChevronRight className="h-4 w-4" aria-hidden="true" /></Link>)}</div>
      </div>
    </section>
  );

  if (!layout) return (
    <div ref={top} className="space-y-4">
      {alert}
      <section onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
        className={"slab rounded-2xl bg-white p-5 text-center sm:p-8 " + (over ? "ring-2 ring-emerald-600" : "")}>
        <span aria-hidden="true" className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cat-net text-cat-net-ink"><FileSpreadsheet className="h-7 w-7" /></span>
        <p className="mt-3 font-display text-lg font-bold">{t(...kind.pick)}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">{t(...kind.about)}</p>
        <p className="flex items-start gap-2.5 mx-auto mt-3 max-w-md rounded-xl bg-gold-50 px-3.5 py-2.5 text-left text-sm text-gold-700 ring-1 ring-gold-200">{id === "tenants" ? <IdCard className="h-5 w-5 shrink-0" aria-hidden="true" /> : <Info className="h-5 w-5 shrink-0" aria-hidden="true" />}{t(...kind.limit)}</p>
        <input ref={picker} type="file" accept=".xlsx,.xlsm,.csv,.txt,.xls" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={() => picker.current?.click()} className="key key-gold inline-flex min-h-12 items-center rounded-xl px-6 font-semibold max-sm:w-full max-sm:justify-center">{t("Pilih file", "Choose a file")}</button>
          <button type="button" aria-expanded={pasting} onClick={() => setPasting(!pasting)} className="key key-plain inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold max-sm:w-full max-sm:justify-center"><ClipboardPaste className="h-5 w-5" aria-hidden="true" />{t("Tempel dari Sheets", "Paste from Sheets")}</button>
        </div>
        {pasting && (
          <div className="mt-4 text-left">
            <Field label={t("Salin tabelnya, dengan baris judul, lalu tempel di sini", "Copy the table with its row of titles, then paste it here")} htmlFor="paste">
              <textarea id="paste" rows={4} className={inputClass + " no-scrollbar"} onPaste={(e) => { const text = e.clipboardData.getData("text/plain"); if (text.includes("\n")) { e.preventDefault(); open("", () => readText(text)); } }} onChange={(e) => { if (e.target.value.split("\n").length > 2) open("", () => readText(e.target.value)); }} />
            </Field>
          </div>
        )}
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        <a href={`/pengaturan/impor/contoh?jenis=${kind.slug}`} download className="slab flex items-center gap-3 rounded-2xl bg-white p-4 hover:bg-stone-50">
          <Download className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" /><span><span className="block font-semibold">{t("Belum punya daftar? Unduh contoh Excel", "No list yet? Download the Excel sample")}</span><span className="block text-sm text-stone-600">{t("Tinggal diisi, lalu pilih filenya di atas.", "Fill it in, then choose it above.")}</span></span>
        </a>
        <p className="flex items-center gap-3 rounded-2xl bg-white/60 p-4 text-sm text-stone-600 ring-1 ring-stone-200"><Info className="h-5 w-5 shrink-0" aria-hidden="true" />{t("File dibaca di perangkat Anda. Belum ada yang tersimpan sampai Anda menekan Impor.", "The file is read on your device. Nothing is saved until you press Import.")}</p>
      </div>
    </div>
  );

  const fix = (line: number, f: string, value: string) => setFixes((x) => ({ ...x, [line]: { ...x[line], [f]: value } }));
  const skip = (line: number, on: boolean) => setSkipped((s) => { const n = new Set(s); if (on) n.add(line); else n.delete(line); return n; });
  const heads = layout.head >= 0 ? rows[layout.head] : [];
  const used = layout.columns.map((c, i) => ({ c, i })).filter(({ i }) => heads[i] || rows.slice(layout.head + 1, layout.head + 30).some((r) => r[i]));
  return (
    <div ref={top} className="scroll-mt-24 space-y-4">
      {alert}
      <section className="slab rounded-2xl bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0"><span className="block truncate font-semibold">{file || t("Tempelan", "Pasted")}</span><span className="text-sm text-stone-600">{count(list.length)}</span></p>
          <button type="button" onClick={reset} className="key key-plain key-small inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">{t("Ganti file", "Change file")}</button>
        </div>
        {sheets.length > 1 && (
          <div className="mt-3 max-w-xs"><Field label={t("Lembar", "Sheet")} htmlFor="sheet"><Select id="sheet" className={inputClass} value={String(at)} onChange={(e) => { const i = Number(e.target.value); setAt(i); setLayout(kind.layout(sheets[i].rows, context.house)); setFixes({}); setSkipped(new Set()); }}>{sheets.map((s, i) => <option key={i} value={i}>{s.name || i + 1}</option>)}</Select></Field></div>
        )}
        {missing.length > 0 && <p role="status" className="mt-3 rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-200">{t("Kolom ini belum ketemu: ", "These columns weren't found: ")}<b>{missing.map((f) => t(...kind.label(f))).join(", ")}</b>. {t("Pilih kolomnya di bawah.", "Choose them below.")}</p>}
        <details key={`${at}-${missing.length > 0}`} open={missing.length > 0} className="group mt-3">
          <summary className="key key-plain key-small inline-flex min-h-11 cursor-pointer list-none items-center rounded-lg px-4 text-sm font-semibold">{t("Cocokkan kolom", "Match the columns")}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {used.map(({ c, i }) => (
              <Field key={i} label={heads[i] || t(`Kolom ${i + 1}`, `Column ${i + 1}`)} htmlFor={`col-${i}`}>
                <Select id={`col-${i}`} className={inputClass} value={c ?? ""} onChange={(e) => { const f = e.target.value || null; setLayout({ ...layout, columns: layout.columns.map((x, j) => (j === i ? f : x === f ? null : x)) }); }}>
                  <option value="">{t("Tidak dipakai", "Not used")}</option>
                  {fields.map((f) => <option key={f} value={f}>{t(...kind.label(f))}</option>)}
                </Select>
                <span className="mt-1 block truncate text-xs text-stone-500">{rows.slice(layout.head + 1).map((r) => r[i]).filter(Boolean).slice(0, 2).join(", ")}</span>
              </Field>
            ))}
          </div>
        </details>
      </section>

      {missing.length === 0 && wrong.length > 0 && (
        <section className="slab rounded-2xl bg-white p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg"><TriangleAlert className="h-5 w-5 text-gold-700" aria-hidden="true" />{t(`${wrong.length} baris perlu dilihat`, `Rows that need a look: ${wrong.length}`)}</h2>
          <p className="text-sm text-stone-600">{t("Betulkan di sini, atau lewati. File Anda tidak berubah.", "Correct them here, or skip them. Your file doesn't change.")}</p>
          <ul className="mt-3 divide-y divide-stone-100">
            {wrong.slice(0, SHOW).map((r) => {
              const v = kept.find((k) => k.line === r.line)!.values, first = [...new Map(r.problems.map((p) => [p.field, p])).values()];
              return (
                <li key={r.line} className="space-y-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0"><span className="block truncate font-semibold">{v.name || v.item || t("Tanpa nama", "No name")}</span><span className="text-sm text-stone-600">{t(`Baris ${r.line}`, `Row ${r.line}`)}{v.room && id !== "items" ? `, ${t("kamar", "room")} ${v.room}` : v.room ? `, ${v.room}` : ""}</span></p>
                    <button type="button" onClick={() => skip(r.line, true)} className="key key-plain key-small min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold">{t("Lewati", "Skip")}</button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {first.map((p) => (
                      <Field key={p.field} label={t(...kind.label(p.field))} htmlFor={`f-${r.line}-${p.field}`} error={t(...p.text)}>
                        <Late id={`f-${r.line}-${p.field}`} value={v[p.field] ?? ""} onDone={(x) => fix(r.line, p.field, x)} />
                      </Field>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          {wrong.length > SHOW && <p className="text-sm text-stone-600">{t(`Dan ${wrong.length - SHOW} baris lagi.`, `And ${wrong.length - SHOW} more rows.`)}</p>}
          <button type="button" onClick={() => setSkipped(new Set([...skipped, ...wrong.map((r) => r.line)]))} className="key key-plain key-small mt-2 min-h-11 rounded-lg px-4 text-sm font-semibold">{t("Lewati semuanya", "Skip them all")}</button>
        </section>
      )}

      {missing.length === 0 && ready.length > 0 && (
        <section className="slab rounded-2xl bg-white p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg"><Check className="h-5 w-5 text-emerald-700" strokeWidth={3} aria-hidden="true" />{t(`${count(ready.length)} siap`, `${count(ready.length)} ready`)}</h2>
          <ul className="mt-2 divide-y divide-stone-100">
            {(all ? ready : ready.slice(0, SHOW)).map(({ line, view: r, notes }) => (
              <li key={line} className="flex items-start gap-3 py-2.5">
                <span className="mt-0.5 min-w-12 shrink-0 rounded-lg bg-emerald-100 px-2 py-1 text-center text-sm font-bold text-emerald-900">{r!.badge || <Package className="mx-auto h-5 w-5" aria-hidden="true" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r!.title}</span>
                  <span className="block text-sm text-stone-600">{t(...r!.line)}</span>
                  {notes.map((n) => <span key={n[0]} className="block text-xs text-stone-500">{t(...n)}</span>)}</span>
                <span className="shrink-0 text-right text-sm">{r!.amount !== undefined && <span className="block font-semibold tabular-nums">{rupiah(r!.amount)}</span>}{r!.side && <span className={r!.warn ? "text-gold-700" : "text-stone-600"}>{t(...r!.side)}</span>}</span>
              </li>
            ))}
          </ul>
          {!all && ready.length > SHOW && <button type="button" onClick={() => setAll(true)} className="key key-plain key-small mt-2 min-h-11 rounded-lg px-4 text-sm font-semibold">{t(`Lihat ${ready.length - SHOW} lagi`, `See ${ready.length - SHOW} more`)}</button>}
        </section>
      )}

      {(skipped.size > 0 || gone.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/60 px-4 py-3 text-sm text-stone-600 ring-1 ring-stone-200">
          <p>{[...[...new Set(gone.map((r) => r.aside![0]))].map((why) => { const g = gone.filter((r) => r.aside![0] === why); return t(`${g.length} ${why}`, `${g.length} ${g[0].aside![1]}`); }), skipped.size ? t(`${skipped.size} baris dilewati`, `${skipped.size} rows skipped`) : ""].filter(Boolean).join(". ")}.</p>
          {skipped.size > 0 && <button type="button" onClick={() => setSkipped(new Set())} className="key key-plain key-small min-h-11 rounded-lg px-4 font-semibold">{t("Kembalikan", "Bring back")}</button>}
        </div>
      )}
      {list.length > kind.max && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t(`Paling banyak ${kind.max} baris sekali impor. Bagi filenya jadi dua.`, `At most ${kind.max} rows per import. Split the file in two.`)}</p>}

      <button type="button" disabled={busy || !ready.length || wrong.length > 0 || missing.length > 0 || list.length > kind.max}
        onClick={() => ask({ title: t(`Impor ${count(ready.length)}?`, `Import ${count(ready.length)}?`), yes: t("Ya, impor", "Yes, import"), danger: false, run: send,
          body: <ul className="list-disc space-y-1 pl-5">
            {made.rooms.length > 0 && <li>{t(`${made.rooms.length} kamar baru dibuat: `, `${made.rooms.length} new rooms are made: `)}{some(made.rooms.map((r) => r.code))}</li>}
            {kind.made && made.other.length > 0 && <li>{t(...kind.made)}: {some(made.other)}</li>}
            {kind.confirm.map((c) => <li key={c[0]}>{t(...c)}</li>)}
            <li>{t("Bisa dibatalkan dalam 7 hari.", "You can undo it within 7 days.")}</li>
          </ul> })}
        className="key key-gold inline-flex min-h-12 w-full items-center justify-center rounded-xl px-6 font-semibold sm:w-auto">
        {busy ? t("Mengimpor…", "Importing…") : wrong.length ? t("Betulkan atau lewati dulu baris di atas", "Correct or skip the rows above first") : t(`Impor ${count(ready.length)}`, `Import ${count(ready.length)}`)}
      </button>
      {popup}
    </div>
  );
}

const some = (names: string[]) => names.slice(0, 12).join(", ") + (names.length > 12 ? "…" : "");

// Checked when the owner leaves the field, so it doesn't vanish while typing.
function Late({ id, value, onDone }: { id: string; value: string; onDone: (v: string) => void }) {
  const [v, setV] = useState(value);
  return <input id={id} value={v} aria-invalid="true" autoComplete="off" className={inputClass} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== value) onDone(v); }} onKeyDown={(e) => { if (e.key === "Enter") onDone(v); }} />;
}
