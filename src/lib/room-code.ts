// A room code: letters, digits and dashes, 1–12 chars, no dash at either end.
// The default is floor-number (2-5). Same rule as rooms_code_check in the DB.
// No server imports here, so client forms can use it too.
export const ROOM_CODE = /^[A-Za-z0-9]([A-Za-z0-9-]{0,10}[A-Za-z0-9])?$/;
export const isRoomCode = (code: string) => ROOM_CODE.test(code);
export const defaultRoomCode = (floor: number, n: number) => `${floor}-${n}`;
