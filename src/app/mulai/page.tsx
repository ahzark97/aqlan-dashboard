import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/app/login/shell";
import { SignOut } from "@/components/sign-out";
import { getCurrentUser } from "@/lib/auth";
import { getLang, titled } from "@/lib/i18n";
import { makeT } from "@/lib/i18n-shared";
import { signupAllowed } from "@/lib/signup";
import { StartForm } from "./form";

export const generateMetadata = () => titled("Mulai", "Get started");

export default function StartPage() {
  return (
    <Suspense fallback={<main className="flex-1 bg-chrome" />}>
      <Body />
    </Suspense>
  );
}

// First stop of a new owner. Needs a login (proxy); one kos per login.
async function Body() {
  const [user, lang] = await Promise.all([getCurrentUser(), getLang()]);
  if (user.profile || user.removed || !(await signupAllowed())) redirect("/");
  const t = makeT(lang);
  return (
    <AuthShell lang={lang} title={t("Selamat datang di Kozin", "Welcome to Kozin")} intro={t("Tiga isian ini saja. Kamar dan harga menyusul di langkah berikutnya.", "Just these three. Rooms and prices come next.")}>
      <StartForm />
      <SignOut email={user.email} />
    </AuthShell>
  );
}
