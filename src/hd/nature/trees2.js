import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../core.js';
import { tube, V, UP, lin } from './geo.js';
import { LeafGeo2, WoodGeo, STYLE, TAU, dirA, grid, sweep } from './geo2.js';
import { TILE2 as T } from './atlas2.js';
import { roots, skeleton } from './trees.js';

const MAPLE = { tiles: [T.maple, T.maple, T.mapleDense], dense: T.mapleDense, far: T.mapleDense, sprig: T.mapleSprig };
const GINKGO = { tiles: [T.ginkgo, T.ginkgo, T.ginkgoDense], dense: T.ginkgoDense, far: T.far, sprig: T.tuft };
const BROAD = { tiles: [T.broad, T.broad, T.broadDense], dense: T.broadDense, far: T.far, sprig: T.tuft };
const BIRCH = { tiles: [T.birch, T.birch, T.broad], dense: T.broadDense, far: T.far, sprig: T.tuft };
const leaves = (S, lod) => ({ lod, tiles: S.tiles, dense: lod === 2 ? S.far : S.dense, sprig: S.sprig });
const lobe = (c, rx, ry, o = {}) => ({ c, r: V(rx, ry, rx), ...o });
const out = (W, L) => ({ wood: W.count ? W.build() : null, leaf: L.build() });

function fib(i, n, j = 0) {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j;
  return V(Math.cos(a) * r, y, Math.sin(a) * r);
}

// Fills lobes {c, r, pal} with leaf cards. Follows the original canopy() so both sets read alike.
// aoMin keeps undersides readable from below; mix scatters a second palette through a lobe.
function canopy(G, lobes, R, o) {
  const { lod = 0, size = 1.5, density = 1, tiles, dense, sprig, sway, global = 0.5, minY = -0.75, bend = 0.55, bias = 0, aoMin = 0.25, upright = 0, flat = 1.3 } = o;
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const l of lobes) { lo.min(l.c.clone().sub(l.r)); hi.max(l.c.clone().add(l.r)); }
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5);
  const k = [1, 1.5, 1.9][lod];
  const inside = (p, self, m) => { for (const l of lobes) { if (l === self) continue; const x = (p.x - l.c.x) / l.r.x, y = (p.y - l.c.y) / l.r.y, z = (p.z - l.c.z) / l.r.z; if (x * x + y * y + z * z < m) return true; } return false; };
  const occl = (p) => {
    let occ = 0;
    for (const l of lobes) {
      if (l.c.y - p.y < 0.2) continue;
      const dx = (l.c.x - p.x) / l.r.x, dz = (l.c.z - p.z) / l.r.z;
      occ += Math.max(0, 1 - (dx * dx + dz * dz) / 1.6) * 0.35;
    }
    const shell = p.clone().sub(C).divide(E).length();
    return clamp(1.05 - occ * 0.6 - Math.max(0, 0.8 - shell) * 0.8, aoMin, 1);
  };
  const rot = () => (upright ? (R() - 0.5) * 0.4 : R() * TAU);
  for (const l of lobes) {
    const base = l.pal || G.pal; G.pal = base;
    const area = (l.r.x * l.r.z + l.r.y * (l.r.x + l.r.z)) / 3, cs = size * k;
    const n = Math.max(lod === 2 ? 4 : 6, Math.round(((area * 12.5) / (cs * cs)) * 1.9 * density));
    const j = R() * 6, lb = (R() - 0.5) * 0.1;
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += (R() - 0.5) * 0.25; d.y += (R() - 0.5) * 0.25; d.z += (R() - 0.5) * 0.25; d.normalize();
      if (d.y < minY) continue;
      const rr = 0.72 + R() * 0.25 - (lod === 2 ? 0.08 : 0);
      const p = V(l.c.x + d.x * l.r.x * rr, l.c.y + d.y * l.r.y * rr, l.c.z + d.z * l.r.z * rr);
      if (inside(p, l, 0.7)) continue;
      const nn = d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global); nn.y += 0.12; nn.normalize();
      const hgt = (p.y - lo.y) / (hi.y - lo.y);
      if (l.mix) G.pal = R() < 0.22 ? l.mix : base;
      G.card(p, nn, cs * (0.8 + R() * 0.4), rot(), lod === 2 ? dense : tiles[(R() * tiles.length) | 0], { ph: R(), sw: sway(p) + 0.04, ao: occl(p), bias: bias + lb + (hgt - 0.5) * 0.16 + d.y * 0.03, bend, flip: R() < 0.5 });
    }
    G.pal = base;
    const nf = [5, 3, 2][lod];
    for (let i = 0; i < nf; i++) {
      const d = fib(i, nf, j + 1), p = V(l.c.x + d.x * l.r.x * 0.35, l.c.y + d.y * l.r.y * 0.35, l.c.z + d.z * l.r.z * 0.35);
      const gn = p.clone().sub(C).divide(E); if (gn.lengthSq() < 1e-4) gn.set(0, 1, 0); gn.normalize();
      const fs = Math.max(l.r.x, l.r.z) * (lod === 2 ? 1.7 : 1.45);
      G.card(p, d.clone().lerp(gn, 0.6).normalize(), fs * Math.min(1, (l.r.y / l.r.x) * 1.1), (R() - 0.5) * 0.6, dense, { ph: R(), sw: sway(p), ao: Math.max(aoMin * 0.9, occl(p) * 0.75), bias: bias - 0.12, bend: 0.7, aspect: Math.min(flat, l.r.x / l.r.y) });
    }
    if (sprig !== undefined && lod < 2) for (let i = 0; i < Math.round(n * 0.22); i++) {
      const d = V(R() - 0.5, R() * 1.2 - 0.45, R() - 0.5).normalize();
      const p = V(l.c.x + d.x * l.r.x * 1.05, l.c.y + d.y * l.r.y * 1.05, l.c.z + d.z * l.r.z * 1.05);
      if (inside(p, l, 1.1)) continue;
      const nn = d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global).normalize();
      G.card(p, nn, cs * 0.8, rot(), sprig, { ph: R(), sw: sway(p) + 0.08, ao: 1, bias: bias + 0.05, bend: 0.4 });
    }
  }
}

// Hanging curtain of fixed strips.
function hang(L, top, side, len, w, n, tile, { segs = 2, sw0 = 0.1, sw1 = 0.35, ao = 0.9, bias = 0, ph = 0, bulge = null, u0 = 0, u1 = 1 } = {}) {
  const rows = [];
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, c = top.clone(); c.y -= len * t;
    if (bulge) c.addScaledVector(bulge, Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5));
    rows.push({ c, s: side.clone().multiplyScalar(w * (1 - 0.25 * t)), n, t: 1 - t, sw: lerp(sw0, sw1, t), ao: lerp(ao * 0.85, ao, t), bias: bias + 0.06 - t * 0.1 });
  }
  L.strip(rows, tile, ph, u0, u1);
}

// ---------- autumn broadleaf ----------
const AUTUMN = [
  { H: 8, fork: 2.6, r: 0.4, lean: 0.4, pal: 9, alt: 10, bark: 0x8a6c58, limbs: 5, spread: 2.1, rise: 2.1, lobe: [1.7, 1.4], top: 1.9, topY: 6.4 },
  { H: 7.8, fork: 2.3, r: 0.46, lean: 0.6, pal: 10, alt: 9, bark: 0x86705c, limbs: 5, spread: 2.6, rise: 1.9, lobe: [1.75, 1.3], top: 2.0, topY: 6.1 },
  { H: 8.4, fork: 2.6, r: 0.38, lean: 0.5, pal: 11, alt: 9, bark: 0x806656, limbs: 5, spread: 1.9, rise: 2.2, lobe: [1.6, 1.45], top: 1.75, topY: 6.8 },
];
export const N_AUTUMN = AUTUMN.length;
export function makeAutumn(idx, lod) {
  const S = AUTUMN[idx], seed = 2100 + idx * 19, K = skeleton(S, seed), R = rng(seed + 1);
  const W = new WoodGeo(), L = new LeafGeo2(), col = lin(S.bark);
  const attr = (t, p) => [K.sway(p), lerp(1, 0.45, smooth(S.fork + 0.3, S.fork + 2.2, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), 0.3 * smooth(1.8, 0, p.y), 0];
  const fl = R() * 6;
  tube(W, K.trunk, (t) => S.r * (1 + 0.7 * smooth(0.3, 0.05, t)) * lerp(1, 0.4, smooth(0.4, 1, t)), { seg: [12, 5, 3][lod], sides: [12, 7, 5][lod], col, attr, shape: lod ? null : (t, a) => 1 + 0.12 * Math.sin(a * 5 + fl + t * 2) * (1.4 - t) });
  roots(W, R, 5, S.r, 0.85, col, lod, attr);
  for (const l of K.limbs) if (!(lod && l.sub)) tube(W, l.pts, (t) => l.r * lerp(1, 0.15, t), { seg: [7, 3, 2][lod], sides: [7, 5, 3][lod], col, attr, seed: R() });
  K.lobes.forEach((l, i) => { l.pal = i % 3 === 1 ? S.alt : S.pal; l.mix = l.pal === S.pal ? S.alt : S.pal; });
  canopy(L, K.lobes, rng(seed + 7 + lod), { ...leaves(MAPLE, lod), sway: K.sway, size: 1.4, density: 1.2, global: 0.42, minY: -0.8 });
  return out(W, L);
}

// ---------- Japanese maple: low, spreading, layered pads ----------
export const N_MAPLE = 2;
export function makeMaple(idx, lod) {
  const seed = 2300 + idx * 23, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x6e5652);
  const sway = (p) => 0.12 * Math.pow(clamp(p.y / 6, 0, 1.2), 2) + 0.025 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.55, smooth(2.5, 4.5, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.6, p.y)), 0.25 * smooth(1, 0, p.y), 0.2];
  const pal = idx ? 13 : 12, alt = idx ? 12 : 13, lobes = [];
  const a0 = R() * TAU, stems = idx ? 3 : 2;
  const fork = V(0.1, 0.9, 0);
  tube(W, [V(0, -0.6, 0), V(0, 0.3, 0), fork, V(0.12, 1.3, 0)], (t) => 0.3 * (1 + 0.6 * smooth(0.35, 0, t)) * lerp(1, 0.7, t), { seg: [6, 3, 2][lod], sides: [10, 6, 4][lod], col, attr });
  roots(W, R, 4, 0.28, 0.6, col, lod, attr);
  for (let i = 0; i < stems; i++) {
    const a = a0 + (i / stems) * TAU + (R() - 0.5) * 0.5, d = dirA(a), s = dirA(a + 1.57);
    const reach = 1.7 + R() * 0.4, h = 3.7 + R() * 0.3 + (i === 0 ? 0.3 : 0);
    const p1 = d.clone().multiplyScalar(0.5).addScaledVector(s, 0.2).setY(1.8), p2 = d.clone().multiplyScalar(reach * 0.7).addScaledVector(s, -0.2).setY(h - 0.9), end = d.clone().multiplyScalar(reach).setY(h);
    tube(W, [fork.clone().setY(0.6), p1, p2, end], (t) => lerp(0.21, 0.06, t), { seg: [9, 4, 2][lod], sides: [8, 5, 3][lod], col, attr, seed: R() });
    lobes.push(lobe(end.clone().add(V(0, 0.3, 0)), 1.5, 0.62, { pal }));
    for (const sd of [-1, 1]) {
      const b = a + sd * (0.75 + R() * 0.3), e2 = dirA(b).multiplyScalar(2.7 + R() * 0.4).setY(2.3 + R() * 0.5 + (sd > 0 ? 0.5 : 0));
      const st = p1.clone().lerp(p2, 0.5 + R() * 0.4);
      if (lod < 2) tube(W, [st, st.clone().lerp(e2, 0.55).add(V(0, -0.25, 0)), e2], (t) => lerp(0.11, 0.03, t), { seg: lod ? 2 : 5, sides: lod ? 4 : 6, col, attr });
      lobes.push(lobe(e2.clone().add(V(0, 0.2, 0)), 1.25 + R() * 0.2, 0.5, { pal: sd > 0 ? alt : pal }));
    }
  }
  const top = dirA(a0).multiplyScalar(0.5).setY(5.0);
  tube(W, [fork, V(-0.1, 2.8, 0.15), top], (t) => lerp(0.17, 0.05, t), { seg: [6, 3, 2][lod], sides: [7, 4, 3][lod], col, attr });
  lobes.push(lobe(top.clone().add(V(0, 0.3, 0)), 1.6, 0.65, { pal }));
  lobes.push(lobe(dirA(a0 + 2.5).multiplyScalar(1.2).setY(4.9), 1.2, 0.5, { pal: alt }));
  canopy(L, lobes, rng(seed + 3 + lod), { ...leaves(MAPLE, lod), sway, size: 1.0, density: 1.3, global: 0.3, minY: -0.5, bias: 0.03 });
  return out(W, L);
}

// ---------- ginkgo: upright leader with ascending tiers ----------
export const N_GINKGO = 2;
export function makeGinkgo(idx, lod) {
  const seed = 2500 + idx * 29, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x9a8670);
  const H = 9, sway = (p) => 0.15 * Math.pow(clamp(p.y / H, 0, 1.2), 2) + 0.02 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.5, smooth(3, 5, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), 0.25 * smooth(1.5, 0, p.y), 0];
  const ax = (y) => V(Math.sin(y * 0.5 + idx) * 0.15, y, Math.cos(y * 0.4) * 0.1 * (y / H));
  tube(W, [ax(-0.7), ax(1), ax(3), ax(5.5), ax(8)], (t) => lerp(0.36, 0.06, t) * (1 + 0.6 * smooth(0.15, 0, t)), { seg: [10, 4, 2][lod], sides: [10, 6, 4][lod], col, attr });
  roots(W, R, 5, 0.32, 0.7, col, lod, attr);
  const lobes = [], n = 13, a0 = R() * TAU, wide = idx ? 2.3 : 1.9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = a0 + i * 2.4, y = lerp(2.3, 6.2, t);
    const sp = wide * (1 - t * 0.62) * (0.85 + R() * 0.3), st = ax(y), end = st.clone().addScaledVector(dirA(a), sp); end.y += 1.2 + R() * 0.3;
    if (lod < 2 || i % 2 === 0) tube(W, [st, st.clone().lerp(end, 0.5).add(V(0, -0.15, 0)), end], (q) => lerp(0.15 - t * 0.06, 0.03, q), { seg: [5, 2, 1][lod], sides: [6, 4, 3][lod], col, attr });
    const s = lerp(1.35, 1.0, t) * (0.9 + R() * 0.2);
    lobes.push(lobe(end.clone().add(V(0, 0.25, 0)), s, s * 0.95, { pal: i % 5 === 2 ? 10 : 14 }));
  }
  lobes.push(lobe(ax(7.6), 1.05, 1.15, { pal: 14 }), lobe(ax(5.4), 1.5, 1.6, { pal: 14 }));
  canopy(L, lobes, rng(seed + 5 + lod), { ...leaves(GINKGO, lod), sway, size: 1.2, density: 1.2, global: 0.45, minY: -0.75 });
  return out(W, L);
}

// ---------- autumn bush ----------
export const N_AUTUMNBUSH = 3;
export function makeAutumnBush(idx, lod) {
  const R = rng(2700 + idx), L = new LeafGeo2(), pal = [9, 12, 10][idx], alt = [11, 13, 14][idx];
  const lobes = [lobe(V(0, 0.62, 0), 0.75, 0.6, { pal })];
  const n = 3 + idx;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(), s = 0.45 + R() * 0.15; lobes.push(lobe(dirA(a).multiplyScalar(0.5 + R() * 0.15).setY(0.38 + R() * 0.15), s, s * 0.85, { pal: i % 2 ? alt : pal })); }
  canopy(L, lobes, R, { ...leaves(idx === 2 ? GINKGO : MAPLE, lod ? 1 : 0), size: 0.62, density: 1.1, sprig: lod ? undefined : T.mapleSprig, sway: (p) => 0.05 * clamp(p.y, 0, 1.5), global: 0.55, minY: -0.5, bias: 0.02 });
  return { leaf: L.build() };
}

// ---------- birch ----------
export const N_BIRCH = 2;
export function makeBirch(idx, lod) {
  const seed = 2900 + idx * 31, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0xe8e4dc), twig = lin(0x6a5650);
  const H = 8.5, sway = (p) => 0.24 * Math.pow(clamp(p.y / H, 0, 1.2), 2) + 0.03 * Math.hypot(p.x, p.z) * smooth(2, 5, p.y);
  const attr = (t, p) => [sway(p), lerp(1, 0.7, smooth(4, 7, p.y)) * lerp(0.55, 1, smooth(0, 1.2, p.y)), 0, 0.3];
  const lobes = [], stems = idx ? 3 : 1, a0 = R() * TAU;
  for (let s = 0; s < stems; s++) {
    const d = dirA(a0 + (s / stems) * TAU), lean = stems > 1 ? 1.3 + R() * 0.5 : 0.5, h = H - (s ? 1.2 + R() : 0), r0 = stems > 1 ? 0.19 : 0.26;
    const ax = (y) => d.clone().multiplyScalar((stems > 1 ? 0.12 : 0) + lean * Math.pow(Math.max(y, 0) / h, 1.1)).addScaledVector(dirA(a0 + s * 2 + 1.57), Math.sin(y * 0.7 + s) * 0.12).setY(y);
    W.style = STYLE.birch;
    tube(W, [ax(-0.6), ax(1.5), ax(h * 0.45), ax(h * 0.7), ax(h - 0.8)], (t) => r0 * lerp(1, 0.15, t) * (1 + 0.4 * smooth(0.12, 0, t)), { seg: [12, 5, 3][lod], sides: [10, 6, 4][lod], col, attr, seed: R() * 3, uvScale: 1.6 });
    const nb = stems > 1 ? 4 : 9;
    for (let i = 0; i < nb; i++) {
      const t = i / nb, y = lerp(h * 0.36, h * 0.8, t), a = stems > 1 ? a0 + (s / stems) * TAU + (R() - 0.5) * 2.6 : a0 + i * 2.4;
      const sp = (stems > 1 ? 1.2 : 1.6) * (1 - t * 0.5) * (0.8 + R() * 0.4), st = ax(y), end = st.clone().addScaledVector(dirA(a), sp); end.y += 1.0 + R() * 0.4;
      W.style = STYLE.bark;
      if (lod < 2) tube(W, [st, st.clone().lerp(end, 0.55).add(V(0, 0.25, 0)), end], (q) => lerp(0.07, 0.02, q), { seg: lod ? 2 : 4, sides: lod ? 3 : 5, col: twig, attr });
      const k = 1.1 + R() * 0.3;
      lobes.push(lobe(end.clone().add(V(0, 0.2, 0)), k * 1.05, k * 1.05));
    }
    lobes.push(lobe(ax(h - 0.9), 1.0, 1.15));
  }
  L.pal = 18;
  const LR = rng(seed + 9 + lod);
  canopy(L, lobes, LR, { ...leaves(BIRCH, lod), sway, size: 1.2, density: 1.1, global: 0.4, minY: -0.7, bias: 0.04 });
  if (lod < 2) for (const l of lobes) for (let i = 0; i < (lod ? 1 : 3); i++) {
    const a = LR() * TAU, d = dirA(a), p = l.c.clone().addScaledVector(d, l.r.x * 0.75); p.y -= l.r.y * 0.2;
    hang(L, p, dirA(a + 1.57 + (LR() - 0.5)), 1.3 + LR() * 0.5, 0.5, d.clone().setY(0.3).normalize(), T.birchHang, { segs: lod ? 1 : 2, sw0: sway(p), sw1: sway(p) + 0.15, ph: LR(), bias: 0.02 });
  }
  return out(W, L);
}

// ---------- weeping willow ----------
// A curtain that leaves the crown, arches outward and falls.
function curtain(L, top, d, out, len, w, { segs = 4, sw0 = 0.1, sw1 = 0.5, ao = 1, bias = 0, ph = 0, twist = 0, tile = T.willow, u0 = 0, u1 = 1, nrm = null } = {}) {
  const side = V(-d.z, 0, d.x).applyAxisAngle(UP, twist), rows = [], base = nrm || d;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, arc = Math.sin(Math.min(1, t / 0.4) * Math.PI * 0.5);
    const c = top.clone().addScaledVector(d, out * arc - 0.15 * out * t * t);
    c.y -= len * (0.55 * t + 0.45 * t * t);
    rows.push({ c, s: side.clone().multiplyScalar(w * (0.7 + 0.4 * arc - 0.25 * t)), n: base.clone().setY(lerp(1.2, 0.1, Math.min(1, t * 2.2))).normalize(), t: 1 - t, sw: lerp(sw0, sw1, t * t * 0.6 + t * 0.4), ao: ao * lerp(1, 0.82, t), bias: bias + lerp(0.1, -0.1, t) });
  }
  L.strip(rows, tile, ph, u0, u1);
}

export const N_WILLOW = 2;
export function makeWillow(idx, lod) {
  const seed = 3100 + idx * 37, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x85725e);
  const sway = (p) => 0.14 * Math.pow(clamp(p.y / 8, 0, 1.2), 2) + 0.02 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.55, smooth(3, 5.5, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), 0.5 * smooth(2.5, 0, p.y), 0.3];
  const la = R() * TAU, ld = dirA(la), fork = ld.clone().multiplyScalar(idx ? 1.0 : 0.5).setY(2.7);
  tube(W, [V(0, -0.8, 0), V(0, 0.4, 0), ld.clone().multiplyScalar(0.15).addScaledVector(dirA(la + 1.57), 0.25).setY(1.5), fork, fork.clone().add(V(0, 0.8, 0))], (t) => 0.5 * (1 + 0.7 * smooth(0.3, 0.05, t)) * lerp(1, 0.5, smooth(0.5, 1, t)), { seg: [10, 5, 3][lod], sides: [12, 7, 5][lod], col, attr, twist: 1, shape: lod ? null : (t, a) => 1 + 0.14 * Math.sin(a * 5 + t * 2) });
  roots(W, R, 6, 0.48, 1.1, col, lod, attr);
  const C = fork.clone().setY(5.0);
  const heads = [{ c: C.clone().setY(6.6), r: 1.7, drop: 3.2, top: 1 }];
  const na = idx ? 5 : 6;
  for (let i = 0; i < na; i++) {
    const a = la + (i / na) * TAU + (R() - 0.5) * 0.5, d = dirA(a), sp = 2.2 + R() * 0.7, h = 5.5 + R() * 0.9 + (i % 2) * 0.3;
    const c = fork.clone().addScaledVector(d, sp).setY(h);
    const pts = [fork.clone().setY(2.4), fork.clone().addScaledVector(d, sp * 0.3).setY(4.2), fork.clone().addScaledVector(d, sp * 0.7).setY(h - 0.2), c.clone().addScaledVector(d, 0.7).setY(h - 0.5)];
    tube(W, pts, (t) => lerp(0.28, 0.05, t), { seg: [8, 4, 2][lod], sides: [7, 5, 3][lod], col, attr, seed: R() });
    heads.push({ c, r: 1.25 + R() * 0.3, drop: h - (0.9 + R() * 1.3), a });
  }
  L.pal = 17;
  const LR = rng(seed + 11 + lod);
  // soft domes
  canopy(L, heads.map((h) => lobe(h.c.clone().add(V(0, 0.15, 0)), h.r, h.r * 0.72)), LR, { lod, tiles: [T.willowTop, T.willowTop, T.birch], dense: lod === 2 ? T.far : T.broadDense, sway, size: 1.35, density: 0.95, global: 0.4, minY: -0.1, bias: 0.02, upright: 1 });
  for (const h of heads) {
    const n = h.top ? [10, 6, 4][lod] : [11, 7, 4][lod], hb = (LR() - 0.5) * 0.1;
    for (let i = 0; i < n; i++) {
      // outer heads hang mostly on their outward side
      const a = h.top ? (i / n) * TAU + LR() * 0.4 : h.a + ((i + LR() * 0.6) / n - 0.5) * 4.2;
      const d = dirA(a), outward = h.top ? 1 : Math.cos(a - h.a);
      const top = h.c.clone().addScaledVector(d, h.r * 0.55).setY(h.c.y + h.r * 0.45);
      const len = h.drop * (0.7 + LR() * 0.4) * (h.top ? 1 : lerp(0.6, 1, smooth(-0.5, 0.6, outward)));
      const w = [0.62, 0.85, 1.2][lod] * (0.85 + LR() * 0.3);
      const g = top.clone().sub(C).setY(0); if (g.lengthSq() > 1e-4) g.normalize();
      curtain(L, top, d, h.r * (h.top ? 0.9 : 0.75), len, w, { segs: [4, 3, 2][lod], sw0: sway(top), sw1: 0.55, ao: h.top ? 0.9 : lerp(0.6, 1, smooth(-0.6, 0.4, outward)), bias: hb + (LR() - 0.5) * 0.14, ph: LR(), twist: (LR() - 0.5) * 0.8, nrm: d.clone().lerp(g, 0.4).normalize() });
    }
  }
  // shaded inner skirt
  if (lod < 2) for (let i = 0; i < 10; i++) {
    const d = dirA((i / 10) * TAU + LR()), top = C.clone().addScaledVector(d, 1.0).setY(5.6);
    curtain(L, top, d, 0.8, 3.2 + LR(), 0.9, { segs: 2, sw0: 0.1, sw1: 0.3, ao: 0.45, bias: -0.2, ph: LR() });
  }
  return out(W, L);
}

// ---------- forest canopy tree ----------
export const N_CANOPY = 3;
export function makeCanopy(idx, lod) {
  const seed = 3300 + idx * 41, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin([0x8a7460, 0x80705e, 0x8e7a66][idx]);
  const sway = (p) => 0.2 * Math.pow(clamp((p.y - 3) / 11, 0, 1.2), 2) + 0.015 * Math.hypot(p.x, p.z) * smooth(6, 10, p.y);
  const fork = [7.8, 7.2, 8.4][idx];
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.6, smooth(fork, fork + 3, p.y)) * lerp(0.75, 1, smooth(-0.2, 1.2, p.y)) * clamp(1 + (m - 1) * 1.2, 0.8, 1.05), 0.4 + 0.25 * smooth(4, 0, p.y), 0.6];
  const la = R() * TAU, ld = dirA(la), sd = dirA(la + 1.57);
  const ax = (y) => ld.clone().multiplyScalar(0.7 * Math.max(y, 0) / fork).addScaledVector(sd, Math.sin(y * 0.5 + idx) * 0.35 * smooth(0, 3, y)).setY(y);
  const fl = R() * 6, len = fork + 2.8;
  tube(W, [ax(-1.2), ax(0.5), ax(3), ax(5.5), ax(fork), ax(fork + 1.6)], (t) => { const y = t * len - 1.2; return (0.7 + 0.5 * Math.exp(-Math.max(y, -0.5) / 1.0)) * lerp(1.05, 0.78, smooth(1, fork, y)) * lerp(1, 0.5, smooth(fork, fork + 1.6, y)); },
    { seg: [16, 6, 3][lod], sides: [18, 8, 5][lod], col, attr, twist: 0.8, uvScale: 0.7, shape: lod === 2 ? null : (t, a) => 1 + (0.07 + 0.2 * smooth(0.35, 0.1, t)) * Math.sin(a * 6 + fl + t * 2) });
  if (lod < 2) for (let i = 0; i < 6; i++) {
    const a = la + (i / 6) * TAU + R() * 0.4, l = 1.8 + R() * 0.9, P = (d, y, da = 0) => dirA(a + da).multiplyScalar(d).setY(y);
    sweep(W, [P(0.4, 1.8), P(0.95, 0.55), P(l * 0.75, 0.05, 0.1), P(l + 0.4, -0.4, 0.2)], (t, q) => { const r = lerp(0.36, 0.08, t); return [Math.cos(q) * r * 0.8, Math.sin(q) * r * lerp(1.6, 1, t)]; }, { seg: lod ? 3 : 7, sides: lod ? 4 : 7, col, attr, seed: R(), circ: 1 });
  }
  const lobes = [], nl = 5, spread = [4.0, 4.5, 3.7][idx], hangs = [];
  for (let i = 0; i < nl; i++) {
    const a = la + (i / nl) * TAU + (R() - 0.5) * 0.5, d = dirA(a), sp = spread * (0.85 + R() * 0.3);
    const st = ax(fork - 1.6 + R() * 1.8), end = ax(fork).addScaledVector(d, sp).setY(fork + 2.2 + R() * 1.8);
    const mid = st.clone().lerp(end, 0.5).add(V(0, -0.35, 0)).addScaledVector(dirA(a + 1.57), (R() - 0.5) * 0.8);
    tube(W, [st, st.clone().lerp(mid, 0.4).add(V(0, 0.1, 0)), mid, end], (t) => lerp(0.4, 0.08, t), { seg: [8, 3, 2][lod], sides: [8, 5, 3][lod], col, attr, seed: R() });
    lobes.push(lobe(end.clone().add(V(0, 0.5, 0)), 2.5, 1.6, { pal: i % 3 ? 16 : 15, mix: i % 3 ? 15 : 16 }));
    const e2 = end.clone().addScaledVector(dirA(a + 0.9), 2.0); e2.y -= 0.3 + R() * 1.2;
    if (!lod) tube(W, [mid, mid.clone().lerp(e2, 0.6), e2], (t) => lerp(0.2, 0.05, t), { seg: 4, sides: 5, col, attr });
    lobes.push(lobe(e2.clone().add(V(0, 0.3, 0)), 1.9, 1.25, { pal: 16 }));
    if (i % 2 === 0) lobes.push(lobe(mid.clone().lerp(end, 0.35).add(V(0, 0.5, 0)), 1.8, 1.15, { pal: 15 }));
    hangs.push([mid.clone().lerp(end, 0.25), a], [end.clone().add(V(0, -0.4, 0)), a + 0.4]);
  }
  const top = ax(fork).setY(12.2);
  tube(W, [ax(fork), ax(fork).lerp(top, 0.5), top], (t) => lerp(0.36, 0.1, t), { seg: [4, 2, 1][lod], sides: [7, 4, 3][lod], col, attr });
  lobes.push(lobe(top, 3.0, 1.7, { pal: 16 }));
  lobes.push(lobe(top.clone().addScaledVector(dirA(la + 1), 2.3).setY(11.8), 2.2, 1.4, { pal: 15 }));
  // a low side bough breaks up the long trunk
  if (idx > 0) {
    const y = idx === 1 ? 4.8 : 5.8, st = ax(y), e = st.clone().addScaledVector(sd, 3.0).setY(y + 1.8);
    tube(W, [st, st.clone().lerp(e, 0.5).add(V(0, -0.3, 0)), e], (t) => lerp(0.26, 0.06, t), { seg: [5, 2, 1][lod], sides: [6, 4, 3][lod], col, attr });
    lobes.push(lobe(e.clone().add(V(0, 0.3, 0)), 1.6, 1.05, { pal: 16 }), lobe(e.clone().addScaledVector(ld, 1.1).add(V(0, 0.1, 0)), 1.1, 0.8, { pal: 15 }));
  }
  canopy(L, lobes, rng(seed + 13 + lod), { ...leaves(BROAD, lod), sway, size: 1.9, density: 1.1, global: 0.42, minY: -0.85, aoMin: 0.5 });
  drape(L, hangs, rng(seed + 5), lod, sway, idx === 0 ? 0.8 : 0.5, 3.2);
  return out(W, L);
}

// Vines and moss beards under limbs.
function drape(L, hangs, R, lod, sway, chance, len) {
  for (const [p, a] of hangs) {
    const r = R(), l = len * (0.6 + R() * 0.8), w = 0.75 + R() * 0.45, ph = R(), vine = R() < 0.55;
    if (r > chance || lod === 2 || (lod === 1 && r > chance * 0.6)) continue;
    L.pal = vine ? 16 : 19;
    const n = dirA(a).setY(0.5).normalize();
    for (let k = 0; k < (lod ? 1 : 2); k++) hang(L, p.clone().add(V(0, -0.1, 0)), dirA(a + 1.57 + k * 1.3), l * (k ? 0.8 : 1), w, n, vine ? T.vine : T.moss, { segs: lod ? 1 : 3, sw0: sway(p), sw1: 0.4, ao: 0.95, bias: 0.05, ph: ph + k * 0.1 });
  }
}

// ---------- ancient forest tree ----------
export const N_ANCIENT = 2;
export function makeAncient(idx, lod) {
  const seed = 3500 + idx * 43, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(idx ? 0x8a7662 : 0x90785f);
  const sway = (p) => 0.22 * Math.pow(clamp((p.y - 5) / 13, 0, 1.2), 2) + 0.012 * Math.hypot(p.x, p.z) * smooth(6, 11, p.y);
  const mossSide = R() * TAU;
  const mossAt = (p, n) => 0.5 + 0.3 * Math.max(0, Math.cos(Math.atan2(n.z, n.x) - mossSide)) + 0.15 * smooth(4, 0, p.y) - 0.08 * Math.max(n.y, 0);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.65, smooth(8, 13, p.y)) * clamp(0.95 + (m - 1) * 0.9, 0.72, 1.05), mossAt(p, n), 1];
  const spine = new THREE.CatmullRomCurve3(idx ? [V(0, -2, 0), V(0, 1, 0), V(-1.0, 4, 0.5), V(0.2, 7, 0.9), V(0.8, 10.5, 0)] : [V(0, -2, 0), V(0, 1, 0), V(1.0, 4, -0.3), V(0.1, 7, -0.9), V(-0.4, 10.5, -0.2)], false, 'centripetal');
  const at = (y) => spine.getPoint(clamp((y + 2) / 12.5, 0, 1)).setY(y);
  const core = (y) => 1.5 + 0.9 * Math.exp(-Math.max(y, -1) / 1.7) + 0.25 * Math.exp(-((y - 8) ** 2) / 2) - 0.4 * smooth(8.5, 10.5, y);
  const a0 = R() * TAU, nb = 7, tw = idx ? -0.13 : 0.13;
  const fins = Array.from({ length: nb }, (_, i) => ({ a: a0 + (i / nb) * TAU + (R() - 0.5) * 0.3, len: 2.8 + R() * 1.6, h: 3.8 + R() * 1.8, wig: (R() - 0.5) * 0.5 }));

  // fluted trunk whose grooves twist upward
  {
    const segs = [16, 8, 4][lod], sides = [28, 14, 7][lod], rows = [], cs = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, y = lerp(-2, 10.5, Math.pow(t, 1.15)), c = at(y), row = [];
      cs.push(c);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * TAU + tw * y * 0.5, f = Math.cos((a - tw * y * 0.5 - a0) * nb);
        const m = 1 + (0.1 + 0.12 * smooth(5, 0, y)) * f + 0.04 * Math.sin(a * 3 + y * 1.3);
        const d = dirA(a), p = c.clone().addScaledVector(d, core(y) * m * (y > 9.5 ? lerp(1, 0.6, smooth(9.5, 10.5, y)) : 1));
        row.push({ p, c: col, w: attr(t, p, d, m), uv: [(j / sides) * 5, y / 4] });
      }
      rows.push(row);
    }
    grid(W, rows, (i) => cs[i]);
  }

  const lobes = [], hangs = [];
  fins.forEach((F, i) => {
    const { a, len, h, wig } = F, P = (d, da, y) => dirA(a + da).multiplyScalar(d).setY(y);
    // buttress: a tall rounded wall sweeping out of the trunk into a surface root
    const e = 1.6 + len;
    sweep(W, [at(h + 0.8).add(P(0.9, 0, 0)), at(h * 0.55).add(P(2.0, wig * 0.1, 0)), P(3.1, wig * 0.3, 1.0), P(lerp(3.1, e, 0.6), wig * 0.7, 0.3), P(e + 1.0, wig, -0.05), P(e + 2.0, wig * 1.1, -0.8)],
      (t, q) => { const r = lerp(0.95, 0.2, Math.pow(t, 0.9)), up = Math.sin(q); return [Math.cos(q) * r * (up < 0 ? 1.2 : 0.8), up * r * (up < 0 ? lerp(2.8, 1.2, t) : lerp(1.3, 1, t))]; },
      { seg: [11, 5, 3][lod], sides: [8, 5, 4][lod], col, attr, seed: R(), uvScale: 0.7 });
    if (!lod && i % 2 === 0) {
      const s = R() < 0.5 ? 1 : -1;
      tube(W, [P(lerp(2.9, e, 0.5), wig * 0.6, 0.2), P(e + 0.6, wig + s * 0.35, 0.05), P(e + 1.8, wig + s * 0.5, -0.6)], (t) => lerp(0.32, 0.08, t), { seg: 6, sides: 6, col, attr, seed: R() });
    }
    // gnarled strand climbing the trunk and leaving as a limb
    const limb = i !== 3 && i !== 6;
    const pts = [];
    for (let k = 0; k <= 4; k++) { const y = h * 0.6 + k * ((7.6 - h * 0.6) / 4); pts.push(at(y).add(dirA(a + tw * (y - h * 0.6) * 1.6 + 0.08 * Math.sin(k * 2 + i)).multiplyScalar(core(y) * (k === 0 ? 0.7 : 0.8)))); }
    const b = a + tw * (7.6 - h * 0.6) * 1.6;
    if (!limb) {
      if (lod < 2) { pts.push(at(9).add(dirA(b).multiplyScalar(0.5))); tube(W, pts, (t) => 0.5 * (0.6 + 0.5 * Math.sin(Math.PI * t)), { seg: lod ? 5 : 12, sides: lod ? 5 : 8, col, attr, seed: R(), uvScale: 0.7 }); }
      return;
    }
    const sp = 6.0 + R() * 1.4, y = 10.6 + R() * 1.8 + (i % 2) * 1.2;
    const m1 = at(9.0).addScaledVector(dirA(b + 0.25), 2.6), m2 = dirA(b + 0.05).multiplyScalar(sp * 0.68).setY(y - 1.5), end = dirA(b).multiplyScalar(sp).setY(y);
    const th = 0.72 + R() * 0.15;
    tube(W, [...pts, m1, m2, end], (t) => th * lerp(0.8, 1.2, smooth(0, 0.55, t)) * lerp(1, 0.3, smooth(0.65, 1, t)), { seg: [18, 8, 4][lod], sides: [9, 5, 4][lod], col, attr, seed: R(), uvScale: 0.7, shape: lod ? null : (t, an) => 1 + 0.1 * Math.sin(an * 3 + t * 25) });
    lobes.push(lobe(end.clone().add(V(0, 0.8, 0)), 3.2, 2.3, { pal: 15 }));
    lobes.push(lobe(m2.clone().add(V(0, 1.3, 0)), 2.5, 1.9, { pal: i % 2 ? 16 : 15 }));
    const s = i % 2 ? 1 : -1, e2 = dirA(b + s * 0.55).multiplyScalar(sp * 0.95).setY(y - 1.0 + R() * 1.6);
    if (lod < 2) tube(W, [m2, m2.clone().lerp(e2, 0.5).add(V(0, -0.5, 0)), e2], (t) => lerp(0.4, 0.1, t), { seg: lod ? 2 : 6, sides: lod ? 4 : 6, col, attr });
    lobes.push(lobe(e2.clone().add(V(0, 0.6, 0)), 2.4, 1.7, { pal: 16 }));
    hangs.push([m1.clone().lerp(m2, 0.6), b], [m2.clone().lerp(end, 0.5), b], [m2.clone().lerp(e2, 0.6), b + s * 0.4], [end.clone().add(V(0, -0.6, 0)), b]);
  });
  for (let i = 0; i < 3; i++) {
    const a = a0 + i * 2.1 + 0.5, end = dirA(a).multiplyScalar(3.2).setY(14.4 + R() * 0.6);
    tube(W, [at(8.5), dirA(a).multiplyScalar(1.4).setY(12), end], (t) => lerp(0.75, 0.2, t), { seg: [6, 3, 2][lod], sides: [8, 5, 3][lod], col, attr });
    lobes.push(lobe(end.clone().add(V(0, 0.5, 0)), 3.3, 2.2, { pal: 15 }));
  }
  lobes.push(lobe(V(0.2, 15.9, 0), 3.2, 2.0, { pal: 16 }));
  canopy(L, lobes, rng(seed + 17 + lod), { ...leaves(BROAD, lod), sway, size: 2.3, density: 1.1, global: 0.4, minY: -0.9, aoMin: 0.5 });
  drape(L, hangs, rng(seed + 5), lod, sway, 0.6, 4.0);
  // ivy clinging to the trunk
  if (lod < 2) {
    const IR = rng(seed + 8); L.pal = 16;
    for (let i = 0; i < (lod ? 8 : 22); i++) {
      const y = 1.5 + IR() * 6.5, a = mossSide + (IR() - 0.5) * 2.2, d = dirA(a), p = at(y).addScaledVector(d, core(y) * 1.2);
      L.card(p, d.clone().setY(0.4).normalize(), 1.1 + IR() * 0.7, IR() * 6, i % 3 ? T.broad : T.tuft, { ph: IR(), sw: 0.03, ao: 0.85, bias: 0, bend: 0.4 });
    }
  }
  return out(W, L);
}
