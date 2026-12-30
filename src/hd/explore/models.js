import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../core.js';
import { QUALITY } from '../shared.js';
import { TILE } from '../nature/atlas.js';
import { TILE2 } from '../nature/atlas2.js';
import { tube as natTube } from '../nature/geo.js';
import { skeleton, roots, makeBush } from '../nature/trees.js';
import { makeAutumnBush } from '../nature/trees2.js';
import { emit, stone } from '../nature/rocks.js';
import { makeFern, makeFlowers } from '../nature/plants.js';
import { Solid, Leaf, Fx, ST, TAU, V, UP, dirA, lin, mixc, scl, along } from './geo.js';

// Models of every hiding spot, dressed for the biome they stand in. Front is +Z.

const L = (a) => a.map(lin);
export const BIOMES = {
  meadow: {
    pal: [7, 3, 1], leaf: [0x5a9c3a, 0x8cc04a, 0x3f8a44], grass: L([0x3a7a38, 0xa4cc50]), moss: [0x3c7434, 0x86b040], mossC: [0.27, 0.43, 0.07], mossK: 0.8,
    bark: 0x8f7258, wood: 0xd8b080, plank: 0xb98450, rock: 0xaaa08c, soil: [0x6e4c34, 0x9a7050], dust: 0xd8c8a8,
    flowers: [2, 0], petals: [0xff7a9c, 0xffffff, 0xffd23a], berry: 0xe8402e,
    shroom: { cap: 0xd23c2c, rim: 0xf08048, stem: 0xf4e8d0, gill: 0xead6b4, spots: 1 }, gem: 0xffb43c,
    shell: [0xf6dcc0, 0xe89a78, 0xfff0e6], cloth: 0xd84a3c,
  },
  forest: {
    pal: [16, 15, 2], leaf: [0x4a8c40, 0x7aae48, 0x2c6e48], grass: L([0x2a6440, 0x7cb04a]), moss: [0x2f6a36, 0x78a83e], mossC: [0.24, 0.42, 0.08], mossK: 1.25,
    bark: 0x7c6450, wood: 0xc8a478, plank: 0x9a7048, rock: 0x94968a, soil: [0x54402e, 0x7c5e44], dust: 0xb8a890,
    flowers: [3, 4], petals: [0x6f9cff, 0xb48cff, 0xffffff], berry: 0x6a4ad0,
    shroom: { cap: 0xc8342c, rim: 0xf07a40, stem: 0xf4e8d0, gill: 0xead6b4, spots: 1 }, gem: 0x48d890,
    shell: [0xd8b890, 0x9a6a44, 0xf4e4cc], cloth: 0x3c8a6a,
  },
  autumn: {
    pal: [9, 12, 10], leaf: [0xe8782a, 0xffb444, 0xcc342c], grass: L([0x8a6a2c, 0xe8c060]), moss: [0x7a7a2c, 0xb8a43a], mossC: [0.36, 0.3, 0.05], mossK: 0.7,
    bark: 0x866a56, wood: 0xd8ac78, plank: 0xa8683c, rock: 0xb09c88, soil: [0x7a4630, 0xa8684a], dust: 0xd8b090,
    flowers: [5, 1], petals: [0xff6a4a, 0xffd23a, 0xe8782a], berry: 0xc8283a,
    shroom: { cap: 0xa85a30, rim: 0xe8b068, stem: 0xf0e0c0, gill: 0xdcc098, spots: 0, fat: 1 }, gem: 0xff7a3c,
    shell: [0xe8c098, 0xb8643c, 0xfff0dc], cloth: 0x8a3a5a,
  },
  coast: {
    pal: [18, 17, 3], leaf: [0x86b448, 0xc8dc6a, 0x5a9a48], grass: L([0x6a8a50, 0xd4d890]), moss: [0x4a7a58, 0x8aa86a], mossC: [0.2, 0.36, 0.16], mossK: 0.35,
    bark: 0xb4a898, wood: 0xdcccb0, plank: 0xa89478, rock: 0xb8b0a4, soil: [0xc8ac80, 0xecd8ac], dust: 0xf0e0c0,
    flowers: [6, 7], petals: [0xffffff, 0xff9ad0, 0xffe14a], berry: 0xff8a3c,
    shroom: { cap: 0xd8b088, rim: 0xf4e4c8, stem: 0xf8f0e0, gill: 0xe8d4b8, spots: 1 }, gem: 0x40c8f0,
    shell: [0xfbe4d0, 0xf08a78, 0xfff4f0], cloth: 0x2c78c0,
  },
  cave: {
    pal: [0, 0, 0], leaf: [0x40c8c0, 0x80f0e0, 0x8a70e0], grass: L([0x2a4a78, 0x60d8d0]), moss: [0x2c5a78, 0x48a8a8], mossC: [0.06, 0.3, 0.34], mossK: 0.6,
    bark: 0x7a7488, wood: 0xb0a8b8, plank: 0xa86c44, rock: 0x8a86a8, soil: [0x4e4a64, 0x7a7490], dust: 0xa8a8c8,
    flowers: [3, 4], petals: [0x60e0ff, 0xc090ff, 0x80ffd0], berry: 0x80f0ff,
    shroom: { cap: 0x2a78c8, rim: 0x50e0d0, stem: 0xa8d0e0, gill: 0x80ffe8, spots: 1, glow: 1 }, gem: 0x30c0ff,
    shell: [0xc8c0e0, 0x7a70c0, 0xf0ecff], cloth: 0xe8b030, cave: 1,
  },
};

const Q = QUALITY.low ? 0.6 : 1;
const N = (n) => Math.max(3, Math.round(n * Q));
const LOD = QUALITY.low ? 1 : 0;

// ---------- shared pieces ----------
function rock(S, R, x, y, z, s, col, { sx = 1.1, sy = 1, sz = 1, moss = 0.42, cuts = 6, top = 0.8, taper = 0.1, ry = R() * 6, tilt = 0.12, lod = LOD } = {}) {
  const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * tilt * 2, ry, (R() - 0.5) * tilt * 2)), V(s, s, s));
  S.nat((G) => emit(G, stone(R, { sx, sy, sz, cuts: lod ? 3 : cuts, top, taper }), { bevel: 0.075, col: typeof col === 'number' ? lin(col) : col, M, moss, ground: 0, lod }), { rock: true });
}
function pebbles(S, R, B, n, r0, r1, s = 0.09) {
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = lerp(r0, r1, R()), k = s * (0.6 + R() * 0.8); rock(S, R, Math.cos(a) * d, k * 0.3, Math.sin(a) * d, k, scl(lin(B.rock), 0.85 + R() * 0.25), { sy: 0.7, moss: 0, lod: 1 }); }
}
function cushion(S, R, B, x, z, rx, h, rz = rx, n = 3) {
  const c0 = lin(B.moss[0]), c1 = lin(B.moss[1]), st = B === BIOMES.coast ? ST.soil : ST.moss;
  const [a0, a1] = B === BIOMES.coast ? [lin(B.soil[0]), lin(B.soil[1])] : [c0, c1];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), d = i ? 0.55 : 0, k = i ? 0.5 + R() * 0.15 : 0.75, hh = h * (i ? 0.7 : 1);
    S.mat(a0, st, { glow: B.cave ? 0.12 : 0 }).push(x + Math.cos(a) * rx * d, 0, z + Math.sin(a) * rz * d, { sx: rx * k, sz: rz * k });
    S.lathe([[1.04, -0.08, a0, 0.7], [0.92, hh * 0.4, mixc(a0, a1, 0.35), 0.9], [0.6, hh * 0.85, mixc(a0, a1, 0.8), 1], [0.001, hh, a1, 1]], N(9));
    S.pop();
  }
}
function tuft(Lf, R, B, x, z, n = 7, h = 0.4, spread = 0.12) {
  const cast = Lf.cast; Lf.cast = 0; Lf.use(0, B.grass[0], B.cave ? 1.5 : 1);
  for (let i = 0; i < N(n); i++) {
    const a = R() * TAU, b = V(x + Math.cos(a) * R() * spread, -0.05, z + Math.sin(a) * R() * spread);
    Lf.blade(b, a, h * (0.6 + R() * 0.6), 0.035, 0.3 + R() * 0.4, 3, B.grass[0], B.grass[1], 0.08, R());
  }
  Lf.cast = cast; Lf.tr = 1;
}
function litter(Lf, R, B, n, r0, r1, y = 0.03) {
  const cast = Lf.cast; Lf.cast = 0;
  for (let i = 0; i < N(n); i++) {
    const a = R() * TAU, d = lerp(r0, r1, R()), c = V(Math.cos(a) * d, y + R() * 0.02, Math.sin(a) * d), t = R() * TAU, s = 0.07 + R() * 0.05;
    Lf.use(0, scl(lin(B.leaf[i % 3]), 0.8 + R() * 0.3), 0.3);
    const f = dirA(t).multiplyScalar(s * 1.3), g = dirA(t + 1.57).multiplyScalar(s * 0.75);
    Lf.quad(Lf.sv(c.clone().sub(f), UP, 0, 0, 1, 0.1), Lf.sv(c.clone().add(g), UP, 0, 0, 1, 0.1), Lf.sv(c.clone().add(f).setY(c.y + 0.02), UP, 0, 0, 1, 0.15), Lf.sv(c.clone().sub(g), UP, 0, 0, 1, 0.1));
  }
  Lf.cast = cast; Lf.tr = 1;
}
function fern(Lf, B, x, z, s, i = 0) {
  const cast = Lf.cast; Lf.cast = 0; Lf.push(x, 0, z, { s, ry: i * 2 + x });
  Lf.take(makeFern(i % 2, 1).leaf, B.cave ? { pal: () => lin(0x3a90b0) } : { pal: (p) => (B === BIOMES.autumn ? 10 : B === BIOMES.coast ? 18 : p) });
  Lf.pop(); Lf.cast = cast;
}
function bloom(Lf, c, n, r, col, ctr, { petals = 5, cup = 0.3, sw = 0.06, ph = 0, rot = 0, tr = 0.6 } = {}) {
  const u = (Math.abs(n.y) > 0.95 ? V(1, 0, 0) : UP.clone()).cross(n).normalize(), v = n.clone().cross(u), nn = n.clone().lerp(UP, 0.4).normalize();
  const P = (a, d, h) => c.clone().addScaledVector(u, Math.cos(a) * d).addScaledVector(v, Math.sin(a) * d).addScaledVector(n, h);
  const wa = (Math.PI / petals) * 0.95, inner = scl(mixc(col, ctr, 0.25), 0.85);
  Lf.use(0, col, tr);
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * TAU;
    Lf.col = inner; const b = Lf.sv(P(a, r * 0.1, 0), nn, sw, ph, 0.9, 0.2); Lf.col = col;
    const l = Lf.sv(P(a - wa, r * 0.6, cup * r * 0.45), nn, sw, ph, 1, 0.3), rr = Lf.sv(P(a + wa, r * 0.6, cup * r * 0.45), nn, sw, ph, 1, 0.3);
    const l2 = Lf.sv(P(a - wa * 0.55, r * 0.97, cup * r), nn, sw, ph, 1, 0.3), r2 = Lf.sv(P(a + wa * 0.55, r * 0.97, cup * r), nn, sw, ph, 1, 0.3);
    Lf.tri(b, l, rr); Lf.quad(l, l2, r2, rr);
  }
  Lf.col = ctr; const ci = Lf.sv(P(0, 0, r * 0.22), nn, sw, ph, 1, 0.3);
  for (let i = 0; i < 5; i++) Lf.sv(P((i / 5) * TAU, r * 0.3, r * 0.06), nn, sw, ph, 1, 0.3);
  for (let i = 0; i < 5; i++) Lf.tri(ci, ci + 1 + i, ci + 1 + ((i + 1) % 5));
  Lf.tr = 1;
}
function stem(Lf, b, top, w, col, sw, ph) {
  Lf.use(0, col, 0.6);
  for (const a of [0, 1.57]) { const s = dirA(a).multiplyScalar(w); Lf.quad(Lf.sv(b.clone().sub(s), UP, 0, ph, 0.7), Lf.sv(b.clone().add(s), UP, 0, ph, 0.7), Lf.sv(top.clone().add(s), UP, sw, ph, 1), Lf.sv(top.clone().sub(s), UP, sw, ph, 1)); }
  Lf.tr = 1;
}
// Small dressing that roots any spot in its surroundings.
function dress(S, Lf, R, B, r) {
  if (B === BIOMES.autumn) { litter(Lf, R, B, 16, r * 0.7, r * 1.6); tuft(Lf, R, B, r * 0.8, -r * 0.3, 6, 0.35); }
  else if (B === BIOMES.coast) { tuft(Lf, R, B, -r * 0.85, -r * 0.3, 9, 0.5); tuft(Lf, R, B, r * 0.7, -r * 0.6, 6, 0.4); pebbles(S, R, B, 3, r, r * 1.4, 0.07); }
  else if (B.cave) { pebbles(S, R, B, 5, r * 0.9, r * 1.5, 0.1); }
  else if (B === BIOMES.forest) { fern(Lf, B, -r * 0.85, -r * 0.45, 0.55); tuft(Lf, R, B, r * 0.85, r * 0.1, 7, 0.4); }
  else { tuft(Lf, R, B, -r * 0.85, -r * 0.2, 7, 0.4); tuft(Lf, R, B, r * 0.8, -r * 0.4, 6, 0.35); }
}

// Mushroom. Returns the cap's frame; `split` puts the cap on the moving part.
function shroom(S, R, M, base, lean, h, { split = false, sides = 14 } = {}) {
  const cap = lin(M.cap), rim = lin(M.rim), st = lin(M.stem), gill = lin(M.gill), g = M.glow || 0, ph = R() * 6;
  const [cr, ch, cy, sr] = g ? [0.42, 0.4, 0.62, 0.08] : M.fat ? [0.46, 0.36, 0.62, 0.15] : [0.5, 0.34, 0.66, 0.11];
  const top = base.clone().add(V(lean.x * h * 0.5, cy * h, lean.z * h * 0.5)), mid = base.clone().add(V(lean.x * h * 0.08, cy * h * 0.55, lean.z * h * 0.08));
  const end = top.clone().add(V(lean.x * h * 0.04, 0.05 * h, lean.z * h * 0.04));
  S.mat(st, ST.plain, { glow: g * 0.3 });
  S.tube([base.clone().add(V(0, -0.1 * h, 0)), mid, end], (t) => sr * h * (M.fat ? 1 + 0.35 * Math.sin(t * 3.4) : 1 + 0.5 * (1 - t) ** 3), { seg: N(sides > 10 ? 9 : 6), n: sides > 10 ? 6 : 3, col: (t) => mixc(st, rim, t * 0.3), ao: (t) => lerp(0.6, 1, smooth(0, 0.4, t)) * lerp(1, 0.7, smooth(0.7, 1, t)) });
  const dir = end.clone().sub(mid).normalize().lerp(UP, 0.4).normalize(), F = along(top, dir, h, R() * 6);
  const part = S.part; if (split) S.part = 1;
  S.pushM(F);
  const wob = (a, r, y, j) => [r * (1 + 0.05 * Math.sin(a * 3 + ph)), y + 0.018 * Math.sin(a * 2 + ph) * (j < 3 ? 1 : 0.4)];
  S.mat(gill, ST.gills).lathe([[0.001, 0.06, scl(gill, 0.7), 0.6, g * 1.3], [sr, 0.05, scl(gill, 0.8), 0.6, g * 1.3], [cr * 0.95, -0.03, gill, 0.9, g * 1.5]], N(sides), { mod: wob, us: 1.2, vs: 4 });
  const prof = [[cr * 0.95, -0.03, rim, 1, g * 1.2], [cr * 1.03, 0, rim, 1, g * 1.2]];
  for (let i = 0; i <= 6; i++) {
    const t = 0.1 + (i / 6) * 0.9, a = t * Math.PI * 0.5;
    const r = g ? cr * Math.cos(a) * (1 - 0.2 * Math.sin(a * 2)) : cr * Math.cos(a), y = ch * Math.pow(Math.sin(a), g ? 1.1 : 0.85);
    prof.push([Math.max(r, 0.001), y, mixc(rim, cap, smooth(0, 0.6, t)), 1, g * lerp(1, 0.35, t)]);
  }
  S.mat(cap, M.spots ? ST.spots : ST.plain).lathe(prof, N(sides), { mod: wob, us: 1.2, vs: 0.75 });
  if (!g && !M.fat && sides > 10) S.mat(st, ST.plain).lathe([[sr, -0.2, st, 0.8], [sr * 1.8, -0.25, st, 0.9], [sr, -0.13, st, 1]], 10);
  S.pop(); S.part = part;
  return { top, c: V(0, ch * 0.4, 0).applyMatrix4(F), r: cr * h };
}
function shelf(S, B, p, d, s) {
  const g = B.cave ? 0.8 : 0, top = lin(B.cave ? 0x6a48c0 : 0xc8803c), band = lin(B.cave ? 0xd088f0 : 0xe8b060), under = lin(B.cave ? 0xf0b8ff : 0xf2e0b8);
  const one = (q, k) => {
    S.mat(top, ST.plain).push(q.x, q.y, q.z, { ry: Math.atan2(-d.z, d.x), sx: k, sy: k, sz: k * 1.25 });
    S.lathe([[0.001, -0.03, under, 0.7, g], [0.15, -0.012, under, 0.9, g], [0.17, 0.005, mixc(under, band, 0.4), 1, g], [0.13, 0.035, band, 1, g * 0.6], [0.08, 0.05, top, 1, g * 0.4], [0.001, 0.06, scl(top, 0.7), 0.9, g * 0.3]], N(10), { mod: (a, r, y) => [Math.cos(a) < 0 ? r * (0.3 + 0.7 * (1 + Math.cos(a))) : r, y] });
    S.pop();
  };
  const side = V(-d.z, 0, d.x);
  one(p, s); one(p.clone().addScaledVector(side, 0.16 * s).add(V(0, -0.1 * s, 0)), s * 0.7); one(p.clone().addScaledVector(side, -0.13 * s).add(V(0, 0.09 * s, 0)), s * 0.55);
}

// Six-sided crystal growing from `base` along `dir`.
function shard(S, R, base, dir, len, r, col, glow = 1) {
  S.mat(col, ST.gem, { glow }).pushM(along(base, dir, 1, R() * 6));
  const body = len * (0.68 + R() * 0.12), tip = V((R() - 0.5) * r * 0.3, len, (R() - 0.5) * r * 0.3), k = 6;
  const P = (i, y, s) => { const a = (i / k) * TAU; return V(Math.cos(a) * r * s, y, -Math.sin(a) * r * s); };
  const face = (pts, uvs) => {
    const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize(), i0 = S.n;
    pts.forEach((p, i) => S.v(p.x, p.y, p.z, n.x, n.y, n.z, uvs[i][0], uvs[i][1]));
    S.idx.push(i0, i0 + 1, i0 + 2); if (pts.length === 4) S.idx.push(i0, i0 + 2, i0 + 3);
  };
  const h = body / len;
  for (let i = 0; i < k; i++) {
    face([P(i, -r, 0.8), P(i + 1, -r, 0.8), P(i + 1, body, 1), P(i, body, 1)], [[-1, 0], [1, 0], [1, h], [-1, h]]);
    face([P(i, body, 1), P(i + 1, body, 1), tip], [[-1, h], [1, h], [0, 1]]);
  }
  S.pop(); S.glow = 0;
}

// Leaf canopy over lobes {c, r, pal}.
function canopy(Lf, R, lobes, { size = 1, density = 1.2, tiles, dense, sprig, sway, global = 0.45, minY = -0.75, atlas = 0, bias = 0 }) {
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const l of lobes) { lo.min(l.c.clone().sub(l.r)); hi.max(l.c.clone().add(l.r)); }
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5);
  const fib = (i, n, j) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j; return V(Math.cos(a) * r, y, Math.sin(a) * r); };
  const inside = (p, self, m) => lobes.some((l) => l !== self && ((p.x - l.c.x) / l.r.x) ** 2 + ((p.y - l.c.y) / l.r.y) ** 2 + ((p.z - l.c.z) / l.r.z) ** 2 < m);
  const occl = (p) => { let o = 0; for (const l of lobes) { if (l.c.y - p.y < 0.15) continue; const d = ((l.c.x - p.x) / l.r.x) ** 2 + ((l.c.z - p.z) / l.r.z) ** 2; o += Math.max(0, 1 - d / 1.6) * 0.35; } return clamp(1.05 - o * 0.6 - Math.max(0, 0.8 - p.clone().sub(C).divide(E).length()) * 0.8, 0.3, 1); };
  Lf.atlas = atlas;
  const cs = size * (LOD ? 1.4 : 1);
  for (const l of lobes) {
    Lf.use(l.pal, l.col, l.tr ?? 1);
    const area = (l.r.x * l.r.z + l.r.y * (l.r.x + l.r.z)) / 3, n = Math.max(6, Math.round(((area * 12.5) / (cs * cs)) * 1.9 * density)), j = R() * 6, lb = (R() - 0.5) * 0.08;
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += (R() - 0.5) * 0.25; d.y += (R() - 0.5) * 0.25; d.z += (R() - 0.5) * 0.25; d.normalize();
      if (d.y < minY) continue;
      const p = l.c.clone().add(d.clone().multiply(l.r).multiplyScalar(0.72 + R() * 0.25));
      if (inside(p, l, 0.7)) continue;
      const nn = d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global); nn.y += 0.12; nn.normalize();
      Lf.card(p, nn, cs * (0.8 + R() * 0.4), R() * TAU, tiles[(R() * tiles.length) | 0], { ph: R(), sw: sway(p) + 0.04, ao: occl(p), bias: bias + lb + ((p.y - lo.y) / (hi.y - lo.y) - 0.5) * 0.16 + d.y * 0.03, bend: 0.55, flip: R() < 0.5 });
    }
    for (let i = 0; i < 4; i++) {
      const d = fib(i, 4, j + 1), p = l.c.clone().add(d.clone().multiply(l.r).multiplyScalar(0.35)), gn = p.clone().sub(C).divide(E);
      if (gn.lengthSq() < 1e-4) gn.set(0, 1, 0);
      Lf.card(p, d.clone().lerp(gn.normalize(), 0.6).normalize(), Math.max(l.r.x, l.r.z) * 1.45 * Math.min(1, (l.r.y / l.r.x) * 1.1), (R() - 0.5) * 0.6, dense, { ph: R(), sw: sway(p), ao: occl(p) * 0.75, bias: bias - 0.12, bend: 0.7, aspect: Math.min(1.3, l.r.x / l.r.y) });
    }
    if (sprig !== undefined && !LOD) for (let i = 0; i < n * 0.2; i++) {
      const d = V(R() - 0.5, R() * 1.2 - 0.45, R() - 0.5).normalize(), p = l.c.clone().add(d.clone().multiply(l.r).multiplyScalar(1.05));
      if (!inside(p, l, 1.1)) Lf.card(p, d, cs * 0.8, R() * TAU, sprig, { ph: R(), sw: sway(p) + 0.08, ao: 1, bias: bias + 0.05, bend: 0.4 });
    }
  }
  Lf.atlas = 0; Lf.tr = 1;
}
const SETS = {
  meadow: { tiles: [TILE.leaf, TILE.leaf2, TILE.leaf], dense: TILE.leafDense, sprig: TILE.sprig },
  forest: { tiles: [TILE2.broad, TILE2.broad, TILE2.broadDense], dense: TILE2.broadDense, sprig: TILE2.tuft, atlas: 1 },
  autumn: { tiles: [TILE2.maple, TILE2.maple, TILE2.mapleDense], dense: TILE2.mapleDense, sprig: TILE2.mapleSprig, atlas: 1 },
  coast: { tiles: [TILE2.broad, TILE2.birch], dense: TILE2.broadDense, sprig: TILE2.tuft, atlas: 1 },
  cave: { tiles: [TILE.leaf, TILE.leaf2], dense: TILE.leafDense, sprig: TILE.sprig },
};

// A frond of paired leaflets, for palms and ferns made of solid blades.
function frond(Lf, base, a, len, lift, droop, c0, c1, { n = 9, w = 0.3, sw = 0.12, ph = 0, tr = 1 } = {}) {
  const d = dirA(a), s = dirA(a + 1.5708), pts = [base.clone()];
  for (let k = 1; k <= n; k++) { const el = lift - (k / n) * droop, p = pts[k - 1].clone().addScaledVector(d, (Math.cos(el) * len) / n); p.y += (Math.sin(el) * len) / n; pts.push(p); }
  Lf.use(0, c0, tr);
  for (let k = 1; k < n; k++) {
    const t = k / n, p = pts[k], T = pts[k + 1].clone().sub(pts[k - 1]).normalize(), wl = w * len * Math.sin(Math.PI * (0.15 + t * 0.8)), nrm = d.clone().multiplyScalar(0.4).setY(1).normalize();
    for (const e of [-1, 1]) {
      const m = p.clone().addScaledVector(s, e * wl * 0.55).addScaledVector(T, wl * 0.25); m.y -= wl * 0.05;
      const tip = p.clone().addScaledVector(s, e * wl).addScaledVector(T, wl * 0.6); tip.y -= wl * 0.4;
      const hw = (len / n) * 0.62;
      Lf.col = mixc(c0, c1, t * 0.6); const b0 = Lf.sv(p.clone().addScaledVector(T, -hw * 0.5), nrm, sw * t, ph, 0.6 + t * 0.4, 0.05), b1 = Lf.sv(p.clone().addScaledVector(T, hw * 0.5), nrm, sw * t, ph, 0.6 + t * 0.4, 0.05);
      Lf.col = mixc(c0, c1, 0.4 + t * 0.5); const m0 = Lf.sv(m.clone().addScaledVector(T, -hw), nrm, sw * t * 1.1, ph, 1, 0.12), m1 = Lf.sv(m.clone().addScaledVector(T, hw), nrm, sw * t * 1.1, ph, 1, 0.12);
      Lf.col = c1; const tp = Lf.sv(tip, nrm, sw * t * 1.3, ph, 1, 0.18);
      Lf.quad(b0, m0, m1, b1); Lf.tri(m0, tp, m1);
    }
  }
  Lf.col = c0;
  for (let k = 0; k < n; k++) { const o = s.clone().multiplyScalar(0.02 * len * (1 - k / n) + 0.005); Lf.quad(Lf.sv(pts[k].clone().sub(o), UP, (sw * k) / n, ph), Lf.sv(pts[k].clone().add(o), UP, (sw * k) / n, ph), Lf.sv(pts[k + 1].clone().add(o), UP, (sw * (k + 1)) / n, ph), Lf.sv(pts[k + 1].clone().sub(o), UP, (sw * (k + 1)) / n, ph)); }
  Lf.tr = 1;
}

// Hinge: rotate about an axis through pivot, then shift.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3();
function hinge(out, pivot, axis, ang, dx = 0, dy = 0, dz = 0) {
  out.makeTranslation(-pivot[0], -pivot[1], -pivot[2]);
  out.premultiply(_m.makeRotationFromQuaternion(_q.setFromAxisAngle(_a.set(axis[0], axis[1], axis[2]).normalize(), ang)));
  return out.premultiply(_m.makeTranslation(pivot[0] + dx, pivot[1] + dy, pivot[2] + dz));
}

// ---------- the spots ----------
const MAKE = {
  bush({ S, Lf, F, R, B, biome, v }) {
    if (B.cave) {
      // a thicket of glowing cave fronds
      cushion(S, R, B, 0, 0, 0.6, 0.14, 0.6, 4);
      const c0 = lin(0x24407a), c1 = lin(v ? 0xb080ff : 0x50e0d0);
      for (let i = 0; i < N(13); i++) { const inner = i > 8; frond(Lf, dirA(i * 2.4).multiplyScalar(0.1).setY(0.05), i * 2.4 + R() * 0.3, (inner ? 1.15 : 1.05) * (0.85 + R() * 0.3), inner ? 1.45 : 1.2, inner ? 0.9 : 1.5, c0, c1, { n: N(9), w: 0.26, sw: 0.1, ph: R(), tr: 1.7 }); }
      for (let i = 0; i < 6; i++) { const a = i * 1.1 + R(), p = dirA(a).multiplyScalar(0.25 + R() * 0.3).setY(0.7 + R() * 0.4); S.mat(c1, ST.gloss, { glow: 1.6 }).ball(p.x, p.y, p.z, 0.06, 0.07, 0.06, 7, 5); S.mat(c0, ST.plain, { glow: 0.2 }).tube([V(p.x * 0.2, 0, p.z * 0.2), V(p.x * 0.5, p.y * 0.6, p.z * 0.5), p], 0.015, { seg: 4, n: 3 }); }
      F.halo(0, 0.6, 0, 1.5, c1, 0.3); F.pool(0, 0, 1.8, c1, 0.25);
    } else {
      Lf.push(0, -0.06, 0, { s: 0.95 });
      if (biome === 'autumn') Lf.take(makeAutumnBush(v ? 1 : 0, LOD).leaf, { atlas: 1, sw: 1.6 });
      else Lf.take(makeBush(v ? 1 : 0, LOD).leaf, { sw: 1.6, pal: () => B.pal[v ? 1 : 0] });
      Lf.pop();
      // berries or blossoms mark it out from the ordinary undergrowth
      const on = (i, n, k = 1) => { const a = i * 2.4 + R() * 0.4, e = 0.15 + ((i * 0.618) % 1) * 1.1, d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); return [V(d.x * 0.98 * k, 0.5 + d.y * 0.72 * k, d.z * 0.98 * k), d]; };
      if (biome === 'meadow' || biome === 'coast') {
        const col = lin(biome === 'coast' ? (v ? 0xfff4e0 : 0xff9ad0) : v ? 0xffe14a : 0xff8aa8);
        for (let i = 0; i < N(16); i++) { const [p, d] = on(i, 16, 1.02); bloom(Lf, p, d.clone().setY(d.y + 0.3).normalize(), 0.11, col, lin(0xffc21a), { rot: R() * 6, sw: 0.06, ph: R() }); }
      } else {
        S.mat(B.berry, ST.gloss);
        for (let i = 0; i < N(11); i++) { const [p] = on(i, 11, 0.98); for (let k = 0; k < 3; k++) S.ball(p.x + (R() - 0.5) * 0.12, p.y + (R() - 0.5) * 0.1, p.z + (R() - 0.5) * 0.12, 0.055, 0.055, 0.055, 6, 4); }
      }
      if (biome === 'autumn') litter(Lf, R, B, 14, 0.9, 1.5);
      if (biome === 'forest') fern(Lf, B, 0.8, -0.4, 0.6);
    }
    F.shadow(0, 0, 1.35, 1.35, 0.4);
    return { h: 1.2, r: 0.95, out: [0, 0.8, 0], hand: 0.75, stand: 1.15, fx: 'leaf', act: 'rummage', spread: 0.7, shake: 0.05, cut: 0.5, sh: 0.5, push: 0.6 };
  },

  tree({ S, Lf, F, R, B, biome, v }) {
    const meta = { h: 4.6, r: 1.8, out: [0, 3.0, 0.6], hand: 1.1, stand: 0.85, fx: 'leaf', act: 'shake', spread: 0.25, shake: 0.035, cut: 0.9, sh: 1.1, tall: 1, glint: [0.3, 2.6, 1.5], fxR: 1.6 };
    F.shadow(0, 0, 1.6, 1.6, 0.35);
    if (biome === 'coast') {
      // leaning palm
      const c0 = lin(0x9a8268), c1 = lin(0xc0a888), top = V(0.7, 4.0, -0.3), cur = new THREE.CatmullRomCurve3([V(0, -0.3, 0), V(0.05, 1.2, 0), V(0.3, 2.7, -0.12), top]);
      const n = N(12);
      for (let i = 0; i < n; i++) {
        const a = cur.getPointAt(i / n), b = cur.getPointAt((i + 1) / n), r = lerp(0.3, 0.17, i / n) * (i === 0 ? 1.3 : 1), l = a.distanceTo(b);
        S.mat(c0, ST.bark).pushM(along(a, b.clone().sub(a)));
        S.lathe([[r * 0.92, -0.02, scl(c0, 0.8), 0.7], [r * 1.12, l * 0.8, c1, 1], [r * 0.9, l + 0.03, c0, 0.8]], N(10), { us: 1.5, vs: 0.5 });
        S.pop();
      }
      for (let i = 0; i < N(10); i++) frond(Lf, top, (i / N(10)) * TAU + R() * 0.3, 2.3 + R() * 0.5, i % 2 ? 0.75 : 0.4, 1.5, lin(0x2f7a44), lin(0xa8cc50), { n: N(12), w: 0.24, sw: 0.22, ph: R() });
      S.mat(0x6e5034, ST.plain); for (let i = 0; i < 4; i++) { const p = top.clone().add(dirA(i * 1.7).multiplyScalar(0.24)).setY(top.y - 0.2); S.ball(p.x, p.y, p.z, 0.15, 0.17, 0.15, 8, 6); }
      tuft(Lf, R, B, 0.4, 0.2, 8, 0.5);
      return { ...meta, out: [0.7, 3.6, 0.2], glint: [0.7, 3.6, 0.3] };
    }
    if (B.cave) {
      // a tree-sized glowcap
      const M = { cap: v ? 0x6a48c0 : 0x2a68c8, rim: v ? 0xd088f0 : 0x50e0d0, stem: 0xb0c0e0, gill: v ? 0xf0b8ff : 0x80ffe8, glow: 0.8 };
      const st = lin(M.stem), rim = lin(M.rim), cap = lin(M.cap), gill = lin(M.gill), top = V(0.25, 3.0, 0);
      S.mat(st, ST.bark, { glow: 0.15 }).tube([V(0, -0.3, 0), V(-0.05, 1, 0.05), V(0.15, 2.1, -0.05), top.clone().setY(3.3)], (t) => 0.24 * (1 + 0.9 * (1 - t) ** 4), { seg: N(12), n: 8, us: 2, col: (t) => mixc(st, rim, t * 0.4), ao: (t) => lerp(0.6, 1, smooth(0, 0.3, t)) });
      S.nat((G) => roots(G, R, 5, 0.3, 0.6, scl(st, 0.8), 0, () => [0, 0.8, 0, 0]), { st: ST.plain });
      S.push(top.x, top.y, top.z, { rz: -0.08 });
      const wob = (a, r, y) => [r * (1 + 0.05 * Math.sin(a * 5)), y + 0.1 * Math.sin(a * 3 + 1) * (r / 1.8)];
      S.mat(gill, ST.gills).lathe([[0.2, 0.25, scl(gill, 0.7), 0.7, 1.2], [1.0, 0.1, gill, 0.9, 1.3], [1.75, -0.15, gill, 1, 1.4]], N(24), { mod: wob, us: 1.2, vs: 1 });
      const prof = [[1.75, -0.15, rim, 1, 1.2], [1.9, -0.05, rim, 1, 1.2]];
      for (let i = 0; i <= 8; i++) { const t = 0.1 + (i / 8) * 0.9, a = t * 1.5708; prof.push([Math.max(0.001, 1.85 * Math.cos(a) * (1 - 0.15 * Math.sin(a * 2))), 1.4 * Math.sin(a), mixc(rim, cap, smooth(0, 0.6, t)), 1, lerp(1, 0.35, t)]); }
      S.mat(cap, ST.spots).lathe(prof, N(24), { mod: wob, us: 1.2, vs: 1 });
      S.mat(st, ST.plain, { glow: 0.2 }).lathe([[0.24, -0.7, st, 0.8], [0.5, -0.9, st, 0.9], [0.24, -0.5, st, 1]], 12);
      S.pop();
      for (let i = 0; i < 3; i++) { const d = dirA(i * 2.1 + 0.5); shroom(S, R, M, d.clone().multiplyScalar(0.65), d.clone().multiplyScalar(0.4), 0.7 - i * 0.15, { sides: 10 }); }
      F.halo(top.x, 3.3, 0, 3.2, rim, 0.3); F.pool(0, 0, 3.2, rim, 0.3);
      return { ...meta, fx: 'spore', fxC: [M.rim, M.gill], out: [0.3, 2.7, 0.8], glint: [0.3, 2.8, 1.4], shake: 0.025 };
    }
    // a young, round-crowned tree, small enough to shake
    const spec = { H: 5, fork: 1.9, r: 0.24, lean: 0.25, limbs: 4, spread: 1.05, rise: 1.15, lobe: [1.0, 0.85], top: 1.15, topY: 3.9 };
    const K = skeleton(spec, 4100 + v * 31 + biome.length), col = lin(B.bark);
    const attr = (t, p) => [0, lerp(1, 0.5, smooth(2.1, 3.2, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.6, p.y)), 0.5 * B.mossK * smooth(1.4, 0, p.y), 0];
    S.nat((G) => {
      natTube(G, K.trunk, (t) => spec.r * (1 + 0.6 * smooth(0.3, 0.05, t)) * lerp(1, 0.4, smooth(0.4, 1, t)), { seg: N(10), sides: N(11), col, attr, shape: (t, a) => 1 + 0.1 * Math.sin(a * 5 + t * 2) * (1.4 - t), uvScale: 1.4 });
      roots(G, R, 5, spec.r, 0.5, col, LOD, attr);
      for (const l of K.limbs) if (!(LOD && l.sub)) natTube(G, l.pts, (t) => l.r * lerp(1, 0.15, t), { seg: N(5), sides: N(6), col, attr, seed: R() });
    });
    const pals = biome === 'autumn' ? (v ? [12, 13] : [9, 10]) : biome === 'forest' ? [16, 15] : v ? [3, 1] : [1, 3];
    K.lobes.forEach((l, i) => { l.pal = pals[i % 3 === 1 ? 1 : 0]; });
    canopy(Lf, R, K.lobes, { ...SETS[biome], size: 0.95, density: 1.15, sway: (p) => K.sway(p) * 1.2 });
    // fruit or a ribbon tells this tree apart
    const fruit = biome === 'autumn' ? 0xd8342c : biome === 'forest' ? 0x8a5ad8 : v ? 0xffa030 : 0xe8402e;
    S.mat(fruit, ST.gloss);
    for (let i = 0; i < N(12); i++) {
      const l = K.lobes[i % (K.lobes.length - 2)], d = V(l.c.x, 0, l.c.z).normalize().applyAxisAngle(UP, (R() - 0.5) * 1.6); d.y = -0.5 + R() * 0.6; d.normalize();
      const p = l.c.clone().add(d.multiply(l.r).multiplyScalar(0.98));
      S.ball(p.x, p.y, p.z, 0.13, 0.12, 0.13, 8, 6);
    }
    dress(S, Lf, R, B, 0.6);
    return meta;
  },

  rock({ S, Lf, F, R, B, biome, v }) {
    const col = lin(B.rock), moss = 0.42 * B.mossK;
    rock(S, R, -0.08, 0.36, -0.05, 0.72, col, { sx: 1.15, sy: v ? 0.95 : 1.15, sz: 0.95, moss, cuts: 7, ry: 0.3 + v });
    rock(S, R, -0.72, 0.12, 0.25, 0.32, scl(col, 0.95), { sx: 1.2, sy: 0.8, moss, cuts: 4, tilt: 0.3 });
    // the loose stone that shifts aside
    S.part = 1; rock(S, R, 0.55, 0.2, 0.42, 0.36, scl(col, 1.08), { sx: 1.1, sy: 0.85, sz: 0.9, moss: moss * 0.8, cuts: 5, tilt: 0.2 }); S.part = 0;
    pebbles(S, R, B, 5, 0.8, 1.25, 0.08);
    if (biome === 'coast') {
      S.mat(0xe8e0d0, ST.plain); for (let i = 0; i < 9; i++) { const a = 2 + R() * 2.5, y = 0.15 + R() * 0.3; S.push(Math.cos(a) * 0.68 - 0.08, y, Math.sin(a) * 0.56 - 0.05); S.pushM(along(V(), V(Math.cos(a), 0.2, Math.sin(a)))); S.lathe([[0.06, -0.1], [0.035, 0.05], [0.015, 0.04, lin(0x6a645c)]], 6); S.pop(); S.pop(); }
      S.mat(0x4a7a48, ST.plain); for (let i = 0; i < 4; i++) { const a = 3.6 + i * 0.3; S.tube([V(Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.45), V(Math.cos(a) * 0.78 - 0.08, 0.5, Math.sin(a) * 0.66), V(Math.cos(a + 0.1) * 0.85 - 0.08, 0.05, Math.sin(a + 0.1) * 0.75)], (t) => 0.07 * (1 - t * 0.5), { seg: 5, n: 5, sq: 0.4 }); }
    } else if (B.cave) {
      const g = lin(v ? 0xa060ff : B.gem);
      for (let i = 0; i < 4; i++) shard(S, R, V(-0.3 + i * 0.12, 0.85 - i * 0.05, -0.1 + (i % 2) * 0.15), V(-0.4 + i * 0.3, 1, (R() - 0.5) * 0.6), 0.25 + R() * 0.2, 0.06, g, 0.9);
      F.halo(-0.1, 1.1, 0, 0.8, g, 0.25);
    } else dress(S, Lf, R, B, 0.85);
    F.shadow(0, 0.05, 1.3, 1.15, 0.45);
    return { h: 1.05, r: 0.85, out: [0.4, 0.4, 0.3], hand: 0.6, stand: 1.3, fx: 'dust', act: 'push', shake: 0.025, rest: 0.5, move: (m, k) => hinge(m, [0.55, 0, 0.42], [0.6, 0, -0.8], k * 0.45, k * 0.3, Math.sin(k * 3.14) * 0.06, k * 0.12) };
  },

  flowers({ S, Lf, F, R, B, biome, v }) {
    Lf.cast = 0;
    if (B.cave) {
      const cols = L(B.petals);
      for (let i = 0; i < N(13); i++) {
        const a = i * 2.4, d = 0.65 * Math.sqrt((i + 0.3) / 13), b = dirA(a).multiplyScalar(d).setY(-0.05), top = b.clone().addScaledVector(dirA(a), 0.12); top.y = 0.35 + R() * 0.35 + (0.6 - d) * 0.4;
        const ph = R(), c = cols[(i + v) % 3];
        stem(Lf, b, top, 0.014, B.grass[0], 0.08, ph);
        bloom(Lf, top, dirA(a).multiplyScalar(0.6).setY(1).normalize(), 0.14, c, lin(0xffffff), { cup: 0.6, sw: 0.08, ph, rot: R() * 6, tr: 2.2 });
        if (i % 4 === 0) F.halo(top.x, top.y, top.z, 0.5, c, 0.3);
      }
      F.pool(0, 0, 1.6, cols[v % 3], 0.25);
    } else {
      const [p0, p1] = v ? [B.flowers[1], B.flowers[0]] : B.flowers;
      Lf.push(0, 0, 0, { s: 1.2 }); Lf.take(makeFlowers(p0, LOD).leaf, { sw: 1.3 }); Lf.pop();
      Lf.push(0.45, 0, 0.3, { s: 0.85, ry: 2 }); Lf.take(makeFlowers(p1, LOD).leaf, { sw: 1.3 }); Lf.pop();
      Lf.push(-0.45, 0, -0.2, { s: 0.8, ry: 4 }); Lf.take(makeFlowers(p1, 1).leaf, { sw: 1.3 }); Lf.pop();
    }
    // a leafy bed under the blooms
    for (let i = 0; i < N(26); i++) { const a = i * 2.4, b = dirA(a).multiplyScalar(0.15 + R() * 0.6).setY(-0.05); Lf.use(0, B.grass[0], B.cave ? 1.3 : 1); Lf.blade(b, a + (R() - 0.5), 0.3 + R() * 0.25, 0.06, 0.7, 3, B.grass[0], B.grass[1], 0.07, R()); }
    Lf.tr = 1;
    F.shadow(0, 0, 1.1, 1.1, 0.25);
    return { h: 0.7, r: 0.85, out: [0, 0.4, 0], hand: 0.4, stand: 1.0, fx: 'petal', act: 'rummage', spread: 0.8, shake: 0.04, sh: 0.15, push: 2.2, flat: 1 };
  },

  grass({ S, Lf, F, R, B, biome, v }) {
    Lf.cast = 0;
    const [g0, g1] = B.grass, tr = B.cave ? 1.6 : 1, n = N(54);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R() * 0.5, d = 0.55 * Math.sqrt(R()), b = dirA(a).multiplyScalar(d).setY(-0.08);
      const h = (1.15 - d * 0.9) * (0.75 + R() * 0.4), k = 0.85 + R() * 0.3;
      Lf.use(0, g0, tr);
      Lf.blade(b, a + (R() - 0.5) * 0.8, h, 0.055 + R() * 0.02, 0.25 + d * 0.9 + R() * 0.2, 4, scl(g0, k), scl(g1, k), 0.13, R(), 0.05 + R() * 0.1);
    }
    // seed heads rise above the blades
    const head = lin({ meadow: 0xe8d890, forest: 0xc8d8a0, autumn: 0xf0d8a0, coast: 0xf4ecd0, cave: 0xa0f8ff }[biome]);
    for (let i = 0; i < N(8); i++) {
      const a = i * 2.4 + v, b = dirA(a).multiplyScalar(0.1 + R() * 0.25), top = b.clone().addScaledVector(dirA(a), 0.25 + R() * 0.2).setY(1.05 + R() * 0.35), ph = R();
      stem(Lf, b, top, 0.012, g1, 0.14, ph);
      const ax = top.clone().sub(b).normalize(), u = V(1, 0, 0).cross(ax).normalize(), w = ax.clone().cross(u);
      Lf.use(0, head, B.cave ? 2.4 : 0.8);
      const prof = [[0, 0.005], [0.06, 0.04], [0.16, 0.045], [0.26, 0.005]], first = Lf.n;
      prof.forEach(([t, r], q) => { for (let k = 0; k < 5; k++) { const an = (k / 5) * TAU, nn = u.clone().multiplyScalar(Math.cos(an)).addScaledVector(w, Math.sin(an)); Lf.sv(top.clone().addScaledVector(ax, t).addScaledVector(nn, r), nn.clone().setY(nn.y + 0.5), 0.14 + t * 0.2, ph, 1, 0.2); if (q) { const i0 = first + (q - 1) * 5 + k, i1 = first + (q - 1) * 5 + ((k + 1) % 5); Lf.quad(i0, i1, i1 + 5, i0 + 5); } } });
    }
    Lf.tr = 1;
    if (B.cave) { F.halo(0, 0.8, 0, 1.3, g1, 0.25); F.pool(0, 0, 1.5, g1, 0.2); }
    if (biome === 'coast') cushion(S, R, B, 0, 0, 0.8, 0.12, 0.8, 2);
    F.shadow(0, 0, 1.0, 1.0, 0.3);
    return { h: 1.1, r: 0.7, out: [0, 0.5, 0], hand: 0.55, stand: 0.95, fx: 'leaf', act: 'rummage', spread: 1.1, shake: 0.04, sh: 0.2, push: 2.5, flat: 1 };
  },

  stump({ S, Lf, F, R, B, biome, v }) {
    const col = lin(B.bark), inner = lin(B.wood), dark = lin(0x3a2c26), H = 0.78, r = 0.46, sides = N(22), ph = R() * 6 + v;
    const shape = (a, t) => 1 + 0.04 * Math.sin(a * 9) + 0.22 * (1 - t) ** 2.5 * Math.sin(a * 5 + ph);
    const rad = (t) => r * (1 + 0.45 * (1 - t) ** 3);
    // broken rim, lower at the front so the hollow shows
    const topY = (a) => H - 0.1 * Math.cos(a + 1.57) + 0.05 * Math.sin(a * 5 + ph) + 0.03 * Math.sin(a * 11);
    const P = (a, t, k = 1) => { const rr = rad(t) * shape(a, t) * k; return V(Math.cos(a) * rr, lerp(-0.3, topY(a), t), -Math.sin(a) * rr); };
    S.mat(col, ST.bark, { moss: 0.55 * B.mossK });
    S.grid(sides, 6, (u, t, o) => { const a = u * TAU; o.p = P(a, t); o.ao = lerp(0.55, 1, smooth(0, 0.5, t)); o.uv = [u * 3 + ph, o.p.y / 2]; }, { wrap: true });
    S.mat(inner, ST.rings);
    S.grid(sides, 2, (u, t, o) => { const a = u * TAU, k = lerp(1, 0.7, t); o.p = P(a, 1, k); o.p.y += Math.sin(t * 3.14) * 0.03; o.uv = [o.p.x / r, o.p.z / r]; o.c = t === 0 ? scl(col, 0.9) : inner; }, { wrap: true });
    S.mat(dark, ST.bark);
    S.grid(sides, 4, (u, t, o) => { const a = u * TAU; o.p = P(a, 1, lerp(0.7, 0.55, t)); o.p.y = lerp(o.p.y, 0.15, t); o.c = mixc(scl(inner, 0.6), dark, smooth(0, 0.5, t)); o.ao = lerp(0.9, 0.2, t); o.uv = [u * 2, t * 0.4]; }, { wrap: true });
    S.mat(dark, ST.soil, { ao: 0.3 }).lathe([[0.3, 0.17], [0.001, 0.2]], 10);
    S.nat((G) => roots(G, R, 5, 0.42, 0.45, col, LOD, (t, p) => [0, lerp(0.65, 1, smooth(-0.1, 0.3, p.y)), 0.4 * B.mossK, 0], ph));
    if (biome !== 'coast') {
      shelf(S, B, V(0.47, 0.45, -0.05), V(1, 0, -0.1).normalize(), 1.0);
      cushion(S, R, B, -0.5, 0.35, 0.35, 0.13, 0.3);
      for (let i = 0; i < 3; i++) { const d = dirA(2.3 + i * 0.35); shroom(S, R, B.shroom, d.clone().multiplyScalar(0.72 + (i % 2) * 0.12), d.clone().multiplyScalar(0.4), 0.34 - i * 0.07, { sides: 9 }); }
      if (B.cave) F.halo(-0.5, 0.3, 0.5, 0.8, lin(B.shroom.rim), 0.3);
    }
    dress(S, Lf, R, B, 0.8);
    F.shadow(0, 0, 1.15, 1.15, 0.45);
    return { h: 0.9, r: 0.6, out: [0, 0.6, 0], hand: 0.8, stand: 1.0, fx: 'chip', act: 'reach', shake: 0.02, glint: [0, 0.95, 0.1] };
  },

  log({ S, Lf, F, R, B, biome, v }) {
    const col = lin(B.bark), inner = lin(B.wood), dark = lin(0x3a2c26), len = 2.1, r = 0.42, sides = N(18), ph = R() * 6 + v;
    // lies across the view, its open end turned toward the front right
    const yaw = 0.75;
    S.push(0, 0, 0, { ry: yaw });
    const axis = (t) => V(Math.sin(t * 2.6 + ph) * 0.07, r * 0.82 + 0.03 * Math.sin(t * 3 + ph), (t - 0.5) * len);
    const rad = (t) => r * lerp(0.88, 1.08, t);
    const shape = (a, t) => 1 + 0.05 * Math.sin(a * 7 + ph + t * 1.5) + 0.025 * Math.sin(a * 11 + t * 4);
    const jag = (a) => 0.06 + 0.12 * Math.max(0, Math.sin(a * 3 + ph)) + 0.06 * Math.max(0, Math.sin(a * 7));
    const P = (t, a, k = 1) => { const c = axis(t), rr = rad(t) * shape(a, t) * k; return V(c.x + Math.sin(a) * rr, c.y + Math.cos(a) * rr, c.z + (t > 0.99 ? jag(a) - 0.08 : 0)); };
    S.mat(col, ST.bark, { moss: 0.42 * B.mossK });
    S.grid(sides, N(8), (u, t, o) => { const a = u * TAU; o.p = P(t, a); o.ao = lerp(0.5, 1, smooth(-0.8, 0.3, Math.cos(a))); o.uv = [u * 3 + ph, t * 1.1]; }, { wrap: true, flip: true });
    S.mat(inner, ST.rings);
    S.grid(sides, 1, (u, t, o) => { const a = u * TAU, c = axis(1); o.p = P(1, a, lerp(1, 0.72, t)); o.n = V(0, 0, 1); o.uv = [(o.p.x - c.x) / r, (o.p.y - c.y) / r]; o.c = t ? inner : scl(col, 0.9); }, { wrap: true, flip: true });
    S.mat(dark, ST.bark);
    S.grid(sides, 4, (u, t, o) => { const a = u * TAU; o.p = P(lerp(1, 0.45, t), a, lerp(0.72, 0.6, t)); o.c = mixc(scl(inner, 0.6), dark, smooth(0, 0.5, t)); o.ao = lerp(0.9, 0.2, t); o.uv = [u * 2, t * 0.5]; }, { wrap: true, flip: true });
    const cap = (t, k, c, nz, ao) => { const cc = axis(t); S.mat(c, ST.rings, { ao }); const ci = S.v(cc.x, cc.y, cc.z, 0, 0, nz, 0, 0); for (let i = 0; i <= sides; i++) { const p = P(t, (i / sides) * TAU, k); S.v(p.x, p.y, p.z, 0, 0, nz, (p.x - cc.x) / r, (p.y - cc.y) / r); if (i) nz > 0 ? S.idx.push(ci, ci + i + 1, ci + i) : S.idx.push(ci, ci + i, ci + i + 1); } };
    cap(0.46, 0.66, dark, 1, 0.25); cap(0, 1, inner, -1, 1);
    // branch stubs
    for (const [t, a, l, w] of [[0.3, 0.7, 0.4, 0.11], [0.62, -0.9, 0.3, 0.1]]) {
      const c = axis(t), d = V(Math.sin(a), Math.cos(a), 0.5).normalize(), e = c.clone().addScaledVector(d, rad(t) + l);
      S.mat(col, ST.bark, { moss: 0.2 * B.mossK }).tube([c, c.clone().lerp(e, 0.55), e], (q) => w * lerp(1.3, 0.7, q), { seg: 7, n: 3, cap: false });
      S.mat(inner, ST.rings).pushM(along(e, d)); S.grid(7, 1, (u, q, o) => { o.p.set(Math.cos(u * TAU) * w * 0.7 * (1 - q), 0, -Math.sin(u * TAU) * w * 0.7 * (1 - q)); o.n = UP; o.uv = [o.p.x / w, o.p.z / w]; }, { wrap: true }); S.pop();
    }
    if (biome !== 'coast') {
      // moss blanket
      const m0 = lin(B.moss[0]), m1 = lin(B.moss[1]);
      S.mat(m0, ST.moss, { glow: B.cave ? 0.15 : 0 });
      S.grid(6, N(14), (q, u, o) => {
        const t = lerp(0.05, 0.8, u), env = Math.sin(Math.PI * u) ** 0.5 * (0.7 + 0.3 * Math.sin(u * 9 + ph)), hem = 0.3 + 0.9 * env + 0.1 * Math.abs(Math.sin(u * 20)) * env, s = q * 2 - 1, th = (1 - s * s) * env;
        o.p = P(t, s * hem - 0.15, 1.0 + th * (0.14 + 0.05 * Math.sin(u * 17 + s * 3)) - (th < 0.05 ? 0.04 : 0)); o.c = mixc(m0, m1, th); o.ao = 0.7 + 0.3 * th;
      }, { flip: true });
      shelf(S, B, axis(0.5).add(V(-0.4, 0.05, 0)), V(-1, 0, 0), 0.9);
      for (let i = 0; i < 2; i++) shroom(S, R, B.shroom, axis(0.25 + i * 0.12).add(V(0.45, -0.33, 0)), V(0.4, 0, 0), 0.32 - i * 0.1, { sides: 9 });
    } else {
      cushion(S, R, B, 0.3, -0.4, 0.5, 0.16, 0.8, 2);
    }
    S.pop();
    const mouth = axis(1).applyAxisAngle(UP, yaw);
    if (B.cave) F.halo(mouth.x * 0.3 + 0.3, 0.4, mouth.z * 0.3, 0.9, lin(B.shroom.rim), 0.25);
    dress(S, Lf, R, B, 0.9);
    F.shadow(0, 0, 1.4, 1.4, 0.4);
    return { h: 0.85, r: 0.9, out: [mouth.x, 0.4, mouth.z], hand: 0.45, stand: 1.45, front: [mouth.x * 1.5, mouth.z * 1.5], fx: 'chip', act: 'reach', shake: 0.02, glint: [mouth.x, 0.45, mouth.z] };
  },

  crate({ S, Lf, F, R, B, biome, v }) {
    const w = 0.95, h = 0.78, d = 0.8, base = lin(B.plank), fr = scl(base, 0.78), iron = lin(0x4e5260), t = 0.05;
    const tone = () => scl(base, 0.85 + R() * 0.3);
    const pl = (x, y, z, a, b, c, col = tone(), o = {}) => S.mat(col, ST.plank, o).box(x, y, z, a, b, c, 0.012, { uo: R() * 3, vo: R() * 3 });
    S.mat(0x3a2a20, ST.plain, { ao: 0.4 }).box(0, 0.06, 0, w - 0.06, 0.08, d - 0.06, 0);
    const rows = 4, ph = (h - 0.04) / rows;
    for (let i = 0; i < rows; i++) {
      const y = 0.04 + ph * (i + 0.5);
      for (const s of [-1, 1]) { pl(0, y, s * (d / 2 - t / 2 - 0.02), w - 0.04, ph - 0.012, t); pl(s * (w / 2 - t / 2 - 0.02), y, 0, t, ph - 0.012, d - 0.1); }
    }
    // dark lining
    S.mat(0x4a3628, ST.plain, { ao: 0.35 });
    for (const s of [-1, 1]) { S.box(0, h / 2, s * (d / 2 - 0.08), w - 0.14, h - 0.1, 0.01, 0); S.box(s * (w / 2 - 0.08), h / 2, 0, 0.01, h - 0.1, d - 0.14, 0); }
    // frame
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pl(sx * (w / 2 - 0.04), h / 2, sz * (d / 2 - 0.04), 0.11, h + 0.02, 0.11, fr);
    for (const s of [-1, 1]) for (const y of [0.07, h - 0.06]) { pl(0, y, s * (d / 2 - 0.01), w - 0.1, 0.11, 0.05, fr); pl(s * (w / 2 - 0.01), y, 0, 0.05, 0.11, d - 0.1, fr); }
    for (const s of [-1, 1]) { S.push(0, h / 2, s * (d / 2 - 0.015), { rz: 0.62 * s }); pl(0, 0, 0, 0.95, 0.1, 0.04, fr); S.pop(); }
    S.mat(iron, ST.metal);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.06, h - 0.05]) S.box(sx * (w / 2 - 0.04), y, sz * (d / 2 - 0.04), 0.125, 0.1, 0.125, 0.01);
    // straw inside
    S.mat(0xd8b860, ST.soil, { ao: 0.7 }).ball(0, h - 0.3, 0, w * 0.4, 0.12, d * 0.38, 10, 5);
    // a painted band or rope marks the crate
    if (biome === 'coast' || v) { S.mat(0xc8b088, ST.cloth); for (const x of [-0.22, 0.22]) for (const s of [-1, 1]) S.box(x, h / 2, s * (d / 2 + 0.02), 0.04, h, 0.03, 0.01); }
    else { S.mat(B.cloth, ST.plain); S.push(0, h / 2, d / 2 + 0.012, { rx: 1.5708 }); S.lathe([[0.13, 0], [0.13, 0.012], [0.001, 0.012]], 14); S.mat(0xf4ecd8, ST.plain).lathe([[0.07, 0.012], [0.07, 0.018], [0.001, 0.018]], 12); S.pop(); }
    S.ground(0.35, 0.65);
    // lid
    S.part = 1;
    for (let i = 0; i < 4; i++) pl(0, h + 0.03, -d / 2 + (d / 4) * (i + 0.5), w + 0.04, 0.055, d / 4 - 0.01, tone(), { moss: biome === 'forest' ? 0.3 : 0 });
    for (const x of [-0.3, 0.3]) pl(x, h + 0.075, 0, 0.1, 0.04, d - 0.04, fr);
    S.part = 0;
    if (biome === 'coast') cushion(S, R, B, -0.4, -0.2, 0.45, 0.14, 0.5, 2);
    if (B.cave) { S.mat(0xffb050, ST.gloss, { glow: 1.5 }).box(w / 2 + 0.16, 0.14, 0.2, 0.12, 0.16, 0.12, 0.02); S.mat(iron, ST.metal).box(w / 2 + 0.16, 0.24, 0.2, 0.16, 0.04, 0.16, 0.01).box(w / 2 + 0.16, 0.04, 0.2, 0.16, 0.05, 0.16, 0.01); F.halo(w / 2 + 0.16, 0.16, 0.2, 0.7, lin(0xffa848), 0.4); }
    dress(S, Lf, R, B, 0.7);
    F.shadow(0, 0, 0.95, 0.85, 0.5);
    return { h: 0.9, r: 0.6, out: [0, 0.65, 0], hand: 0.8, stand: 0.95, fx: 'dust', act: 'lift', shake: 0.03, rest: 1, glint: [0.2, 0.85, 0.42],
      move: (m, k) => hinge(m, [0, h, -d / 2], [1, 0, 0], -k * 1.9, 0, Math.sin(Math.min(k, 1) * 3.14) * 0.12, -k * 0.05) };
  },

  barrel({ S, Lf, F, R, B, biome, v }) {
    const base = lin(B.plank), iron = lin(0x55586a), h = 0.95, rAt = (t) => 0.31 + 0.08 * Math.sin(t * Math.PI), n = 12;
    for (let i = 0; i < n; i++) {
      S.mat(scl(base, 0.82 + R() * 0.32), ST.plank);
      const o0 = R() * 3;
      S.grid(2, 6, (u, t, o) => { const a = ((i + u) / n) * TAU, r = rAt(t) - (u === 0.5 ? 0 : 0.012); o.p.set(Math.cos(a) * r, t * h, -Math.sin(a) * r); o.uv = [u * 0.2 + o0, t * h + o0]; });
    }
    S.mat(0x3a2a20, ST.plain, { ao: 0.4 }).lathe([[0.3, h], [0.3, h - 0.3], [0.001, h - 0.3]], n);
    S.mat(scl(base, 0.8), ST.plain).lathe([[0.32, h - 0.01], [0.315, h + 0.005], [0.28, h + 0.005], [0.28, h - 0.1]], n);
    S.mat(iron, ST.metal);
    for (const t of [0.14, 0.32, 0.68, 0.86]) { const r = rAt(t) + 0.012, y = t * h; S.lathe([[r - 0.01, y - 0.035], [r + 0.005, y - 0.03], [r + 0.005, y + 0.03], [r - 0.01, y + 0.035]], N(16)); }
    S.mat(B.cloth, ST.plank).lathe([[rAt(0.44) + 0.006, 0.44 * h], [rAt(0.5) + 0.006, 0.5 * h], [rAt(0.56) + 0.006, 0.56 * h]], N(16));
    S.mat(0xd8b860, ST.soil, { ao: 0.7 }).ball(0, h - 0.25, 0, 0.28, 0.08, 0.28, 8, 4);
    S.ground(0.35, 0.65);
    S.part = 1;
    S.mat(scl(base, 1.05), ST.plank).grid(N(14), 1, (u, t, o) => { const a = u * TAU, r = 0.33 * (1 - t); o.p.set(Math.cos(a) * r, h + 0.04, -Math.sin(a) * r); o.n = UP; o.uv = [o.p.x * 2, o.p.z]; }, { wrap: true });
    S.mat(scl(base, 0.8), ST.plank).lathe([[0.001, h], [0.33, h], [0.33, h + 0.04]], N(14));
    S.mat(scl(base, 0.75), ST.plank).box(0, h + 0.055, 0, 0.5, 0.03, 0.08, 0.01);
    S.part = 0;
    dress(S, Lf, R, B, 0.55);
    F.shadow(0, 0, 0.75, 0.75, 0.5);
    return { h: 1.0, r: 0.45, out: [0, 0.85, 0], hand: 0.95, stand: 0.85, fx: 'dust', act: 'lift', shake: 0.04, rest: 1, move: (m, k) => hinge(m, [0, h, -0.33], [1, 0, 0], -k * 1.7, 0, Math.sin(Math.min(k, 1) * 3.14) * 0.15, -k * 0.06) };
  },

  crystal({ S, Lf, F, R, B, biome, v }) {
    const alt = { meadow: 0xff8ab0, forest: 0x50d8e0, autumn: 0xffc040, coast: 0x70f0c0, cave: 0xa060ff }[biome];
    const col = lin(v ? alt : B.gem), col2 = mixc(col, lin(v ? B.gem : alt), 0.35), g = B.cave ? 1.1 : 0.9;
    rock(S, R, 0, 0.1, 0, 0.6, scl(lin(B.rock), 0.85), { sx: 1.2, sy: 0.6, sz: 1.1, moss: 0.3 * B.mossK, cuts: 5 });
    rock(S, R, 0.5, 0.05, 0.3, 0.25, lin(B.rock), { moss: 0, cuts: 3 });
    shard(S, R, V(0, 0.2, -0.05), V(0.12, 1, -0.1), 1.35, 0.2, col, g);
    const set = [[0.4, 0.95, 0.15, 0.55], [1.7, 0.7, 0.13, 0.7], [2.6, 1.0, 0.16, 0.5], [3.7, 0.75, 0.13, 0.65], [4.7, 0.9, 0.14, 0.55], [5.6, 0.55, 0.11, 0.85], [1.1, 0.45, 0.1, 1.0], [3.2, 0.4, 0.09, 1.1]];
    set.forEach(([a, l, r, lean], i) => { const d = dirA(a + v); shard(S, R, d.clone().multiplyScalar(0.18 + lean * 0.15).setY(0.2), d.clone().multiplyScalar(lean).setY(1), l * (0.9 + R() * 0.2), r, i % 2 ? col2 : col, g); });
    // one loose shard in front
    S.part = 1; shard(S, R, V(0.1, 0.12, 0.45), V(0.2, 1, 0.7), 0.5, 0.11, col2, g); S.part = 0;
    for (let i = 0; i < 4; i++) { const d = dirA(R() * TAU); shard(S, R, d.clone().multiplyScalar(0.75 + R() * 0.25), d.clone().multiplyScalar(0.5).setY(1), 0.18 + R() * 0.15, 0.05, col, g); }
    F.halo(0, 0.8, 0, 1.7, col, B.cave ? 0.4 : 0.3); F.pool(0, 0, 2.0, col, B.cave ? 0.35 : 0.18); F.shadow(0, 0, 1.0, 1.0, 0.35);
    if (!B.cave) tuft(Lf, R, B, -0.6, -0.3, 6, 0.35);
    return { h: 1.4, r: 0.7, out: [0.1, 0.5, 0.4], hand: 0.6, stand: 1.15, fx: 'spark', fxC: [v ? alt : B.gem, 0xffffff], act: 'reach', shake: 0.02, rest: 0.6, move: (m, k) => hinge(m, [0.1, 0.1, 0.45], [1, 0, -0.4], k * 0.6) };
  },

  mushroom({ S, Lf, F, R, B, biome, v }) {
    let M = B.shroom;
    if (v) M = B.cave ? { ...M, cap: 0x6a48c0, rim: 0xd088f0, stem: 0xc8b8e8, gill: 0xf0b8ff } : biome === 'forest' ? BIOMES.cave.shroom : biome === 'autumn' ? { ...M, cap: 0xc8642c, rim: 0xf0c070 } : biome === 'coast' ? { ...M, cap: 0xe8a888 } : { ...M, cap: 0xe07a2c, rim: 0xf4c060 };
    cushion(S, R, B, 0, 0, 0.7, 0.12, 0.65, 4);
    const big = shroom(S, R, M, V(0, 0.05, -0.05), V(0.05, 0, 0.08), 1.25, { split: true, sides: 18 });
    [[0.48, 0.2, 0.7], [-0.42, 0.3, 0.55], [0.15, -0.5, 0.48], [-0.45, -0.3, 0.36], [0.2, 0.55, 0.28]].forEach(([x, z, h]) => shroom(S, R, M, V(x, 0.03, z), V(x * 0.9, 0, z * 0.9), h, { sides: h > 0.5 ? 12 : 9 }));
    if (M.glow) { const c = lin(M.rim); F.halo(big.c.x, big.c.y, big.c.z, 1.6, c, 0.35); F.pool(0, 0, 2, c, 0.3); }
    else if (biome !== 'coast') tuft(Lf, R, B, -0.6, 0, 6, 0.3);
    F.shadow(0, 0, 1.05, 1.05, 0.4);
    const pv = [big.top.x, big.top.y, big.top.z - 0.3];
    return { h: 1.25, r: 0.7, out: [big.top.x, big.top.y, big.top.z + 0.1], hand: 0.8, stand: 1.1, fx: 'spore', fxC: [M.gill, M.rim], act: 'lift', shake: 0.05, rest: 0, glint: [0.2, big.top.y - 0.05, 0.6],
      move: (m, k) => hinge(m, pv, [1, 0, 0], -k * 0.75, 0, k * 0.18, 0) };
  },

  shell({ S, Lf, F, R, B, biome, v }) {
    const [c0, c1, c2] = L(B.shell), hingeZ = -0.38;
    // one scallop valve; up = 1 for the lid
    const valve = (up, s = 1) => {
      const ribs = 11, span = 1.25;
      const P = (u, t, inner) => {
        const a = (u * 2 - 1) * span, rib = Math.cos((u * ribs) * TAU), edge = 0.92 * (1 - 0.28 * Math.abs(u * 2 - 1) ** 2) + rib * 0.025 * t;
        const rr = t * edge * s, dome = Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.92) * 0.3 * s * (1 - 0.5 * Math.abs(u * 2 - 1) ** 2);
        return V(Math.sin(a) * rr, (dome + rib * 0.028 * t * s + 0.02 - (inner ? 0.04 : 0)) * up, Math.cos(a) * rr);
      };
      S.mat(c0, ST.ribs, { glow: B.cave ? 0.15 : 0 });
      S.grid(N(44), N(8), (u, t, o) => { o.p = P(u, t, false); const rib = Math.cos(u * ribs * TAU) * 0.5 + 0.5; o.c = mixc(mixc(c1, c0, smooth(0, 0.5, t)), c1, (1 - rib) * 0.6 + smooth(0.8, 1, t) * 0.5); o.ao = 0.8 + rib * 0.2; o.uv = [u, t]; }, { flip: up > 0 });
      S.mat(c2, ST.gloss, { glow: B.cave ? 0.3 : 0 });
      S.grid(N(22), 4, (u, t, o) => { o.p = P(u, t, true); o.c = mixc(mixc(c2, c1, 0.35), c2, t); o.ao = 0.6 + 0.4 * t; }, { flip: up < 0 });
      // ears by the hinge
      S.mat(c1, ST.ribs); for (const e of [-1, 1]) S.box(e * 0.14 * s, 0.01 * up, 0.03, 0.2 * s, 0.04, 0.14 * s, 0.015);
    };
    const y0 = 0.2;
    S.push(0, y0, hingeZ, { rx: -0.08 }); S.push(0, 0, 0, { sy: 0.6 }); valve(-1); S.pop(); S.pop();
    S.part = 1; S.push(0, y0 + 0.03, hingeZ, { rx: -0.08 }); valve(1); S.pop(); S.part = 0;
    // bed of sand or grit, with a few small companions
    const s0 = lin(B.soil[0]), s1 = lin(B.soil[1]);
    S.mat(s0, ST.soil).lathe([[0.95, -0.08, s0, 0.9], [0.75, 0.05, mixc(s0, s1, 0.6), 1], [0.4, 0.12, s1, 1], [0.001, 0.13, s1, 1]], N(16), { mod: (a, r, y) => [r * (1 + 0.1 * Math.sin(a * 3 + v)), y] });
    // starfish
    const star = lin(B.cave ? 0xc090ff : 0xf07a48);
    S.mat(star, ST.soil, { glow: B.cave ? 0.6 : 0 }).push(0.72, 0.07, 0.35, { ry: 0.4, rz: -0.15 });
    S.lathe([[0.2, 0], [0.17, 0.03], [0.08, 0.06, mixc(star, [1, 1, 1], 0.3)], [0.001, 0.07, mixc(star, [1, 1, 1], 0.4)]], 20, { mod: (a, r, y) => [r * (0.4 + 0.6 * Math.abs(Math.cos(a * 2.5)) ** 2), y] });
    S.pop();
    // little spiral shell
    S.mat(c1, ST.ribs).push(-0.7, 0.1, 0.3, { rz: 1.3, ry: 0.8 });
    S.lathe([[0.001, -0.1, c2], [0.09, -0.04, c0], [0.1, 0.02, c1], [0.07, 0.08, c0], [0.06, 0.12, c1], [0.035, 0.17, c0], [0.001, 0.24, c1]], 10);
    S.pop();
    pebbles(S, R, B, 4, 0.8, 1.1, 0.06);
    if (B.cave) F.halo(0, 0.4, 0, 1.1, c1, 0.3);
    F.shadow(0, 0.05, 1.0, 0.9, 0.35);
    return { h: 0.55, r: 0.6, out: [0, 0.3, 0.1], hand: 0.4, stand: 1.0, fx: 'dust', act: 'lift', shake: 0.04, rest: 0.55, glint: [0.1, 0.3, 0.55], move: (m, k) => hinge(m, [0, y0, hingeZ], [1, 0, 0], -k * 1.05) };
  },

  mound({ S, Lf, F, R, B, biome, v }) {
    const s0 = lin(B.soil[0]), s1 = lin(B.soil[1]), ph = R() * 6;
    const mod = (a, r, y) => [r * (1 + 0.1 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7)), y];
    S.cast = 0;
    S.mat(s0, ST.soil).lathe([[1.0, -0.08, s0, 0.9], [0.8, 0.08, mixc(s0, s1, 0.5), 1], [0.55, 0.16, s1, 1], [0.4, 0.12, s0, 0.8], [0.25, 0.04, scl(s0, 0.6), 0.5], [0.001, 0.03, scl(s0, 0.5), 0.4]], N(18), { mod });
    for (let i = 0; i < N(9); i++) { const a = R() * TAU, d = 0.6 + R() * 0.45, k = 0.05 + R() * 0.06; S.mat(mixc(s0, s1, R()), ST.soil).ball(Math.cos(a) * d, 0.04, Math.sin(a) * d, k * 1.2, k * 0.8, k, 6, 4); }
    S.cast = 1; S.part = 1;
    S.mat(s1, ST.soil).lathe([[0.62, 0.05, mixc(s0, s1, 0.7), 1], [0.45, 0.24, s1, 1], [0.22, 0.36, s1, 1], [0.001, 0.4, s1, 1]], N(16), { mod });
    // crossed sticks mark the spot
    S.mat(scl(lin(B.wood), 0.8), ST.bark);
    for (const e of [-1, 1]) { S.push(0, 0.39, 0, { ry: e * 0.7 + v }); S.box(0, 0, 0, 0.5, 0.04, 0.06, 0.015); S.pop(); }
    S.part = 0;
    if (biome !== 'coast') pebbles(S, R, B, 3, 0.9, 1.2, 0.08);
    if (B.cave) { shard(S, R, V(0.7, 0.05, -0.3), V(0.3, 1, 0), 0.25, 0.05, lin(B.gem)); F.halo(0.7, 0.2, -0.3, 0.5, lin(B.gem), 0.3); }
    else if (biome !== 'coast') tuft(Lf, R, B, -0.8, -0.4, 6, 0.3);
    F.shadow(0, 0, 1.15, 1.15, 0.25);
    return { h: 0.45, r: 0.8, out: [0, 0.2, 0], hand: 0.3, stand: 1.05, fx: 'dirt', act: 'dig', shake: 0.02, rest: 1, flat: 1, move: (m, k) => { const s = Math.max(0.001, 1 - Math.min(1, k)); return m.makeScale(1 - 0.3 * Math.min(1, k), s, 1 - 0.3 * Math.min(1, k)); } };
  },
};

const cache = new Map();
/** Shared geometry and staging data for one kind of spot. */
export function getModel(kind, biome, v = 0) {
  if (!Object.hasOwn(MAKE, kind)) kind = 'bush';
  if (!Object.hasOwn(BIOMES, biome)) biome = 'meadow';
  const key = `${kind}|${biome}|${v}`;
  let m = cache.get(key);
  if (m) return m;
  let seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 100003;
  const S = new Solid(), Lf = new Leaf(), F = new Fx(), B = BIOMES[biome];
  const meta = MAKE[kind]({ S, Lf, F, R: rng(seed), B, biome, v });
  F.q(0, 0, 0, 1, [1, 1, 1, 1], 3);
  m = { key, kind, biome, B, spread: 0, rest: 0, cut: 0, sh: 0.3, push: 0, glint: [0.15, meta.h * 0.85, meta.r * 0.6], ...meta, solid: S.done(), leaf: Lf.done(), fxs: F.done() };
  cache.set(key, m);
  return m;
}
export const KINDS = Object.keys(MAKE);
