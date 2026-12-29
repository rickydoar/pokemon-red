// Bakes Magikarp and Gyarados: node tools/bake/gyarados.mjs [id...]
// Writes the kit's .bin layout (tools/bake/kit.mjs) from each species' parametric surfaces,
// followed by per-vertex surface coordinates that src/hd/creatures/families/gyarados.js reads.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const outDir = path.join(root, 'public/hd/creatures');
fs.mkdirSync(outDir, { recursive: true });
const buf = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

for (const id of ids.length ? ids : ['magikarp', 'gyarados']) {
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default;
  const S = mod.skeleton(), M = mod.def.surfaceGeo().pack(S.bones), nv = M.n;
  if (nv > 65535) throw new Error(id + ': too many vertices ' + nv);
  for (const a of [M.pos, M.nor, M.fx]) for (const v of a) if (!Number.isFinite(v)) throw new Error(id + ': non-finite vertex data');
  let ext = 0; for (const v of M.pos) ext = Math.max(ext, Math.abs(v));
  const q = Math.ceil(ext * 10) / 10;
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), X = new Int16Array(nv * 4);
  const fxScale = [1e-3, 1e-3, 1e-3, 1e-3];
  for (let i = 0; i < nv * 4; i++) fxScale[i & 3] = Math.max(fxScale[i & 3], Math.abs(M.fx[i]));
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((M.pos[i] / q) * 32767);
  for (let i = 0; i < nv * 4; i++) X[i] = Math.round((M.fx[i] / fxScale[i & 3]) * 32767);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(M.nor[i * 3 + k] * 127);
  const body = Buffer.concat([buf(Q), buf(N), buf(M.aux), buf(M.si), buf(M.sw), buf(M.idx)]);
  const pad = Buffer.alloc((4 - (body.length % 4)) % 4);
  const bones = S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]);
  // fixed-width offset keeps the header length stable
  const metaFor = (at) => { let m = JSON.stringify({ nv, ni: M.idx.length, q, nl: 0, bones, fxAt: String(at).padStart(9, '0'), fxScale }); while (Buffer.byteLength(m) % 4) m += ' '; return m; };
  const at = 4 + Buffer.byteLength(metaFor(0)) + body.length + pad.length;
  const mb = Buffer.from(metaFor(at)), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
  const file = zlib.gzipSync(Buffer.concat([head, mb, body, pad, buf(X)]), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  console.log(`${id}: ${nv} verts, ${M.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB`);
}
