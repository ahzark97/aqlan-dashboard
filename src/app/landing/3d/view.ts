import type { Model } from "./gl";

// Where a point of a 3D model (made by scripts/3d) lands on its picture. The
// still picture, the live 3D and the buttons laid over it all use this one
// camera, so they always line up. x = right, y = up, z = towards the viewer.
export type View = { target: number[]; turn: number; rise: number; distance: number; fov: number; aspect: number };
export type Look = { turn: number; rise: number };

const rad = Math.PI / 180;
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const focus = (v: View) => 1 / Math.tan((v.fov * rad) / 2);
const aim = (v: View) => [v.target[0], v.target[2], -v.target[1]]; // Blender's up is z

function axes({ turn, rise }: Look) {
  const a = turn * rad, e = rise * rad;
  const back = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; // from the model to the eye
  const right = [Math.cos(a), 0, -Math.sin(a)];
  const up = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)];
  return [right, up, back];
}

// A point of the scene, in % of the picture's width and height.
export function onPicture({ view }: Model, p: number[], look: Look): [number, number] {
  const [right, up, back] = axes(look), t = aim(view), f = focus(view);
  const v = [p[0] - t[0], p[1] - t[1], p[2] - t[2]];
  const far = view.distance - dot(v, back);
  return [50 + (50 * f * dot(v, right)) / (far * view.aspect), 50 - (50 * f * dot(v, up)) / far];
}

// The same camera as a matrix, for the graphics card.
export function matrix(view: View, look: Look): Float32Array {
  const [r, u, b] = axes(look), t = aim(view), f = focus(view);
  const near = view.distance / 3, far = view.distance * 2.2, k = (far + near) / (near - far), l = (2 * far * near) / (near - far);
  const x = -dot(r, t), y = -dot(u, t), z = -dot(b, t) - view.distance;
  const s = f / view.aspect;
  return new Float32Array([r[0] * s, u[0] * f, b[0] * k, -b[0], r[1] * s, u[1] * f, b[1] * k, -b[1], r[2] * s, u[2] * f, b[2] * k, -b[2], x * s, y * f, z * k + l, -z]);
}
