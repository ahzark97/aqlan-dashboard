// A ZIP file made in the browser, without a library: photos are already small,
// so they are put in as they are ("stored"). Names are UTF-8.
// Tested in tests/zip.test.mjs.
export type ZipEntry = { name: string; data: Uint8Array<ArrayBuffer> };

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Names no computer trips over, in at most one folder, and never the same twice.
export function safeName(name: string): string {
  return name.normalize("NFC").split("/").map((p) => p.replace(/[\u0000-\u001f<>:"\\|?*]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 100) || "berkas").join("/");
}
export function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((raw) => {
    const n = safeName(raw), dot = n.lastIndexOf("."), at = dot > n.lastIndexOf("/") ? dot : n.length;
    let out = n;
    for (let i = 2; seen.has(out.toLowerCase()); i++) out = `${n.slice(0, at)} (${i})${n.slice(at)}`;
    seen.add(out.toLowerCase());
    return out;
  });
}

const LIMIT = 0xffffffff; // the old ZIP format's own: 4 GB and 65,535 files
export function zipParts(entries: ZipEntry[], when: Date): Uint8Array<ArrayBuffer>[] {
  if (entries.length > 65_535) throw new Error("too many files");
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts: Uint8Array<ArrayBuffer>[] = [], index: Uint8Array<ArrayBuffer>[] = [];
  let at = 0, listed = 0;
  for (const e of entries) {
    const name = new TextEncoder().encode(e.name), crc = crc32(e.data), size = e.data.length;
    const shared = (v: DataView, o: number) => {
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 4, 0, true);
      v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true);
      v.setUint32(o + 10, crc, true); v.setUint32(o + 14, size, true); v.setUint32(o + 18, size, true);
      v.setUint16(o + 22, name.length, true);
    };
    const head = new Uint8Array(30 + name.length), h = new DataView(head.buffer);
    h.setUint32(0, 0x04034b50, true); shared(h, 4); head.set(name, 30);
    const row = new Uint8Array(46 + name.length), r = new DataView(row.buffer);
    r.setUint32(0, 0x02014b50, true); r.setUint16(4, 20, true); shared(r, 6); r.setUint32(42, at, true); row.set(name, 46);
    parts.push(head, e.data); index.push(row);
    at += head.length + size; listed += row.length;
    if (at > LIMIT) throw new Error("too large");
  }
  const end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, entries.length, true); v.setUint16(10, entries.length, true);
  v.setUint32(12, listed, true); v.setUint32(16, at, true);
  return [...parts, ...index, end];
}
