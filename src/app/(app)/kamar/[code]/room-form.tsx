"use client";

import { useHouse, useT } from "@/components/lang-provider";
import { useActionState } from "react";
import { keepOnError } from "@/lib/submit";
import { updateRoom, type RoomFormState } from "./actions";

type Values = {
  availability: "rentable" | "maintenance" | "family_use";
  hasCoupleBed: boolean;
  notes: string;
};

const initialState: RoomFormState = { ok: false, error: null };

const OPTIONS: { value: Values["availability"]; label: [string, string]; hint: [string, string] }[] = [
  {
    value: "rentable",
    label: ["Disewakan", "For rent"],
    hint: ["Normal. Status kosong / terisi mengikuti data penghuni.", "Normal. Empty / occupied follows the tenant data."],
  },
  { value: "maintenance", label: ["Sedang perbaikan", "Under repair"], hint: ["Sementara tidak bisa disewa.", "Can't be rented for now."] },
  {
    value: "family_use",
    label: ["Dipakai keluarga", "Family use"],
    hint: ["Tidak disewakan dan tidak dihitung di okupansi.", "Not rented and not counted in occupancy."],
  },
];

export function RoomForm({ code, hasTenant, values }: { code: string; hasTenant: boolean; values: Values }) {
  const [state, formAction, pending] = useActionState(updateRoom.bind(null, code), initialState);
  const t = useT();
  const house = useHouse();

  return (
    <form onSubmit={keepOnError(formAction)} className="slab space-y-4 rounded-2xl bg-white p-5 sm:p-6">
      <h2 className="text-lg">{t("Ubah data kamar", "Edit room")}</h2>

      <fieldset disabled={pending} className="grid gap-2 sm:grid-cols-3">
        <legend className="mb-1 text-sm font-medium text-stone-700">{t("Status kamar", "Room status")}</legend>
        {OPTIONS.map((opt) => {
          const locked = hasTenant && opt.value !== "rentable";
          return (
            <label
              key={opt.value}
              className={
                "flex cursor-pointer gap-3 rounded-xl border border-stone-200 p-3.5 has-checked:border-emerald-600 has-checked:bg-emerald-50 " +
                (locked ? "cursor-not-allowed opacity-50" : "")
              }
            >
              <input
                type="radio"
                name="availability"
                value={opt.value}
                defaultChecked={values.availability === opt.value}
                disabled={locked}
                className="mt-0.5 accent-emerald-700"
              />
              <span>
                <span className="block text-sm font-medium text-stone-800">{t(opt.label[0], opt.label[1])}</span>
                <span className="block text-xs text-stone-500">{t(opt.hint[0], opt.hint[1])}</span>
              </span>
            </label>
          );
        })}
        {hasTenant && (
          <p className="text-xs text-stone-600 sm:col-span-3">
            {t("Kamar ini sedang ditempati, jadi statusnya tidak bisa diubah.", "Someone lives in this room, so its status can't be changed.")}
          </p>
        )}
      </fieldset>

      {/* Sent along unchanged in a kontrakan. */}
      <label hidden={house} className="flex [&[hidden]]:hidden items-center gap-3 text-sm text-stone-800">
        <input
          type="checkbox"
          name="has_couple_bed"
          defaultChecked={values.hasCoupleBed}
          disabled={pending}
          className="h-4 w-4 accent-emerald-700"
        />
        {t("Ranjang pasutri (200×160)", "Couple bed (200×160)")}
      </label>

      <div className="space-y-1.5">
        <label htmlFor="notes" className="block text-sm font-medium text-stone-700">
          {t("Catatan", "Notes")}
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={values.notes}
          disabled={pending}
          placeholder={t("mis. AC baru diservis, jendela menghadap jalan", "e.g. AC just serviced, window faces the street")}
          className="block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
        />
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.ok && !pending && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {t("Data kamar tersimpan.", "Room saved.")}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="key key-teal key-small min-h-11 w-full rounded-lg px-5 py-2.5 text-base font-semibold sm:w-auto"
      >
        {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
      </button>
    </form>
  );
}
