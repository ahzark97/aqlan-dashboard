"use client";

import { Select } from "@/components/select";
import { useActionState, useRef, useState, useTransition } from "react";
import { ChevronDown, KeyRound, Pencil, Plus, Search, Star, X } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { CopyButton } from "@/components/copy-button";
import { Field, inputClass } from "@/components/form-fields";
import { WhatsAppLogo } from "@/components/wa-chat";
import { keepOnError } from "@/lib/submit";
import { normalizeWhatsapp } from "@/lib/phone";
import type { Lang } from "@/lib/i18n-shared";
import { BODY_MAX, FILLS, GROUPS, TOP, fillBody, fillsFor, groupOfMessage, usedFills, wrongFills, type Audience, type FillKey, type ListedMessage } from "@/lib/wa-library";
import { countMessage, resetMessage, saveMessage, saveSecrets, starMessage, type MessageState } from "./actions";

type Tenant = { id: string; room: string; name: string; phone: string };
const quiet = "key key-plain key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold";
const teal = "key key-teal key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold";

// Pick a message, see it filled in, send it on WhatsApp. The ones used most
// have the first tab; the rest is sorted by moment.
export function MessageSender({ messages, values, tenants, room, secrets, lang }: {
  messages: ListedMessage[];
  values: Partial<Record<FillKey, string>>;
  tenants: Tenant[];
  room?: string;
  secrets: { wifiName: string; wifiPassword: string; gateCode: string };
  lang: Lang;
}) {
  const t = useT();
  const [audience, setAudience] = useState<Audience>(room ? "penghuni" : "calon");
  const [key, setKey] = useState<string | null>(null);
  const [group, setGroup] = useState("top");
  const [find, setFind] = useState<string | null>(null); // null: the search field is closed
  const [who, setWho] = useState(tenants.find((x) => x.room === room)?.id ?? "");
  const [asked, setAsked] = useState<Partial<Record<FillKey, string>>>({});
  const [phone, setPhone] = useState("");
  const [own, setOwn] = useState<{ from: string; text: string } | null>(null); // the text changed by hand, for this one time
  const [editing, setEditing] = useState<"no" | "edit" | "new">("no");
  const [note, setNote] = useState<MessageState | null>(null);
  const [, start] = useTransition();

  const list = messages.filter((m) => m.audience === audience);
  const q = (find ?? "").trim().toLowerCase();
  const inGroup = (g: string) => (g === "top" ? list.slice(0, TOP) : list.filter((m) => groupOfMessage(m.key) === g));
  const tabs: [string, string][] = [["top", t("Sering dipakai", "Most used")], ...Object.entries(GROUPS[audience]).map(([g, [id, en]]): [string, string] => [g, t(id, en)]), ...(list.some((m) => m.own) ? [["own", t("Buatan sendiri", "My own")] as [string, string]] : [])];
  const shown = q ? list.filter((m) => (m.title.join(" ") + " " + m.body).toLowerCase().includes(q)) : inGroup(group);
  const message = list.find((m) => m.key === key) ?? list[0];
  const tenant = audience === "penghuni" ? tenants.find((x) => x.id === who) : undefined;
  const used = usedFills(message.body);
  const filled: Partial<Record<FillKey, string>> = { ...values, ...asked, ...(tenant ? { nama: tenant.name.split(" ")[0], kamar: tenant.room } : {}) };
  // A "nama" nobody filled in shouldn't show as a gap: "Halo Kak, …".
  const made = fillBody(filled.nama?.trim() ? message.body : message.body.replace(/ \{nama\}/g, ""), filled);
  const text = own?.from === made ? own.text : made;
  const missing = used.filter((k) => k !== "nama" && !filled[k]?.trim());
  const toFill = used.filter((k) => FILLS[k].ask && !(tenant && (k === "nama" || k === "kamar")));
  const noData = missing.filter((k) => !FILLS[k].ask);
  const typed = phone.trim() ? normalizeWhatsapp(phone) : null;
  const to = tenant?.phone ?? typed ?? "";
  const name = (m: ListedMessage) => (lang === "en" ? m.title[1] : m.title[0]);
  const label = (k: FillKey) => t(FILLS[k].id, FILLS[k].en);
  const pick = (m: ListedMessage) => {
    setKey(m.key);
    setEditing("no");
    setNote(null);
  };
  const sent = () => start(() => countMessage(message.key, audience));

  return (
    <section id="kirim" className="slab jump-target scroll-mt-6 space-y-4 rounded-2xl bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-lg">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1f7a4d] text-snow"><WhatsAppLogo className="h-5 w-5" /></span>
          {t("Pesan siap kirim", "Ready-made messages")}
        </h2>
        <div role="radiogroup" aria-label={t("Untuk siapa", "For whom")} className="grid grid-cols-2 gap-1 rounded-xl bg-seg p-1 max-sm:w-full">
          {([["calon", t("Calon penyewa", "Prospects")], ["penghuni", t("Penghuni", "Tenants")]] as const).map(([v, text]) => (
            <button key={v} type="button" role="radio" aria-checked={audience === v} onClick={() => { setAudience(v); setKey(null); setGroup("top"); setFind(null); setEditing("no"); setNote(null); }}
              className={"min-h-11 rounded-lg px-4 text-sm font-semibold " + (audience === v ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600")}>
              {text}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {find === null ? (
          <>
            {tabs.map(([g, name]) => (
              <button key={g} type="button" aria-pressed={group === g} onClick={() => { setGroup(g); const first = inGroup(g)[0]; if (first) pick(first); }}
                className={"inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-semibold ring-1 transition-colors sm:text-sm " + (group === g ? "bg-emerald-100 text-emerald-900 ring-emerald-300" : "bg-stone-50 text-stone-700 ring-stone-200")}>
                {g === "top" && <Star className="h-3.5 w-3.5 fill-gold-500 text-gold-500" aria-hidden="true" />}
                {name}
              </button>
            ))}
            <button type="button" onClick={() => setFind("")} aria-label={t("Cari pesan", "Find a message")} title={t("Cari pesan", "Find a message")} className="key key-plain key-small ml-auto grid h-11 w-11 place-items-center rounded-full"><Search className="h-4 w-4" aria-hidden="true" /></button>
          </>
        ) : (
          <>
            <label className="relative block flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" aria-hidden="true" />
              <span className="sr-only">{t("Cari pesan", "Find a message")}</span>
              <input type="search" autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("Cari di semua pesan…", "Search every message…")} className={inputClass + " pl-10"} />
            </label>
            <button type="button" onClick={() => setFind(null)} aria-label={t("Tutup pencarian", "Close search")} className="key key-plain key-small grid h-11 w-11 place-items-center rounded-full"><X className="h-4 w-4" aria-hidden="true" /></button>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {shown.map((m) => (
          <button key={m.key} type="button" aria-pressed={message.key === m.key && editing !== "new"} onClick={() => pick(m)}
            className={"key key-small inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-left text-[0.8125rem] font-semibold leading-tight sm:rounded-full sm:px-3.5 sm:text-sm " + (message.key === m.key && editing !== "new" ? "key-teal key-down" : "key-plain")}>
            {m.pinned && <Star className="h-3.5 w-3.5 fill-gold-500 text-gold-500" aria-label={t("disematkan", "starred")} />}
            {name(m)}
          </button>
        ))}
        {q && !shown.length && <p className="col-span-2 py-2 text-sm text-stone-600">{t("Tidak ada yang cocok.", "Nothing matches.")}</p>}
        <button type="button" onClick={() => { setEditing("new"); setNote(null); }} className={quiet + " px-3! sm:rounded-full! sm:px-3.5!"}>
          <Plus className="h-4 w-4" aria-hidden="true" />{t("Buat sendiri", "Write your own")}
        </button>
      </div>
      {group === "top" && !q && <p className="text-xs text-stone-600">{t("Berisi yang Anda sematkan dan paling sering dikirim.", "What you starred and send most.")}</p>}

      {note?.ok && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{note.ok}</p>}
      {note?.error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{note.error}</p>}

      {editing !== "no" ? (
        <Editor key={editing + message.key} message={editing === "edit" ? message : null} audience={audience} onDone={(s) => { setEditing("no"); setNote(s); if (s?.key) setKey(s.key); }} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <div className="grid grid-cols-2 gap-3">
            {audience === "penghuni" && (
              <div className="col-span-2">
                <Field label={t("Kirim ke", "Send to")} htmlFor="wa-tenant">
                  <Select id="wa-tenant" value={who} onChange={(e) => setWho(e.target.value)} className={inputClass}>
                    <option value="">{t("Pilih penghuni…", "Choose a tenant…")}</option>
                    {tenants.map((x) => <option key={x.id} value={x.id}>{x.room} · {x.name}</option>)}
                  </Select>
                </Field>
              </div>
            )}
            {toFill.map((k) => (
              <div key={k} className={k === "catatan" ? "col-span-2" : ""}>
                <Field label={label(k)} htmlFor={"wa-" + k}>
                  <input id={"wa-" + k} value={asked[k] ?? ""} onChange={(e) => setAsked({ ...asked, [k]: e.target.value })} maxLength={120} autoComplete="off"
                    placeholder={{ nama: "Rina", kamar: "2-1", tanggal: t("Sabtu, 9 Jan", "Saturday, 9 Jan"), jam: "10.00", catatan: message.key === "harga_naik" ? "Rp1.600.000" : t("mis. servis AC", "e.g. AC service") }[k as "nama"] ?? ""} className={inputClass} />
                </Field>
              </div>
            ))}
            {audience === "calon" && (
              <Field label={t("Nomor WA (opsional)", "WhatsApp number (optional)")} htmlFor="wa-phone" error={phone.trim() && !typed ? t("Nomornya belum benar.", "This number isn't right yet.") : null}>
                <input id="wa-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="0812…" className={inputClass} />
              </Field>
            )}
            {noData.length > 0 && (
              <p className="col-span-2 rounded-lg bg-gold-100 px-3 py-2 text-sm text-gold-700">
                {t("Belum diisi di Kozin:", "Not filled in yet:")}{" "}
                {noData.map((k, i) => (
                  <span key={k}>{i > 0 && ", "}<a href={FILLS[k].where ?? "#wa-rahasia"} className="font-semibold underline">{label(k)}</a></span>
                ))}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate font-semibold text-stone-900">{name(message)}</p>
              <span className="flex shrink-0 gap-1">
                <button type="button" aria-pressed={message.pinned} title={message.pinned ? t("Lepas sematan", "Remove the star") : t("Sematkan di depan", "Keep it in front")} aria-label={message.pinned ? t("Lepas sematan", "Remove the star") : t("Sematkan di depan", "Keep it in front")}
                  onClick={() => start(async () => { const r = await starMessage(message.key, audience, !message.pinned); if (r.error) setNote(r); })}
                  className="key key-plain key-small grid h-11 w-11 place-items-center rounded-lg text-gold-600"><Star className={"h-5 w-5 " + (message.pinned ? "fill-current" : "")} aria-hidden="true" /></button>
                <button type="button" title={t("Ubah kata-katanya", "Change the wording")} aria-label={t("Ubah kata-katanya", "Change the wording")} onClick={() => { setEditing("edit"); setNote(null); }} className="key key-plain key-small grid h-11 w-11 place-items-center rounded-lg"><Pencil className="h-5 w-5" aria-hidden="true" /></button>
              </span>
            </div>
            <div className="wa-wall rounded-xl p-3">
              <textarea aria-label={t("Isi pesan, bisa diubah sebelum dikirim", "The message, can be changed before sending")} value={text} onChange={(e) => setOwn({ from: made, text: e.target.value })}
                className="wa-bubble wa-out field-sizing-content block min-h-24 w-full resize-none text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-brand" />
            </div>
            {text.includes("…") && missing.length > 0 && <p className="text-xs font-semibold text-gold-700">{t("Masih ada yang kosong (…). Isi dulu, atau ubah langsung di pesannya.", "Something is still missing (…). Fill it in, or change it in the message itself.")}</p>}
            <div className="flex flex-wrap items-start gap-2">
              <a href={`https://wa.me/${to}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={sent} className="key key-green key-small inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold sm:flex-none">
                <WhatsAppLogo className="h-4 w-4" />{to ? t("Kirim di WhatsApp", "Send on WhatsApp") : t("Buka WhatsApp, pilih kontak", "Open WhatsApp, pick a contact")}
              </a>
              <span onClick={sent}><CopyButton text={text} label={t("Salin", "Copy")} className={quiet} /></span>
            </div>
          </div>
        </div>
      )}
      {audience === "penghuni" && <Secrets {...secrets} open={noData.some((k) => FILLS[k].private)} />}
    </section>
  );
}

function Editor({ message, audience, onDone }: { message: ListedMessage | null; audience: Audience; onDone: (s: MessageState | null) => void }) {
  const t = useT();
  const [title, setTitle] = useState(message?.title[0] ?? "");
  const [body, setBody] = useState(message?.body ?? "Halo Kak {nama}, ");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [removing, remove] = useTransition();
  const [ask, popup] = useAsk();
  const box = useRef<HTMLTextAreaElement>(null);
  const wrong = wrongFills(body, audience);
  const named = !message || message.own;
  const insert = (k: FillKey) => {
    const el = box.current!, text = `{${k}}`, at = el.selectionStart;
    setBody(body.slice(0, at) + text + body.slice(el.selectionEnd));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(at + text.length, at + text.length); });
  };
  return (
    <div className="space-y-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200 sm:p-4">
      {named ? (
        <Field label={t("Judul", "Title")} htmlFor="wa-title"><input id="wa-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={t("mis. Info parkir", "e.g. Parking details")} className={inputClass} /></Field>
      ) : <p className="font-semibold text-stone-900">{t(...message.title)}</p>}
      <textarea ref={box} aria-label={t("Isi pesan", "Message")} value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} className={inputClass + " field-sizing-content min-h-32 leading-relaxed"} />
      {wrong.length > 0 && <p className="text-xs font-semibold text-red-700">{t(`Isian tidak bisa dipakai di sini: {${wrong.join("}, {")}}`, `Fill-in can't be used here: {${wrong.join("}, {")}}`)}</p>}
      <Select aria-label={t("Tambah isian otomatis", "Add a fill-in")} value="" onChange={(e) => insert(e.target.value as FillKey)} className={inputClass + " sm:max-w-72"}>
        <option value="">+ {t("Isian otomatis (nama, harga, …)", "Fill-in (name, rent, …)")}</option>
        {fillsFor(audience).map((k) => <option key={k} value={k}>{t(FILLS[k].id, FILLS[k].en)}</option>)}
      </Select>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending || wrong.length > 0} onClick={() => start(async () => { const r = await saveMessage(message?.key ?? null, audience, title, body); if (r.error) setError(r.error); else onDone(r); })} className={teal}>
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" onClick={() => onDone(null)} className={quiet}>{t("Batal", "Cancel")}</button>
        {message && (message.own || message.changed) && (
          <button type="button" disabled={removing} onClick={() => ask({
              title: message.own ? t("Hapus pesan ini?", "Delete this message?") : t("Kembali ke kata-kata bawaan?", "Back to the original wording?"),
              body: message.own ? t("Tidak bisa dibatalkan.", "This can't be undone.") : t("Kata-kata yang Anda ubah akan hilang.", "Your changes to the wording are lost."),
              yes: message.own ? t("Ya, hapus", "Yes, delete") : t("Ya, kembalikan", "Yes, go back"),
              run: () => remove(async () => { const r = await resetMessage(message.key); if (r.error) setError(r.error); else onDone(r); }),
            })} className={quiet + " key-danger ml-auto"}>
            {removing ? t("Menghapus…", "Deleting…") : message.own ? t("Hapus pesan", "Delete message") : t("Kembali ke bawaan", "Back to the original")}
          </button>
        )}
      </div>
      {popup}
    </div>
  );
}

function Secrets({ wifiName, wifiPassword, gateCode, open }: { wifiName: string; wifiPassword: string; gateCode: string; open: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(saveSecrets, { error: null } as MessageState);
  return (
    <details id="wa-rahasia" open={open || undefined} className="group rounded-xl bg-stone-50 ring-1 ring-stone-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 text-sm font-semibold">
        <KeyRound className="h-4 w-4 text-gold-600" aria-hidden="true" />{t("WiFi dan kode gerbang", "WiFi and gate code")}
        <ChevronDown className="ml-auto h-4 w-4 text-stone-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <form onSubmit={keepOnError(action)} className="space-y-3 px-3 pb-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label={t("Nama WiFi", "WiFi name")} htmlFor="wifi_name"><input id="wifi_name" name="wifi_name" defaultValue={wifiName} maxLength={60} autoComplete="off" className={inputClass} /></Field>
          <Field label={t("Kata sandi WiFi", "WiFi password")} htmlFor="wifi_password"><input id="wifi_password" name="wifi_password" defaultValue={wifiPassword} maxLength={80} autoComplete="off" className={inputClass} /></Field>
          <Field label={t("Kode gerbang", "Gate code")} htmlFor="gate_code"><input id="gate_code" name="gate_code" defaultValue={gateCode} maxLength={60} autoComplete="off" className={inputClass} /></Field>
        </div>
        <p className="text-xs text-stone-600">{t("Hanya terlihat oleh pemilik, dan hanya dipakai di pesan untuk penghuni.", "Only owners see these, and only messages to tenants use them.")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className={teal}>{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
          {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
          {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        </div>
      </form>
    </details>
  );
}
