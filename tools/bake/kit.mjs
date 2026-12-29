// Bakes kit creatures: node tools/bake/kit.mjs <id> [id...]   (or --all, --draft for a quick preview)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { buildPart } from './kit-parts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const src = path.join(root, 'src/hd/creatures/species'), outDir = path.join(root, 'public/hd/creatures');
const args = process.argv.slice(2), draft = args.includes('--draft');
const ids = args.includes('--all') ? fs.readdirSync(src).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)) : args.filter((a) => !a.startsWith('--'));
const cpp = path.join(here, 'kit.cpp'), exe = path.join(os.tmpdir(), 'creature-kit-' + Math.round(fs.statSync(cpp).mtimeMs));
if (!fs.existsSync(exe)) { execFileSync('g++', ['-O3', '-fopenmp', '-std=c++17', cpp, '-o', exe + process.pid], { stdio: 'inherit' }); fs.renameSync(exe + process.pid, exe); }
await MeshoptSimplifier.ready;
fs.mkdirSync(outDir, { recursive: true });

class W { constructor() { this.b = []; } i(...v) { this.b.push(Buffer.from(new Int32Array(v).buffer)); } f(...v) { this.b.push(Buffer.from(new Float32Array(v.flat()).buffer)); } out() { return Buffer.concat(this.b); } }

for (const id of ids) {
  const t0 = Date.now();
  const mod = (await import(pathToFileURL(path.join(src, id + '.js')).href)).default; if (!mod?.sculpt) continue; const S = mod.sculpt(), def = mod.def;
  const L = S.layers.length, range = def.paintRange || 0.04;
  const shells = S.shells.filter((_, i) => S.prims.some((p) => p.shell === i && p.op === 0));
  if (shells.length !== S.shells.length) throw new Error(id + ': empty shell');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-')), F = (n) => path.join(tmp, n);
  const w = new W(); w.i(shells.length, S.prims.length, S.bones.length, L); w.f(def.skinSoft || 0.02, def.aoReach || 0.12, range);
  for (const s of shells) w.f(s.h * (draft ? 1.8 : 1), s.floor);
  w.i(...S.bones.map((b) => b.parent));
  for (const p of S.prims) { w.i(p.type, p.op, p.shell, p.bone, p.bone2, p.layer, p.mask, p.grp); w.f(p.k, p.round, p.nAmp, p.nFreq, p.flat, p.a, p.b, p.r, p.ax, p.ay, p.az, p.up); }
  fs.writeFileSync(F('s'), w.out());
  execFileSync(exe, ['mesh', F('s'), F('m')], { stdio: 'inherit' });

  const raw = fs.readFileSync(F('m')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); let o = 0;
  const meshes = [], inp = [];
  for (const s of shells) {
    const [nv, ni] = new Uint32Array(ab, o, 2); o += 8;
    const pos = new Float32Array(ab, o, nv * 3); o += nv * 12; const idx = new Uint32Array(ab, o, ni); o += ni * 4;
    const [si] = MeshoptSimplifier.simplify(idx, pos, 3, Math.round(s.tris * (draft ? 0.6 : 1)) * 3, 0.02, ['Regularize']);
    const map = new Int32Array(nv).fill(-1), np = [], I = new Uint32Array(si.length);
    si.forEach((v, i) => { if (map[v] < 0) { map[v] = np.length / 3; np.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I[i] = map[v]; });
    const P = new Float32Array(np); meshes.push({ P, I });
    inp.push(Buffer.from(new Uint32Array([P.length / 3]).buffer), Buffer.from(P.buffer));
  }
  fs.writeFileSync(F('i'), Buffer.concat(inp));
  execFileSync(exe, ['attr', F('s'), F('i'), F('a')], { stdio: 'inherit' });

  const A = fs.readFileSync(F('a')), stride = 28 + L * 4; o = 0;
  const pos = [], nor = [], ao = [], face = [], si = [], sw = [], paint = [], idx = [];
  const faceGroups = new Set((def.faceGroups || ['body']).map((g) => S.group(g)));
  for (const m of meshes) {
    const base = pos.length / 3;
    for (let i = 0; i < m.P.length / 3; i++, o += stride) {
      pos.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); nor.push(A.readFloatLE(o), A.readFloatLE(o + 4), A.readFloatLE(o + 8)); ao.push(A.readFloatLE(o + 12));
      for (let k = 0; k < 4; k++) { si.push(A[o + 16 + k]); sw.push(A[o + 20 + k]); }
      for (let l = 0; l < L; l++) paint.push(A.readFloatLE(o + 24 + l * 4));
      face.push(faceGroups.has(A.readInt32LE(o + 24 + L * 4)) ? 1 : 0);
    }
    for (const v of m.I) idx.push(base + v);
  }
  for (const part of S.parts) {
    const O = buildPart(part, range), base = pos.length / 3;
    for (let i = 0; i < O.n; i++) {
      for (let k = 0; k < 3; k++) { pos.push(O.pos[i * 3 + k]); nor.push(O.nor[i * 3 + k]); }
      for (let k = 0; k < 4; k++) { si.push(O.si[i * 4 + k]); sw.push(O.sw[i * 4 + k]); }
      ao.push(O.ao[i]); face.push(part.face ? 1 : 0);
      for (let l = 0; l < L; l++) paint.push(l === part.layer ? -range : l === part.layer2 ? O.paint[i * 2] : l === part.layer3 ? O.paint[i * 2 + 1] : l > part.layer ? range : range);
    }
    for (const v of O.idx) idx.push(base + v);
  }
  const nv = pos.length / 3; if (nv > 65535) throw new Error(id + ': too many vertices ' + nv);
  let ext = 0; for (const v of pos) ext = Math.max(ext, Math.abs(v));
  const q = Math.ceil(ext * 10) / 10, nl = L > 4 ? 8 : L > 0 ? 4 : 0;
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4), X = new Uint8Array(nv * 4), C = new Uint8Array(nv * nl);
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((pos[i] / q) * 32767);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(nor[i * 3 + k] * 127);
    X[i * 4] = Math.round(Math.max(0, Math.min(1, ao[i])) * 255); X[i * 4 + 1] = face[i] * 255;
    for (let l = 0; l < nl; l++) C[i * nl + l] = l < L ? Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, paint[i * L + l] / range))) : 255;
  }
  let meta = JSON.stringify({ nv, ni: idx.length, q, nl, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
  while (Buffer.byteLength(meta) % 4) meta += ' ';
  const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
  const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const file = zlib.gzipSync(Buffer.concat([head, mb, B(Q), B(N), B(X), Buffer.from(si), Buffer.from(sw), B(C), B(new Uint16Array(idx))]), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  fs.rmSync(tmp, { recursive: true });
  console.log(`${id}: ${nv} verts, ${idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
