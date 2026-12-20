"use client";

import { useActionState, type ReactNode } from "react";
import { cancelBooking, checkIn, moveOut, moveRoom, type ActionState } from "./tenancy-actions";

type Props = {
  code: string;
  tenancyId: string;
  status: "active" | "booked";
  isOwner: boolean;
  today: string;
  startDate: string;
  depositPaid: number;
  emptyRooms: string[];
};

const input =
  "block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10";
const primary =
  "rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-cream hover:bg-emerald-800 disabled:opacity-60";
const danger =
  "rounded-full bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60";
const initial: ActionState = { error: null };

export function TenancyActions(p: Props) {
  if (p.status === "booked") {
    return (
      <div className="mt-6 space-y-3 border-t border-stone-200 pt-4">
        <CheckIn {...p} />
        {p.isOwner && <CancelBooking {...p} />}
      </div>
    );
  }
  if (!p.isOwner) return null;
  return (
    <div className="mt-6 space-y-3 border-t border-stone-200 pt-4">
      <MoveRoom {...p} />
      <MoveOut {...p} />
    </div>
  );
}

function CheckIn({ code, tenancyId, startDate, today }: Props) {
  const [state, action, pending] = useActionState(checkIn.bind(null, code, tenancyId), initial);
  return (
    <form action={action} className="space-y-2">
      <p className="text-sm text-stone-600">
        Tekan check-in saat penghuni datang dan menerima kunci.
        {startDate > today && " Tanggal jatuh tempo tetap sesuai tanggal masuk yang dipesan."}
      </p>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Menyimpan…" : "Check-in sekarang"}
      </button>
      <ErrorText state={state} />
    </form>
  );
}

function CancelBooking({ code, tenancyId }: Props) {
  const [state, action, pending] = useActionState(cancelBooking.bind(null, code, tenancyId), initial);
  return (
    <Section title="Batalkan pesanan">
      <form action={action} className="space-y-3">
        <Field label="Alasan" htmlFor="reason">
          <input id="reason" name="reason" required className={input} />
        </Field>
        <label className="flex items-start gap-3 text-sm text-stone-800">
          <input type="checkbox" name="refund_dp" className="mt-0.5 h-4 w-4 accent-emerald-700" />
          <span>
            Kembalikan DP. Biarkan kosong jika penghuni membatalkan sendiri: DP hangus dan dicatat sebagai pemasukan.
          </span>
        </label>
        <button type="submit" disabled={pending} className={danger}>
          {pending ? "Menyimpan…" : "Batalkan pesanan"}
        </button>
        <ErrorText state={state} />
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
      <form action={action} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Kamar tujuan" htmlFor="new_room">
            <select id="new_room" name="new_room" required className={input} defaultValue="">
              <option value="" disabled>Pilih</option>
              {emptyRooms.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Tanggal pindah" htmlFor="move_date">
            <input id="move_date" name="move_date" type="date" required defaultValue={today} className={input} />
          </Field>
          <Field label="Sewa baru (kosongkan jika sama)" htmlFor="new_rate">
            <input id="new_rate" name="new_rate" inputMode="numeric" placeholder="Rp" className={input} />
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
        <ErrorText state={state} />
      </form>
    </Section>
  );
}

function MoveOut({ code, tenancyId, today, depositPaid }: Props) {
  const [state, action, pending] = useActionState(moveOut.bind(null, code, tenancyId), initial);
  return (
    <Section title="Keluar kos">
      <form action={action} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal keluar" htmlFor="end_date">
            <input id="end_date" name="end_date" type="date" required max={today} defaultValue={today} className={input} />
          </Field>
          <Field label={`Deposit dikembalikan (dibayar Rp${depositPaid.toLocaleString("id-ID")})`} htmlFor="deposit_returned">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm text-stone-500">Rp</span>
              <input id="deposit_returned" name="deposit_returned" inputMode="numeric" required
                defaultValue={depositPaid.toLocaleString("id-ID")} className={input + " pl-10"} />
            </div>
          </Field>
        </div>
        <Field label="Alasan potongan deposit (wajib jika ada potongan)" htmlFor="deduction_note">
          <input id="deduction_note" name="deduction_note" className={input} />
        </Field>
        <label className="flex items-center gap-3 text-sm text-stone-800">
          <input type="checkbox" name="keys_returned" defaultChecked className="h-4 w-4 accent-emerald-700" />
          Kunci kamar dan kunci lemari sudah dikembalikan
        </label>
        <p className="text-sm text-stone-600">
          Catat pada hari penghuni benar-benar keluar. Kamar langsung menjadi kosong. Ini tidak bisa dibatalkan dari aplikasi.
        </p>
        <button type="submit" disabled={pending} className={danger}>
          {pending ? "Menyimpan…" : "Catat keluar"}
        </button>
        <ErrorText state={state} />
      </form>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl ring-1 ring-stone-200 open:bg-stone-50">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-stone-800">
        <span className="mr-2 inline-block transition group-open:rotate-90">›</span>
        {title}
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-stone-700">{label}</label>
      {children}
    </div>
  );
}

function ErrorText({ state }: { state: ActionState }) {
  return state.error ? (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>
  ) : null;
}
