"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { keepOnError } from "@/lib/submit";
import { parseRupiahClient, rupiahText } from "@/lib/money-client";
import { DateInput, Field, FormError, MoneyInput, inputClass } from "@/components/form-fields";
import { cancelBooking, checkIn, correctDeposit, moveOut, moveRoom, type ActionState } from "./tenancy-actions";

type Props = {
  code: string;
  tenancyId: string;
  tenantName: string;
  status: "active" | "booked";
  isOwner: boolean;
  today: string;
  startDate: string;
  depositPaid: number;
  depositState: "paid" | "unpaid" | "none";
  emptyRooms: string[];
};

const primary =
  "min-h-11 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-cream hover:bg-emerald-800 disabled:opacity-60";
const danger =
  "min-h-11 rounded-full bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60";
const quiet =
  "min-h-11 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50";
const initial: ActionState = { error: null };

const LONG_DATE = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const longDate = (iso: string) => LONG_DATE.format(new Date(iso + "T00:00:00Z"));

export function TenancyActions(p: Props) {
  const booked = p.status === "booked";
  if (!booked && !p.isOwner) return null;
  return (
    <div className="mt-6 border-t border-stone-200 pt-5">
      <h3 className="mb-3 text-base font-semibold text-stone-900">Tindakan</h3>
      <div className="space-y-3">
        {booked ? (
          <>
            <CheckIn {...p} />
            {p.isOwner && <CancelBooking {...p} />}
          </>
        ) : (
          <>
            <MoveRoom {...p} />
            <MoveOut {...p} />
          </>
        )}
        {p.isOwner && p.depositState !== "none" && <CorrectDeposit {...p} />}
      </div>
    </div>
  );
}

function CheckIn({ code, tenancyId, startDate, today }: Props) {
  const [state, action, pending] = useActionState(checkIn.bind(null, code, tenancyId), initial);
  return (
    <form onSubmit={keepOnError(() => action())} className="space-y-2">
      <p className="text-sm text-stone-600">
        Tekan check-in saat penghuni datang dan menerima kunci.
        {startDate > today && ` Jatuh tempo tetap setiap tanggal ${Number(startDate.slice(8, 10))}, sesuai tanggal masuk yang dipesan.`}
      </p>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Menyimpan…" : "Check-in sekarang"}
      </button>
      <FormError state={state} />
    </form>
  );
}

// A form whose button first shows a summary to confirm, for steps that can't
// be undone from the app.
function useConfirm(dispatch: (data: FormData) => void) {
  const [held, setHeld] = useState<FormData | null>(null);
  return {
    held,
    hold: (data: FormData) => setHeld(data),
    cancel: () => setHeld(null),
    go: () => {
      if (!held) return;
      const data = held;
      setHeld(null);
      startTransition(() => dispatch(data));
    },
  };
}

function CancelBooking({ code, tenancyId, tenantName }: Props) {
  const [serverState, action, pending] = useActionState(cancelBooking.bind(null, code, tenancyId), initial);
  const [local, setLocal] = useState<string | null>(null);
  const confirm = useConfirm(action);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (String(data.get("reason") ?? "").trim().length < 3) return setLocal("Tulis alasan pembatalan.");
    setLocal(null);
    confirm.hold(data);
  }
  const refund = confirm.held?.get("refund_dp") === "on";

  return (
    <Section title="Batalkan pesanan">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Alasan" htmlFor="reason" error={local}>
          <input id="reason" name="reason" required className={inputClass} />
        </Field>
        <label className="flex min-h-11 items-start gap-3 text-sm text-stone-800">
          <input type="checkbox" name="refund_dp" className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" />
          <span>Kembalikan DP. Biarkan kosong jika penghuni membatalkan sendiri: DP hangus dan dicatat sebagai pemasukan.</span>
        </label>
        {confirm.held ? (
          <Confirm
            text={`Batalkan pesanan ${tenantName} di kamar ${code}? DP ${refund ? "dikembalikan" : "hangus dan dicatat sebagai pemasukan"}.`}
            yes="Ya, batalkan pesanan"
            onYes={confirm.go}
            onNo={confirm.cancel}
          />
        ) : (
          <button type="submit" disabled={pending} className={danger}>
            {pending ? "Menyimpan…" : "Batalkan pesanan"}
          </button>
        )}
        <FormError state={serverState} />
      </form>
    </Section>
  );
}

function MoveRoom({ code, tenancyId, today, emptyRooms }: Props) {
  const [state, action, pending] = useActionState(moveRoom.bind(null, code, tenancyId), initial);
  if (!emptyRooms.length) {
    return (
      <Section title="Pindah kamar">
        <p className="text-sm text-stone-600">Tidak ada kamar kosong saat ini.</p>
      </Section>
    );
  }
  return (
    <Section title="Pindah kamar">
      <form onSubmit={keepOnError(action)} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Kamar tujuan" htmlFor="new_room">
            <select id="new_room" name="new_room" required className={inputClass} defaultValue="">
              <option value="" disabled>Pilih</option>
              {emptyRooms.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Tanggal pindah" htmlFor="move_date">
            <DateInput id="move_date" name="move_date" required defaultValue={today} />
          </Field>
          <Field label="Sewa baru (kosongkan jika sama)" htmlFor="new_rate">
            <MoneyInput id="new_rate" name="new_rate" required={false} />
          </Field>
        </div>
        <p className="text-sm text-stone-600">
          Tanggal pindah menjadi tanggal jatuh tempo baru. Deposit ikut pindah. Tagihan yang belum dibayar untuk bulan
          setelah tanggal pindah di kamar lama dibatalkan. Sisa sewa yang sudah dibayar di kamar lama diselesaikan sesuai
          kesepakatan.
        </p>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Menyimpan…" : "Pindahkan"}
        </button>
        <FormError state={state} />
      </form>
    </Section>
  );
}

function MoveOut({ code, tenancyId, tenantName, today, depositPaid }: Props) {
  const [serverState, action, pending] = useActionState(moveOut.bind(null, code, tenancyId), initial);
  const [local, setLocal] = useState<{ error: string; field: string } | null>(null);
  const confirm = useConfirm(action);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const returned = parseRupiahClient(data.get("deposit_returned"));
    if (returned == null) return setLocal({ error: "Isi deposit yang dikembalikan (boleh 0).", field: "deposit_returned" });
    if (returned > depositPaid) {
      return setLocal({ error: `Paling banyak ${rupiahText(depositPaid)} (deposit yang sudah dibayar).`, field: "deposit_returned" });
    }
    if (returned < depositPaid && !String(data.get("deduction_note") ?? "").trim()) {
      return setLocal({ error: "Tulis alasan potongan deposit.", field: "deduction_note" });
    }
    setLocal(null);
    confirm.hold(data);
  }

  const held = confirm.held;
  const heldReturned = held ? parseRupiahClient(held.get("deposit_returned")) ?? 0 : 0;
  const heldDate = held ? String(held.get("end_date")) : today;

  return (
    <Section title="Keluar kos">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal keluar" htmlFor="end_date">
            <DateInput id="end_date" name="end_date" required max={today} defaultValue={today} />
          </Field>
          <Field label={`Deposit dikembalikan (dibayar ${rupiahText(depositPaid)})`} htmlFor="deposit_returned"
            error={local?.field === "deposit_returned" ? local.error : null}>
            <MoneyInput id="deposit_returned" name="deposit_returned" defaultValue={depositPaid} />
          </Field>
        </div>
        <Field label="Alasan potongan deposit (wajib jika ada potongan)" htmlFor="deduction_note"
          error={local?.field === "deduction_note" ? local.error : null}>
          <input id="deduction_note" name="deduction_note" className={inputClass} />
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" name="keys_returned" defaultChecked className="h-5 w-5 accent-emerald-700" />
          Kunci kamar dan kunci lemari sudah dikembalikan
        </label>
        <p className="text-sm text-stone-600">
          Catat pada hari penghuni benar-benar keluar. Kamar langsung menjadi kosong.
        </p>
        {held ? (
          <Confirm
            text={`${tenantName} keluar dari kamar ${code} pada ${longDate(heldDate)}, deposit dikembalikan ${rupiahText(heldReturned)}${
              heldReturned < depositPaid ? ` (ditahan ${rupiahText(depositPaid - heldReturned)})` : ""
            }. Ini tidak bisa dibatalkan dari aplikasi.`}
            yes="Ya, catat keluar"
            onYes={confirm.go}
            onNo={confirm.cancel}
          />
        ) : (
          <button type="submit" disabled={pending} className={danger}>
            {pending ? "Menyimpan…" : "Catat keluar"}
          </button>
        )}
        <FormError state={serverState} />
      </form>
    </Section>
  );
}

// Owner only: fix a deposit that was recorded wrongly.
function CorrectDeposit({ code, tenancyId, tenantName, depositState }: Props) {
  const [state, action, pending] = useActionState(correctDeposit.bind(null, code, tenancyId), initial);
  const [mode, setMode] = useState<"unpaid" | "none" | null>(null);
  const { held, hold, go, cancel } = useConfirm(action);
  const choices = [
    ...(depositState === "paid"
      ? [{ v: "unpaid" as const, t: "Belum dibayar", d: "Deposit tercatat lunas padahal belum. Deposit jadi tagihan yang masih harus dibayar." }]
      : []),
    { v: "none" as const, t: "Tidak ada deposit", d: "Disepakati tanpa deposit. Tagihan deposit dihapus; saat keluar tidak ada yang dikembalikan." },
  ];
  return (
    <Section title="Koreksi deposit">
      <form onSubmit={keepOnError(hold)} className="space-y-3">
        <fieldset className="space-y-2">
          <legend className="sr-only">Pilih koreksi</legend>
          {choices.map((c) => (
            <label key={c.v} className={"flex min-h-11 cursor-pointer gap-3 rounded-xl p-3 ring-1 " + (mode === c.v ? "bg-emerald-50 ring-emerald-500" : "bg-white ring-stone-300")}>
              <input type="radio" name="mode" value={c.v} required checked={mode === c.v} onChange={() => setMode(c.v)} className="mt-1 h-4 w-4 accent-emerald-700" />
              <span>
                <span className="block text-sm font-semibold text-stone-900">{c.t}</span>
                <span className="block text-sm text-stone-600">{c.d}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label="Alasan (mis. salah input saat data awal)" htmlFor="deposit-reason">
          <input id="deposit-reason" name="reason" required minLength={3} className={inputClass} />
        </Field>
        <FormError state={state} />
        {held ? (
          <Confirm
            text={`Deposit ${tenantName} ${mode === "none" ? "dihapus (tidak ada deposit)" : "diubah menjadi belum dibayar"}. Pembayaran deposit yang tercatat akan dibatalkan.`}
            yes={pending ? "Menyimpan…" : "Ya, koreksi"}
            onYes={go}
            onNo={cancel}
          />
        ) : (
          <button type="submit" className={primary}>Lanjut</button>
        )}
      </form>
    </Section>
  );
}

function Confirm({ text, yes, onYes, onNo }: { text: string; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <div role="alertdialog" aria-label="Konfirmasi" className="space-y-3 rounded-2xl bg-red-50 p-4 ring-1 ring-red-200">
      <p className="text-sm font-medium text-red-900">{text}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onYes} className={danger}>
          {yes}
        </button>
        {/* Focus the safe choice, so an accidental Enter doesn't confirm. */}
        <button type="button" onClick={onNo} className={quiet} autoFocus>
          Batal
        </button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl ring-1 ring-stone-200 open:bg-stone-50">
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-sm font-semibold text-stone-800">
        <span aria-hidden="true" className="mr-2 inline-block transition group-open:rotate-90">›</span>
        {title}
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
