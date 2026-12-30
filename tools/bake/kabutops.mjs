// Bakes Omastar, Kabutops and Aerodactyl into the fossil layout (see tools/bake/fossils.mjs).
//   node tools/bake/kabutops.mjs [id...] [--draft]
// Soft bodies are sculpted with the kit's primitives and meshed by tools/bake/kit.cpp through
// G.sculpt(S, o); shells, blades and wings are parametric surfaces added by def.mesh(G).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { Geo, clamp } from '../../src/hd/creatures/families/fossils.js';
import { meshField } from './fossils-sdf.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const outDir = path.join(root, 'public/hd/creatures');
const args = process.argv.slice(2), draft = args.includes('--draft');
const ids = args.filter((a) => !a.startsWith('--'));
await MeshoptSimplifier.ready;

let exe;
function kit() {
  if (exe) return exe;
  const cpp = path.join(here, 'kit.cpp');
  exe = path.join(os.tmpdir(), 'creature-kit-' + Math.round(fs.statSync(cpp).mtimeMs));
  if (!fs.existsSync(exe)) { execFileSync('g++', ['-O3', '-fopenmp', '-std=c++17', cpp, '-o', exe + process.pid], { stdio: 'inherit' }); fs.renameSync(exe + process.pid, exe); }
  return exe;
}
class W { constructor() { this.b = []; } i(...v) { this.b.push(Buffer.from(new Int32Array(v).buffer)); } f(...v) { this.b.push(Buffer.from(new Float32Array(v.flat()).buffer)); } out() { return Buffer.concat(this.b); } }

/** Laplacian smoothing of skin weights. */
function relax(W8, I, nb, iters) {
  const n = W8.length; let A = new Float32Array(n * nb), B = new Float32Array(n * nb);
  W8.forEach((w, i) => { for (const [b, v] of w) A[i * nb + b] += v; });
  const adj = Array.from({ length: n }, () => []);
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) adj[I[t + k]].push(I[t + ((k + 1) % 3)]);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) {
      const o = i * nb, d = adj[i].length, s = d ? 0.4 : 1, k = d ? 0.6 / d : 0;
      for (let b = 0; b < nb; b++) B[o + b] = A[o + b] * s;
      for (const j of adj[i]) for (let b = 0; b < nb; b++) B[o + b] += A[j * nb + b] * k;
    }
    [A, B] = [B, A];
  }
  return W8.map((_, i) => { const w = []; for (let b = 0; b < nb; b++) if (A[i * nb + b] > 0.01) w.push([b, A[i * nb + b]]); return w; });
}

/**
 * Mesh a kit Sculpt into G. o: { skinSoft, aoReach, relax, part, at(v) }.
 * v = { p, n, ao, w: [[bone, weight]], paint: [0..1 per layer], group, shell } and may be edited by o.at.
 */
function sculpt(G, S, o = {}) {
  const L = S.layers.length, range = 0.04;
  const shells = S.shells.map((s, i) => i).filter((i) => S.prims.some((p) => p.shell === i && p.op === 0));
  if (shells.length !== S.shells.length) throw new Error('empty shell');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kabutops-')), F = (n) => path.join(tmp, n);
  const w = new W(); w.i(shells.length, S.prims.length, S.bones.length, L); w.f(o.skinSoft || 0.02, o.aoReach || 0.12, range);
  for (const s of S.shells) w.f(s.h * (draft ? 1.6 : 1), s.floor);
  w.i(...S.bones.map((b) => b.parent));
  for (const p of S.prims) { w.i(p.type, p.op, p.shell, p.bone, p.bone2, p.layer, p.mask, p.grp); w.f(p.k, p.round, p.nAmp, p.nFreq, p.flat, p.a, p.b, p.r, p.ax, p.ay, p.az, p.up); }
  fs.writeFileSync(F('s'), w.out());
  execFileSync(kit(), ['mesh', F('s'), F('m')], { stdio: 'inherit' });
  const raw = fs.readFileSync(F('m')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); let off = 0;
  const meshes = [], inp = [];
  for (const s of S.shells) {
    const [nv, ni] = new Uint32Array(ab, off, 2); off += 8;
    const pos = new Float32Array(ab, off, nv * 3); off += nv * 12; const idx = new Uint32Array(ab, off, ni); off += ni * 4;
    const [si] = MeshoptSimplifier.simplify(idx, pos, 3, Math.min(ni, s.tris * 3), 0.02, ['Regularize']);
    const map = new Int32Array(nv).fill(-1), np = [], I = new Uint32Array(si.length);
    si.forEach((v, i) => { if (map[v] < 0) { map[v] = np.length / 3; np.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I[i] = map[v]; });
    const P = new Float32Array(np); meshes.push({ P, I });
    inp.push(Buffer.from(new Uint32Array([P.length / 3]).buffer), Buffer.from(P.buffer));
  }
  fs.writeFileSync(F('i'), Buffer.concat(inp));
  execFileSync(kit(), ['attr', F('s'), F('i'), F('a')], { stdio: 'inherit' });
  const A = fs.readFileSync(F('a')), stride = 28 + L * 4; off = 0;
  const base0 = G.n;
  meshes.forEach((m, shell) => {
    const base = G.n, V = [];
    for (let i = 0; i < m.P.length / 3; i++, off += stride) {
      const wt = []; for (let k = 0; k < 4; k++) if (A[off + 20 + k]) wt.push([A[off + 16 + k], A[off + 20 + k] / 255]);
      V.push({ p: [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], n: [A.readFloatLE(off), A.readFloatLE(off + 4), A.readFloatLE(off + 8)], ao: A.readFloatLE(off + 12), w: wt,
        paint: Array.from({ length: L }, (_, l) => clamp(0.5 - (0.5 * A.readFloatLE(off + 24 + l * 4)) / range, 0, 1)), group: S.groups[A.readInt32LE(off + 24 + L * 4)], shell, d: [] });
    }
    if (o.relax) relax(V.map((v) => v.w), m.I, S.bones.length, o.relax).forEach((wt, i) => (V[i].w = wt));
    for (const v of V) {
      v.w = v.w.map(([b, k]) => [S.bones[b].name, k]);
      o.at?.(v);
      G.push(v, o); G.nor.splice(G.nor.length - 3, 3, ...v.n);
    }
    for (const i of m.I) G.idx.push(base + i);
  });
  fs.rmSync(tmp, { recursive: true });
  return { base: base0, end: G.n };
}

/** Keep only weights that lie on one branch of the skeleton, handing the rest to the shared ancestor. */
function oneBranch(G, S) {
  const par = S.bones.map((b) => b.parent);
  const up = (a) => { const r = []; for (; a >= 0; a = par[a]) r.push(a); return r; };
  const U = S.bones.map((_, i) => up(i));
  for (let i = 0; i < G.n; i++) {
    const w = new Map();
    for (let k = 0; k < 4; k++) if (G.sw[i * 4 + k]) w.set(G.si[i * 4 + k], (w.get(G.si[i * 4 + k]) || 0) + G.sw[i * 4 + k]);
    const top = [...w].sort((a, b) => b[1] - a[1])[0][0];
    // the deepest bone that descends from the dominant one anchors the branch
    let leaf = top, best = -1;
    for (const [b, v] of w) if (b !== top && U[b].includes(top) && v > best) { best = v; leaf = b; }
    let moved = false;
    for (const [b, v] of [...w]) if (!U[leaf].includes(b)) { const c = U[b].find((a) => U[leaf].includes(a)); w.delete(b); w.set(c, (w.get(c) || 0) + v); moved = true; }
    if (!moved) continue;
    const e = [...w].sort((a, b) => b[1] - a[1]);
    for (let k = 0; k < 4; k++) { G.si[i * 4 + k] = e[k]?.[0] ?? 0; G.sw[i * 4 + k] = e[k]?.[1] ?? 0; }
  }
}

function encode(G, S) {
  const nv = G.n; if (nv > 65535) throw new Error('too many vertices ' + nv);
  let ext = 0; for (const v of G.pos) { if (!Number.isFinite(v)) throw new Error('NaN in mesh'); ext = Math.max(ext, Math.abs(v)); }
  const q = Math.ceil(ext * 10) / 10, u8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), X = new Uint8Array(nv * 4), C = new Uint8Array(nv * 8);
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((G.pos[i] / q) * 32767);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(G.nor[i * 3 + k] * 127);
    X[i * 4] = u8(G.ao[i]); X[i * 4 + 2] = u8(G.part[i]); X[i * 4 + 3] = u8(G.ln[i]);
    for (let k = 0; k < 8; k++) C[i * 8 + k] = u8(G.dat[i * 8 + k]);
  }
  let meta = JSON.stringify({ nv, ni: G.idx.length, q, nl: 8, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
  while (meta.length % 4) meta += ' ';
  const head = new Uint32Array([meta.length]), parts = [head, new TextEncoder().encode(meta), Q, N, X, new Uint8Array(G.si), new Uint8Array(G.sw), C, new Uint16Array(G.idx)];
  return Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
}

fs.mkdirSync(outDir, { recursive: true });
for (const id of ids.length ? ids : ['omastar', 'kabutops', 'aerodactyl']) {
  const t0 = Date.now();
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default;
  const S = mod.skeleton(), G = new Geo(S);
  G.mesher = (g, F, o) => meshField(g, F, draft ? { ...o, res: (o.res || 0.006) * 1.5 } : o);
  G.sculpt = (s, o) => sculpt(G, s, o);
  mod.def.mesh(G);
  oneBranch(G, S);
  const file = zlib.gzipSync(encode(G, S), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  console.log(`${id}: ${G.n} verts, ${G.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
