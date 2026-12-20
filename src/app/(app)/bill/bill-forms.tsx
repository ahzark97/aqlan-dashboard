"use client";

import { useActionState, useState } from "react";
import { keepOnError } from "@/lib/submit";
import { shrinkImage } from "@/lib/shrink-image";
import { DateInput, Field, FormError, MoneyInput, errorFor, inputClass, invalidProps } from "@/components/form-fields";
import {
  addBill,
  addRecurring,
  deleteBill,
  payBill,
  saveBill,
  saveRecurring,
  unpayBill,
  type BillState,
} from "./actions";

const initial: BillState = { error: null };
const primary =
  "min-h-11 rounded-full bg-emerald-700 px-5 text-sm font-semibold text-cream hover:bg-emerald-800 disabled:opacity-60";
const quiet =
  "min-h-11 rounded-full bg-white px-4 text-sm font-semibold text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-60";
const link = "min-h-11 rounded-full px-3 text-sm font-semibold text-emerald-800 hover:bg-stone-100";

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

export function BillActions({ bill, today, isOwner }: { bill: BillItem; today: string; isOwner: boolean }) {
  const p = `b-${bill.id.slice(0, 8)}`;
  const [editState, edit, editing] = useActionState(saveBill.bind(null, bill.id, p), initial);
  const [payState, pay, paying] = useActionState(payBill.bind(null, bill.id, p), initial);
  const [unpayState, unpay, unpaying] = useActionState(unpayBill.bind(null, bill.id), initial);
  const [delState, del, deleting] = useActionState(deleteBill.bind(null, bill.id), initial);
  const last = [editState, payState, unpayState, delState].find((s) => s.ok) ?? null;
  const ui = useOpen(last ?? initial);
  const [preparing, setPreparing] = useState(false);
  const [confirm, setConfirm] = useState<"unpay" | "delete" | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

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

  if (bill.paidOn) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        {bill.proofUrl && (
          <a href={bill.proofUrl} target="_blank" rel="noopener noreferrer" className={link + " inline-flex items-center"}>
            Lihat struk
          </a>
        )}
        {isOwner && confirm !== "unpay" && (
          <button type="button" onClick={() => setConfirm("unpay")} className={link + " text-red-700"}>
            Batalkan lunas
          </button>
        )}
        {confirm === "unpay" && (
          <div role="alertdialog" aria-label="Batalkan lunas" className="w-full space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
            <p className="text-sm text-red-900">Tandai {bill.description} belum dibayar lagi? Nominal dan tanggal bisa diubah setelahnya.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={unpaying} onClick={() => unpay()} className="min-h-11 rounded-full bg-red-700 px-4 text-sm font-semibold text-white">
                {unpaying ? "Menyimpan…" : "Ya, batalkan lunas"}
              </button>
              <button type="button" autoFocus onClick={() => setConfirm(null)} className={quiet}>Tidak jadi</button>
            </div>
          </div>
        )}
        {unpayState.error && <p role="alert" className="w-full text-sm text-red-700">{unpayState.error}</p>}
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      {ui.open === null && (
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={() => ui.show("pay")} className={primary}>Catat lunas</button>
          <button type="button" onClick={() => ui.show("edit")} className={quiet}>
            {bill.amount ? "Ubah nominal" : "Isi nominal"}
          </button>
          {isOwner && !bill.recurring && confirm !== "delete" && (
            <button type="button" onClick={() => setConfirm("delete")} className={link + " text-red-700"}>Hapus</button>
          )}
        </div>
      )}
      {confirm === "delete" && ui.open === null && (
        <div role="alertdialog" aria-label="Hapus tagihan" className="space-y-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
          <p className="text-sm text-red-900">Hapus {bill.description}? Ini tidak bisa dibatalkan.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={deleting} onClick={() => del()} className="min-h-11 rounded-full bg-red-700 px-4 text-sm font-semibold text-white">
              {deleting ? "Menghapus…" : "Ya, hapus"}
            </button>
            <button type="button" autoFocus onClick={() => setConfirm(null)} className={quiet}>Tidak jadi</button>
          </div>
          {delState.error && <p role="alert" className="text-sm text-red-700">{delState.error}</p>}
        </div>
      )}

      {ui.open === "edit" && (
        <form onSubmit={keepOnError(edit)} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nominal" htmlFor={`${p}-amount`} error={errorFor(editState, `${p}-amount`)}>
              <MoneyInput id={`${p}-amount`} name="amount" defaultValue={bill.amount} invalid={invalidProps(editState, `${p}-amount`)} />
            </Field>
            <Field label="Jatuh tempo (opsional)" htmlFor={`${p}-due`} error={errorFor(editState, `${p}-due`)}>
              <DateInput id={`${p}-due`} name="due_date" defaultValue={bill.dueDate ?? undefined} />
            </Field>
          </div>
          <FormError state={editState} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={editing} className={primary}>{editing ? "Menyimpan…" : "Simpan"}</button>
            <button type="button" onClick={ui.hide} className={quiet}>Batal</button>
          </div>
        </form>
      )}

      {ui.open === "pay" && (
        <form onSubmit={keepOnError(pay, shrink)} className="space-y-3 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nominal dibayar" htmlFor={`${p}-pay-amount`} error={errorFor(payState, `${p}-pay-amount`)}>
              <MoneyInput id={`${p}-pay-amount`} name="amount" defaultValue={bill.amount} invalid={invalidProps(payState, `${p}-pay-amount`)} />
            </Field>
            <Field label="Tanggal bayar" htmlFor={`${p}-paid-on`} error={errorFor(payState, `${p}-paid-on`)}>
              <DateInput id={`${p}-paid-on`} name="paid_on" required max={today} defaultValue={today} invalid={invalidProps(payState, `${p}-paid-on`)} />
            </Field>
          </div>
          <Field label="Foto struk (opsional)" htmlFor={`${p}-proof`} error={errorFor(payState, `${p}-proof`)}>
            <label className="flex min-h-11 cursor-pointer items-center rounded-xl border border-dashed border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-700 hover:border-emerald-400 has-[input:focus-visible]:border-gold-500">
              <span className="truncate">{fileName ?? "Pilih foto atau PDF"}</span>
              <input id={`${p}-proof`} name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
            </label>
          </Field>
          <FormError state={payState} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={paying || preparing} className={primary}>
              {preparing ? "Menyiapkan foto…" : paying ? "Menyimpan…" : "Simpan lunas"}
            </button>
            <button type="button" onClick={ui.hide} className={quiet}>Batal</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AddBill({ month, today }: { month: string; today: string }) {
  const [state, action, pending] = useActionState(addBill.bind(null, month), initial);
  const ui = useOpen(state);
  if (ui.open === null) {
    return (
      <div className="space-y-2">
        {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        <button type="button" onClick={() => ui.show("add")} className={quiet + " text-emerald-800"}>
          + Tambah tagihan lain
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <h3 className="text-base">Tagihan lain bulan ini</h3>
      <p className="text-sm text-stone-600">Untuk pengeluaran sekali, mis. isi gas atau servis pompa air. Perbaikan barang kamar nanti dicatat di Fasilitas.</p>
      <Field label="Nama tagihan" htmlFor="new-description" error={errorFor(state, "new-description")}>
        <input id="new-description" name="description" required maxLength={80} className={inputClass} {...invalidProps(state, "new-description")} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nominal" htmlFor="new-amount" error={errorFor(state, "new-amount")}>
          <MoneyInput id="new-amount" name="amount" invalid={invalidProps(state, "new-amount")} />
        </Field>
        <Field label="Tanggal (jatuh tempo atau bayar)" htmlFor="new-due" error={errorFor(state, "new-due")}>
          <DateInput id="new-due" name="due_date" defaultValue={today} />
        </Field>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
        <input type="checkbox" name="paid_now" className="h-5 w-5 accent-emerald-700" />
        Sudah dibayar
      </label>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? "Menyimpan…" : "Tambah"}</button>
        <button type="button" onClick={ui.hide} className={quiet}>Batal</button>
      </div>
    </form>
  );
}

export type RecurringItem = { id: string; name: string; amount: number | null; dueDay: number | null; active: boolean };

export function RecurringRow({ bill }: { bill: RecurringItem }) {
  const [state, action, pending] = useActionState(saveRecurring.bind(null, bill.id), initial);
  const id = `rec-${bill.id}`;
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-stone-900">{bill.name}</p>
        <label className="flex min-h-11 items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" name="is_active" defaultChecked={bill.active} className="h-5 w-5 accent-emerald-700" />
          Aktif
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nominal biasa (kosongkan jika berubah tiap bulan)" htmlFor={`${id}-amount`} error={errorFor(state, `${id}-amount`)}>
          <MoneyInput id={`${id}-amount`} name="default_amount" required={false} defaultValue={bill.amount} invalid={invalidProps(state, `${id}-amount`)} />
        </Field>
        <Field label="Jatuh tempo tiap tanggal (1–28)" htmlFor={`${id}-day`} error={errorFor(state, `${id}-day`)}>
          <input id={`${id}-day`} name="due_day" type="number" inputMode="numeric" min={1} max={28}
            defaultValue={bill.dueDay ?? ""} className={inputClass} {...invalidProps(state, `${id}-day`)} />
        </Field>
      </div>
      <FormError state={state} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={quiet}>{pending ? "Menyimpan…" : "Simpan"}</button>
        {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
      </div>
    </form>
  );
}

export function AddRecurring() {
  const [state, action, pending] = useActionState(addRecurring, initial);
  const ui = useOpen(state);
  if (ui.open === null) {
    return (
      <div className="space-y-2 pt-4">
        {state.ok && <p role="status" className="text-sm text-emerald-800">{state.ok}</p>}
        <button type="button" onClick={() => ui.show("add")} className={quiet + " text-emerald-800"}>+ Tambah tagihan rutin</button>
      </div>
    );
  }
  return (
    <form onSubmit={keepOnError(action)} className="space-y-3 pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nama (mis. Iuran sampah)" htmlFor="rec-new-name" error={errorFor(state, "rec-new-name")}>
          <input id="rec-new-name" name="name" required maxLength={60} className={inputClass} {...invalidProps(state, "rec-new-name")} />
        </Field>
        <Field label="Jenis" htmlFor="rec-new-category">
          <select id="rec-new-category" name="category" defaultValue="lainnya" className={inputClass}>
            <option value="listrik_gedung">Listrik</option>
            <option value="internet">Internet</option>
            <option value="air_pam">Air</option>
            <option value="gaji_penjaga">Gaji</option>
            <option value="lainnya">Lainnya</option>
          </select>
        </Field>
        <Field label="Nominal biasa (opsional)" htmlFor="rec-new-amount" error={errorFor(state, "rec-new-amount")}>
          <MoneyInput id="rec-new-amount" name="default_amount" required={false} invalid={invalidProps(state, "rec-new-amount")} />
        </Field>
        <Field label="Jatuh tempo tiap tanggal (opsional)" htmlFor="rec-new-day" error={errorFor(state, "rec-new-day")}>
          <input id="rec-new-day" name="due_day" type="number" inputMode="numeric" min={1} max={28} className={inputClass} {...invalidProps(state, "rec-new-day")} />
        </Field>
      </div>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={primary}>{pending ? "Menyimpan…" : "Tambah"}</button>
        <button type="button" onClick={ui.hide} className={quiet}>Batal</button>
      </div>
    </form>
  );
}
