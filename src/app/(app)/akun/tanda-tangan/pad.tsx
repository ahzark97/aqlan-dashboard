"use client";

import { startTransition, useActionState, useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import { Eraser, ImageUp } from "lucide-react";
import { useT } from "@/components/lang-provider";
import { saveSignature, type SignatureState } from "./actions";

const W = 900, H = 360;
const INK = [20, 42, 74] as const;

// Draw with a finger or mouse, or start from a photo of a signature on paper.
export function SignaturePad() {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [filled, setFilled] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [state, action, pending] = useActionState<SignatureState, FormData>(saveSignature, { error: null });

  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * W, y: ((e.clientY - box.top) / box.height) * H };
  };
  function line(to: { x: number; y: number }) {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !last.current) return;
    ctx.strokeStyle = `rgb(${INK.join(" ")})`;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
    setFilled(true);
  }
  function clear() {
    canvas.current?.getContext("2d")?.clearRect(0, 0, W, H);
    setFilled(false);
    setProblem(null);
  }

  // Keeps the ink and drops the paper behind it.
  async function photo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!file || !ctx) return;
    clear();
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const k = Math.min(W / bitmap.width, H / bitmap.height);
      const w = bitmap.width * k, h = bitmap.height * k;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(bitmap, (W - w) / 2, (H - h) / 2, w, h);
      bitmap.close();
      const img = ctx.getImageData(0, 0, W, H);
      const px = img.data;
      const light = (i: number) => 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
      // How bright the paper is, measured inside the photo itself.
      const seen: number[] = [];
      for (let y = Math.ceil((H - h) / 2); y < (H + h) / 2 - 1; y += 6) for (let x = Math.ceil((W - w) / 2); x < (W + w) / 2 - 1; x += 6) seen.push(light((y * W + x) * 4));
      seen.sort((a, b) => a - b);
      const paper = seen[Math.floor(seen.length * 0.6)] ?? 255;
      for (let i = 0; i < px.length; i += 4) {
        const dark = (paper * 0.8 - light(i)) / (paper * 0.3);
        px[i + 3] = Math.round(255 * Math.min(1, Math.max(0, dark)));
        [px[i], px[i + 1], px[i + 2]] = INK;
      }
      ctx.putImageData(img, 0, 0);
      setFilled(true);
    } catch {
      setProblem(t("Foto itu tidak terbaca. Coba JPG atau PNG.", "That photo couldn't be read. Try a JPG or PNG."));
    }
  }

  // Only the part with ink, so it prints as large as it can.
  async function save() {
    const from = canvas.current;
    const ctx = from?.getContext("2d");
    if (!from || !ctx) return;
    const px = ctx.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 - x0 < 20) return setProblem(t("Tanda tangannya belum terlihat. Coba lagi.", "No signature visible yet. Try again."));
    const cut = document.createElement("canvas");
    cut.width = x1 - x0 + 13;
    cut.height = y1 - y0 + 13;
    cut.getContext("2d")?.drawImage(from, 6 - x0, 6 - y0);
    const blob = await new Promise<Blob | null>((done) => cut.toBlob(done, "image/png"));
    if (!blob) return setProblem(t("Belum tersimpan. Coba lagi.", "Not saved. Try again."));
    const form = new FormData();
    form.set("ttd", new File([blob], "ttd.png", { type: "image/png" }));
    startTransition(() => action(form));
  }

  const quiet = "key key-plain key-small inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-semibold focus-within:ring-2 focus-within:ring-brand";
  return (
    <div className="space-y-3">
      <div className="relative">
        <canvas
          ref={canvas}
          width={W}
          height={H}
          role="img"
          aria-label={t("Kotak tanda tangan", "Signature box")}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setProblem(null); last.current = at(e); line({ x: last.current.x + 0.1, y: last.current.y }); }}
          onPointerMove={(e) => last.current && line(at(e))}
          onPointerUp={() => { last.current = null; }}
          onPointerCancel={() => { last.current = null; }}
          className="block w-full touch-none cursor-crosshair rounded-xl ring-1 ring-stone-300"
          style={{ background: "#fff", aspectRatio: `${W} / ${H}` }}
        />
        {!filled && <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm" style={{ color: "#5d6b69" }}>{t("Tanda tangan di sini", "Sign here")}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={save} disabled={!filled || pending} className="key key-teal key-small inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold">
          {pending ? t("Menyimpan…", "Saving…") : t("Simpan", "Save")}
        </button>
        <button type="button" onClick={clear} disabled={!filled} className={quiet}>
          <Eraser className="h-4 w-4" aria-hidden="true" /> {t("Ulangi", "Start over")}
        </button>
        <label className={quiet}>
          <ImageUp className="h-4 w-4" aria-hidden="true" /> {t("Pakai foto", "Use a photo")}
          <input type="file" accept="image/*" onChange={photo} className="sr-only" />
        </label>
      </div>
      {(problem ?? state.error) && <p role="alert" className="text-sm text-red-700">{problem ?? state.error}</p>}
    </div>
  );
}
