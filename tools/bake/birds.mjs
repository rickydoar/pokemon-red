// Bakes the bird family: node tools/bake/birds.mjs [id...] [--draft]
// The body is meshed by the kit's SDF baker; plumage comes from src/hd/creatures/families/birds.js.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { buildPlumage } from '../../src/hd/creatures/families/birds.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const outDir = path.join(root, 'public/hd/creatures');
const args = process.argv.slice(2), draft = args.includes('--draft');
let ids = args.filter((a) => !a.startsWith('--')); if (!ids.length) ids = ['pidgeotto', 'spearow', 'zubat'];
const cpp = path.join(here, 'kit.cpp'), exe = path.join(os.tmpdir(), 'creature-kit-' + Math.round(fs.statSync(cpp).mtimeMs));
if (!fs.existsSync(exe)) { execFileSync('g++', ['-O3', '-fopenmp', '-std=c++17', cpp, '-o', exe + process.pid], { stdio: 'inherit' }); fs.renameSync(exe + process.pid, exe); }
await MeshoptSimplifier.ready;
fs.mkdirSync(outDir, { recursive: true });
const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const pad = (b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);
const u8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);

for (const id of ids) {
  const t0 = Date.now();
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default, def = mod.def, S = mod.makeSculpt();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'birds-')), F = (n) => path.join(tmp, n), w = [];
  const wi = (...v) => w.push(B(new Int32Array(v))), wf = (...v) => w.push(B(new Float32Array(v.flat())));
  wi(1, S.prims.length, S.bones.length, 0); wf(0.02, def.aoReach || 0.14, 0.04); wf(S.shells[0].h * (draft ? 1.6 : 1), -1e3);
  wi(...S.bones.map((b) => b.parent));
  for (const p of S.prims) { wi(p.type, p.op, p.shell, p.bone, p.bone2, p.layer, p.mask, p.grp); wf(p.k, p.round, p.nAmp, p.nFreq, p.flat, p.a, p.b, p.r, p.ax, p.ay, p.az, p.up); }
  fs.writeFileSync(F('s'), Buffer.concat(w));
  execFileSync(exe, ['mesh', F('s'), F('m')], { stdio: 'inherit' });
  const raw = fs.readFileSync(F('m')), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const [nv0, ni0] = new Uint32Array(ab, 0, 2);
  const [si] = MeshoptSimplifier.simplify(new Uint32Array(ab, 8 + nv0 * 12, ni0), new Float32Array(ab, 8, nv0 * 3), 3, S.shells[0].tris * 3, 0.02, ['Regularize']);
  const rp = new Float32Array(ab, 8, nv0 * 3), map = new Int32Array(nv0).fill(-1), bp = [], idx = [];
  for (const v of si) { if (map[v] < 0) { map[v] = bp.length / 3; bp.push(rp[v * 3], rp[v * 3 + 1], rp[v * 3 + 2]); } idx.push(map[v]); }
  const nb = bp.length / 3;
  fs.writeFileSync(F('i'), Buffer.concat([B(new Uint32Array([nb])), B(new Float32Array(bp))]));
  execFileSync(exe, ['attr', F('s'), F('i'), F('a')], { stdio: 'inherit' });
  const A = fs.readFileSync(F('a'));

  const G = buildPlumage(def, S), n = nb + G.n;
  for (const w of G.rig.wings) { const o = w.F.o; S.bones[S.bi[w.name]].pos = [...o]; S.bones[S.bi[w.name.replace(/L$/, 'R')]].pos = [-o[0], o[1], o[2]]; }
  if (n > 65535) throw new Error('too many vertices');
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), D = new Uint8Array(n * 4), E = new Uint8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4);
  pos.set(bp); pos.set(G.pos, nb * 3); nor.set(G.nor, nb * 3);
  const putW = (i, ws) => {
    ws = ws.filter((x) => x[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = ws.reduce((s, x) => s + x[1], 0); let acc = 0;
    for (let k = 0; k < 4; k++) { SI[i * 4 + k] = ws[k] ? ws[k][0] : 0; const v = ws[k] ? Math.round((ws[k][1] / tot) * 255) : 0; SW[i * 4 + k] = v; acc += v; }
    SW[i * 4] += 255 - acc;
  };
  for (let i = 0; i < nb; i++) {
    const o = i * 28, p = [bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]];
    for (let k = 0; k < 3; k++) nor[i * 3 + k] = A.readFloatLE(o + k * 4);
    D[i * 4 + 1] = u8(A.readFloatLE(o + 12)); D[i * 4 + 3] = 128; E[i * 4] = 255;
    putW(i, def.skin(p).map(([b, v]) => { if (!(b in S.bi)) throw new Error('bone ' + b); return [S.bi[b], v]; }));
  }
  let m0 = -1, m1 = -1;
  for (let i = 0; i < G.n; i++) {
    const o = (nb + i) * 4, j = i * 4;
    D[o] = G.d[j]; D[o + 1] = u8(G.d[j + 1]); D[o + 2] = u8(G.d[j + 2]); D[o + 3] = u8(G.d[j + 3] * 0.5 + 0.5);
    E[o] = u8(G.e[j] * 0.5 + 0.5); E[o + 1] = u8(G.e[j + 1]); E[o + 2] = u8(G.e[j + 2]); E[o + 3] = u8(G.e[j + 3]);
    putW(nb + i, [0, 1, 2, 3].map((k) => [G.si[j + k], G.sw[j + k]]));
    if (G.mp[i * 3] || G.mp[i * 3 + 1] || G.mp[i * 3 + 2]) { if (m0 < 0) m0 = i; m1 = i; }
  }
  for (let i = 0; i < n * 3; i++) if (!Number.isFinite(pos[i] + nor[i])) throw new Error(id + ': NaN in geometry at vertex ' + Math.floor(i / 3));
  for (const v of G.idx) idx.push(v + nb);

  // ground probes: extreme vertices per bone
  const dirs = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) dirs.push([x, y, z]);
  const best = new Map();
  for (let i = 0; i < n; i++) {
    const b = SI[i * 4], nm = S.bones[b].name; if (/^shank/.test(nm) || SW[i * 4] < 110) continue;
    const wing = /^w\d/.test(nm); if (wing && +nm.match(/\d+/)[0] % 2) continue;
    let r = best.get(b); if (!r) best.set(b, (r = dirs.map(() => [-1e9, -1])));
    dirs.forEach((d, k) => {
      if ((wing || /^(foot|toe)/.test(nm)) && (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) > (/^(foot|toe)/.test(nm) ? 2 : 1)) return;
      const j = (i - nb) * 3, v = (pos[i * 3] + (wing ? G.mp[j] : 0)) * d[0] + (pos[i * 3 + 1] + (wing ? G.mp[j + 1] : 0)) * d[1] + (pos[i * 3 + 2] + (wing ? G.mp[j + 2] : 0)) * d[2];
      if (v > r[k][0]) r[k] = [v, i];
    });
  }
  const probes = [...new Set([...best.values()].flat().map((r) => r[1]).filter((i) => i >= 0))];

  let ext = 0; for (const v of pos) ext = Math.max(ext, Math.abs(v));
  const q = Math.ceil(ext * 10) / 10, nm = m0 < 0 ? 0 : m1 - m0 + 1;
  let mq = 0.01; for (const v of G.mp) mq = Math.max(mq, Math.abs(v)); mq = Math.ceil(mq * 100) / 100;
  const rig = JSON.parse(JSON.stringify(G.rig, (k, v) => (typeof v === 'number' ? +v.toFixed(5) : v)));
  let meta = JSON.stringify({ nv: n, ni: idx.length, q, nm, m0: nb + m0, mq, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]), rig, probes });
  while (Buffer.byteLength(meta) % 4) meta += ' ';
  const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
  const parts = [head, mb, B(Int16Array.from(pos, (v) => Math.round((v / q) * 32767))), B(Int8Array.from(nor, (v) => Math.round(v * 127))), B(D), B(E), B(SI), B(SW), B(new Uint16Array(idx))];
  if (nm) parts.push(B(Int16Array.from(G.mp.slice(m0 * 3, (m1 + 1) * 3), (v) => Math.round((v / mq) * 32767))), B(Int8Array.from(G.mn.slice(m0 * 3, (m1 + 1) * 3), (v) => Math.round(Math.max(-1, Math.min(1, v / 2)) * 127))));
  const file = zlib.gzipSync(Buffer.concat(parts.map(pad)), { level: 9 });
  fs.writeFileSync(path.join(outDir, id + '.bin'), file);
  fs.rmSync(tmp, { recursive: true });
  console.log(`${id}: ${n} verts, ${idx.length / 3} tris, ${S.bones.length} bones, ${probes.length} probes, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
