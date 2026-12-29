// Bakes the fossil Pokémon into the creature kit's .bin layout: node tools/bake/fossils.mjs [id...]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Geo, clamp } from '../../src/hd/creatures/families/fossils.js';
import { meshField } from './fossils-sdf.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = path.join(root, 'public/hd/creatures');
const ids = process.argv.length > 2 ? process.argv.slice(2) : ['omanyte', 'kabuto'];

function encode(G, S) {
  const nv = G.n; let ext = 0; for (const v of G.pos) { if (!Number.isFinite(v)) throw new Error('NaN in mesh'); ext = Math.max(ext, Math.abs(v)); }
  const q = Math.ceil(ext * 10) / 10, u8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), X = new Uint8Array(nv * 4), C = new Uint8Array(nv * 8);
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((G.pos[i] / q) * 32767);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(G.nor[i * 3 + k] * 127);
    X[i * 4] = u8(G.ao[i]); X[i * 4 + 1] = 0; X[i * 4 + 2] = u8(G.part[i]); X[i * 4 + 3] = u8(G.ln[i]);
    for (let k = 0; k < 8; k++) C[i * 8 + k] = u8(G.dat[i * 8 + k]);
  }
  let meta = JSON.stringify({ nv, ni: G.idx.length, q, nl: 8, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
  while (meta.length % 4) meta += ' ';
  const head = new Uint32Array([meta.length]), parts = [head, new TextEncoder().encode(meta), Q, N, X, new Uint8Array(G.si), new Uint8Array(G.sw), C, new Uint16Array(G.idx)];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.byteLength, 0)); let o = 0;
  for (const p of parts) { out.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), o); o += p.byteLength; }
  return out;
}

fs.mkdirSync(outDir, { recursive: true });
for (const id of ids) {
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default;
  const S = mod.skeleton(), G = new Geo(S); G.mesher = meshField; mod.def.mesh(G);
  const file = zlib.gzipSync(encode(G, S), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  console.log(`${id}: ${G.n} verts, ${G.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB`);
}
