"use client";

import { waChat } from "@/lib/wa-link";
import Link from "next/link";
import { ProTag } from "@/components/plan-tag";
import { Select } from "@/components/select";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Ban, CalendarDays, ChevronDown, DoorOpen, House, LifeBuoy, MessageCircleQuestionMark, Images, KeyRound, Megaphone, Pencil, PenLine, Plus, RefreshCw, ScrollText, Search, Send, SlidersHorizontal, Star, Trash2, UserSearch, Users, X, type LucideIcon } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { useAsk } from "@/components/popup";
import { light } from "@/components/scroll-to-hash";
import { CopyButton } from "@/components/copy-button";
import { Field, inputClass } from "@/components/form-fields";
import { WhatsAppLogo } from "@/components/wa-chat";
import { normalizeWhatsapp } from "@/lib/phone";
import type { Lang } from "@/lib/i18n-shared";
import { BODY_MAX, FILLS, GROUPS, TOP, fillBody, unfill, fillsFor, forGroup, groupOfMessage, usedFills, wifiText, wrongFills, type Audience, type FillKey, type ListedMessage } from "@/lib/wa-library";
import { tidyNote, tidyTime } from "@/lib/wa-format";
import { countMessage, resetMessage, saveMessage, starMessage, type MessageState } from "./actions";
import type { KosPhoto } from "./load-photos";
import { Photos } from "./photos";
import { SendAll, SendGroup } from "./send-buttons";
import { SecretsForm, type SecretValues } from "./secrets-form";

type Tenant = { id: string; room: string; floor: number; name: string; phone: string };
const quiet = "key key-plain key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold";
const teal = "key key-teal key-small inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold";

// A group is a tab with a picture; a message is a button. They never look alike.
const ICON: Record<string, LucideIcon> = { top: Star, info: House, tanya: MessageCircleQuestionMark, survei: CalendarDays, booking: KeyRound, tolak: Ban, baru: DoorOpen, kabar: Megaphone, bantuan: LifeBuoy, aturan: ScrollText, sewa: RefreshCw, own: PenLine };

// What to write under "Keterangan", for the messages where it isn't obvious.
const HINT: Record<string, [string, string]> = {
  harga_naik: ["Rp1.600.000", "Rp1.600.000"],
  tamu_calon: ["sampai jam 22.00, tamu pria di teras", "until 22.00, men on the terrace"],
  parkir: ["motor gratis, mobil belum ada tempat", "motorbikes free, no space for cars"],
  nego: ["potongan kalau bayar 3 bulan sekaligus", "a discount for 3 months at once"],
  foto_ulang: ["foto KTP", "the ID photo"],
  pindahan: ["mobil bisa berhenti di depan gerbang", "a car can stop at the gate"],
  aturan_baru: ["tamu menginap Rp50.000 per malam", "overnight guests Rp50.000 a night"],
  keluhan: ["atap rembes", "leaking ceiling"], keluhan_selesai: ["atap yang rembes", "the leaking ceiling"],
  barang_menyusul: ["rak sepatu", "the shoe rack"],
  kamar_harian: ["Rp200.000 per hari untuk 2 orang", "Rp200.000 a day for 2 people"],
  sehari_hari: ["laundry 2 menit jalan kaki dari kos", "laundry 2 minutes' walk away"],
  token_isi: ["nomor 5 dari kiri", "number 5 from the left"],
};

// Pick a message, see it filled in, send it on WhatsApp. The ones used most
// have the first tab; the rest is sorted by moment.
export function MessageSender({ messages, values, tenants, vacant, room, secrets, photos, pro, house, buttons, lang }: {
  messages: ListedMessage[];
  values: Partial<Record<FillKey, string>>;
  tenants: Tenant[];
  vacant: boolean; // a room is empty now
  room?: string;
  secrets: SecretValues | null;
  photos: KosPhoto[];
  pro: boolean; // photos, everyone at once and groups come with Pro
  house: boolean;
  buttons: ReactNode; // the wording behind Kozin's own WhatsApp buttons
  lang: Lang;
}) {
  const t = useT();
  const [audience, setAudience] = useState<Audience>(!room && vacant ? "calon" : "penghuni") // someone may be asking about the empty room;
  const [mode, setMode] = useState<"kirim" | "tombol">("kirim");
  // A link to the wording (#s-templates, from the search in Pengaturan) opens that part.
  useEffect(() => {
    const go = () => { if (location.hash !== "#s-templates") return; setMode("tombol"); requestAnimationFrame(() => document.getElementById("kirim")?.scrollIntoView({ block: "start" })); };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  const [key, setKey] = useState<string | null>(null);
  const [group, setGroup] = useState("top");
  const [find, setFind] = useState<string | null>(null); // null: the search field is closed
  const [who, setWho] = useState(tenants.find((x) => x.room === room)?.id ?? "");
  const [typedIn, setAsked] = useState<Partial<Record<FillKey, string>>>({});
  // Times read 17.00 and amounts 10.000, however they were typed.
  const asked = { ...typedIn, ...(typedIn.jam ? { jam: tidyTime(typedIn.jam) } : {}), ...(typedIn.catatan ? { catatan: tidyNote(typedIn.catatan) } : {}) };
  const [phone, setPhone] = useState("");
  const [own, setOwn] = useState<{ from: string; text: string } | null>(null); // the text changed by hand, for this one time
  const [editing, setEditing] = useState<"no" | "edit" | "new">("no");
  const [draft, setDraft] = useState<string | null>(null); // a change by hand, on its way to being kept
  const [note, setNote] = useState<MessageState | null>(null);
  const [, start] = useTransition();
  const [ask, popup] = useAsk();

  const list = messages.filter((m) => m.audience === audience);
  const q = (find ?? "").trim().toLowerCase();
  const inGroup = (g: string) => (g === "top" ? list.slice(0, TOP) : list.filter((m) => groupOfMessage(m.key) === g));
  const tabs: [string, string][] = [["top", t("Sering dipakai", "Most used")], ...Object.entries(GROUPS[audience]).map(([g, [id, en]]): [string, string] => [g, t(id, en)]), ...(list.some((m) => groupOfMessage(m.key) === "own") ? [["own", t("Buatan sendiri", "My own")] as [string, string]] : [])];
  const shown = q ? list.filter((m) => (m.title.join(" ") + " " + m.body).toLowerCase().includes(q)) : inGroup(group);
  const message = list.find((m) => m.key === key) ?? list[0];
  const tenant = audience === "penghuni" ? tenants.find((x) => x.id === who) : undefined;
  const used = usedFills(message.body);
  const wifiOf = (floor: number | null) => (secrets ? wifiText({ name: secrets.wifiName, password: secrets.wifiPassword }, secrets.more ?? [], floor, house) : "");
  const filled: Partial<Record<FillKey, string>> = { ...values, wifi: wifiOf(tenant?.floor ?? null), ...asked, ...(tenant ? { nama: tenant.name.split(" ")[0], kamar: tenant.room } : {}) };
  // A "nama" nobody filled in shouldn't show as a gap: "Halo Kak, …".
  const write = (v: Partial<Record<FillKey, string>>) => fillBody(v.nama?.trim() ? message.body : message.body.replace(/ \{nama\}/g, ""), v);
  const everyone = audience === "penghuni" && who === "all", toGroup = audience === "penghuni" && who === "group";
  const people = everyone ? tenants.map((x) => ({ ...x, text: write({ ...values, ...asked, nama: x.name.split(" ")[0], kamar: x.room, wifi: wifiOf(x.floor) }) })) : [];
  const made = toGroup ? fillBody(forGroup(message.body), filled) : everyone ? (people[0]?.text ?? "") : write(filled);
  const text = own?.from === made && !everyone ? own.text : made;
  const missing = used.filter((k) => k !== "nama" && !(everyone && k === "kamar") && !filled[k]?.trim());
  const toFill = used.filter((k) => FILLS[k].ask && !((tenant || everyone) && (k === "nama" || k === "kamar")) && !(toGroup && k === "nama"));
  const noData = missing.filter((k) => !FILLS[k].ask);
  const typed = phone.trim() ? normalizeWhatsapp(phone) : null;
  const to = tenant?.phone ?? typed ?? "";
  const name = (m: ListedMessage) => (lang === "en" ? m.title[1] : m.title[0]);
  const label = (k: FillKey) => t(FILLS[k].id, FILLS[k].en);
  const pick = (m: ListedMessage) => {
    // Found by searching: show where it is.
    if (find !== null) requestAnimationFrame(() => { const box = document.getElementById("wa-isi"); if (box) { box.scrollIntoView({ block: "nearest" }); light(box); } });
    setKey(m.key);
    setEditing("no");
    setNote(null);
  };
  const sent = () => start(() => countMessage(message.key, audience));

  return (
    <section id="kirim" className="slab jump-target scroll-mt-6 space-y-4 rounded-2xl bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="flex items-center gap-2.5 text-lg">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1f7a4d] text-snow"><WhatsAppLogo className="h-5 w-5" /></span>
          {t("Pesan WhatsApp", "WhatsApp messages")}
        </h2>
        <div role="tablist" aria-label={t("Pesan WhatsApp", "WhatsApp messages")} className="grid grid-cols-2 gap-1 rounded-xl bg-seg p-1 max-sm:w-full">
          {([["kirim", t("Kirim pesan", "Send a message"), Send], ["tombol", t("Teks tombol", "Button texts"), SlidersHorizontal]] as const).map(([v, text, Icon]) => (
            <button key={v} type="button" role="tab" aria-selected={mode === v} onClick={() => setMode(v)}
              className={"inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold sm:px-4 " + (mode === v ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600")}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{text}
            </button>
          ))}
        </div>
      </div>

      <div hidden={mode !== "tombol"} id="s-templates" className="jump-target scroll-mt-6">{buttons}</div>
      <div hidden={mode !== "kirim"} className="space-y-4">
      <p className="text-sm text-stone-600">{t("Pilih pesan, isi yang kosong, lalu kirim dari sini.", "Pick a message, fill in the blanks and send it from here.")}</p>
      <div className="flex items-center gap-2">
        {find === null ? (
          <>
            <span id="wa-untuk" className="shrink-0 text-sm font-medium text-stone-600">{t("Untuk", "For")}</span>
            <div role="radiogroup" aria-labelledby="wa-untuk" className="grid flex-1 grid-cols-2 gap-1 rounded-xl bg-seg p-1 sm:max-w-88">
              {([["calon", t("Calon", "Prospect"), UserSearch], ["penghuni", t("Penghuni", "Tenant"), Users]] as const).map(([v, text, Icon]) => (
                <button key={v} type="button" role="radio" aria-checked={audience === v} onClick={() => { setAudience(v); setKey(null); setGroup("top"); setEditing("no"); setNote(null); }}
                  className={"inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold sm:px-4 " + (audience === v ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600")}>
                  <Icon className="h-4 w-4 shrink-0 max-sm:hidden" aria-hidden="true" /><span className="whitespace-nowrap">{text}{v === "calon" && lang === "id" && <span className="max-sm:sr-only"> penyewa</span>}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <label className="relative block flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" aria-hidden="true" />
            <span className="sr-only">{t("Cari pesan", "Find a message")}</span>
            <input type="search" autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("Cari di semua pesan…", "Search every message…")} className={inputClass + " pl-10"} />
          </label>
        )}
        <button type="button" onClick={() => setFind(find === null ? "" : null)} aria-label={find === null ? t("Cari pesan", "Find a message") : t("Tutup pencarian", "Close search")} title={find === null ? t("Cari pesan", "Find a message") : undefined} className="key key-plain key-small grid h-11 w-11 shrink-0 place-items-center rounded-lg sm:ml-auto">
          {find === null ? <Search className="h-4 w-4" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => { setFind(null); setEditing("new"); setNote(null); }} aria-label={t("Buat pesan", "New message")} title={t("Buat pesan", "New message")} className="key key-soft key-small inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold sm:px-3">
          <Plus className="h-4 w-4" aria-hidden="true" /><span className="max-sm:sr-only">{t("Buat pesan", "New message")}</span>
        </button>
      </div>

      {/* Groups: tabs with a picture, on one line; on a phone two lines from the seventh on. */}
      <div role="group" aria-label={t("Kategori", "Category")} style={{ gridTemplateColumns: `repeat(${tabs.length > 6 ? 4 : tabs.length}, minmax(0, 1fr))` }} className="grid border-b border-stone-200 sm:flex sm:gap-1">
        {tabs.map(([g, name]) => {
          const Icon = ICON[g];
          const on = group === g && find === null;
          return (
            <button key={g} type="button" aria-pressed={on} onClick={() => { setFind(null); setGroup(g); const first = inGroup(g)[0]; if (first) pick(first); }}
              className={"-mb-px flex min-h-14 flex-col items-center gap-1 rounded-t-lg border-b-2 px-0.5 py-2 text-center text-[0.6875rem] font-semibold leading-tight sm:min-h-11 sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm " + (on ? "border-emerald-600 text-emerald-800" : "border-transparent text-stone-600")}>
              <Icon className={"h-4 w-4 shrink-0 " + (g === "top" ? "fill-gold-500 text-gold-500" : "")} aria-hidden="true" />
              {name}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {shown.map((m) => {
            const on = message.key === m.key && editing !== "new";
            return (
              <button key={m.key} type="button" aria-pressed={on} onClick={() => pick(m)}
                className={"key key-small flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-1.5 text-left text-[0.8125rem] font-semibold leading-tight sm:text-sm " + (on ? "key-on key-down" : "key-plain")}>
                <span className="min-w-0 flex-1">{name(m)}</span>
                {m.pinned && <Star className="h-3.5 w-3.5 shrink-0 fill-gold-500 text-gold-500" aria-label={t("disematkan", "starred")} />}
              </button>
            );
          })}
        </div>
        {!shown.length && <p className="py-2 text-sm text-stone-600">{q ? t("Tidak ada yang cocok.", "Nothing matches.") : t("Belum ada pesan di sini.", "No messages here yet.")}</p>}
      </div>

      {note?.ok && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{note.ok}</p>}
      {note?.error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{note.error}</p>}

      {editing !== "no" ? (
        <Editor key={editing + message.key} message={editing === "edit" ? message : null} audience={audience} group={group} draft={draft} onDone={(s) => { setEditing("no"); setDraft(null); if (s) setOwn(null); setNote(s); if (s?.key) { setKey(s.key); setFind(null); setGroup(groupOfMessage(s.key)); } }} />
      ) : (
        <div className="grid gap-4 border-t border-stone-200 pt-4 lg:grid-cols-2 lg:items-start">
          <div className="grid grid-cols-2 gap-3">
            {audience === "penghuni" && (
              <div className="col-span-2">
                <Field label={t("Kirim ke", "Send to")} htmlFor="wa-tenant">
                  <Select id="wa-tenant" value={who} onChange={(e) => setWho(e.target.value)} className={inputClass}>
                    <option value="">{t("Pilih penghuni…", "Choose a tenant…")}</option>
                    {tenants.length > 1 && <option value="all">{pro ? t(`Semua penghuni (${tenants.length}), satu per satu`, `Every tenant (${tenants.length}), one by one`) : t(`Semua penghuni (${tenants.length}) · Pro`, `Every tenant (${tenants.length}) · Pro`)}</option>}
                    <option value="group">{t("Grup WhatsApp", "A WhatsApp group")}{!pro && " · Pro"}</option>
                    {tenants.map((x) => <option key={x.id} value={x.id}>{x.room} · {x.name}</option>)}
                  </Select>
                </Field>
              </div>
            )}
            {toFill.map((k) => (
              <div key={k} className={k === "catatan" ? "col-span-2" : ""}>
                <Field label={label(k)} htmlFor={"wa-" + k}>
                  <input id={"wa-" + k} value={typedIn[k] ?? ""} onChange={(e) => setAsked({ ...typedIn, [k]: e.target.value })} onBlur={() => setAsked(asked)} maxLength={120} autoComplete="off"
                    placeholder={{ nama: "Rina", kamar: "2-1", tanggal: t("Sabtu, 9 Jan", "Saturday, 9 Jan"), jam: "10.00", catatan: HINT[message.key] ? t("mis. ", "e.g. ") + t(...HINT[message.key]) : t("mis. servis AC", "e.g. AC service") }[k as "nama"] ?? ""} className={inputClass} />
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
                {message.own && (
                  <button type="button" title={t("Hapus pesan", "Delete message")} aria-label={t("Hapus pesan", "Delete message")} className="key key-plain key-danger key-small grid h-11 w-11 place-items-center rounded-lg"
                    onClick={() => ask({ title: t(`Hapus "${name(message)}"?`, `Delete "${name(message)}"?`), body: t("Tidak bisa dibatalkan.", "This can't be undone."), yes: t("Ya, hapus", "Yes, delete"), run: () => start(async () => { const r = await resetMessage(message.key); setNote(r); if (!r.error) { setKey(null); setGroup("top"); } }) })}>
                    <Trash2 className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </span>
            </div>
            <div id="wa-isi" className="wa-wall scroll-mb-28 rounded-xl p-3">
              <textarea aria-label={t("Isi pesan, bisa diubah sebelum dikirim", "The message, can be changed before sending")} value={text} readOnly={everyone} onChange={(e) => setOwn({ from: made, text: e.target.value })}
                className="wa-bubble wa-out field-sizing-content block min-h-24 w-full resize-none text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-brand" />
            </div>
            {text.includes("…") && missing.length > 0 && <p className="text-xs font-semibold text-gold-700">{t("Masih ada yang kosong (…). Isi dulu, atau ubah langsung di pesannya.", "Something is still missing (…). Fill it in, or change it in the message itself.")}</p>}
            {text !== made && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
                <p className="min-w-0 flex-1 text-xs text-stone-600">{t("Perubahan ini hanya untuk sekali kirim.", "This change is for this one time only.")}</p>
                <button type="button" onClick={() => { setDraft(unfill(text, message.body, filled)); setEditing("edit"); setNote(null); }} className="key key-soft key-small inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold">{t("Simpan perubahan", "Keep the change")}</button>
              </div>
            )}
            <div className="flex flex-wrap items-start gap-2">
              {!pro && (everyone || toGroup) ? (
                <ProNote>{t("Kirim ke semua penghuni atau grup ada di paket Pro ke atas. Ke satu penghuni tetap gratis.", "Sending to every tenant or a group comes with Pro and up. Sending to one tenant stays free.")}</ProNote>
              ) : everyone ? (
                <SendAll key={message.key} people={people} onSent={sent} />
              ) : (
                <>
                  {toGroup ? <SendGroup text={text} link={secrets?.group ?? ""} onSent={sent} />
                  : (
                    <a href={waChat(to, text)} target="_blank" rel="noopener noreferrer" onClick={sent} className="key key-green key-small inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold sm:flex-none">
                      <WhatsAppLogo className="h-4 w-4" />{to ? t("Kirim di WhatsApp", "Send on WhatsApp") : t("Buka WhatsApp, pilih kontak", "Open WhatsApp, pick a contact")}
                    </a>
                  )}
                  <span onClick={sent}><CopyButton text={text} label={t("Salin", "Copy")} className={quiet} /></span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {!everyone && (
        <Extra id="wa-foto" Icon={Images} title={t("Foto kos", "Photos of the kos")} note={!pro ? <ProTag /> : photos.length ? t(`${photos.length} tersimpan`, `${photos.length} saved`) : t("belum ada", "none yet")} open={message.key === "foto"}>
          {pro ? <Photos photos={photos} /> : (
            <div className="p-3 sm:p-4"><ProNote>{t("Foto kos di pesan ada di paket Pro ke atas.", "Photos of the kos in a message come with Pro and up.")}{photos.length > 0 && t(" Foto yang sudah Anda simpan tidak hilang.", " The photos you saved are kept.")}</ProNote></div>
          )}
        </Extra>
      )}
      {audience === "penghuni" && secrets && (
          <Extra id="wa-rahasia" Icon={KeyRound} title={t("WiFi, kode gerbang, dan grup", "WiFi, gate code and group")} open={noData.some((k) => FILLS[k].private)}>
            <SecretsForm {...secrets} />
          </Extra>
      )}
      </div>
      {popup}
    </section>
  );
}

function ProNote({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-wrap items-center justify-between gap-3 rounded-xl bg-gold-50 px-3 py-2.5 ring-1 ring-gold-100">
      <p className="min-w-0 flex-1 basis-48 text-sm text-stone-800"><ProTag className="mr-2" />{children}</p>
      <Link href="/langganan" className="key key-teal key-small inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 text-sm font-semibold">{t("Lihat paket", "See plans")}</Link>
    </div>
  );
}

function Editor({ message, audience, group, draft, onDone }: { message: ListedMessage | null; audience: Audience; group: string; draft: string | null; onDone: (s: MessageState | null) => void }) {
  const t = useT();
  const [title, setTitle] = useState(message?.title[0] ?? "");
  const [cat, setCat] = useState(() => { const g = message ? groupOfMessage(message.key) : group; return g in GROUPS[audience] ? g : ""; });
  const [body, setBody] = useState((message && draft) ?? message?.body ?? "Halo Kak {nama}, ");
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
        <>
          <p className="font-semibold text-stone-900">{audience === "calon" ? t("Pesan Anda untuk calon penyewa", "Your message to prospects") : t("Pesan Anda untuk penghuni", "Your message to tenants")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("Judul", "Title")} htmlFor="wa-title"><input id="wa-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={t("mis. Info parkir", "e.g. Parking details")} className={inputClass} /></Field>
            <Field label={t("Kategori", "Category")} htmlFor="wa-cat">
              <Select id="wa-cat" value={cat} onChange={(e) => setCat(e.target.value)} className={inputClass}>
                {Object.entries(GROUPS[audience]).map(([g, [id, en]]) => <option key={g} value={g}>{t(id, en)}</option>)}
                <option value="">{t("Buatan sendiri", "My own")}</option>
              </Select>
            </Field>
          </div>
        </>
      ) : <p className="font-semibold text-stone-900">{t(...message.title)}</p>}
      <textarea ref={box} aria-label={t("Isi pesan", "Message")} value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} className={inputClass + " field-sizing-content min-h-32 leading-relaxed"} />
      {wrong.length > 0 && <p className="text-xs font-semibold text-red-700">{t(`Isian tidak bisa dipakai di sini: {${wrong.join("}, {")}}`, `Fill-in can't be used here: {${wrong.join("}, {")}}`)}</p>}
      <Select aria-label={t("Tambah isian otomatis", "Add a fill-in")} value="" onChange={(e) => insert(e.target.value as FillKey)} className={inputClass + " sm:max-w-72"}>
        <option value="">+ {t("Isian otomatis (nama, harga, …)", "Fill-in (name, rent, …)")}</option>
        {fillsFor(audience).map((k) => <option key={k} value={k}>{t(FILLS[k].id, FILLS[k].en)}</option>)}
      </Select>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending || wrong.length > 0} onClick={() => start(async () => { const r = await saveMessage(message?.key ?? null, audience, title, body, cat); if (r.error) setError(r.error); else onDone(r); })} className={teal}>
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

// A folded part under the messages. A link to it (#id) opens it.
function Extra({ id, Icon, title, note, open, children }: { id: string; Icon: LucideIcon; title: string; note?: ReactNode; open?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const go = () => { if (location.hash === "#" + id && box.current) box.current.open = true; };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, [id]);
  return (
    <details ref={box} id={id} open={open || undefined} className="jump-target group scroll-mt-6 rounded-xl bg-stone-50 ring-1 ring-stone-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 py-1.5 text-sm font-semibold">
        <Icon className="h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
        <span className="min-w-0 flex-1">{title}{note && <span className="block text-xs font-normal text-stone-600 sm:ml-2 sm:inline">{note}</span>}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}
