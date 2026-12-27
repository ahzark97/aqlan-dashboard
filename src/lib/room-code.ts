// A room code: letters, digits and dashes, 1–12 chars, no dash at either end.
// The default is floor-number (2-5). Same rule as rooms_code_check in the DB.
// No server imports here, so client forms can use it too.
export const ROOM_CODE = /^[A-Za-z0-9]([A-Za-z0-9-]{0,10}[A-Za-z0-9])?$/;
export const isRoomCode = (code: string) => ROOM_CODE.test(code);
export const defaultRoomCode = (floor: number, n: number) => `${floor}-${n}`;

// A kontrakan is rows of houses, not floors: row 1 is Blok A, its houses A1,
// A2. A row that already counts 1-1, 1-2 (it was a kos before) goes on so.
export const blockLetter = (row: number) => (row >= 1 && row <= 26 ? String.fromCharCode(64 + row) : String(row));
export function nextCode(floor: number, used: string[], house: boolean): string {
  const highest = (re: RegExp) => Math.max(0, ...used.map((c) => Number(c.match(re)?.[1] ?? 0)));
  const numbered = highest(new RegExp(`^${floor}-(\\d+)$`));
  const letter = highest(new RegExp(`^${blockLetter(floor)}(\\d+)$`, "i"));
  return house && floor >= 1 && floor <= 26 && !(numbered && !letter) ? `${blockLetter(floor)}${letter + 1}` : defaultRoomCode(floor, numbered + 1);
}
