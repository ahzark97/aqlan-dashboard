import { Suspense } from "react";
import { AuthShell } from "@/app/login/shell";
import { SignUpForm } from "@/app/daftar/form";
import { GoogleButton } from "@/app/login/google-button";
import { googleOn } from "@/lib/google-login";
import { SignOut } from "@/components/sign-out";
import { getCurrentUser } from "@/lib/auth";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { inviteCode } from "@/lib/signup";
import { createClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/lib/auth";
import { STAFF_ROLES } from "@/lib/staff-roles";
import { JoinForm } from "./form";

// The invite code is in the address: never pass it on to other sites.
export const generateMetadata = async () => ({ ...(await titled("Undangan staf", "Staff invite")), referrer: "no-referrer" as const, robots: { index: false } });

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function JoinPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: Search }) {
  const supabase = await createClient();
  const [{ data }, lang, { kode }] = await Promise.all([supabase.auth.getClaims(), getLang(), searchParams]);
  const t = makeT(lang);
  const code = inviteCode(kode);
  const { data: info } = code ? await supabase.rpc("staff_invite_info", { p_token: code }) : { data: null };
  const back = { href: data?.claims ? "/" : "/login", label: data?.claims ? t("Ke Dashboard", "Go to Dashboard") : t("Ke halaman masuk", "To sign in") };
  if (!code || !info) {
    return (
      <AuthShell lang={lang} back={back} title={t("Undangan tidak berlaku", "This invite doesn't work")} intro={t("Tautan ini sudah dipakai atau kedaluwarsa. Minta tautan baru ke pemilik kos.", "This link was already used or has expired. Ask the kos owner for a new one.")}>
        {null}
      </AuthShell>
    );
  }
  const { kos, name, finance, role } = info as { kos: string; name: string; finance?: boolean; role?: StaffRole };
  const as = STAFF_ROLES.find((r) => r.id === role);
  const sees = as?.id === "admin"
    ? t("bisa mengurus penghuni, tagihan, biaya, dan pesan", "you'll handle tenants, bills, costs and messages")
    : as?.id === "cleaner"
      ? t("bisa melihat kamar, tugas, dan barang", "you'll see rooms, tasks and items")
      : finance
        ? t("bisa melihat kamar, penghuni, fasilitas, dan keuangan", "you'll see rooms, tenants, facilities and the money")
        : t("bisa melihat kamar, penghuni, dan fasilitas", "you'll see rooms, tenants and facilities");
  const job = as ? t(...as.name) : t("staf", "staff");
  const title = t(`Gabung ke ${kos}`, `Join ${kos}`);
  if (!data?.claims) {
    return (
      <AuthShell lang={lang} back={back} title={title} intro={t("Anda diundang sebagai staf. Buat akun dulu. Sudah punya akun? Masuk, lalu buka tautan undangan ini lagi.", "You're invited as staff. Create an account first. Already have one? Sign in, then open this invite link again.")}>
        <SignUpForm code={code} />
        {(await googleOn()) && <GoogleButton code={code} />}
      </AuthShell>
    );
  }
  const user = await getCurrentUser();
  return (
    <AuthShell
      lang={lang}
      back={user.profile ? back : undefined}
      title={title}
      intro={
        user.profile
          ? t("Akun ini sudah terhubung ke sebuah kos. Keluar dulu, lalu buka undangan ini dengan email lain.", "This account already belongs to a kos. Log out, then open this invite with another email.")
          : t(`Anda diundang sebagai ${job}: ${sees}.`, `You're invited as ${job}: ${sees}.`)
      }
    >
      {!user.profile && <JoinForm code={code} name={name} />}
      <SignOut email={user.email} />
    </AuthShell>
  );
}
