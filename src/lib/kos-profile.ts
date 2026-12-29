import type { SupabaseClient } from "@supabase/supabase-js";

// The kos profile from the setup guide, as the kos card shows it.
export type KosCardData = {
  name: string;
  address: string;
  category: "kos" | "kontrakan";
  types: string[];
  opening: string;
  coords: { lat: number; lng: number } | null;
  logoUrl: string | null;
};

// Tenant-type chips: soft background, strong text, a dot of the same colour.
// Kept here (not in the client card) so server components can use it too.
export const TYPE_STYLE: Record<string, string> = {
  putri: "bg-cat-pay text-cat-pay-ink",
  putra: "bg-cat-water text-cat-water-ink",
  campur: "bg-cat-net text-cat-net-ink",
  pasutri: "bg-cat-online text-cat-online-ink",
};

export function typeLabel(type: string, t: (id: string, en: string) => string): string {
  return ({ putri: t("Putri", "Women"), putra: t("Putra", "Men"), campur: "Texas", pasutri: t("Pasutri", "Couples") } as Record<string, string>)[type] ?? type;
}

export function kosInitials(name: string): string {
  return (
    name
      .replace(/^(kost?|kontrakan)\s+/i, "")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "K"
  );
}

// Reads the single row of the kos (from: sources() in lib/auth.ts) and signs the logo for an hour.
// Owners and staff can both read it (RLS); the logo bucket allows staff reads.
export async function loadKosCard(supabase: SupabaseClient, from = "property_settings"): Promise<KosCardData> {
  const { data } = await supabase
    .from(from)
    .select("property_name, property_address, business_category, kos_types, opening_date, latitude, longitude, logo_path")
    .maybeSingle();
  let logoUrl: string | null = null;
  if (data?.logo_path) {
    const { data: signed } = await supabase.storage.from("kos-logo").createSignedUrl(data.logo_path, 60 * 60);
    logoUrl = signed?.signedUrl ?? null;
  }
  return {
    name: data?.property_name ?? "",
    address: data?.property_address ?? "",
    category: data?.business_category === "kontrakan" ? "kontrakan" : "kos",
    types: data?.business_category === "kontrakan" ? [] : ((data?.kos_types ?? []) as string[]), // any tenant
    opening: data?.opening_date ?? "",
    coords: data?.latitude != null && data?.longitude != null ? { lat: Number(data.latitude), lng: Number(data.longitude) } : null,
    logoUrl,
  };
}

// The setup guide is finished once address, who can rent, rent and the bank
// account are filled in. From then on Data Kos shows tabs instead of steps.
export function setupFinished(d: { property_address?: string | null; kos_types?: unknown[] | null; rate_single?: unknown; rate_couple?: unknown; rate_putra?: unknown; bank_name?: string | null; bank_account_number?: string | null; bank_account_holder?: string | null } | null | undefined): boolean {
  return Boolean(
    d?.property_address && (d.kos_types ?? []).length > 0 && (d.rate_single != null || d.rate_couple != null || d.rate_putra != null) && d.bank_name && d.bank_account_number && d.bank_account_holder,
  );
}

// Who may rent, from the kos types chosen in the setup guide. Texas (campur)
// takes single women and men. An empty list means setup isn't done yet: keep
// the old behaviour (single women and couples).
export type Occupant = "putri" | "putra" | "pasutri";
// A kontrakan has one kind of tenant and one price: it uses the first.
export function allowedOccupants(types: string[], house = false): Occupant[] {
  if (house) return ["putri"];
  if (types.length === 0) return ["putri", "pasutri"];
  const out: Occupant[] = [];
  if (types.includes("putri") || types.includes("campur")) out.push("putri");
  if (types.includes("putra") || types.includes("campur")) out.push("putra");
  if (types.includes("pasutri")) out.push("pasutri");
  return out;
}
