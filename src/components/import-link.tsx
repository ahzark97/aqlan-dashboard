import Link from "next/link";
import { FileUp } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { KINDS, type KindId } from "@/lib/import/kinds";

// "Impor dari Excel" on the page the list belongs to. Owners only, and not
// while the kos can't be changed.
export async function ImportLink({ kind }: { kind: KindId }) {
  const [{ profile, plan }, { t }] = await Promise.all([getCurrentUser(), getT()]);
  if (profile?.role !== "owner" || plan?.can_write === false || plan?.waiting) return null;
  return (
    <Link href={`/pengaturan/impor?jenis=${KINDS[kind].slug}`} className="key key-plain key-small inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
      <FileUp className="h-4 w-4" aria-hidden="true" />{t("Impor dari Excel", "Import from Excel")}
    </Link>
  );
}
