import kos from "./kos-3d.json";

// Where things in the 3D kos (made by scripts/3d) land on the picture. The
// still picture, the live 3D and the room buttons all use this one camera, so
// they always line up. x = right, y = up, z = towards the viewer.
export const VIEW = kos.view;
export type Look = { turn: number; rise: number };
export const HOME: Look = { turn: VIEW.turn, rise: VIEW.rise };

const rad = Math.PI / 180;
const T = [VIEW.target[0], VIEW.target[2], -VIEW.target[1]]; // Blender's up is z
const F = 1 / Math.tan((VIEW.fov * rad) / 2);

function axes({ turn, rise }: Look) {
  const a = turn * rad, e = rise * rad;
  const back = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; // from the house to the eye
  const right = [Math.cos(a), 0, -Math.sin(a)];
  const up = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)];
  return [right, up, back];
}
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A point of the scene, in % of the picture's width and height.
export function onPicture(p: number[], look: Look): [number, number] {
  const [right, up, back] = axes(look);
  const v = [p[0] - T[0], p[1] - T[1], p[2] - T[2]];
  const far = VIEW.distance - dot(v, back);
  return [50 + (50 * F * dot(v, right)) / (far * VIEW.aspect), 50 - (50 * F * dot(v, up)) / far];
}

// The same camera as a matrix, for the graphics card.
export function matrix(look: Look): Float32Array {
  const [r, u, b] = axes(look);
  const near = 10, far = 60, k = (far + near) / (near - far), l = (2 * far * near) / (near - far);
  const x = -dot(r, T), y = -dot(u, T), z = -dot(b, T) - VIEW.distance;
  const sx = F / VIEW.aspect;
  return new Float32Array([r[0] * sx, u[0] * F, b[0] * k, -b[0], r[1] * sx, u[1] * F, b[1] * k, -b[1], r[2] * sx, u[2] * F, b[2] * k, -b[2], x * sx, y * F, z * k + l, -z]);
}

// The four corners of a room's opening, clockwise from the top left.
export function opening(code: string, look: Look): [number, number][] {
  const [x, y, w, h] = kos.rooms[code as keyof typeof kos.rooms];
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => onPicture([x + (i * w) / 2, y + (j * h) / 2, -kos.front], look));
}
