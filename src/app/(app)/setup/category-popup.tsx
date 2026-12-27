"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/components/lang-provider";
import { Pic } from "@/components/pic";

// Kos or kontrakan is chosen once: bills, documents and rooms follow from it.
export function CategoryPopup({ category, onYes, onClose }: { category: "kos" | "kontrakan"; onYes: () => void; onClose: () => void }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  const kos = category === "kos";
  return (
    <dialog ref={box} onClose={onClose} aria-labelledby="kategori-judul" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-6 text-center text-stone-900 shadow-2xl backdrop:bg-black/60 sm:p-8">
      <Pic name="home" className="mx-auto h-20 w-20" />
      <h2 id="kategori-judul" className="mt-3 text-2xl">{kos ? t("Yakin ini kos?", "Is this a boarding house?") : t("Yakin ini kontrakan?", "Is this a house rental?")}</h2>
      <p className="mt-2 text-stone-600">
        {kos ? t("Kos disewakan per kamar.", "A boarding house is rented by the room.") : t("Kontrakan disewakan per rumah utuh.", "A house rental is rented by the whole house.")}{" "}
        <b className="text-stone-900">{t("Setelah disimpan, pilihan ini tidak bisa diubah lagi.", "Once saved, this can't be changed.")}</b>
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => { onYes(); box.current?.close(); }} className="key key-teal key-small min-h-11 rounded-xl px-5 font-semibold">{kos ? t("Ya, ini kos", "Yes, by the room") : t("Ya, ini kontrakan", "Yes, whole houses")}</button>
        <button type="button" autoFocus onClick={() => box.current?.close()} className="key key-plain key-small min-h-11 rounded-xl px-5 font-semibold">{t("Kembali", "Go back")}</button>
      </div>
    </dialog>
  );
}
