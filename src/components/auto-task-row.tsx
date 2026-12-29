import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AutoTask } from "@/lib/auto-tasks";

export function AutoTaskRow({ task: x, who }: { task: AutoTask; who?: string | null }) {
  return (
    <li>
      <Link href={x.href} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
        <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + x.tone}>
          <x.icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-tight text-stone-900">{x.title}</span>
          {who && <span className="mt-0.5 block text-sm font-semibold text-emerald-800">{who}</span>}
          <span className="mt-0.5 block text-sm leading-snug text-stone-600">{x.note}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
      </Link>
    </li>
  );
}
