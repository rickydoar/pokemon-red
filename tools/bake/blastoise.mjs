// Bakes Wartortle and Blastoise: node tools/bake/blastoise.mjs [wartortle] [blastoise] [--draft]
// Meshes the signed-distance sculpts and swept surfaces authored in src/hd/creatures/species/<id>.js
// and writes the creature kit's binary layout, with per-vertex part ids and surface data.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { RANGE } from '../../src/hd/creatures/families/blastoise.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const args = process.argv.slice(2), draft = args.includes('--draft');
let ids = args.filter((a) => !a.startsWith('--'));
if (!ids.length) ids = ['wartortle', 'blastoise'];
await MeshoptSimplifier.ready;

function grad(f, x, y, z, e) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

function surfaceNets(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const g = new Float32Array(nx * ny * nz), sxy = nx * ny;
  const B = 4, far = h * 7;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = f(lo[0] + (bi + 1.5) * h, lo[1] + (bj + 1.5) * h, lo[2] + (bk + 1.5) * h), skip = Math.abs(c) > far;
    for (let k = bk; k < Math.min(nz, bk + B); k++) for (let j = bj; j < Math.min(ny, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++) {
      let d = skip ? c : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
      if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) d = Math.max(d, 1e-4);
      g[k * sxy + j * nx + i] = d === 0 ? 1e-7 : d;
    }
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), V = [], T = [], c8 = new Float32Array(8);
  const off = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i; let mask = 0;
    for (let n = 0; n < 8; n++) { c8[n] = g[o + off[n]]; if (c8[n] < 0) mask |= 1 << n; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of E) {
      if ((c8[a] < 0) === (c8[b] < 0)) continue;
      const t = c8[a] / (c8[a] - c8[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; cnt++;
    }
    cell[o] = V.length / 3; V.push(lo[0] + (i + sx / cnt) * h, lo[1] + (j + sy / cnt) * h, lo[2] + (k + sz / cnt) * h);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) T.push(a, d, c, a, c, b); else T.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i, s = g[o] < 0;
    if (s !== g[o + 1] < 0) quad(cell[o - nx - sxy], cell[o - sxy], cell[o], cell[o - nx], !s);
    if (s !== g[o + nx] < 0) quad(cell[o - 1 - sxy], cell[o - 1], cell[o], cell[o - sxy], !s);
    if (s !== g[o + sxy] < 0) quad(cell[o - 1 - nx], cell[o - nx], cell[o], cell[o - 1], !s);
  }
  return { V: new Float32Array(V), T: new Uint32Array(T) };
}

function project(f, V, i, h, it = 3) {
  for (let n = 0; n < it; n++) {
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; let d = f(x, y, z);
    if (Math.abs(d) < h * 0.01) break;
    d = Math.max(-h, Math.min(h, d)); const g = grad(f, x, y, z, h * 0.4);
    V[i * 3] -= g[0] * d; V[i * 3 + 1] -= g[1] * d; V[i * 3 + 2] -= g[2] * d;
  }
}

function relax(f, V, T, h) {
  const n = V.length / 3, acc = new Float32Array(n * 3), cnt = new Uint16Array(n);
  for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = T[t + e], b = T[t + ((e + 1) % 3)];
    for (let k = 0; k < 3; k++) acc[a * 3 + k] += V[b * 3 + k]; cnt[a]++;
  }
  for (let i = 0; i < n; i++) { if (!cnt[i]) continue; for (let k = 0; k < 3; k++) V[i * 3 + k] += (acc[i * 3 + k] / cnt[i] - V[i * 3 + k]) * 0.5; project(f, V, i, h, 2); }
}

function compact(V, T) {
  const map = new Int32Array(V.length / 3).fill(-1), out = [], I = new Uint32Array(T.length);
  for (let i = 0; i < T.length; i++) { const v = T[i]; if (map[v] < 0) { map[v] = out.length / 3; out.push(V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); } I[i] = map[v]; }
  return { V: new Float32Array(out), T: I };
}

// Fibonacci hemisphere directions in a local frame.
const DIRS = Array.from({ length: 20 }, (_, i) => { const u = (i + 0.5) / 20, r = Math.sqrt(u) * 0.95, a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });

function bakeAO(M, self, p, n, reach, crossK) {
  const [nx, ny, nz] = n; let tx, ty, tz;
  if (Math.abs(ny) < 0.9) { tx = nz; ty = 0; tz = -nx; } else { tx = 0; ty = -nz; tz = ny; }
  const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  const ox = p[0] + nx * 0.004, oy = p[1] + ny * 0.004, oz = p[2] + nz * 0.004;
  const near = M.occ.filter((o) => o !== self && o.box[0] - reach < p[0] && o.box[3] + reach > p[0] && o.box[1] - reach < p[1] && o.box[4] + reach > p[1] && o.box[2] - reach < p[2] && o.box[5] + reach > p[2]);
  let occ = 0;
  for (const [a, b, c] of DIRS) {
    const dx = tx * a + bx * b + nx * c, dy = ty * a + by * b + ny * c, dz = tz * a + bz * b + nz * c;
    let o = 0, s = 0.006;
    for (let k = 0; k < 12 && s < reach; k++) {
      const x = ox + dx * s, y = oy + dy * s, z = oz + dz * s;
      let d = self ? self.f(x, y, z) : 1;
      if (d < 0.0015) { o = Math.max(o, 1 - s / reach); break; }
      for (const q of near) { const e = q.f(x, y, z); if (e < 0.0015) o = Math.max(o, crossK * (q.k ?? 1) * (1 - s / reach)); else if (e < d) d = e; }
      s += Math.max(0.006, Math.min(d, 0.04));
    }
    occ += o;
  }
  return 1 - occ / DIRS.length;
}

const mirrorName = (n) => n.replace(/L$/, 'R');

for (const id of ids) {
  const t0 = Date.now();
  const mod = (await import(pathToFileURL(path.join(root, 'src/hd/creatures/species', id + '.js')).href)).default;
  const M = mod.model();
  M.occ = [];
  for (const P of M.parts) {
    const f = P.f || P.occ; if (!f || P.noOcc) continue;
    const box = [...P.lo, ...P.hi];
    P.self = { f, box, k: P.occK }; M.occ.push(P.self);
    if (P.mirror) M.occ.push({ f: (x, y, z) => f(-x, y, z), box: [-box[3], box[1], box[2], -box[0], box[4], box[5]], k: P.occK });
  }
  const pos = [], nor = [], aux = [], dat = [], si = [], sw = [], idx = [];
  const reach = M.aoReach || 0.15;
  for (const P of M.parts) {
    const tp = Date.now(); let G;
    if (P.f) {
      const h = (P.res || 0.005) * (draft ? 1.6 : 1);
      let { V, T } = surfaceNets(P.f, P.lo, P.hi, h);
      relax(P.f, V, T, h);
      const target = Math.round(P.tris * (draft ? 0.7 : 1)) * 3;
      let S;
      if (P.keep) {
        // Preserve detail where attributes change or where the author asks for it.
        const n = V.length / 3, A = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) { const k = P.keep(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); A[i * 2] = k[0]; A[i * 2 + 1] = k[1]; }
        [S] = MeshoptSimplifier.simplifyWithAttributes(T, V, 3, A, 2, [P.keepW || 1, P.keepW || 1], null, target, 0.05, ['Regularize']);
      } else [S] = MeshoptSimplifier.simplify(T, V, 3, target, 0.05, ['Regularize']);
      ({ V, T } = compact(V, S));
      const n = V.length / 3; G = { V, T, N: new Float32Array(n * 3), D: new Float32Array(n * 6), W: [] };
      for (let i = 0; i < n; i++) {
        project(P.f, V, i, h, 2);
        const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2], nn = grad(P.f, x, y, z, P.ne || Math.max(0.0015, h * 0.5));
        G.N.set(nn, i * 3);
        G.D.set([RANGE, RANGE, 0, 0, 0, 0], i * 6);
        if (P.attr) { const a = P.attr(x, y, z, nn); for (let k = 0; k < a.length; k++) if (a[k] !== undefined) G.D[i * 6 + k] = a[k]; }
        G.W.push(typeof P.skin === 'string' ? [[P.skin, 1]] : P.skin(x, y, z));
      }
    } else {
      G = P.geo;
      if (!G.W) G.W = Array.from({ length: G.V.length / 3 }, (_, i) => (typeof P.skin === 'string' ? [[P.skin, 1]] : P.skin(G.V[i * 3], G.V[i * 3 + 1], G.V[i * 3 + 2], i)));
    }
    const n = G.V.length / 3; let ao = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = [G.V[i * 3], G.V[i * 3 + 1], G.V[i * 3 + 2]], nn = [G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2]];
      ao[i] = (P.noAO ? 1 : bakeAO(M, P.self, p, nn, P.reach || reach, P.cross ?? 0.55)) * (G.AO ? G.AO[i] : 1);
    }
    if (P.f) for (let it = 0; it < 2; it++) {
      const acc = new Float32Array(n), cnt = new Uint16Array(n);
      for (let t = 0; t < G.T.length; t += 3) for (let e = 0; e < 3; e++) { const a = G.T[t + e], b = G.T[t + ((e + 1) % 3)]; acc[a] += ao[b]; cnt[a]++; }
      ao = ao.map((v, i) => (cnt[i] ? v * 0.5 + (acc[i] / cnt[i]) * 0.5 : v));
    }
    const u8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
    for (const m of P.mirror ? [1, -1] : [1]) {
      const base = pos.length / 3;
      for (let i = 0; i < n; i++) {
        pos.push(G.V[i * 3] * m, G.V[i * 3 + 1], G.V[i * 3 + 2]); nor.push(G.N[i * 3] * m, G.N[i * 3 + 1], G.N[i * 3 + 2]);
        const D = G.D.subarray ? G.D.subarray(i * 6, i * 6 + 6) : G.D.slice(i * 6, i * 6 + 6);
        aux.push(u8(ao[i]), P.part * 16, u8(0.5 + D[0] / (2 * RANGE)), u8(0.5 + D[1] / (2 * RANGE)));
        dat.push(u8(D[2]), u8(D[3]), u8(D[4]), u8(D[5]));
        const w = G.W[i].filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = w.reduce((s, q) => s + q[1], 0);
        if (!w.length) throw new Error(`${P.name}: unweighted vertex`);
        const q = w.map((e) => Math.round((e[1] / tot) * 255)); q[0] += 255 - q.reduce((s, v) => s + v, 0);
        for (let k = 0; k < 4; k++) { si.push(w[k] ? M.idx(m < 0 ? mirrorName(w[k][0]) : w[k][0]) : 0); sw.push(q[k] || 0); }
      }
      for (let t = 0; t < G.T.length; t += 3) { if (m > 0) idx.push(base + G.T[t], base + G.T[t + 1], base + G.T[t + 2]); else idx.push(base + G.T[t], base + G.T[t + 2], base + G.T[t + 1]); }
    }
    console.log(`  ${P.name}: ${(G.T.length / 3) * (P.mirror ? 2 : 1)} tris, ${Date.now() - tp}ms`);
  }
  const nv = pos.length / 3; if (nv > 65535) throw new Error('too many vertices');
  let ext = 0; for (const v of pos) { if (!Number.isFinite(v)) throw new Error('NaN position'); ext = Math.max(ext, Math.abs(v)); }
  const q = Math.ceil(ext * 10) / 10;
  const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4);
  for (let i = 0; i < nv * 3; i++) Q[i] = Math.round((pos[i] / q) * 32767);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(nor[i * 3 + k] * 127);
  let meta = JSON.stringify({ nv, ni: idx.length, q, nl: 4, bones: M.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
  while (Buffer.byteLength(meta) % 4) meta += ' ';
  const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
  const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const file = zlib.gzipSync(Buffer.concat([head, mb, B(Q), B(N), Buffer.from(aux), Buffer.from(si), Buffer.from(sw), Buffer.from(dat), B(new Uint16Array(idx))]), { level: 9 });
  fs.mkdirSync(path.join(root, 'public/hd/creatures'), { recursive: true });
  fs.writeFileSync(path.join(root, 'public/hd/creatures', id + '.bin'), file);
  console.log(`${id}: ${nv} verts, ${idx.length / 3} tris, ${M.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
