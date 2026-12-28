import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { T } from "@/lib/i18n-shared";

// Back to the intro page, at the top left of sign-in and sign-up. Only for
// pages seen while signed out: for someone signed in, "/" is the Dashboard.
export function HomeLink({ t }: { t: T }) {
  return (
    <div className="absolute left-4 top-4 z-10">
      <Link href="/" className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("Halaman utama", "Home page")}
      </Link>
    </div>
  );
}
