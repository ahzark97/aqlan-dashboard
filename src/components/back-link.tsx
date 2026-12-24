import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// "Back to …" above a page title: a small pill in a 44px tap area.
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group inline-flex min-h-11 items-center">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white py-1.5 pl-2.5 pr-3.5 text-sm font-semibold text-emerald-800 ring-1 ring-stone-200 transition-colors group-hover:bg-emerald-50 group-hover:ring-emerald-200">
        <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
        {children}
      </span>
    </Link>
  );
}
