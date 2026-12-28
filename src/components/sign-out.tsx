import { logout } from "@/app/login/actions";
import { getT } from "@/lib/i18n";

// "Signed in as …" with a way out, for pages without the app's menu.
export async function SignOut({ email }: { email: string | null }) {
  const { t } = await getT();
  return (
    <form action={logout} className="mt-5 border-t border-stone-200 pt-3 text-center text-sm text-stone-600">
      <span className="break-all">{email}</span>{" "}
      <button type="submit" className="key key-plain key-small inline-flex min-h-11 items-center font-semibold rounded-lg px-3">
        {t("Bukan Anda? Keluar", "Not you? Log out")}
      </button>
    </form>
  );
}
