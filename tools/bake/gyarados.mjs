// Bakes Magikarp and Gyarados: node tools/bake/gyarados.mjs [id...] [--draft]
// Writes the kit's .bin layout (tools/bake/kit.mjs) from the species' parametric surfaces,
// optionally merged with an SDF-sculpted shell, plus per-vertex surface coordinates at the end.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const args = process.argv.slice(2), draft = args.includes('--draft');
const ids = args.filter((a) => !a.startsWith('--'));
const outDir = path.join(root, 'public/hd/creatures');
fs.mkdirSync(outDir, { recursive: true });

const buf = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

async function sculptShells(S, def) {
  const cpp = path.join(here, 'kit.cpp'), exe = path.join(os.tmpdir(), 'creature-kit-' + Math.round(fs.statSync(cpp).mtimeMs));
  if (!fs.existsSync(exe)) { execFileSync('g++', ['-O3', '-fopenmp', '-std=c++17', cpp, '-o', exe + process.pid], { stdio: 'inherit' }); fs.renameSync(exe + process.pid, exe); }
  await MeshoptSimplifier.ready;
  const L = S.layers.length, range = def.paintRange || 0.04, parts = [];
  const I = (...v) => parts.push(buf(new Int32Array(v))), F = (...v) => parts.push(buf(new Float32Array(v.flat())));
  I(S.shells.length, S.prims.length, S.bones.length, L); F(def.skinSoft || 0.02, def.aoReach || 0.12, range);
  for (const s of S.shells) F(s.h * (draft ? 1.8 : 1), s.floor);
  I(...S.bones.map((b) => b.parent));
  for (const p of S.prims) { I(p.type, p.op, p.shell, p.bone, p.bone2, p.layer, p.mask, p.grp); F(p.k, p.round, p.nAmp, p.nFreq, p.flat, p.a, p.b, p.r, p.ax, p.ay, p.az, p.up); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gyara-')), f = (n) => path.join(tmp, n);
  fs.writeFileSync(f('s'), Buffer.concat(parts));
  execFileSync(exe, ['mesh', f('s'), f('m')], { stdio: 'inherit' });
  const raw = fs.readFileSync(f('m')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); let o = 0;
  const meshes = [], inp = [];
  for (const s of S.shells) {
    const [nv, ni] = new Uint32Array(ab, o, 2); o += 8;
    const pos = new Float32Array(ab, o, nv * 3); o += nv * 12; const idx = new Uint32Array(ab, o, ni); o += ni * 4;
    const [si] = MeshoptSimplifier.simplify(idx, pos, 3, Math.round(s.tris * (draft ? 0.6 : 1)) * 3, 0.02, ['Regularize']);
    const map = new Int32Array(nv).fill(-1), np = [], idx2 = new Uint32Array(si.length);
    si.forEach((v, i) => { if (map[v] < 0) { map[v] = np.length / 3; np.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } idx2[i] = map[v]; });
    const P = new Float32Array(np); meshes.push({ P, I: idx2 });
    inp.push(buf(new Uint32Array([P.length / 3])), buf(P));
  }
  fs.writeFileSync(f('i'), Buffer.concat(inp));
  execFileSync(exe, ['attr', f('s'), f('i'), f('a')], { stdio: 'inherit' });
  const A = fs.readFileSync(f('a')), stride = 28 + L * 4; o = 0;
  const verts = [], idx = [];
  meshes.forEach((m, shell) => {
    const base = verts.length;
    for (let i = 0; i < m.P.length / 3; i++, o += stride) {
      const w = []; for (let k = 0; k < 4; k++) if (A[o + 20 + k]) w.push([S.bones[A[o + 16 + k]].name, A[o + 20 + k] / 255]);
      const paint = []; for (let l = 0; l < L; l++) paint.push(A.readFloatLE(o + 24 + l * 4) / range);
      verts.push({ p: new THREE.Vector3(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]), n: new THREE.Vector3(A.readFloatLE(o), A.readFloatLE(o + 4), A.readFloatLE(o + 8)), ao: A.readFloatLE(o + 12), w, paint, group: S.groups[A.readInt32LE(o + 24 + L * 4)], shell, fx: [0, 0, 0, 0] });
    }
    for (const v of m.I) idx.push(base + v);
  });
  fs.rmSync(tmp, { recursive: true });
  return { verts, idx };
}

for (const id of ids.length ? ids : ['magikarp', 'gyarados']) {
  const t0 = Date.now();
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default, def = mod.def, S = mod.sculpt();
  const G = def.surfaceGeo(S);
  let paint = [];
  if (S.prims.length) {
    const sh = await sculptShells(S, def), base = G.count;
    for (const v of sh.verts) {
      def.surfaceShell?.(v, S);
      G.p.push(v.p.x, v.p.y, v.p.z); G.n.push(v.n.x, v.n.y, v.n.z); G.fx.push(...v.fx); G.ao.push(v.ao); G.face.push(v.face ? 1 : 0); G.w.push(v.w);
      paint.push(v.paint);
    }
    for (const i of sh.idx) G.i.push(base + i);
    paint = { base, list: paint };
  }
  const M = G.pack(S.bones), nv = M.n;
  if (nv > 65535) throw new Error(id + ': too many vertices ' + nv);
  for (const v of M.pos) if (!Number.isFinite(v)) throw new Error(id + ': NaN position');
  for (const v of M.nor) if (!Number.isFinite(v)) throw new Error(id + ': NaN normal');
  let ext = 0; for (const v of M.pos) ext = Math.max(ext, Math.abs(v));
  const q = Math.ceil(ext * 10) / 10, L = S.layers.length, nl = paint.list ? (L > 4 ? 8 : 4) : 0;
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), C = new Uint8Array(nv * nl).fill(255), X = new Int16Array(nv * 4);
  const fxScale = [1e-3, 1e-3, 1e-3, 1e-3];
  for (let i = 0; i < nv * 4; i++) fxScale[i & 3] = Math.max(fxScale[i & 3], Math.abs(M.fx[i]));
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((M.pos[i] / q) * 32767);
  for (let i = 0; i < nv * 4; i++) X[i] = Math.round((M.fx[i] / fxScale[i & 3]) * 32767);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(M.nor[i * 3 + k] * 127);
  if (nl) paint.list.forEach((pl, i) => pl.forEach((v, l) => (C[(paint.base + i) * nl + l] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, v))))));
  const body = Buffer.concat([buf(Q), buf(N), buf(M.aux), buf(M.si), buf(M.sw), buf(C), buf(M.idx)]);
  const pad = Buffer.alloc((4 - (body.length % 4)) % 4);
  const bones = S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]);
  const metaFor = (fxAt) => { let m = JSON.stringify({ nv, ni: M.idx.length, q, nl, bones, fxAt, fxScale }); while (Buffer.byteLength(m) % 4) m += ' '; return m; };
  let at = 100000; for (let i = 0; i < 3; i++) at = 4 + Buffer.byteLength(metaFor(at)) + body.length + pad.length;
  const mb = Buffer.from(metaFor(at)), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
  const file = zlib.gzipSync(Buffer.concat([head, mb, body, pad, buf(X)]), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  console.log(`${id}: ${nv} verts, ${M.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
