// Bakes Onix's sculpted head and boulders into the kit's .bin layout: node tools/bake/onix.mjs [--draft]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import onix from '../../src/hd/creatures/species/onix.js';
import { spread } from '../../src/hd/creatures/families/onix.js';
import { meshShells } from './onix-csg.mjs';
import { headShells } from './onix-head.mjs';
import { boulder } from './onix-body.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const t0 = Date.now(), S = onix.rig(), { head: K, spine: SP } = onix.def.bake;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const shells = headShells(K);
SP.rad.forEach((r, i) => {
  const big = r > 0.08;
  shells.push(boulder(r, 11 + i * 5, { n: big ? 18 : 14, tris: Math.round(220 + 800 * Math.min(1, (r / 0.12) ** 1.5)), notches: big ? 1 + (i % 2) : r > 0.06 ? i % 2 : 0 }));
});
const meshes = await meshShells(shells, { draft: process.argv.includes('--draft') });

// Spheres standing in for each piece when shading the contact between neighbours.
const occ = SP.rad.map((r, i) => ({ c: SP.p[i], r: r * 0.9 }));
const headOcc = { c: new THREE.Vector3(0, 0.01 * K.HK, -0.03 * K.HK).add(new THREE.Vector3(...K.HC)), r: 0.15 * K.HK };
const dirs = spread(32, 3, 0);
function contact(p, n, list, reach) {
  let vis = 0, tot = 0;
  for (const d of dirs) {
    const w = d.dot(n); if (w < 0.15) continue;
    tot += w; let hit = reach;
    for (const o of list) {
      const ox = o.c.x - p.x, oy = o.c.y - p.y, oz = o.c.z - p.z, t = ox * d.x + oy * d.y + oz * d.z, d2 = ox * ox + oy * oy + oz * oz - t * t;
      if (d2 > o.r * o.r) continue;
      const t0 = Math.max(0, t - Math.sqrt(o.r * o.r - d2));
      if (t > -o.r && t0 < hit) hit = t0;
    }
    vis += w * Math.min(1, 0.3 + (0.7 * hit) / reach);
  }
  return tot ? vis / tot : 1;
}

const pos = [], nor = [], X = [], SI = [], C = [], idx = [];
const u8 = (v) => Math.round(cl(v) * 255);
const p = new THREE.Vector3(), n = new THREE.Vector3();
meshes.forEach((m, j) => {
  const base = pos.length / 3, seg = j - 2;
  const M = seg < 0 ? new THREE.Matrix4().makeScale(K.HK, K.HK, K.HK).setPosition(...K.HC) : new THREE.Matrix4().compose(SP.p[seg], SP.q[seg], new THREE.Vector3(1, 1, 1));
  const bone = S.idx(seg < 0 ? (j ? 'maw' : 'skull') : 'seg' + seg);
  const near = j === 0 ? [occ[0]] : j === 1 ? [] : [seg ? occ[seg - 1] : headOcc, occ[seg + 1]].filter(Boolean);
  const reach = seg < 0 ? 0.07 : SP.rad[seg] * 0.7, tint = seg < 0 ? 0.55 : 0.15 + ((seg * 5) % 7) / 8;
  for (let i = 0; i < m.n; i++) {
    p.fromArray(m.pos, i * 3).applyMatrix4(M); n.fromArray(m.nor, i * 3).transformDirection(M);
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
    const ao = Math.min(m.ao[i], near.length ? contact(p, n, near, reach) : 1);
    X.push(u8(ao), j === 0 ? 255 : 0, u8(0.5 + m.curv[i] * (seg < 0 ? 0.7 : 0.45)), u8(tint));
    SI.push(bone, 0, 0, 0);
    C.push(seg < 0 ? u8(0.5 + m.paint[0][i] / 0.02) : 255, j === 1 ? u8(0.5 + m.paint[1][i] / 0.02) : 255, 255, 255);
  }
  for (const v of m.idx) idx.push(base + v);
});

const nv = pos.length / 3;
if (nv > 65535) throw new Error('too many vertices ' + nv);
let ext = 0; for (const v of pos) { if (!Number.isFinite(v)) throw new Error('NaN position'); ext = Math.max(ext, Math.abs(v)); }
const q = Math.ceil(ext * 10) / 10, nl = 4;
const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), SW = new Uint8Array(nv * 4);
for (let i = 0; i < nv * 3; i++) { Q[i] = Math.round((pos[i] / q) * 32767); N[((i / 3) | 0) * 4 + (i % 3)] = Math.round(nor[i] * 127); }
for (let i = 0; i < nv; i++) SW[i * 4] = 255;
let meta = JSON.stringify({ nv, ni: idx.length, q, nl, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
while (Buffer.byteLength(meta) % 4) meta += ' ';
const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const file = zlib.gzipSync(Buffer.concat([head, mb, B(Q), B(N), Buffer.from(X), Buffer.from(SI), B(SW), Buffer.from(C), B(new Uint16Array(idx))]), { level: 9 });
fs.mkdirSync(path.join(root, 'public/hd/creatures'), { recursive: true });
fs.writeFileSync(path.join(root, 'public/hd/creatures/onix.bin'), file);
console.log(`onix: ${nv} verts, ${idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
