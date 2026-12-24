import { matrix, type Look, type View } from "./view";

// Draws a 3D model with WebGL. All light and shadow is already painted on one
// picture per theme (scripts/3d bakes it in Blender), so one tiny shader is
// enough and a cheap phone keeps up. Loaded only after the page is shown.

const SHAPE = `#version 300 es
uniform mat4 camera, move; uniform float scale; // uv comes in 14 of 16 bits, so times 4
in vec3 at; in vec2 uv; out vec2 spot;
void main() { spot = uv * 4.000244; gl_Position = camera * (move * vec4(at * scale, 1.)); }`;
// day and night are two pictures of the same scene; "dark" fades between them
const PAINT = `#version 300 es
precision mediump float;
uniform sampler2D day, night; uniform float dark;
in vec2 spot; out vec4 colour;
void main() { colour = vec4(mix(texture(day, spot).rgb, texture(night, spot).rgb, dark), 1.); }`;
const HALO_SHAPE = `#version 300 es
uniform mat4 camera; uniform float tall, time;
in vec4 at; out float flicker;
void main() {
  gl_Position = camera * vec4(at.xyz, 1.);
  gl_PointSize = at.w * tall / gl_Position.w * 5.2;
  gl_Position.z -= .02 * gl_Position.w;
  flicker = .82 + .18 * sin(time * 1.7 + at.x * 9.);
}`;
const HALO_PAINT = `#version 300 es
precision mediump float;
uniform float dark; in float flicker; out vec4 colour;
void main() {
  float d = max(0., 1. - 2. * length(gl_PointCoord - .5));
  colour = vec4(vec3(1., .72, .36) * d * d * .55 * dark * flicker, 0.);
}`;

// What scripts/3d/finish.mjs writes beside each model's files. A part turns
// around its pivot, and moves along with the part it hangs on.
export type Part = { name: string; pivot: number[]; start: number; count: number; parent?: string; away?: number[] };
export type Model = { view: View; halos: number[][]; scale: number; verts: number; corners: number; parts: Part[] };
// How far a part is from its resting place: moved, turned (radians), stretched.
export type Pose = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number };
export type Poses = Record<string, Pose>;
export type Scene = {
  draw: (look: Look, dark: number, time: number, poses: Poses) => void;
  light: (dark: boolean) => Promise<void>;
  resize: (w: number, h: number) => void;
};

// Moves, then turns around z, y and x, then stretches; inside its parent.
function placed(parent: Float32Array | undefined, at: number[], p: Pose) {
  const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = p;
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  const m = [
    c * e * sx, c * f * sx, -d * sx, 0,
    (b * d * e - a * f) * sy, (b * d * f + a * e) * sy, b * c * sy, 0,
    (a * d * e + b * f) * sz, (a * d * f - b * e) * sz, a * c * sz, 0,
    at[0] + x, at[1] + y, at[2] + z, 1,
  ];
  const out = new Float32Array(16);
  if (!parent) {
    out.set(m);
    return out;
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) out[i * 4 + j] += parent[k * 4 + j] * m[i * 4 + k];
  return out;
}

// The reverse of pack() in scripts/3d/finish.mjs.
function unpack(bytes: Uint8Array, from: number, n: number, step: number) {
  const out = new Int32Array(n);
  let o = from;
  for (let c = 0; c < step; c++) {
    let last = 0;
    for (let i = c; i < n; i += step, o++) {
      const z = bytes[o] | (bytes[n + o] << 8);
      last = (last + ((z >> 1) ^ -(z & 1))) & 0xffff;
      out[i] = last;
    }
  }
  return out;
}

async function shapes(name: string, { verts, corners }: Model) {
  const file = await fetch(`/landing/${name}.bin`);
  if (!file.ok || !file.body) throw new Error(`${name}.bin ${file.status}`);
  const bytes = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return {
    at: Int16Array.from(unpack(bytes, 0, verts * 3, 3)),
    uv: Uint16Array.from(unpack(bytes, verts * 6, verts * 2, 2)),
    index: Uint16Array.from(unpack(bytes, verts * 10, corners, 1)),
  };
}

export async function openScene(canvas: HTMLCanvasElement, name: string, model: Model, startDark: boolean): Promise<Scene> {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!gl) throw new Error("no WebGL");

  const program = (vertex: string, fragment: string) => {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "shader");
    return { p, to: (name: string) => gl.getUniformLocation(p, name) };
  };
  const solid = program(SHAPE, PAINT), glow = program(HALO_SHAPE, HALO_PAINT);

  const pictures = [gl.createTexture(), gl.createTexture()];
  pictures.forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 40, 42, 255]));
  });
  const loaded: (Promise<void> | undefined)[] = [];
  const light = (dark: boolean) =>
    (loaded[+dark] ??= (async () => {
      const file = await fetch(`/landing/${name}-light-${dark ? "night" : "day"}.webp`);
      if (!file.ok) throw new Error("light " + file.status);
      // glTF counts a picture from the top, like the browser does
      const picture = await createImageBitmap(await file.blob(), { colorSpaceConversion: "none" });
      gl.activeTexture(gl.TEXTURE0 + +dark);
      gl.bindTexture(gl.TEXTURE_2D, pictures[+dark]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 2); // smaller copies would mix neighbours
      picture.close();
    })());

  const [shape] = await Promise.all([shapes(name, model), light(startDark)]);
  const attribute = (p: WebGLProgram, name: string, data: BufferSource, size: number, type: number, even: boolean) => {
    const at = gl.getAttribLocation(p, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, type, even, 0, 0);
  };
  const house = gl.createVertexArray();
  gl.bindVertexArray(house);
  attribute(solid.p, "at", shape.at, 3, gl.SHORT, false);
  attribute(solid.p, "uv", shape.uv, 2, gl.UNSIGNED_SHORT, true);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.index, gl.STATIC_DRAW);
  const halos = gl.createVertexArray();
  gl.bindVertexArray(halos);
  attribute(glow.p, "at", new Float32Array(model.halos.flat()), 4, gl.FLOAT, false);
  gl.enable(gl.DEPTH_TEST);

  // each part sits in its parent, so it counts from the parent's pivot
  const pivots = new Map(model.parts.map((p) => [p.name, p.pivot]));
  const homes = model.parts.map(({ pivot, parent, away = [0, 0, 0] }) => pivot.map((v, i) => v - away[i] - (parent ? pivots.get(parent)![i] : 0)));
  return {
    light,
    resize(w, h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    },
    draw(look, dark, time, poses) {
      const camera = matrix(model.view, look);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(solid.p);
      gl.uniformMatrix4fv(solid.to("camera"), false, camera);
      gl.uniform1f(solid.to("scale"), model.scale);
      gl.uniform1i(solid.to("day"), 0);
      gl.uniform1i(solid.to("night"), 1);
      gl.uniform1f(solid.to("dark"), dark);
      gl.bindVertexArray(house);
      const moves = new Map<string, Float32Array>();
      model.parts.forEach(({ name, parent, start, count }, i) => {
        const pose = poses[name] ?? {};
        const move = placed(parent ? moves.get(parent) : undefined, homes[i], pose);
        moves.set(name, move);
        if (pose.sx === 0) return; // out of sight
        gl.uniformMatrix4fv(solid.to("move"), false, move);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, start * 2);
      });
      if (dark > 0.02 && model.halos.length) {
        gl.useProgram(glow.p);
        gl.uniformMatrix4fv(glow.to("camera"), false, camera);
        gl.uniform1f(glow.to("tall"), canvas.height);
        gl.uniform1f(glow.to("time"), time);
        gl.uniform1f(glow.to("dark"), dark);
        gl.bindVertexArray(halos);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.drawArrays(gl.POINTS, 0, model.halos.length);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    },
  };
}
