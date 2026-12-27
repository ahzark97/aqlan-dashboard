"use server";

import { revalidatePath } from "next/cache";
import qrcode from "qrcode-generator";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { MAX_DEVICES, devices, giveCode, readCode, tellSecondStep } from "@/lib/second-step";
import { createClient } from "@/lib/supabase/server";

export type StepState = { error: string | null; ok?: string; setup?: { id: string; qr: string; secret: string } };

// Shows the QR code. Nothing is on until a code from the app is confirmed.
export async function startDevice(_prev: StepState, form: FormData): Promise<StepState> {
  await getCurrentUser(); // sends anyone who still owes a code to /login/kode
  const { t } = await getT();
  const supabase = await createClient();
  // Until 0075 is in the database the code wouldn't protect anything.
  if ((await supabase.rpc("needs_code")).error) return { error: t("Ini baru berfungsi setelah Kozin diperbarui. Tidak ada yang berubah.", "This works after Kozin's next update. Nothing was changed.") };
  const { data: all } = await supabase.auth.mfa.listFactors();
  const now = all?.totp ?? [];
  if (now.length >= MAX_DEVICES) return { error: t(`Paling banyak ${MAX_DEVICES} HP. Hapus satu dulu.`, `At most ${MAX_DEVICES} phones. Remove one first.`) };
  // Left over from a set-up that was never finished.
  for (const f of all?.all ?? []) if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  let name = String(form.get("nama") ?? "").trim().replace(/\s+/g, " ").slice(0, 40) || (now.length ? t("HP cadangan", "Spare phone") : t("HP utama", "Main phone"));
  for (let n = 2, base = name; now.some((f) => f.friendly_name === name); n++) name = `${base} ${n}`;
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: name, issuer: "Kozin" });
  if (error || !data) {
    console.error("second step enroll", error?.status, error?.code);
    return { error: t("Belum bisa dimulai. Coba lagi.", "Couldn't start. Try again.") };
  }
  const qr = qrcode(0, "M");
  qr.addData(data.totp.uri);
  qr.make();
  return { error: null, setup: { id: data.id, qr: qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }), secret: data.totp.secret } };
}

export async function confirmDevice(id: string, _prev: StepState, form: FormData): Promise<StepState> {
  const user = await getCurrentUser();
  const { t } = await getT();
  const code = readCode(form.get("kode"));
  if (!code) return { error: t("Ketik 6 angka dari aplikasi autentikator.", "Type the 6 digits from your authenticator app.") };
  const supabase = await createClient();
  const first = (await devices(supabase)).length === 0;
  const error = await giveCode(supabase, [id], code, t);
  if (error) return { error };
  await tellSecondStep(user.email ?? "", first ? "on" : "added", t);
  revalidatePath("/akun", "layout");
  return { error: null, ok: first ? t("Login dua langkah menyala.", "Two-step sign-in is on.") : t("HP ditambahkan.", "Phone added.") };
}

// Asks for a code again, so an unlocked phone or laptop alone can't undo it.
export async function removeDevice(id: string, _prev: StepState, form: FormData): Promise<StepState> {
  const user = await getCurrentUser();
  const { t } = await getT();
  const code = readCode(form.get("kode"));
  if (!code) return { error: t("Ketik 6 angka dari aplikasi autentikator.", "Type the 6 digits from your authenticator app.") };
  const supabase = await createClient();
  const list = await devices(supabase);
  if (!list.some((d) => d.id === id)) return { error: t("HP ini sudah tidak terdaftar.", "This phone isn't registered any more.") };
  const wrong = await giveCode(supabase, list.map((d) => d.id), code, t);
  if (wrong) return { error: wrong };
  const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
  if (error) {
    console.error("second step unenroll", error.status, error.code);
    return { error: t("Belum bisa dihapus. Coba lagi.", "Couldn't remove it. Try again.") };
  }
  await supabase.auth.refreshSession();
  await tellSecondStep(user.email ?? "", list.length === 1 ? "off" : "removed", t);
  revalidatePath("/akun", "layout");
  return { error: null, ok: list.length === 1 ? t("Login dua langkah dimatikan.", "Two-step sign-in is off.") : t("HP dihapus.", "Phone removed.") };
}
