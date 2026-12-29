"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Ban, Download, Palette, Plus, Printer, RotateCcw, Trash2, Type } from "lucide-react";
import { Field, inputClass } from "@/components/form-fields";
import { useLang, useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { contrast, ICONS, landscape, PALETTES, restore, RULES_MAX, TEMPLATES, type IconName, type Measure, type Poster, type Rule, type TemplateId } from "@/lib/poster";
import { bodyFit, PosterIcon, PosterSheet } from "./sheet";
import type { PosterKos } from "./studio";

const area = inputClass + " no-scrollbar [field-sizing:content] leading-relaxed";
const ICON_NAME: Record<IconName, [string, string]> = { container: ["Alat makan", "Cutlery"], fridge: ["Kulkas", "Fridge"], package: ["Barang", "Box"], mold: ["Basi", "Spoiled"], cook: ["Masak", "Cooking"], fire: ["Api", "Fire"], trash: ["Sampah", "Rubbish"], toilet: ["Toilet", "Toilet"], water: ["Air", "Water"], shower: ["Siram", "Rinse"], clean: ["Bersih", "Clean"], laundry: ["Mesin cuci", "Washing machine"], smoke: ["Rokok", "Smoking"], quiet: ["Tenang", "Quiet"], clock: ["Jam", "Time"], shoe: ["Sepatu", "Shoes"], door: ["Pintu", "Door"], lock: ["Gembok", "Padlock"], key: ["Kunci", "Key"], light: ["Lampu", "Light"], plug: ["Colokan", "Plug"], fan: ["Kipas", "Fan"], pet: ["Hewan", "Pets"], guests: ["Orang", "People"], money: ["Uang", "Money"], cctv: ["CCTV", "CCTV"], wifi: ["WiFi", "WiFi"], bike: ["Sepeda", "Bicycle"], hand: ["Stop", "Stop"], heart: ["Hati", "Heart"] };

function startOf(id: TemplateId, kos: PosterKos): Poster {
  const p = TEMPLATES.find((x) => x.id === id)!.start;
  if (id === "tata-tertib") return { ...p, body: kos.rules };
  if (id === "disewakan") return { ...p, lines: kos.house ? "RUMAH\nDIKONTRAKKAN" : p.lines, sub: kos.only, phone: kos.phone };
  if (id === "wifi" && kos.guest) return { ...p, network: "Kos Melati", password: "contoh1234" };
  if (id === "wifi") return { ...p, network: kos.wifi?.name ?? "", password: kos.wifi?.password ?? "" };
  return p;
}
const keyOf = (id: TemplateId, kos: PosterKos) => `kozin:poster:${kos.guest ? "umum" : kos.name}:${id}`;
// The WiFi password never stays on the device: it comes from Kozin each time.
function readSaved(id: TemplateId, kos: PosterKos): Poster {
  const start = startOf(id, kos);
  try { return restore(JSON.parse(localStorage.getItem(keyOf(id, kos)) ?? "null"), start); } catch { return start; }
}
function save(id: TemplateId, kos: PosterKos, p: Poster) {
  try { localStorage.setItem(keyOf(id, kos), JSON.stringify({ ...p, network: undefined, password: undefined })); } catch {}
}

// Kozin's heading letters, by the name the page knows them by.
const family = () => getComputedStyle(document.documentElement).getPropertyValue("--font-rh-display").trim() || getComputedStyle(document.body).getPropertyValue("--font-rh-display").trim() || "sans-serif";

// How wide words are, remembered at size 100: it grows evenly with the size.
function measurer(font: string): Measure {
  const ctx = document.createElement("canvas").getContext("2d")!, seen = new Map<string, number>();
  return (text, size, bold) => {
    const k = (bold ? "b" : "r") + text;
    let w = seen.get(k);
    if (w === undefined) { ctx.font = `${bold ? 800 : 500} 100px ${font}`; seen.set(k, (w = ctx.measureText(text).width)); }
    return (w * size) / 100;
  };
}

export function Editor({ kos }: { kos: PosterKos }) {
  const t = useT(), lang = useLang();
  const [id, setId] = useState<TemplateId>("kulkas");
  const [p, setP] = useState<Poster>(() => readSaved("kulkas", kos));
  const [font, setFont] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState<{ at: number; value: string } | null>(null); // a rule as it is typed, line breaks and all
  const [ask, popup] = useAsk();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = family();
    Promise.all([document.fonts.load(`800 40px ${f}`), document.fonts.load(`500 40px ${f}`)]).finally(() => setFont(f));
  }, []);
  const measure = useMemo(() => measurer(font ?? "sans-serif"), [font]);

  const change = (patch: Partial<Poster>) => { const next = { ...p, ...patch }; setP(next); save(id, kos, next); };
  const pick = (next: TemplateId) => { setId(next); setP(readSaved(next, kos)); setError(null); };
  const setRule = (i: number, patch: Partial<Rule>) => change({ rules: p.rules.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const move = (i: number, by: number) => { const rules = [...p.rules]; [rules[i], rules[i + by]] = [rules[i + by], rules[i]]; change({ rules }); };
  // The WiFi sign is for accounts: visitors see a sample of it.
  const locked = Boolean(kos.guest) && id === "wifi";
  const wide = landscape(p.kind), name = TEMPLATES.find((x) => x.id === id)!.name;
  const changed = JSON.stringify(p) !== JSON.stringify(startOf(id, kos));
  const faint = contrast(p.colors.accent, p.colors.main) < 3 && p.kind !== "sign";
  const long = font !== null && p.kind === "text" && !bodyFit(p.body, measure).fits;

  async function download() {
    setBusy(true); setError(null);
    try { await savePicture(box.current!.querySelector("svg")!, font!, wide, `poster-${id}.png`); } catch { setError(t("Gambarnya belum jadi. Coba lagi, atau pakai Cetak.", "The picture wasn't made. Try again, or use Print.")); }
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      <div role="group" aria-label={t("Pilih poster", "Choose a poster")} className="grid grid-cols-3 gap-2 sm:grid-cols-5 print:hidden">
        {TEMPLATES.map((x) => (
          <button key={x.id} type="button" aria-pressed={id === x.id} onClick={() => pick(x.id)}
            className={"key flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl px-1.5 py-2 text-center text-xs font-semibold leading-tight sm:text-sm " + (id === x.id ? "key-teal key-down" : "key-plain")}>
            <PosterIcon name={x.start.kind === "rent" ? "door" : x.start.kind === "text" ? "key" : x.start.kind === "wifi" ? "wifi" : x.id === "dapur" ? "cook" : x.id === "toilet" ? "toilet" : x.id === "kulkas" ? "fridge" : x.start.icon} size={24} />
            {t(x.name[0], x.name[1])}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.05fr] print:hidden">
        <div className="space-y-3 lg:sticky lg:top-6 lg:order-last">
          <div ref={box} className={"mx-auto overflow-hidden rounded-lg shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)] ring-1 ring-black/10 " + (wide ? "" : "max-w-72 sm:max-w-80 lg:max-w-sm")}>
            {font ? <PosterSheet p={p} kos={kos} measure={measure} font={font} className="block h-auto w-full" /> : <div className={"w-full animate-pulse bg-stone-200 " + (wide ? "aspect-[297/210]" : "aspect-[210/297]")} />}
          </div>
          {!locked && <div className="flex flex-wrap justify-center gap-2">
            <button type="button" disabled={!font} onClick={() => window.print()} className="key key-teal inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold"><Printer className="h-5 w-5" aria-hidden="true" />{t("Cetak atau PDF", "Print or PDF")}</button>
            <button type="button" disabled={!font || busy} onClick={download} className="key key-plain inline-flex min-h-12 items-center gap-2 rounded-xl px-5 font-semibold"><Download className="h-5 w-5" aria-hidden="true" />{busy ? t("Menyiapkan…", "Preparing…") : t("Gambar", "Picture")}</button>
          </div>}
          {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
          {!locked && <p className="text-center text-xs text-stone-600">{wide ? t("A4 mendatar. Untuk PDF, pilih \"Simpan sebagai PDF\" di jendela cetak.", "A4 landscape. For a PDF, choose \"Save as PDF\" in the print window.") : t("A4 tegak. Untuk PDF, pilih \"Simpan sebagai PDF\" di jendela cetak.", "A4 portrait. For a PDF, choose \"Save as PDF\" in the print window.")}</p>}
        </div>

        {locked && (
          <div className="slab space-y-3 rounded-2xl bg-white p-5">
            <h2 className="text-lg">{t("Contoh kartu WiFi", "A sample WiFi card")}</h2>
            <p className="text-sm leading-relaxed text-stone-700">{t("Kartu ini memakai nama dan kata sandi WiFi yang tersimpan di akun Anda. Penghuni tinggal mengarahkan kamera, langsung tersambung. Akunnya gratis.", "This card uses the WiFi name and password saved in your account. Tenants point their camera at it and are connected. The account is free.")}</p>
            <a href={kos.join} className="key key-gold inline-flex min-h-12 items-center rounded-xl px-6 font-semibold">{t("Daftar gratis", "Sign up free")}</a>
          </div>
        )}
        {!locked && <div className="space-y-3">
          <Section Icon={Type} title={t("Tulisan", "Words")} tone="bg-cat-online text-cat-online-ink" action={changed && (
            <button type="button" onClick={() => ask({ title: t(`Kembalikan "${name[0]}" ke awal?`, `Put "${name[1]}" back to the start?`), body: t("Tulisan dan warna yang Anda ubah di poster ini hilang.", "The words and colours you changed on this poster are lost."), yes: t("Ya, kembalikan", "Yes, put back"), run: () => { try { localStorage.removeItem(keyOf(id, kos)); } catch {} setP(startOf(id, kos)); } })}
              className="key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold"><RotateCcw className="h-4 w-4" aria-hidden="true" />{t("Awal", "Reset")}</button>
          )}>
            {(p.kind === "rules" || p.kind === "text" || p.kind === "wifi") && (
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Judul", "Heading")} htmlFor="po-t1"><input id="po-t1" value={p.title} maxLength={24} onChange={(e) => change({ title: e.target.value })} className={inputClass} /></Field>
                <Field label={t("Judul berwarna", "Coloured heading")} htmlFor="po-t2"><input id="po-t2" value={p.title2} maxLength={24} onChange={(e) => change({ title2: e.target.value })} className={inputClass} /></Field>
              </div>
            )}
            {p.kind === "rules" && (
              <>
                <ul className="space-y-2">
                  {p.rules.map((x, i) => (
                    <li key={i} className="space-y-2 rounded-xl bg-stone-50 p-2 ring-1 ring-stone-200">
                      <div className="flex gap-2">
                        <IconPick value={x.icon} onPick={(icon) => setRule(i, { icon })} />
                        <textarea value={typing?.at === i ? typing.value : x.text + (x.small ? "\n" + x.small : "")} rows={2} maxLength={160} aria-label={t(`Aturan ${i + 1}`, `Rule ${i + 1}`)} onBlur={() => setTyping(null)}
                          onChange={(e) => { const [text, ...rest] = e.target.value.split("\n"); setTyping({ at: i, value: e.target.value }); setRule(i, { text, small: rest.join(" ").trim() }); }} className={area + " min-w-0 flex-1"} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <NoSwitch on={x.no} set={(no) => setRule(i, { no })} />
                        <span className="flex gap-1">
                          <Small label={t(`Naikkan aturan ${i + 1}`, `Move rule ${i + 1} up`)} off={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" aria-hidden="true" /></Small>
                          <Small label={t(`Turunkan aturan ${i + 1}`, `Move rule ${i + 1} down`)} off={i === p.rules.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" aria-hidden="true" /></Small>
                          <Small label={t(`Hapus aturan ${i + 1}`, `Delete rule ${i + 1}`)} off={p.rules.length === 1} danger onClick={() => change({ rules: p.rules.filter((_, k) => k !== i) })}><Trash2 className="h-4 w-4" aria-hidden="true" /></Small>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-stone-600">{t("Tekan Enter untuk menambah tulisan kecil di bawah aturan.", "Press Enter to add smaller words under a rule.")}</p>
                {p.rules.length < RULES_MAX && <button type="button" onClick={() => change({ rules: [...p.rules, { icon: "hand", no: false, text: t("Aturan baru", "New rule"), small: "" }] })} className="key key-plain key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold"><Plus className="h-4 w-4" aria-hidden="true" />{t("Tambah aturan", "Add a rule")}</button>}
              </>
            )}
            {p.kind === "text" && (
              <Field label={t("Isi", "Text")} htmlFor="po-body">
                <textarea id="po-body" value={p.body} rows={10} maxLength={8000} onChange={(e) => change({ body: e.target.value })} className={area + " max-h-96 overflow-y-auto"} />
                {long && <p role="alert" className="mt-1 text-sm text-red-700">{t("Terlalu panjang untuk satu lembar. Pendekkan dulu teksnya.", "Too long for one page. Shorten the text first.")}</p>}
              </Field>
            )}
            {(p.kind === "sign" || p.kind === "rent") && (
              <>
                <div className="flex gap-2">
                  {p.kind === "sign" && <IconPick value={p.icon} onPick={(icon) => change({ icon })} />}
                  <textarea value={p.lines} rows={3} maxLength={90} aria-label={t("Tulisan besar, satu baris satu kalimat", "Large text, one line each")} onChange={(e) => change({ lines: e.target.value.split("\n").slice(0, 4).join("\n") })} className={area + " min-w-0 flex-1 font-semibold"} />
                </div>
                <div className={p.kind === "rent" ? "grid grid-cols-2 gap-3" : ""}>
                  <Field label={t("Tulisan kecil (opsional)", "Smaller text (optional)")} htmlFor="po-sub"><input id="po-sub" value={p.sub} maxLength={40} onChange={(e) => change({ sub: e.target.value })} className={inputClass} /></Field>
                  {p.kind === "rent" && <Field label={t("Nomor telepon", "Phone number")} htmlFor="po-phone"><input id="po-phone" value={p.phone} inputMode="tel" maxLength={24} onChange={(e) => change({ phone: e.target.value })} className={inputClass} /></Field>}
                </div>
                {p.kind === "sign" && (
                  <div className="flex flex-wrap gap-2">
                    <NoSwitch on={p.no} set={(no) => change({ no })} />
                    <button type="button" aria-pressed={p.stripes} onClick={() => change({ stripes: !p.stripes })} className={"key key-small min-h-11 rounded-lg px-3 text-sm font-semibold " + (p.stripes ? "key-teal key-down" : "key-plain")}>{t("Garis peringatan", "Warning stripes")}</button>
                  </div>
                )}
              </>
            )}
            {p.kind === "wifi" && (
              <>
                {kos.wifiAt && !kos.wifi && <p className="rounded-xl bg-gold-50 px-3 py-2.5 text-sm text-gold-700 ring-1 ring-gold-200">{t("WiFi kos belum disimpan. ", "The kos's WiFi isn't saved yet. ")}<a href={kos.wifiAt} className="font-semibold underline">{t("Simpan sekali", "Save it once")}</a>{t(", lalu kartu ini dan pesan WhatsApp terisi sendiri.", ", then this card and the WhatsApp messages fill themselves in.")}</p>}
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Nama WiFi", "WiFi name")} htmlFor="po-net"><input id="po-net" value={p.network} maxLength={60} autoComplete="off" onChange={(e) => setP({ ...p, network: e.target.value })} className={inputClass} /></Field>
                  <Field label={t("Kata sandi", "Password")} htmlFor="po-pass"><input id="po-pass" value={p.password} maxLength={80} autoComplete="off" onChange={(e) => setP({ ...p, password: e.target.value })} className={inputClass} /></Field>
                </div>
                <p className="text-xs text-stone-600">{t("Tempel di dalam kos, bukan di depan: siapa pun yang memindainya bisa memakai WiFi Anda.", "Put it up inside, not out front: anyone who scans it can use your WiFi.")}</p>
              </>
            )}
          </Section>

          <Section Icon={Palette} title={t("Warna", "Colours")} tone="bg-cat-pay text-cat-pay-ink">
            <div role="group" aria-label={t("Paduan warna", "Colour sets")} className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-4 xl:grid-cols-8">
              {PALETTES.map((x) => {
                const on = JSON.stringify(x.colors) === JSON.stringify(p.colors);
                return (
                  <button key={x.name[0]} type="button" aria-pressed={on} aria-label={t(x.name[0], x.name[1])} title={t(x.name[0], x.name[1])} onClick={() => change({ colors: x.colors })}
                    className={"key key-plain relative h-12 min-w-11 overflow-hidden rounded-xl p-1 " + (on ? "outline-3 outline-offset-2 outline-gold-500" : "")}>
                    <span aria-hidden="true" className="grid h-full grid-cols-[2fr_1fr_1fr] overflow-hidden rounded-lg ring-1 ring-black/15"><span style={{ background: x.colors.main }} /><span style={{ background: x.colors.accent }} /><span style={{ background: x.colors.paper }} /></span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([["main", t("Utama", "Main")], ["accent", t("Aksen", "Accent")], ["paper", t("Kertas", "Paper")]] as const).map(([k, label]) => (
                <label key={k} className="key key-plain key-small flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm font-semibold">
                  <input type="color" value={p.colors[k]} onChange={(e) => change({ colors: { ...p.colors, [k]: e.target.value } })} className="h-7 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
                  {label}
                </label>
              ))}
            </div>
            {faint && <p className="text-xs text-stone-600">{t("Aksennya terlalu mirip warna utama, jadi tulisannya diganti supaya tetap terbaca.", "The accent is too close to the main colour, so those words use another colour to stay readable.")}</p>}
          </Section>
          <p className="px-1 text-xs text-stone-600">{t("Perubahan tersimpan di perangkat ini.", "Changes are kept on this device.")} {!kos.logo && !kos.guest && t("Logo kos muncul di poster setelah Anda mengunggahnya di Data Kos.", "Your logo appears on posters once you upload it in Kos Details.")}</p>
        </div>}
      </div>
      {popup}
      {font && createPortal(
        <div className="poster-print" lang={lang}>
          <style>{`.poster-print{display:none}@media print{@page{size:A4 ${wide ? "landscape" : "portrait"};margin:0}html,body{margin:0!important;padding:0!important;height:auto!important;background:#fff!important}body>*:not(.poster-print){display:none!important}.poster-print{display:block!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.poster-print svg.page{display:block;width:${wide ? "297mm" : "210mm"};height:${wide ? "209.5mm" : "296.5mm"}}}`}</style>
          <PosterSheet p={p} kos={kos} measure={measure} font={font} className="page" />
        </div>, document.body)}
    </div>
  );
}

function Section({ Icon, title, tone, action, children }: { Icon: typeof Type; title: string; tone: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="slab space-y-3 rounded-2xl bg-white p-4 sm:p-5">
      <div className="flex min-h-11 items-center gap-3">
        <span aria-hidden="true" className={"grid h-10 w-10 shrink-0 place-items-center rounded-xl " + tone}><Icon className="h-5 w-5" /></span>
        <h2 className="flex-1 text-base">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Small({ label, off, danger, onClick, children }: { label: string; off: boolean; danger?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} title={label} disabled={off} onClick={onClick} className={"key key-plain key-small grid h-11 w-11 place-items-center rounded-lg disabled:opacity-40 " + (danger ? "key-danger" : "")}>{children}</button>;
}

function NoSwitch({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  const t = useT();
  return (
    <button type="button" aria-pressed={on} onClick={() => set(!on)} className={"key key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold " + (on ? "key-red key-down" : "key-plain")}>
      <Ban className="h-4 w-4" aria-hidden="true" />{t("Dilarang", "Forbidden")}
    </button>
  );
}

// The picture for a rule: tap to see them all.
function IconPick({ value, onPick }: { value: IconName; onPick: (i: IconName) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) box.current?.showModal(); }, [open]);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} aria-label={t(`Ganti gambar: ${ICON_NAME[value][0]}`, `Change the picture: ${ICON_NAME[value][1]}`)} className="key key-plain key-small grid h-14 w-14 shrink-0 place-items-center rounded-xl"><PosterIcon name={value} size={28} /></button>
      {open && (
        <dialog ref={box} aria-label={t("Pilih gambar", "Choose a picture")} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-4 text-stone-900 shadow-2xl backdrop:bg-black/60 motion-safe:animate-[pop-in_160ms_ease-out]">
          <p className="mb-3 font-display text-lg font-bold">{t("Pilih gambar", "Choose a picture")}</p>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {ICONS.map((i) => <button key={i} type="button" aria-pressed={i === value} aria-label={t(ICON_NAME[i][0], ICON_NAME[i][1])} title={t(ICON_NAME[i][0], ICON_NAME[i][1])} onClick={() => { onPick(i); box.current?.close(); }} className={"key key-small grid aspect-square min-h-11 place-items-center rounded-xl " + (i === value ? "key-teal key-down" : "key-plain")}><PosterIcon name={i} size={24} /></button>)}
          </div>
        </dialog>
      )}
    </>
  );
}

// ---- the picture
async function asData(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = fail; r.readAsDataURL(blob); });
}
// A drawing turned into a picture can't use the page's letters, so they go in with it.
async function letters(font: string): Promise<string> {
  const want = font.split(",")[0].replace(/["']/g, "").trim();
  const out: string[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule) || r.style.getPropertyValue("font-family").replace(/["']/g, "") !== want) continue;
      const src = r.style.getPropertyValue("src").match(/url\(["']?([^"')]+)/)?.[1], range = r.style.getPropertyValue("unicode-range");
      if (!src || (range && !/U\+0(000)?-/i.test(range))) continue; // the usual Latin letters
      out.push(`@font-face{font-family:"${want}";font-weight:${r.style.getPropertyValue("font-weight") || "300 900"};src:url(${await asData(new URL(src, sheet.href ?? location.href).href)})}`);
    }
  }
  return out.join("");
}
async function savePicture(svg: SVGSVGElement, font: string, wide: boolean, name: string) {
  const [w, h] = wide ? [3508, 2480] : [2480, 3508]; // A4 at 300 dots an inch
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", String(w)); copy.setAttribute("height", String(h));
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = await letters(font);
  copy.prepend(style);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    await img.decode().catch(() => {});
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!png) throw new Error("no picture");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(png); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  } finally { URL.revokeObjectURL(url); }
}
