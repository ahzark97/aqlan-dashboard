// The spots of a room that are photographed before and after a stay. The owner
// or caretaker can add others; the ones used last come back by themselves.
export const SPOTS: [string, string][] = [["Seluruh kamar", "Whole room"], ["Tempat tidur dan lemari", "Bed and wardrobe"], ["Kamar mandi", "Bathroom"], ["Dinding dan lantai", "Walls and floor"]];
export const HOUSE_SPOTS: [string, string][] = [["Ruang depan", "Front room"], ["Kamar tidur", "Bedroom"], ["Kamar mandi", "Bathroom"], ["Dapur", "Kitchen"]];
export const SPOT_MAX = 40;
export const PHOTOS_MAX = 24; // per stay, also in the database

export type Moment = "in" | "out";
export type RoomPhoto = { id: string; moment: Moment; spot: string; url: string | null; on: string; mayChange: boolean };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const cleanSpot = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, SPOT_MAX);

// Which rows to show: what was photographed here, then the usual ones.
export function spotsFor(taken: string[], usual: string[]): string[] {
  const out: string[] = [];
  for (const s of [...usual.filter((u) => taken.some((x) => same(x, u))), ...taken, ...usual]) if (!out.some((x) => same(x, s))) out.push(s);
  return out.slice(0, PHOTOS_MAX / 2);
}
export const spotName = (s: string, lang: "id" | "en") => (lang === "en" ? [...SPOTS, ...HOUSE_SPOTS].find(([id]) => same(id, s))?.[1] : undefined) ?? s;
