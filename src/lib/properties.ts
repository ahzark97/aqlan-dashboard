// Several properties in one account (docs/JURAGAN-SPEC.md). Which one a browser
// opens is in a cookie. Every tab also says which one it is showing, with each
// request it makes: a tab left open on A keeps working in A, also after another
// tab moved on to B. Both properties can have a room 1-2, so this matters.
export const PROPERTY_COOKIE = "kozin-kos";
export const PAGE_HEADER = "x-kozin-page"; // "<property id>:<1 for a kontrakan>"
export const MAX_PROPERTIES = 8;

export type Place = { id: string; name: string; category: "kos" | "kontrakan"; role: "owner" | "staff"; staff_role: "cleaner" | "caretaker" | "admin"; follows?: string | null; open?: boolean }; // since 0100: whose plan it follows, and whether it can be changed now
export type Places = {
  me: { property: string; full_name: string; role: string; staff_role: string; sees_finance: boolean } | null;
  list: Place[];
  may_add: boolean;
};

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isPropertyId = (v: unknown): v is string => typeof v === "string" && ID.test(v);
export function readPage(header: string | null | undefined): { id: string; house: boolean } | null {
  const [id, house] = (header ?? "").split(":");
  return isPropertyId(id) ? { id, house: house === "1" } : null;
}
// The tab knows best; else what this browser opened last; else null: their first one.
export const chosen = (header: string | null | undefined, cookie: string | undefined): string | null => readPage(header)?.id ?? (isPropertyId(cookie) ? cookie : null);
