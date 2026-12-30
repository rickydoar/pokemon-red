// Bakes Chansey and Tauros into the creature kit's .bin layout: node tools/bake/chansey.mjs [id...] [--draft]
// Sculpted shapes are meshed by kit.cpp; hand-built surfaces come from the species' mesh().
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { Geo } from '../../src/hd/creatures/families/chansey.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const outDir = path.join(root, 'public/hd/creatures');
const args = process.argv.slice(2), draft = args.includes('--draft');
let ids = args.filter((a) => !a.startsWith('--')); if (!ids.length) ids = ['chansey', 'tauros'];
const cpp = path.join(here, 'kit.cpp'), exe = path.join(os.tmpdir(), 'creature-kit-' + Math.round(fs.statSync(cpp).mtimeMs));
await MeshoptSimplifier.ready;
fs.mkdirSync(outDir, { recursive: true });
const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const u8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);

/** Editable sculpted surface. */
class Body {
  constructor(S) { Object.assign(this, { S, p: [], n: [], ao: [], w: [], shell: [], a: [], b: [], part: [], face: [], line: [], idx: [] }); }
  get count() { return this.p.length; }
  each(fn) { for (let i = 0; i < this.count; i++) fn(this.p[i], i); }
  neighbors() {
    if (this.nb) return this.nb;
    const nb = this.p.map(() => new Set()), I = this.idx;
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); }
    return (this.nb = nb.map((s) => [...s]));
  }
  /** Diffuse weights over the surface. mask(i) -> 0..1. */
  blur(iters, mask = () => 1, amount = 0.6) {
    const nb = this.neighbors(), M = this.p.map((_, i) => mask(i) * amount);
    for (let it = 0; it < iters; it++) {
      this.w = this.w.map((m, i) => {
        if (!M[i]) return m; const o = new Map();
        for (const [b, x] of m) o.set(b, x * (1 - M[i]));
        for (const j of nb[i]) for (const [b, x] of this.w[j]) o.set(b, (o.get(b) || 0) + (x * M[i]) / nb[i].length);
        return o;
      });
    }
  }
  smoothNormals(iters, mask = () => 1) {
    const nb = this.neighbors(), M = this.p.map((_, i) => mask(i)), s = new THREE.Vector3();
    for (let it = 0; it < iters; it++) this.n = this.n.map((n, i) => {
      if (!M[i]) return n; s.set(0, 0, 0); for (const j of nb[i]) s.add(this.n[j]);
      return n.clone().lerp(s.normalize(), 0.6 * M[i]).normalize();
    });
  }
}

function sculpt(S, def) {
  const body = new Body(S);
  if (!S.prims.some((p) => p.op === 0)) return body;
  if (!fs.existsSync(exe)) { execFileSync('g++', ['-O3', '-fopenmp', '-std=c++17', cpp, '-o', exe + process.pid], { stdio: 'inherit' }); fs.renameSync(exe + process.pid, exe); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chansey-')), F = (n) => path.join(tmp, n), w = [];
  const wi = (...v) => w.push(B(new Int32Array(v))), wf = (...v) => w.push(B(new Float32Array(v.flat())));
  wi(S.shells.length, S.prims.length, S.bones.length, 0); wf(def.skinSoft || 0.02, def.aoReach || 0.12, 0.04);
  for (const s of S.shells) wf(s.h * (draft ? 1.7 : 1), s.floor);
  wi(...S.bones.map((b) => b.parent));
  for (const p of S.prims) { wi(p.type, p.op, p.shell, p.bone, p.bone2, -1, 0, p.grp); wf(p.k, p.round, p.nAmp, p.nFreq, p.flat, p.a, p.b, p.r, p.ax, p.ay, p.az, p.up); }
  fs.writeFileSync(F('s'), Buffer.concat(w));
  execFileSync(exe, ['mesh', F('s'), F('m')], { stdio: 'inherit' });
  const raw = fs.readFileSync(F('m')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); let o = 0;
  const inp = [], meshes = [];
  for (const s of S.shells) {
    const [nv, ni] = new Uint32Array(ab, o, 2); o += 8;
    const pos = new Float32Array(ab, o, nv * 3); o += nv * 12; const idx = new Uint32Array(ab, o, ni); o += ni * 4;
    const [si] = MeshoptSimplifier.simplify(idx, pos, 3, Math.round(s.tris * (draft ? 0.7 : 1)) * 3, 0.02, ['Regularize']);
    const map = new Int32Array(nv).fill(-1), np = [], I = new Uint32Array(si.length);
    si.forEach((v, i) => { if (map[v] < 0) { map[v] = np.length / 3; np.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I[i] = map[v]; });
    const P = new Float32Array(np); meshes.push({ P, I });
    inp.push(B(new Uint32Array([P.length / 3])), B(P));
  }
  fs.writeFileSync(F('i'), Buffer.concat(inp));
  execFileSync(exe, ['attr', F('s'), F('i'), F('a')], { stdio: 'inherit' });
  const A = fs.readFileSync(F('a')); o = 0;
  body.grp = [];
  meshes.forEach((m, s) => {
    const base = body.count;
    for (let i = 0; i < m.P.length / 3; i++, o += 28) {
      body.p.push(new THREE.Vector3(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]));
      body.n.push(new THREE.Vector3(A.readFloatLE(o), A.readFloatLE(o + 4), A.readFloatLE(o + 8)));
      body.ao.push(A.readFloatLE(o + 12));
      const W = new Map(); for (let k = 0; k < 4; k++) if (A[o + 20 + k]) W.set(S.bones[A[o + 16 + k]].name, A[o + 20 + k] / 255);
      body.w.push(W); body.shell.push(s); body.grp.push(S.groups[A.readInt32LE(o + 24)]);
      body.a.push([0, 0, 0, 0]); body.b.push([0, 0, 0, 0]); body.part.push(0); body.face.push(0); body.line.push(1);
    }
    for (const v of m.I) body.idx.push(base + v);
  });
  fs.rmSync(tmp, { recursive: true });
  return body;
}

for (const id of ids) {
  const t0 = Date.now();
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default, def = mod.def, S = mod.skeleton();
  const body = sculpt(S, def);
  def.skin?.(body, S);
  const G = new Geo(S);
  body.each((p, i) => G.vert(p, body.n[i], { w: [...body.w[i]], ao: body.ao[i], a: body.a[i], b: body.b[i], part: body.part[i], face: body.face[i], line: body.line[i] }));
  for (const v of body.idx) G.idx.push(v);
  def.mesh?.(G, S, body);

  const nv = G.n; if (nv > 65535) throw new Error(id + ': too many vertices ' + nv);
  let ext = 0; for (let i = 0; i < nv * 3; i++) { if (!Number.isFinite(G.pos[i] + G.nor[i])) throw new Error(`${id}: NaN at vertex ${Math.floor(i / 3)}`); ext = Math.max(ext, Math.abs(G.pos[i])); }
  const q = Math.ceil(ext * 10) / 10;
  const Q = Int16Array.from({ length: nv * 3 + (nv & 1) }, (_, i) => (i < nv * 3 ? Math.round((G.pos[i] / q) * 32767) : 0));
  const N = new Int8Array(nv * 4), X = new Uint8Array(nv * 4), C = new Uint8Array(nv * 8);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(G.nor[i * 3 + k] * 127);
    for (let k = 0; k < 4; k++) { X[i * 4 + k] = u8(G.aux[i * 4 + k]); C[i * 8 + k] = u8(G.A[i * 4 + k]); C[i * 8 + 4 + k] = u8(G.B[i * 4 + k] * 0.5 + 0.5); }
  }
  let meta = JSON.stringify({ nv, ni: G.idx.length, q, nl: 8, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
  while (Buffer.byteLength(meta) % 4) meta += ' ';
  const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
  const file = zlib.gzipSync(Buffer.concat([head, mb, B(Q), B(N), B(X), B(Uint8Array.from(G.si)), B(Uint8Array.from(G.sw)), B(C), B(Uint16Array.from(G.idx))]), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  console.log(`${id}: ${nv} verts, ${G.idx.length / 3} tris (${body.idx.length / 3} sculpted), ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
