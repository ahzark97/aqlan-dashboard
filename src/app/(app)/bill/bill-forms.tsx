"use client";

import { everyLabel } from "@/lib/bill-cycle";
import { rupiah } from "@/lib/format";
import { useT } from "@/components/lang-provider";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { Ellipsis, Plus } from "lucide-react";
import { keepOnError } from "@/lib/submit";
import { shrinkImage } from "@/lib/shrink-image";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import {
  addBill,
  addRecurring,
  deleteBill,
  deleteCategory,
  hideCategory,
  saveCategory,
  deleteRecurring,
  payBill,
  saveBill,
  saveRecurring,
  unpayBill,
  type BillState,
} from "./actions";

const initial: BillState = { error: null };
const primary =
  "key key-teal key-small min-h-11 rounded-lg px-5 text-sm font-semibold";
const quiet =
  "key key-plain key-small min-h-11 rounded-lg px-4 text-sm font-semibold";
// Repeated on every row, so tinted instead of solid.
const soft = "key key-soft min-h-11 rounded-lg px-4 text-sm font-semibold";
const link = "min-h-11 rounded-lg px-2 text-sm font-semibold text-emerald-800 hover:bg-stone-100";
// Small outlined buttons with an icon, for the actions on a paid bill.
const chip =
  "key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold";

// A form stays open until its action succeeds. `opened` is the result that
// was showing when it was opened, so an older "saved" doesn't close it.
function useOpen(state: BillState) {
  const [open, setOpen] = useState<string | null>(null);
  const [opened, setOpened] = useState<BillState | null>(null);
  const closed = Boolean(state.ok) && state !== opened;
  return {
    open: closed ? null : open,
    show: (which: string) => {
      setOpen(which);
      setOpened(state);
    },
    hide: () => setOpen(null),
  };
}

export type BillItem = {
  id: string;
  description: string;
  amount: number | null;
  dueDate: string | null;
  paidOn: string | null;
  recurring: boolean;
  proofUrl: string | null;
};

// One slim line per bill with one main button; everything rarer, and the
// customer number, waits behind the "…" button.
export function BillActions({
  bill,
  today,
  isOwner,
  mark,
  tag,
  when,
  account,
  settings,
}: {
  bill: BillItem;
  today: string;
  isOwner: boolean;
  mark: ReactNode;
  tag?: string;
  when: ReactNode;
  account?: ReactNode;
  settings?: ReactNode;
}) {
  const p = `b-${bill.id.slice(0, 8)}`;
  const [editState, edit, editing] = useActionState(saveBill.bind(null, bill.id, p), initial);
  const [payState, pay, paying] = useActionState(payBill.bind(null, bill.id, p), initial);
  const [unpayState, unpay, unpaying] = useActionState(unpayBill.bind(null, bill.id), initial);
  const [delState, del, deleting] = useActionState(deleteBill.bind(null, bill.id), initial);
  const last = [editState, payState, unpayState, delState].find((s) => s.ok) ?? null;
  const ui = useOpen(last ?? initial);
  const [preparing, setPreparing] = useState(false);
  const [confirm, setConfirm] = useState<"unpay" | "delete" | null>(null);
  const [more, setMore] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const t = useT();

  async function shrink(data: FormData) {
    const f = data.get("proof");
    if (f instanceof File && f.size > 0) {
      setPreparing(true);
      try {
        data.set("proof", await shrinkImage(f));
      } finally {
        setPreparing(false);
      }
    }
    return data;
  }

  const moreButton = (
    <button type="button" aria-expanded={more} aria-label={t(`Lainnya untuk ${bill.description}`, `More for ${bill.description}`)} onClick={() => setMore(!more)}
      className="grid h-11 w-9 shrink-0 sm:w-11 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 hover:text-stone-900 aria-expanded:bg-stone-100">
      <span className="sr-only">{t("Lainnya", "More")}</span>
      <Ellipsis aria-hidden="true" className="h-5 w-5" />
    </button>
  );

  // Phones: name and amount, then the date and the buttons. Wider: one line.
  const line = (buttons: ReactNode) => (
    <div className="flex items-center gap-3">
      {mark}
      <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_12rem] sm:items-center sm:gap-x-3">
        <div className="flex items-baseline justify-between gap-3 sm:contents">
        <p className="min-w-0 font-semibold leading-snug text-stone-900">
          {bill.description}
          {tag && <span className="ml-2 whitespace-nowrap rounded-full bg-gold-50 px-2 py-0.5 align-middle text-xs font-semibold text-gold-700 ring-1 ring-gold-100">{tag}</span>}
        </p>
        <p className={"shrink-0 text-right tabular-nums sm:col-start-2 sm:row-span-2 sm:row-start-1 " + (bill.amount == null ? "text-sm text-gold-700" : "font-display text-lg font-medium " + (bill.paidOn ? "text-emerald-700" : "text-stone-900"))}>
          {bill.amount == null ? t("Belum ada nominal", "No amount yet") : rupiah(bill.amount)}
        </p>
        </div>
        <div className="flex items-center justify-between gap-2 sm:contents">
        <div className="flex min-w-0 items-center gap-1.5 text-sm text-stone-600 sm:col-start-1 sm:row-start-2">{when}</div>
        <div className="flex min-h-9 items-center justify-end gap-1 sm:col-start-3 sm:row-span-2 sm:row-start-1">{buttons}</div>
        </div>
      </div>
    </div>
  );

  if (bill.paidOn) {
    return (
      <div className="space-y-2">
        {line(<>
        {bill.proofUrl && (
          <a href={bill.proofUrl} target="_blank" rel="noopener noreferrer" className={chip + " text-stone-800"}>
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z" />
              <path d="M9 7h6M9 11h6M9 15h4" />
            </svg>
            {t("Lihat struk", "View receipt")}
          </a>
        )}
        {(isOwner || account) && moreButton}
        </>)}
        {(more || unpayState.error) && (
        <div className="flex flex-wrap items-center gap-2 sm:pl-14">
        {more && account && <div className="basis-full">{account}</div>}
        {more && isOwner && confirm !== "unpay" && (
          <button type="button" onClick={() => setConfirm("unpay")} className={chip + " text-stone-600 hover:text-red-700"}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
            {t("Batalkan lunas", "Undo paid")}
          </button>
        )}
        {confirm === "unpay" && (
          <div role="alertdialog" aria-label={t("Batalkan lunas", "Undo paid")} className="w-full space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
            <p className="text-sm text-red-900">
              {t(
                `Tandai ${bill.description} belum dibayar lagi? Nominal dan tanggal bisa diubah setelahnya.`,
                `Mark ${bill.description} as unpaid again? You can change the amount and date afterwards.`,
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={unpaying} onClick={() => unpay()} className="min-h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-snow">
                {unpaying ? t("Menyimpan…", "Saving…") : t("Ya, batalkan lunas", "Yes, undo paid")}
              </button>
              <button type="button" autoFocus onClick={() => setConfirm(null)} className={quiet}>
              {t("Tidak jadi", "Keep it")}
            </button>
            </div>
          </div>
        )}
        {more && settings}
        {unpayState.error && <p role="alert" className="w-full text-sm text-red-700">{unpayState.error}</p>}
        </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {line(ui.open === null && (
        <>
          <button type="button" onClick={() => ui.show("pay")} className={soft + " whitespace-nowrap max-sm:px-3"}>
            {t("Catat lunas", "Record paid")}
          </button>
          {moreButton}
        </>
      ))}
      {more && ui.open === null && (
        <div className="flex flex-wrap items-center gap-2 sm:pl-14">
          {account && <div className="basis-full">{account}</div>}
          <button type="button" onClick={() => ui.show("edit")} className={quiet}>
            {bill.amount ? t("Ubah nominal", "Edit amount") : t("Isi nominal", "Enter amount")}
          </button>
          {isOwner && !bill.recurring && confirm !== "delete" && (
            <button type="button" onClick={() => setConfirm("delete")} className={link + " text-red-700"}>
              {t("Hapus", "Delete")}
            </button>
          )}
          {settings}
        </div>
      )}
      {confirm === "delete" && ui.open === null && (
        <div role="alertdialog" aria-label={t("Hapus tagihan", "Delete bill")} className="space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
          <p className="text-sm text-red-900">
            {t(`Hapus ${bill.description}? Ini tidak bisa dibatalkan.`, `Delete ${bill.description}? This can't be undone.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={deleting} onClick={() => del()} className="min-h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-snow">
              {deleting ? t("Menghapus…", "Deleting…") : t("Ya, hapus", "Yes, delete")}
            </button>
            <button type="button" autoFocus onClick={() => setConfirm(null)} className={quiet}>
              {t("Tidak jadi", "Keep it")}
            </button>
          </div>
          {delState.error && <p role="alert" className="text-sm text-red-700">{delState.error}</p>}
        </div>
      )}

      {ui.open === "edit" && (
        <form onSubmit={keepOnError(edit)} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("Nominal", "Amount")} htmlFor={`${p}-amount`} error={errorFor(editState, `${p}-amount`)}>
              <MoneyInput id={`${p}-amount`} name="amount" defaultValue={bill.amount} invalid={invalidProps(editState, `${p}-amount`)} />
            </Field>
            <Field label={t("Jatuh tempo (opsional)", "Due date (optional)")} htmlFor={`${p}-due`} error={errorFor(editState, `${p}-due`)}>
              <DateInput id={`${p}-due`} name="due_date" defaultValue={bill.dueDate ?? undefined} />
            </Field>
          </div>
          <FormError state={editState} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={editing} className={primary}>{editing ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
            <button type="button" onClick={ui.hide} className={quiet}>
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}

      {ui.open === "pay" && (
        <form onSubmit={keepOnError(pay, shrink)} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("Nominal dibayar", "Amount paid")} htmlFor={`${p}-pay-amount`} error={errorFor(payState, `${p}-pay-amount`)}>
              <MoneyInput id={`${p}-pay-amount`} name="amount" defaultValue={bill.amount} invalid={invalidProps(payState, `${p}-pay-amount`)} />
            </Field>
            <Field label={t("Tanggal bayar", "Payment date")} htmlFor={`${p}-paid-on`} error={errorFor(payState, `${p}-paid-on`)}>
              <DateInput id={`${p}-paid-on`} name="paid_on" required max={today} defaultValue={today} invalid={invalidProps(payState, `${p}-paid-on`)} />
            </Field>
          </div>
          <Field label={t("Foto struk (opsional)", "Receipt photo (optional)")} htmlFor={`${p}-proof`} error={errorFor(payState, `${p}-proof`)}>
            <label className="flex min-h-11 cursor-pointer items-center rounded-xl border border-dashed border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-700 hover:border-emerald-400 has-[input:focus-visible]:border-gold-500">
              <span className="truncate">{fileName ?? t("Pilih foto atau PDF", "Choose a photo or PDF")}</span>
              <input id={`${p}-proof`} name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
            </label>
          </Field>
          <FormError state={payState} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={paying || preparing} className={primary}>
              {preparing ? t("Menyiapkan foto…", "Preparing photo…") : paying ? t("Menyimpan…", "Saving…") : t("Simpan lunas", "Save as paid")}
            </button>
            <button type="button" onClick={ui.hide} className={quiet}>
              {t("Batal", "Cancel")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export type CategoryOption = { id: string; label: string; builtin: string | null };

// Types to choose from, plus ready-made names that aren't in the list yet.
export type Types = { options: CategoryOption[]; ideas: string[] };

// Category picker shared by the forms. A new type is made right here, when
// the cost is saved. current: the type a saved bill has now.
function CategorySelect({ id, types, current, state }: { id: string; types: Types; current?: CategoryOption; state: BillState }) {
  const t = useT();
  const options = current && !types.options.some((o) => o.id === current.id) ? [current, ...types.options] : types.options;
  const [value, setValue] = useState(current?.id ?? options.find((o) => o.builtin === "lainnya")?.id ?? options[0]?.id);
  return (
    <>
      <Field label={t("Jenis (untuk laporan)", "Type (for the reports)")} htmlFor={id}>
        <select id={id} name="category_id" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass}>
          <optgroup label={t("Jenis Anda", "Your types")}>
            {options.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </optgroup>
          <optgroup label={t("Tambah jenis", "Add a type")}>
            {types.ideas.map((n) => (
              <option key={n} value={`new:${n}`}>+ {n}</option>
            ))}
            <option value="new">{t("+ Tulis sendiri…", "+ Write your own…")}</option>
          </optgroup>
        </select>
      </Field>
      {value === "new" && (
        <Field label={t("Nama jenis baru", "New type's name")} htmlFor={`${id}-new`} error={errorFor(state, `${id}-new`)}>
          <input id={`${id}-new`} name="new_category" required minLength={2} maxLength={40} autoFocus className={inputClass} {...invalidProps(state, `${id}-new`)} />
        </Field>
      )}
    </>
  );
}

export type CostType = CategoryOption & { hidden: boolean; auto: boolean };

// Every type in one list: rename any, hide a built-in, delete your own.
export function CostTypes({ types }: { types: CostType[] }) {
  const t = useT();
  const [state, add, adding] = useActionState(saveCategory.bind(null, null), initial);
  return (
    <div>
      <ul className="divide-y divide-stone-100">
        {types.map((c) => (
          <CostTypeRow key={c.id + c.label} type={c} />
        ))}
      </ul>
      <form action={add} className="flex flex-wrap items-end gap-2 border-t border-stone-100 px-4 py-4 sm:px-5">
        <div className="min-w-48 flex-1">
          <Field label={t("Jenis baru", "New type")} htmlFor="type-new" error={errorFor(state, "type-new")}>
            <input id="type-new" name="name" required minLength={2} maxLength={40} className={inputClass} {...invalidProps(state, "type-new")} />
          </Field>
        </div>
        <button type="submit" disabled={adding} className={soft}>{adding ? t("Menyimpan…", "Saving…") : t("Tambah jenis", "Add type")}</button>
        {state.ok && <p role="status" className="basis-full text-sm text-emerald-800">{state.ok}</p>}
      </form>
    </div>
  );
}

function CostTypeRow({ type }: { type: CostType }) {
  const t = useT();
  const id = `type-${type.id}`;
  const [state, save, saving] = useActionState(saveCategory.bind(null, type.id), initial);
  const [other, act, acting] = useActionState(
    async (_: BillState, what: "delete" | "hide" | "show") => (what === "delete" ? deleteCategory(type.id) : hideCategory(type.id, what === "hide")),
    initial,
  );
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const run = (what: "delete" | "hide" | "show") => startTransition(() => act(what));
  return (
    <li className="px-4 py-2 sm:px-5">
      {mode === "edit" ? (
        <form action={save} className="flex flex-wrap items-end gap-2 py-1">
          <div className="min-w-48 flex-1">
            <Field label={t("Nama jenis", "Type name")} htmlFor={id} error={errorFor(state, id)}>
              <input id={id} name="name" required minLength={2} maxLength={40} defaultValue={type.label} autoFocus className={inputClass} {...invalidProps(state, id)} />
            </Field>
          </div>
          <button type="submit" disabled={saving} className={soft}>{saving ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
          <button type="button" onClick={() => setMode(null)} className={quiet}>{t("Batal", "Cancel")}</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className={"min-w-0 text-sm font-medium " + (type.hidden ? "text-stone-500" : "text-stone-900")}>
            {type.label}
            {(type.auto || type.hidden) && (
              <span className="ml-2 font-normal text-stone-500">{type.auto ? t("terisi otomatis", "filled in automatically") : t("disembunyikan", "hidden")}</span>
            )}
          </p>
          <div className="flex">
            <button type="button" onClick={() => setMode("edit")} aria-label={t(`Ganti nama ${type.label}`, `Rename ${type.label}`)} className={link}>{t("Ganti nama", "Rename")}</button>
            {type.builtin === null ? (
              <button type="button" onClick={() => setMode("delete")} aria-label={t(`Hapus ${type.label}`, `Delete ${type.label}`)} className={link + " text-red-700"}>{t("Hapus", "Delete")}</button>
            ) : !type.auto && type.builtin !== "lainnya" && (
              <button type="button" disabled={acting} onClick={() => run(type.hidden ? "show" : "hide")} aria-label={type.hidden ? t(`Tampilkan ${type.label}`, `Show ${type.label}`) : t(`Sembunyikan ${type.label}`, `Hide ${type.label}`)} className={link}>
                {type.hidden ? t("Tampilkan", "Show") : t("Sembunyikan", "Hide")}
              </button>
            )}
          </div>
        </div>
      )}
      {mode === "delete" && (
        <div role="alertdialog" aria-label={t("Hapus jenis", "Delete type")} className="my-2 space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
          <p className="text-sm text-red-900">
            {t(`Hapus jenis ${type.label}? Biaya yang memakainya pindah ke Lainnya, juga di laporan lama.`, `Delete the type ${type.label}? Costs that use it move to Other, in past reports too.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={acting} onClick={() => run("delete")} className="min-h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-snow">
              {acting ? t("Menghapus…", "Deleting…") : t("Ya, hapus", "Yes, delete")}
            </button>
            <button type="button" autoFocus onClick={() => setMode(null)} className={quiet}>{t("Tidak jadi", "Keep it")}</button>
          </div>
        </div>
      )}
      {other.error && <p role="alert" className="pb-2 text-sm text-red-700">{other.error}</p>}
    </li>
  );
}

type AddForm = { state: BillState; action: (data: FormData) => void; pending: boolean; onCancel: () => void; types: Types };

// The page's one add button: a cost paid once, or one that comes back.
export function AddCost({ month, today, types }: { month: string; today: string; types: Types }) {
  const [once, addOnce, savingOnce] = useActionState(addBill.bind(null, month), initial);
  const [routine, addRoutine, savingRoutine] = useActionState(addRecurring, initial);
  const [kind, setKind] = useState<"once" | "routine">("once");
  const [open, setOpen] = useState(false);
  // Results that were showing when it was opened, so an old "saved" doesn't close it.
  const [opened, setOpened] = useState<BillState[]>([initial, initial]);
  const t = useT();
  const saved = [once, routine].find((s) => s.ok && !opened.includes(s));

  if (!open || saved) {
    return (
      <div className="space-y-2">
        <button type="button" onClick={() => { setOpened([once, routine]); setOpen(true); }} className={primary + " inline-flex w-full items-center justify-center gap-2 sm:w-auto"}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("Tambah biaya", "Add a cost")}
        </button>
        {saved && <p role="status" className="text-sm text-emerald-800">{saved.ok}</p>}
      </div>
    );
  }
  const close = () => setOpen(false);
  return (
    <section aria-label={t("Tambah biaya", "Add a cost")} className="slab space-y-4 rounded-2xl bg-white p-4 sm:p-5">
      <div role="group" aria-label={t("Seberapa sering?", "How often?")} className="grid grid-cols-2 gap-1 rounded-2xl bg-seg p-1 sm:inline-grid sm:min-w-80">
        {([["once", t("Sekali saja", "Just once")], ["routine", t("Rutin", "Recurring")]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
            className={"min-h-11 rounded-xl px-3 text-sm font-semibold transition-colors " + (kind === k ? "bg-key text-emerald-800 shadow-sm" : "text-stone-600 hover:text-stone-900")}>
            {label}
          </button>
        ))}
      </div>
      {kind === "once" ? (
        <AddBill state={once} action={addOnce} pending={savingOnce} onCancel={close} types={types} today={today} />
      ) : (
        <AddRecurring state={routine} action={addRoutine} pending={savingRoutine} onCancel={close} types={types} />
      )}
    </section>
  );
}

function AddBill({ state, action, pending, onCancel, types, today }: AddForm & { today: string }) {
  const t = useT();
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3">
      <p className="text-sm text-stone-600">
        {t(
          "Untuk pengeluaran sekali, mis. isi gas atau servis pompa air. Perbaikan barang kamar nanti dicatat di Fasilitas.",
          "For one-off costs, e.g. a gas refill or a water pump service. Room item repairs go in Facilities.",
        )}
      </p>
      <Field label={t("Nama tagihan", "Bill name")} htmlFor="new-description" error={errorFor(state, "new-description")}>
        <input id="new-description" name="description" required maxLength={80} className={inputClass} {...invalidProps(state, "new-description")} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Nominal", "Amount")} htmlFor="new-amount" error={errorFor(state, "new-amount")}>
          <MoneyInput id="new-amount" name="amount" invalid={invalidProps(state, "new-amount")} />
        </Field>
        <Field label={t("Tanggal (jatuh tempo atau bayar)", "Date (due or paid)")} htmlFor="new-due" error={errorFor(state, "new-due")}>
          <DateInput id="new-due" name="due_date" defaultValue={today} />
        </Field>
        <CategorySelect id="new-category" types={types} state={state} />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
        <input type="checkbox" name="paid_now" className="h-5 w-5 accent-emerald-700" />
        {t("Sudah dibayar", "Already paid")}
      </label>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? t("Menyimpan…", "Saving…") : t("Tambah", "Add")}</button>
        <button type="button" onClick={onCancel} className={quiet}>
              {t("Batal", "Cancel")}
            </button>
      </div>
    </form>
  );
}

// Every 1, 2, 3, 4, 6 or 12 months; anything but monthly also needs one
// month it falls due.
const INTERVALS = [1, 2, 3, 4, 6, 12];
function CycleFields({
  id,
  interval,
  dueMonth,
  state,
}: {
  id: string;
  interval: number;
  dueMonth: number | null;
  state: BillState;
}) {
  const t = useT();
  const lang = t("id", "en");
  const [cycle, setCycle] = useState(interval);
  const months = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2026, i, 1)),
    ),
  );
  return (
    <>
      <Field label={t("Dibayar", "Paid")} htmlFor={`${id}-freq`}>
        <select
          id={`${id}-freq`}
          name="interval"
          value={cycle}
          onChange={(e) => setCycle(Number(e.target.value))}
          className={inputClass}
        >
          {[...new Set([...INTERVALS, interval])].sort((a, b) => a - b).map((n) => (
            <option key={n} value={n}>{everyLabel(n, t)}</option>
          ))}
        </select>
      </Field>
      {cycle > 1 && (
        <Field label={cycle === 12 ? t("Bulan jatuh tempo", "Due month") : t("Salah satu bulan jatuh tempo", "One of its due months")} htmlFor={`${id}-month`} error={errorFor(state, `${id}-month`)}>
          <select
            id={`${id}-month`}
            name="due_month"
            defaultValue={dueMonth ?? ""}
            className={inputClass}
            {...invalidProps(state, `${id}-month`)}
          >
            <option value="">{t("Belum diatur", "Not set yet")}</option>
            {months.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </Field>
      )}
    </>
  );
}

export type RecurringItem = {
  id: string;
  name: string;
  nameEn: string;
  accountNumber: string;
  accountName: string;
  amount: number | null;
  dueDay: number | null;
  interval: number;
  dueMonth: number | null;
  active: boolean;
  type?: CategoryOption;
};

export function RecurringRow({ bill, types }: { bill: RecurringItem; types: Types }) {
  const [state, action, pending] = useActionState(saveRecurring.bind(null, bill.id), initial);
  const [delState, del, deleting] = useActionState(deleteRecurring.bind(null, bill.id), initial);
  const [confirming, setConfirming] = useState(false);
  const id = `rec-${bill.id}`;
  const t = useT();
  if (delState.ok) {
    return (
      <p role="status" className="py-4 text-sm text-emerald-800">
        {delState.ok}
      </p>
    );
  }
  return (
    <div className="py-4">
    <form onSubmit={keepOnError(action)} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-stone-900">{bill.name}</p>
        <label className="flex min-h-11 items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" name="is_active" defaultChecked={bill.active} className="h-5 w-5 accent-emerald-700" />
          {t("Aktif", "Active")}
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("No. pelanggan (opsional)", "Customer number (optional)")} htmlFor={`${id}-acc`}>
          <input id={`${id}-acc`} name="account_number" maxLength={40} inputMode="numeric" autoComplete="off" defaultValue={bill.accountNumber} className={inputClass} />
        </Field>
        <Field label={t("Atas nama (opsional, mis. Hostinger)", "Account name (optional, e.g. Hostinger)")} htmlFor={`${id}-accname`}>
          <input id={`${id}-accname`} name="account_name" maxLength={80} defaultValue={bill.accountName} className={inputClass} />
        </Field>
        <CategorySelect key={bill.type?.id} id={`${id}-category`} types={types} current={bill.type} state={state} />
        <CycleFields id={id} interval={bill.interval} dueMonth={bill.dueMonth} state={state} />
        <Field label={t("Nominal biasa (kosongkan jika berubah-ubah)", "Usual amount (leave empty if it varies)")} htmlFor={`${id}-amount`} error={errorFor(state, `${id}-amount`)}>
          <MoneyInput id={`${id}-amount`} name="default_amount" required={false} defaultValue={bill.amount} invalid={invalidProps(state, `${id}-amount`)} />
        </Field>
        <Field label={t("Jatuh tempo tanggal (1–28)", "Due on day (1–28)")} htmlFor={`${id}-day`} error={errorFor(state, `${id}-day`)}>
          <input id={`${id}-day`} name="due_day" type="number" inputMode="numeric" min={1} max={28}
            defaultValue={bill.dueDay ?? ""} className={inputClass} {...invalidProps(state, `${id}-day`)} />
        </Field>
      </div>
      <FormError state={state} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={quiet}>{pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}</button>
        {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        {!confirming && (
          <button type="button" onClick={() => setConfirming(true)} className={chip + " ml-auto text-stone-600 hover:text-red-700"}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5" />
            </svg>
            {t("Hapus", "Delete")}
          </button>
        )}
      </div>
    </form>
    {confirming && (
      <div role="alertdialog" aria-label={t("Hapus tagihan rutin", "Delete recurring bill")} className="mt-3 space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
        <p className="text-sm text-red-900">
          {t(
            `Hapus ${bill.name}? Tagihan yang belum dibayar ikut terhapus. Yang sudah dibayar tetap ada di laporan. Tidak bisa dibatalkan.`,
            `Delete ${bill.name}? Its unpaid bills are deleted too. Paid ones stay in the reports. This can't be undone.`,
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={() => startTransition(() => del())}
            className="min-h-11 rounded-lg bg-danger px-4 text-sm font-semibold text-snow disabled:opacity-60"
          >
            {deleting ? t("Menghapus…", "Deleting…") : t("Ya, hapus", "Yes, delete")}
          </button>
          <button type="button" autoFocus onClick={() => setConfirming(false)} className={quiet}>
            {t("Tidak jadi", "Keep it")}
          </button>
        </div>
        {delState.error && <p role="alert" className="text-sm text-red-700">{delState.error}</p>}
      </div>
    )}
    </div>
  );
}

function AddRecurring({ state, action, pending, onCancel, types }: AddForm) {
  const t = useT();
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Nama (mis. Iuran sampah)", "Name (e.g. Rubbish fee)")} htmlFor="rec-new-name" error={errorFor(state, "rec-new-name")}>
          <input id="rec-new-name" name="name" required maxLength={60} className={inputClass} {...invalidProps(state, "rec-new-name")} />
        </Field>
        <Field label={t("No. pelanggan (opsional)", "Customer number (optional)")} htmlFor="rec-new-acc">
          <input id="rec-new-acc" name="account_number" maxLength={40} inputMode="numeric" autoComplete="off" className={inputClass} />
        </Field>
        <Field label={t("Atas nama (opsional, mis. Hostinger)", "Account name (optional, e.g. Hostinger)")} htmlFor="rec-new-accname">
          <input id="rec-new-accname" name="account_name" maxLength={80} className={inputClass} />
        </Field>
        <CategorySelect id="rec-new-category" types={types} state={state} />
        <CycleFields id="rec-new" interval={1} dueMonth={null} state={state} />
        <Field label={t("Nominal biasa (opsional)", "Usual amount (optional)")} htmlFor="rec-new-amount" error={errorFor(state, "rec-new-amount")}>
          <MoneyInput id="rec-new-amount" name="default_amount" required={false} invalid={invalidProps(state, "rec-new-amount")} />
        </Field>
        <Field label={t("Jatuh tempo tanggal (opsional)", "Due on day (optional)")} htmlFor="rec-new-day" error={errorFor(state, "rec-new-day")}>
          <input id="rec-new-day" name="due_day" type="number" inputMode="numeric" min={1} max={28} className={inputClass} {...invalidProps(state, "rec-new-day")} />
        </Field>
      </div>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? t("Menyimpan…", "Saving…") : t("Tambah", "Add")}</button>
        <button type="button" onClick={onCancel} className={quiet}>
              {t("Batal", "Cancel")}
            </button>
      </div>
    </form>
  );
}
