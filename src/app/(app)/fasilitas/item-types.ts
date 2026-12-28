import "server-only";
import { groupOf, isOwnItem, missingItems } from "@/lib/facilities";
import { named, type Lang, type T } from "@/lib/i18n-shared";

// What "Tambah barang" offers: this kos's kinds of item and the usual ones it
// doesn't have yet, by the part of the room they belong to.
export function pickableTypes(types: { id: string; name: string; name_en: string | null; sort_order: number }[], inUse: Set<string>, t: T, lang: Lang) {
  return types
    .filter((x) => inUse.has(x.id) || !isOwnItem(x))
    .map((x) => ({ id: x.id, key: x.name, name: named(x.name, x.name_en, lang) }))
    .concat(missingItems(types.map((x) => x.name)).map((c) => ({ id: "common:" + c.name, key: c.name, name: named(c.name, c.en, lang) })))
    .map(({ id, key, name }) => ({ id, name, group: t(groupOf(key).id, groupOf(key).en), order: groupOf(key).order }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}
