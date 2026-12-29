import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../core.js';
import { tube, V, lin } from './geo.js';
import { LeafGeo2, WoodGeo, STYLE, TAU, dirA, grid } from './geo2.js';
import { TILE2 as T } from './atlas2.js';
import { canopy, roots, skeleton } from './trees.js';

const MAPLE = { tiles: [T.maple, T.maple, T.mapleDense], dense: T.mapleDense, far: T.mapleFar, sprig: T.mapleSprig };
const GINKGO = { tiles: [T.ginkgo, T.ginkgo, T.ginkgoDense], dense: T.ginkgoDense, far: T.far, sprig: T.tuft };
const BROAD = { tiles: [T.broad, T.broad, T.broadDense], dense: T.broadDense, far: T.far, sprig: T.tuft };
const BIRCH = { tiles: [T.birch, T.birch, T.broad], dense: T.broadDense, far: T.far, sprig: T.tuft };
const leaves = (S, lod) => ({ lod, tiles: S.tiles, dense: lod === 2 ? S.far : S.dense, sprig: S.sprig });
const lobe = (c, rx, ry, o = {}) => ({ c, r: V(rx, ry, rx), ...o });
const out = (W, L) => ({ wood: W.count ? W.build() : null, leaf: L.build() });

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
  K.lobes.forEach((l, i) => { l.pal = i % 3 === 1 ? S.alt : S.pal; });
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
    const t = i / (n - 1), a = a0 + i * 2.4, y = lerp(2.4, 6.6, t);
    const sp = wide * (1 - t * 0.62) * (0.85 + R() * 0.3), st = ax(y), end = st.clone().addScaledVector(dirA(a), sp); end.y += 1.2 + R() * 0.3;
    if (lod < 2 || i % 2 === 0) tube(W, [st, st.clone().lerp(end, 0.5).add(V(0, -0.15, 0)), end], (q) => lerp(0.15 - t * 0.06, 0.03, q), { seg: [5, 2, 1][lod], sides: [6, 4, 3][lod], col, attr });
    const s = lerp(1.35, 1.0, t) * (0.9 + R() * 0.2);
    lobes.push(lobe(end.clone().add(V(0, 0.25, 0)), s, s * 0.95, { pal: i % 5 === 2 ? 10 : 14 }));
  }
  lobes.push(lobe(ax(7.9), 1.05, 1.15, { pal: 14 }), lobe(ax(5.6), 1.5, 1.6, { pal: 14 }));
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
  const H = 9, sway = (p) => 0.24 * Math.pow(clamp(p.y / H, 0, 1.2), 2) + 0.03 * Math.hypot(p.x, p.z) * smooth(2, 5, p.y);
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
export const N_WILLOW = 2;
export function makeWillow(idx, lod) {
  const seed = 3100 + idx * 37, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x85725e);
  const sway = (p) => 0.14 * Math.pow(clamp(p.y / 8, 0, 1.2), 2) + 0.02 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.55, smooth(3, 5.5, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), 0.6 * smooth(2.5, 0, p.y), 0.3];
  const la = R() * TAU, ld = dirA(la), fork = ld.clone().multiplyScalar(idx ? 0.9 : 0.5).setY(2.8);
  tube(W, [V(0, -0.8, 0), V(0, 0.4, 0), ld.clone().multiplyScalar(0.15).addScaledVector(dirA(la + 1.57), 0.25).setY(1.5), fork, fork.clone().add(V(0, 0.8, 0))], (t) => 0.5 * (1 + 0.7 * smooth(0.3, 0.05, t)) * lerp(1, 0.5, smooth(0.5, 1, t)), { seg: [10, 5, 3][lod], sides: [12, 7, 5][lod], col, attr, twist: 1, shape: lod ? null : (t, a) => 1 + 0.14 * Math.sin(a * 5 + t * 2) });
  roots(W, R, 6, 0.48, 1.1, col, lod, attr);
  const C = fork.clone().setY(5.2), lobes = [lobe(C.clone().setY(6.5), 2.2, 1.3)];
  const na = 6;
  for (let i = 0; i < na; i++) {
    const a = la + (i / na) * TAU + (R() - 0.5) * 0.4, d = dirA(a), sp = 2.6 + R() * 0.5, h = 6.0 + R() * 0.6;
    const pts = [fork.clone().setY(2.5), fork.clone().addScaledVector(d, sp * 0.35).setY(4.6), fork.clone().addScaledVector(d, sp * 0.75).setY(h), fork.clone().addScaledVector(d, sp * 1.15).setY(h - 0.5)];
    tube(W, pts, (t) => lerp(0.28, 0.05, t), { seg: [8, 4, 2][lod], sides: [7, 5, 3][lod], col, attr, seed: R() });
    lobes.push(lobe(pts[2].clone().addScaledVector(d, 0.3).add(V(0, -0.1, 0)), 1.8, 1.25));
  }
  L.pal = 17;
  const LR = rng(seed + 11 + lod);
  canopy(L, lobes, LR, { lod, tiles: [T.broad, T.birch], dense: lod === 2 ? T.far : T.broadDense, sway, size: 1.5, density: 1.0, global: 0.55, minY: -0.3 });
  // curtains in two rings, arching out of the crown
  const rings = [[2.7, [26, 18, 12][lod], 1.0, 0], [1.7, [14, 8, 0][lod], 0.55, -0.15]];
  for (const [rad, n, ao, bias] of rings) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + LR() * 0.2, d = dirA(a), wob = 1 + 0.1 * Math.sin(a * 3 + la);
    const top = C.clone().addScaledVector(d, rad * wob * (0.92 + LR() * 0.12)).setY((rad > 2 ? 6.7 : 5.8) + (LR() - 0.5) * 0.4);
    const bottom = (rad > 2 ? 1.0 : 1.9) + LR() * 1.2 + 0.6 * Math.sin(a * 2 + la);
    const w = ((TAU * (rad + 0.8)) / n) * 0.75 + 0.15, cb = (LR() - 0.5) * 0.16;
    const side = dirA(a + 1.57 + (LR() - 0.5) * 1.3), len = top.y - bottom, segs = [5, 3, 2][lod], rows = [], ph = LR();
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, arc = Math.sqrt(Math.min(1, t / 0.35));
      const c = top.clone().addScaledVector(d, 1.15 * arc - 0.2 * t); c.y -= len * (t * 0.8 + t * t * 0.2);
      rows.push({ c, s: side.clone().multiplyScalar(w * (0.8 + 0.3 * arc - 0.3 * t)), n: d.clone().setY(lerp(1.1, 0.15, Math.min(1, t * 2.5))).normalize(), t: 1 - t, sw: lerp(sway(top), 0.5, t), ao: ao * lerp(1, 0.85, t), bias: bias + cb + lerp(0.08, -0.08, t) });
    }
    L.strip(rows, T.willow, ph);
  }
  return out(W, L);
}

// ---------- forest canopy tree ----------
export const N_CANOPY = 3;
export function makeCanopy(idx, lod) {
  const seed = 3300 + idx * 41, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin([0x8a7460, 0x80705e, 0x8e7a66][idx]);
  const sway = (p) => 0.2 * Math.pow(clamp((p.y - 3) / 11, 0, 1.2), 2) + 0.015 * Math.hypot(p.x, p.z) * smooth(6, 10, p.y);
  const fork = [8.2, 7.6, 8.8][idx];
  const attr = (t, p) => [sway(p), lerp(1, 0.6, smooth(fork, fork + 3, p.y)) * lerp(0.75, 1, smooth(-0.2, 1.2, p.y)), 0.3 + 0.5 * smooth(4, 0, p.y), 0.6];
  const la = R() * TAU, ld = dirA(la), sd = dirA(la + 1.57);
  const ax = (y) => ld.clone().multiplyScalar(0.6 * Math.max(y, 0) / fork).addScaledVector(sd, Math.sin(y * 0.45) * 0.3).setY(y);
  const fl = R() * 6;
  tube(W, [ax(-1.2), ax(0.5), ax(3), ax(5.5), ax(fork), ax(fork + 1.6)], (t) => 0.7 * (1 + 0.6 * smooth(0.25, 0.05, t)) * lerp(1.05, 0.75, smooth(0.2, 0.85, t)) * lerp(1, 0.5, smooth(0.85, 1, t)), { seg: [14, 6, 3][lod], sides: [14, 8, 5][lod], col, attr, twist: 0.8, uvScale: 0.8, shape: lod ? null : (t, a) => 1 + 0.1 * Math.sin(a * 6 + fl + t * 3) });
  roots(W, R, 6, 0.65, 1.4, col, lod, attr);
  const lobes = [], nl = 5, spread = [4.2, 4.8, 3.8][idx];
  for (let i = 0; i < nl; i++) {
    const a = la + (i / nl) * TAU + (R() - 0.5) * 0.5, d = dirA(a), sp = spread * (0.85 + R() * 0.3);
    const st = ax(fork - 1.2 + R() * 1.6), end = ax(fork).addScaledVector(d, sp).setY(fork + 2.4 + R() * 1.2);
    const mid = st.clone().lerp(end, 0.5).add(V(0, 0.5, 0));
    tube(W, [st, mid, end], (t) => lerp(0.36, 0.08, t), { seg: [7, 3, 2][lod], sides: [8, 5, 3][lod], col, attr, seed: R() });
    lobes.push(lobe(end.clone().add(V(0, 0.5, 0)), 2.5, 1.45, { pal: i % 3 ? 16 : 15 }));
    const e2 = end.clone().addScaledVector(dirA(a + 0.9), 1.9); e2.y -= 0.5 + R() * 0.5;
    if (!lod) tube(W, [mid, mid.clone().lerp(e2, 0.6), e2], (t) => lerp(0.18, 0.05, t), { seg: 4, sides: 5, col, attr });
    lobes.push(lobe(e2.clone().add(V(0, 0.3, 0)), 1.8, 1.1, { pal: 16 }));
    if (lod < 2 && i % 2 === idx % 2) {
      L.pal = 19;
      for (let k = 0; k < (lod ? 1 : 2); k++) { const p = mid.clone().lerp(end, 0.3 + k * 0.4); hang(L, p, dirA(a + k * 1.2), 1.8 + R() * 1.4, 0.6, d.clone().setY(0.4).normalize(), T.moss, { segs: 2, sw0: sway(p), sw1: 0.3, ao: 0.85, ph: R() }); }
    }
  }
  const top = ax(fork).setY(12.4);
  tube(W, [ax(fork), ax(fork).lerp(top, 0.5), top], (t) => lerp(0.34, 0.1, t), { seg: [4, 2, 1][lod], sides: [7, 4, 3][lod], col, attr });
  lobes.push(lobe(top, 3.0, 1.6, { pal: 16 }));
  lobes.push(lobe(top.clone().addScaledVector(dirA(la + 1), 2.3).setY(11.9), 2.2, 1.3, { pal: 15 }));
  // a low side bough on one variant
  if (idx === 1) {
    const st = ax(5.2), e = st.clone().addScaledVector(sd, 3.2).setY(7.2);
    tube(W, [st, st.clone().lerp(e, 0.5).add(V(0, -0.2, 0)), e], (t) => lerp(0.25, 0.06, t), { seg: [5, 2, 1][lod], sides: [6, 4, 3][lod], col, attr });
    lobes.push(lobe(e.clone().add(V(0, 0.3, 0)), 1.7, 1.0, { pal: 16 }));
  }
  canopy(L, lobes, rng(seed + 13 + lod), { ...leaves(BROAD, lod), sway, size: 2.0, density: 1.1, global: 0.45, minY: -0.7 });
  return out(W, L);
}

// ---------- ancient forest tree ----------
// Buttress fin: a tall, thin wedge running out from the trunk.
function buttress(W, a, r0, len, h, th, col, attr, lod, wig) {
  const segs = [10, 5, 3][lod], sides = [8, 6, 4][lod], rows = [], cs = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, d = lerp(r0 * 0.55, r0 + len, t), an = a + wig * t * t;
    const c = dirA(an).multiplyScalar(d), s = dirA(an + 1.5708);
    const top = h * Math.pow(1 - t, 1.6) + 0.3 * (1 - t) - 0.7 * smooth(0.7, 1, t), bot = -1.5;
    const w = th * lerp(1.3, 0.35, t);
    cs.push(c.clone().setY((top + bot) / 2));
    const row = [];
    for (let j = 0; j <= sides; j++) {
      const q = (j / sides) * TAU, cy = Math.cos(q), sx = Math.sin(q);
      const y = lerp(bot, top, cy * 0.5 + 0.5), flare = 1 + 0.9 * (1 - (cy * 0.5 + 0.5));
      const p = c.clone().addScaledVector(s, sx * w * flare).setY(y);
      row.push({ p, c: col, w: attr(t, p, V(0, cy, 0)), uv: [(j / sides) * 2 + a, d / 2.5] });
    }
    rows.push(row);
  }
  grid(W, rows, (i) => cs[i]);
}

export const N_ANCIENT = 2;
export function makeAncient(idx, lod) {
  const seed = 3500 + idx * 43, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(idx ? 0x857462 : 0x8c7660);
  const sway = (p) => 0.22 * Math.pow(clamp((p.y - 5) / 13, 0, 1.2), 2) + 0.012 * Math.hypot(p.x, p.z) * smooth(6, 11, p.y);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.65, smooth(8, 13, p.y)) * clamp(0.92 + (m - 1) * 0.8, 0.75, 1.05), 0.55 - 0.15 * smooth(3, 0, p.y), 1];
  const spine = new THREE.CatmullRomCurve3(idx ? [V(0, -2, 0), V(0, 1, 0), V(-0.6, 4, 0.4), V(0.2, 7, 0.6), V(0.5, 10, 0)] : [V(0, -2, 0), V(0, 1, 0), V(0.6, 4, -0.2), V(0.2, 7, -0.6), V(-0.2, 10, -0.2)], false, 'centripetal');
  const at = (y) => spine.getPointAt(clamp((y + 2) / 12, 0, 1)).setY(y);
  const core = (y) => 1.5 + 0.8 * Math.exp(-Math.max(y, -1) / 1.8);
  const fl = R() * 6;
  tube(W, spine.points, (t) => core(t * 12 - 2) * lerp(1, 0.55, smooth(0.75, 1, t)), { seg: [18, 8, 4][lod], sides: [20, 10, 6][lod], col, attr, twist: 1.6, uvScale: 0.65, shape: (t, a) => 1 + 0.14 * Math.sin(a * 6 + fl) + 0.06 * Math.sin(a * 11 + t * 8) });
  const a0 = R() * TAU, nb = 7;
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i / nb) * TAU + (R() - 0.5) * 0.35, len = 3.2 + R() * 1.8, wig = (R() - 0.5) * 0.5;
    buttress(W, a, 1.5, len, 3.6 + R() * 1.6, 0.6, col, attr, lod, wig);
    if (lod < 2) {
      // surface root continuing past the fin
      const P = (d, da, y) => dirA(a + wig + da).multiplyScalar(d).setY(y), e = 1.5 + len;
      tube(W, [P(e - 1.6, 0, 0.5), P(e - 0.2, 0.05, 0.12), P(e + 1.0, 0.2, 0.0), P(e + 2.0, 0.15, -0.6)], (t) => lerp(0.5, 0.15, t), { seg: lod ? 3 : 8, sides: lod ? 4 : 7, col, attr, seed: R() });
    }
  }
  // gnarled strands and burls on the trunk
  if (lod < 2) for (let i = 0; i < 4; i++) {
    const a = a0 + 0.45 + i * 1.57, pts = [];
    for (let k = 0; k <= 4; k++) { const y = 0.5 + k * 2.1; pts.push(at(y).add(dirA(a + k * 0.35).multiplyScalar(core(y) * 0.92))); }
    tube(W, pts, (t) => 0.45 * (0.5 + 0.6 * Math.sin(Math.PI * clamp(t, 0.05, 0.95))), { seg: lod ? 5 : 12, sides: lod ? 5 : 8, col, attr, seed: R() });
  }
  const lobes = [], nl = 6;
  for (let i = 0; i < nl; i++) {
    const a = a0 + (i / nl) * TAU + (R() - 0.5) * 0.4, sp = 5.6 + R() * 1.4, y = 11.2 + R() * 1.8 + (i % 2) * 0.8;
    const st = at(7.2 + R() * 1.5), m1 = at(9.5).addScaledVector(dirA(a + 0.25), 2.4), m2 = dirA(a + 0.1).multiplyScalar(sp * 0.7).setY(y - 0.9), end = dirA(a).multiplyScalar(sp).setY(y);
    tube(W, [st, m1, m2, end], (t) => lerp(0.85, 0.2, t), { seg: [12, 5, 3][lod], sides: [10, 6, 4][lod], col, attr, seed: R(), uvScale: 0.75, shape: lod ? null : (t, an) => 1 + 0.1 * Math.sin(an * 3 + t * 12) });
    lobes.push(lobe(end.clone().add(V(0, 0.8, 0)), 3.2, 2.2, { pal: 15 }));
    lobes.push(lobe(m2.clone().add(V(0, 1.4, 0)), 2.4, 1.8, { pal: i % 2 ? 16 : 15 }));
    const s = i % 2 ? 1 : -1, e2 = dirA(a + s * 0.5).multiplyScalar(sp * 0.95).setY(y - 0.6 + R() * 1.5);
    if (lod < 2) tube(W, [m2, m2.clone().lerp(e2, 0.5).add(V(0, -0.4, 0)), e2], (t) => lerp(0.38, 0.1, t), { seg: lod ? 2 : 5, sides: lod ? 4 : 6, col, attr });
    lobes.push(lobe(e2.clone().add(V(0, 0.6, 0)), 2.3, 1.6, { pal: 16 }));
    if (lod < 2) {
      L.pal = 19;
      for (let k = 0; k < (lod ? 1 : 3); k++) {
        const p = m1.clone().lerp(m2, 0.5 + k * 0.3).lerp(end, k * 0.25); p.y -= 0.2;
        hang(L, p, dirA(a + k * 1.1), 2.2 + R() * 2.2, 0.75 + R() * 0.3, dirA(a).setY(0.4).normalize(), T.moss, { segs: 2, sw0: sway(p), sw1: 0.35, ao: 0.9, ph: R() });
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = a0 + i * 2.1 + 0.5, end = dirA(a).multiplyScalar(3.2).setY(14.6 + R() * 0.6);
    tube(W, [at(8.5), dirA(a).multiplyScalar(1.4).setY(12), end], (t) => lerp(0.7, 0.2, t), { seg: [6, 3, 2][lod], sides: [8, 5, 3][lod], col, attr });
    lobes.push(lobe(end.clone().add(V(0, 0.5, 0)), 3.3, 2.1, { pal: 15 }));
  }
  lobes.push(lobe(V(0.2, 16.2, 0), 3.2, 1.9, { pal: 16 }));
  canopy(L, lobes, rng(seed + 17 + lod), { ...leaves(BROAD, lod), sway, size: 2.4, density: 1.1, global: 0.42, minY: -0.8 });
  return out(W, L);
}
