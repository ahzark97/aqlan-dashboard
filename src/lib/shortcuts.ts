// Dashboard shortcuts (spec §8): the catalogue, who may use each, and the
// built-in picks. Each user can choose up to 6 and order them (0053).
// 15 to choose from; each user shows at most 6.
export const SHORTCUT_KEYS = ["rent", "late", "report", "tenant", "tenants", "upkeep", "repairs", "bills", "token", "ac", "rooms", "chat", "messages", "tasks", "calendar"] as const;
export type ShortcutKey = (typeof SHORTCUT_KEYS)[number];
export const SHORTCUT_MAX = 6;

// Money pages are for the owner and an admin; other staff never get them.
const OWNER_ONLY = new Set<ShortcutKey>(["rent", "late", "report", "bills", "messages"]);
// Pages with tenants' names: closed to a cleaner.
const NOT_CLEANER = new Set<ShortcutKey>(["tenant", "tenants", "calendar"]);
export const DEFAULT_OWNER: ShortcutKey[] = ["rent", "tenant", "tasks", "messages", "bills", "report"];
export const DEFAULT_STAFF: ShortcutKey[] = ["tasks", "repairs", "token", "ac", "calendar", "chat", "rooms"]; // the first 6 this person may use

export function allowedShortcuts(owner: boolean, reports = owner, cleaner = false): ShortcutKey[] {
  return SHORTCUT_KEYS.filter((k) => (owner || !OWNER_ONLY.has(k)) && (reports || k !== "report") && !(cleaner && NOT_CLEANER.has(k)));
}

// The user's saved picks, cleaned: known, allowed, no repeats, at most 6.
// Nothing saved (or nothing usable) gives the built-in set.
export function pickShortcuts(saved: string[] | null | undefined, owner: boolean, reports = owner, cleaner = false): ShortcutKey[] {
  const ok = new Set<string>(allowedShortcuts(owner, reports, cleaner));
  const picks = [...new Set((saved ?? []).filter((k) => ok.has(k)))].slice(0, SHORTCUT_MAX) as ShortcutKey[];
  return picks.length ? picks : (owner ? DEFAULT_OWNER : DEFAULT_STAFF).filter((k) => ok.has(k)).slice(0, SHORTCUT_MAX);
}
