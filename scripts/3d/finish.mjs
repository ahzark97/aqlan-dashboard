// Shrinks what Blender made (scripts/3d/build.py) into public/landing:
//
//   node scripts/3d/finish.mjs kos <folder>     (or home, or cat)
//   node scripts/3d/finish.mjs icons <folder>
//
// A model becomes <name>.bin, <name>-light-*.webp, <name>-poster-*.webp and
// src/app/landing/3d/<name>.json. The .bin holds the shapes: 14-bit numbers,
// stored as differences and split into high and low bytes, then gzipped.
// src/app/landing/3d/gl.ts reads it.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import sharp from "sharp";

const [job, from] = process.argv.slice(2);
const to = "public/landing";
mkdirSync(to, { recursive: true });
const kb = (n) => `${Math.round(n / 1024)} KB`;

async function webp(file, name, width, quality) {
  const { size } = await sharp(join(from, file)).resize({ width }).webp({ quality, alphaQuality: 90, effort: 6 }).toFile(join(to, name));
  console.log(name, kb(size));
}

function readGlb(path) {
  const b = readFileSync(path);
  const jsonLength = b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, 20 + jsonLength).toString());
  const bin = b.subarray(28 + jsonLength);
  const read = (i) => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView];
    const [Type, n] = { 5126: [Float32Array, 4], 5125: [Uint32Array, 4], 5123: [Uint16Array, 2] }[a.componentType];
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), count = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    return new Type(bin.buffer.slice(bin.byteOffset + start, bin.byteOffset + start + count * n));
  };
  return doc.nodes.map((n) => {
    const p = doc.meshes[n.mesh].primitives[0];
    return { name: n.name, pivot: n.translation ?? [0, 0, 0], pos: read(p.attributes.POSITION), uv: read(p.attributes.TEXCOORD_0), index: read(p.indices) };
  });
}

// differences between neighbours, all low bytes first, then all high bytes
function pack(values, step) {
  const n = values.length, out = Buffer.alloc(n * 2);
  let o = 0;
  for (let c = 0; c < step; c++) {
    let last = 0;
    for (let i = c; i < n; i += step, o++) {
      const d = ((values[i] - last) << 16) >> 16;
      const z = ((d << 1) ^ (d >> 15)) & 0xffff; // small numbers for small steps either way
      out[o] = z & 255;
      out[n + o] = z >> 8;
      last = values[i];
    }
  }
  return out;
}

if (job !== "icons") {
  const parts = readGlb(join(from, "model.glb"));
  const { parents, away, ...info } = JSON.parse(readFileSync(join(from, "model.json"), "utf8"));
  // Blender's up is Z, the viewer's is Y
  const turned = ([x, y, z]) => [x, z, -y];
  // a part comes after the one it hangs on
  const depth = (n) => (parents[n] ? 1 + depth(parents[n]) : 0);
  parts.sort((a, b) => depth(a.name) - depth(b.name));
  let reach = 0;
  for (const p of parts) for (const v of p.pos) reach = Math.max(reach, Math.abs(v));
  const scale = reach / 8191; // about 1 mm
  const verts = parts.reduce((n, p) => n + p.pos.length / 3, 0), corners = parts.reduce((n, p) => n + p.index.length, 0);
  const pos = new Int16Array(verts * 3), uv = new Uint16Array(verts * 2), index = new Uint16Array(corners);
  if (verts > 65535) throw new Error("too many corners for 16 bits: " + verts);
  let v = 0, k = 0;
  const list = parts.map((p) => {
    p.pos.forEach((x, i) => (pos[v * 3 + i] = Math.round(x / scale)));
    p.uv.forEach((x, i) => (uv[v * 2 + i] = Math.round(Math.min(1, Math.max(0, x)) * 16383)));
    p.index.forEach((x, i) => (index[k + i] = x + v));
    const made = { name: p.name, pivot: p.pivot.map((x) => +x.toFixed(3)), start: k, count: p.index.length, parent: parents[p.name], away: away[p.name] && turned(away[p.name]) };
    v += p.pos.length / 3;
    k += p.index.length;
    return made;
  });
  const file = gzipSync(Buffer.concat([pack(pos, 3), pack(uv, 2), pack(index, 1)]), { level: 9 });
  writeFileSync(join(to, `${job}.bin`), file);
  const halos = info.halos.map(([x, y, z, s]) => [...turned([x, y, z]), s]);
  writeFileSync(`src/app/landing/3d/${job}.json`, JSON.stringify({ ...info, halos, scale, verts, corners, parts: list }));
  console.log(`${job}.bin`, kb(file.length), verts, "corners", corners / 3, "triangles");
  await Promise.all(["day", "night"].flatMap((n) => [webp(`${n}.png`, `${job}-light-${n}.webp`, undefined, 74), webp(`poster-${n}.png`, `${job}-poster-${n}.webp`, job === "kos" ? 1100 : 440, 80)]));
} else {
  mkdirSync(join(to, "3d"), { recursive: true });
  await Promise.all(readdirSync(from).filter((f) => f.endsWith(".png")).map((f) => webp(f, `3d/${f.replace(".png", ".webp")}`, undefined, 84)));
}
