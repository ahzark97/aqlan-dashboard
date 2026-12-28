import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { T } from "@/lib/i18n-shared";

// Back to the intro page, beside the theme and language switches under the
// sign-in and sign-up card. Only for pages seen while signed out: for someone signed in, "/" is the Dashboard.
export function HomeLink({ t }: { t: T }) {
  return (
    <Link href="/" className="key key-plain key-small inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold">
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      {t("Halaman utama", "Home page")}
    </Link>
  );
}
