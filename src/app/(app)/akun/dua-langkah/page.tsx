import { AccountSky } from "@/components/fireflies";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth";
import { getT, titled } from "@/lib/i18n";
import { MAX_DEVICES, devices } from "@/lib/second-step";
import { createClient } from "@/lib/supabase/server";
import { AddDevice, DeviceRow } from "./parts";

export const generateMetadata = () => titled("Login dua langkah", "Two-step sign-in");

export default async function SecondStepPage() {
  const [, { t }] = await Promise.all([getCurrentUser(), getT()]);
  const list = await devices(await createClient());
  const on = list.length > 0;
  return (
    <div className="relative z-10 max-w-xl space-y-6">
      <AccountSky />
      <div className="space-y-2">
        <BackLink href="/akun">{t("Akun saya", "My account")}</BackLink>
        <PageHeader pic="shield" title={t("Login dua langkah", "Two-step sign-in")} subtitle={t("Selain kata sandi, masuk juga butuh kode dari HP Anda. Orang yang tahu kata sandi Anda tetap tidak bisa masuk.", "Besides your password, signing in needs a code from your phone. Someone who knows your password still can't get in.")} />
      </div>
      {on && (
        <ul className="slab divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white">
          {list.map((d) => <DeviceRow key={d.id} device={d} last={list.length === 1} />)}
        </ul>
      )}
      {list.length < MAX_DEVICES && (
        <section className="slab space-y-3 rounded-2xl bg-white p-5">
          {on && (
            <>
              <h2 className="text-lg">{t("HP cadangan", "Spare phone")}</h2>
              <p className="text-sm text-stone-600">{t("Kalau HP utama hilang, Anda tetap bisa masuk dengan yang ini.", "If you lose your main phone, you can still get in with this one.")}</p>
            </>
          )}
          <AddDevice key={list.length} first={!on} />
        </section>
      )}
    </div>
  );
}
