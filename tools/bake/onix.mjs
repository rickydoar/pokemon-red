// Bakes Onix's chiseled stone meshes into the kit's .bin layout: node tools/bake/onix.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import onix from '../../src/hd/creatures/species/onix.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const t0 = Date.now(), S = onix.rig(), M = onix.def.stone(S), nv = M.n, L = S.layers.length;
if (nv > 65535) throw new Error('too many vertices ' + nv);
let ext = 0; for (const v of M.pos) { if (!Number.isFinite(v)) throw new Error('NaN position'); ext = Math.max(ext, Math.abs(v)); }
const q = Math.ceil(ext * 10) / 10, nl = L > 4 ? 8 : L > 0 ? 4 : 0;
const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), X = new Uint8Array(nv * 4), SI = new Uint8Array(nv * 4), SW = new Uint8Array(nv * 4), C = new Uint8Array(nv * nl).fill(255);
const u8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
for (let i = 0; i < nv * 3; i++) { Q[i] = Math.round((M.pos[i] / q) * 32767); N[(i / 3 | 0) * 4 + (i % 3)] = Math.round(M.nor[i] * 127); }
for (let i = 0; i < nv; i++) {
  X[i * 4] = u8(M.ao[i] ?? 1); X[i * 4 + 1] = M.face[i] * 255; X[i * 4 + 2] = u8(M.edge[i]); X[i * 4 + 3] = u8(M.tint[i]);
  SI[i * 4] = M.bone[i]; SW[i * 4] = 255;
  if (M.layer[i] >= 0) C[i * nl + M.layer[i]] = 0;
}
let meta = JSON.stringify({ nv, ni: M.idx.length, q, nl, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
while (Buffer.byteLength(meta) % 4) meta += ' ';
const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const file = zlib.gzipSync(Buffer.concat([head, mb, B(Q), B(N), B(X), B(SI), B(SW), B(C), B(new Uint16Array(M.idx))]), { level: 9 });
fs.mkdirSync(path.join(root, 'public/hd/creatures'), { recursive: true });
fs.writeFileSync(path.join(root, 'public/hd/creatures/onix.bin'), file);
console.log(`onix: ${nv} verts, ${M.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
