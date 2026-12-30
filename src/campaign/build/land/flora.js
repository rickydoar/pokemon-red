import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../core.js';
import { addKinds } from '../../../hd/nature/index.js';
import { LeafGeo, SolidGeo, tube, spline, V, UP, lin } from '../../../hd/nature/geo.js';
import { LeafGeo2, WoodGeo, STYLE, TAU, dirA, mixc, scl, grid, lathe } from '../../../hd/nature/geo2.js';
import { TILE, tileUV } from '../../../hd/nature/atlas.js';
import { TILE2, tileUV2 } from '../../../hd/nature/atlas2.js';
import { fillCanopy, hangStrip, makeWillow } from '../../../hd/nature/trees2.js';
import { roots, makePine } from '../../../hd/nature/trees.js';
import { emit, stone, makeRock } from '../../../hd/nature/rocks.js';
import { cragPebble, makeSpire, makeCliff, makePebbles } from '../../../hd/nature/crags.js';

// Vegetation and stone for the later campaign, registered with the shared nature renderer so
// they get its level of detail, culling, batching and wind.

const SOLID2 = tileUV2(TILE2.solid, 0.5, 0.5);
class Fronds extends LeafGeo2 { sv(p, n, sw, ph = 0, ao = 1, bias = 0) { return this.v(p, n, SOLID2[0], SOLID2[1], 0, 0, ph, sw, ao, bias, 0); } }

const lobe = (c, rx, ry, o = {}) => ({ c, r: V(rx, ry, rx), ...o });
const out = (W, L) => ({ wood: W && W.count ? W.build() : null, leaf: L && L.count ? L.build() : null });
const FINE = { tiles: [TILE2.birch, TILE2.birch, TILE2.ginkgo], dense: TILE2.broadDense, sprig: TILE2.tuft };
const BROAD = { tiles: [TILE2.broad, TILE2.broad, TILE2.broadDense], dense: TILE2.broadDense, sprig: TILE2.tuft };
const leaves = (S, lod) => ({ lod, tiles: S.tiles, dense: lod === 2 ? TILE2.far : S.dense, sprig: S.sprig });
const M4 = (p, s = 1, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : s);
const P = (a, d, y) => V(Math.cos(a) * d, y, Math.sin(a) * d);

// ---------- palm ----------
// One arching frond. Near levels carry separate leaflets; far ones a folded blade.
function frond(L, base, a, len, lift, droop, wid, lod, sw0, R, bias = 0) {
  const d = dirA(a), s = dirA(a + Math.PI / 2), ph = R(), curl = (R() - 0.5) * 0.5;
  const segs = [13, 7, 4][lod], pts = [base.clone()];
  for (let k = 0; k < segs; k++) {
    const t = (k + 0.5) / segs, el = lift - droop * t;
    const p = pts[k].clone().addScaledVector(d, (Math.cos(el) * len) / segs).addScaledVector(s, (curl * t * len) / segs);
    p.y += (Math.sin(el) * len) / segs; pts.push(p);
  }
  const sw = (t) => sw0 + t * t * 0.32;
  const W = (t) => wid * Math.sin(Math.PI * clamp(0.12 + t * 0.9, 0, 1)) ** 0.7;
  const nrm = (t, side) => d.clone().multiplyScalar(0.35 + t * 0.5).addScaledVector(s, side * 0.45).setY(1).normalize();
  if (lod === 2 || lod === 1) {
    // folded blade, notched on the middle level
    let prev = -1;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, w = W(t) * (lod === 1 && k % 2 ? 0.72 : 1.05), c = pts[k], ao = lerp(0.6, 1, Math.min(1, t * 2));
      const i = L.sv(c.clone().addScaledVector(s, -w).add(V(0, -w * 0.45, 0)), nrm(t, -1), sw(t), ph, ao, bias + 0.02);
      L.sv(c, nrm(t, 0), sw(t), ph, ao, bias + 0.12);
      L.sv(c.clone().addScaledVector(s, w).add(V(0, -w * 0.45, 0)), nrm(t, 1), sw(t), ph, ao, bias + 0.02);
      if (prev >= 0) { L.quad(prev, prev + 1, i + 1, i); L.quad(prev + 1, prev + 2, i + 2, i + 1); }
      prev = i;
    }
    return;
  }
  // midrib
  let prev = -1;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, w = 0.07 * (1 - t * 0.8) + W(t) * 0.28, c = pts[k];
    const i = L.sv(c.clone().addScaledVector(s, -w).add(V(0, -w * 0.3, 0)), nrm(t, -0.5), sw(t), ph, lerp(0.55, 1, t), bias + 0.05);
    L.sv(c.clone().addScaledVector(s, w).add(V(0, -w * 0.3, 0)), nrm(t, 0.5), sw(t), ph, lerp(0.55, 1, t), bias + 0.05);
    if (prev >= 0) L.quad(prev, prev + 1, i + 1, i);
    prev = i;
  }
  for (let k = 1; k < segs; k++) {
    const t = k / segs, c = pts[k], f = pts[k + 1].clone().sub(c), step = f.length(); f.normalize();
    const w = W(t) * (0.9 + R() * 0.2), ao = lerp(0.55, 1, Math.min(1, t * 2.2)), b = bias + (R() - 0.5) * 0.1;
    for (const sd of [-1, 1]) {
      const n = nrm(t, sd), o = s.clone().multiplyScalar(sd);
      const mid = c.clone().addScaledVector(o, w * 0.6).addScaledVector(f, w * 0.3 + step * 0.3); mid.y -= w * 0.12;
      const tip = c.clone().addScaledVector(o, w * 1.1).addScaledVector(f, w * 0.75); tip.y -= w * 0.55;
      const hw = step * 0.62;
      const a0 = L.sv(c.clone().addScaledVector(f, -hw * 0.6), n, sw(t), ph, ao, b);
      const a1 = L.sv(c.clone().addScaledVector(f, hw * 0.8), n, sw(t), ph, ao, b + 0.06);
      const m0 = L.sv(mid.clone().addScaledVector(f, -hw), n, sw(t) + 0.03, ph, ao, b);
      const m1 = L.sv(mid.clone().addScaledVector(f, hw), n, sw(t) + 0.03, ph, ao, b + 0.08);
      const tp = L.sv(tip, n, sw(t) + 0.08, ph, 1, b + 0.1);
      L.quad(a0, a1, m1, m0); L.tri(m0, m1, tp);
    }
  }
}

// Ringed trunk along a curve.
function palmTrunk(W, pts, r0, lod, sway, col) {
  const curve = spline(pts), len = curve.getLength();
  const rings = lod === 0 ? Math.round(len / 0.42) : lod === 1 ? 6 : 3, sides = [9, 6, 4][lod];
  const rows = [], cs = [], dark = scl(col, 0.68);
  const ring = (t, k, c, ao) => {
    const p = curve.getPointAt(t), T = curve.getTangentAt(t), u = V(0, 0, 1).cross(T).normalize(), v = T.clone().cross(u);
    const r = r0 * lerp(1, 0.62, t) * (1 + 0.55 * smooth(0.12, 0, t)) * k, row = [];
    for (let j = 0; j <= sides; j++) { const a = (j / sides) * TAU, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); row.push({ p: p.clone().addScaledVector(n, r), n, c, w: [sway(p), ao, 0, 0.3], uv: [j / sides, t * len] }); }
    rows.push(row); cs.push(p);
  };
  W.style = STYLE.smooth;
  for (let i = 0; i < rings; i++) {
    const t0 = i / rings, t1 = (i + 1) / rings, ao = lerp(0.75, 1, smooth(0, 0.15, t0)) * lerp(1, 0.6, smooth(0.8, 1, t0));
    if (lod === 0) { ring(t0, 1.1, col, ao); ring(lerp(t0, t1, 0.85), 0.93, dark, ao * 0.9); } else ring(t0, 1, col, ao);
  }
  ring(1, 0.9, dark, 0.6);
  grid(W, rows, (i) => cs[i]);
  W.style = STYLE.bark;
  return curve.getPointAt(1);
}

const PALMS = [
  { stems: [[8.2, 1.6, 0.3, 0]] },
  { stems: [[6.6, 3.0, 0.32, 0]] },
  { stems: [[7.6, 1.8, 0.28, 0], [5.6, 2.4, 0.25, 2.4]] },
];
const palmTop = [];
function makePalm(idx, lod) {
  const R = rng(9100 + idx * 31), W = new WoodGeo(), L = new Fronds(), col = lin(0xb49a78), tops = [];
  for (const [H, lean, r0, a] of PALMS[idx].stems) {
    const sway = (p) => 0.3 * Math.pow(clamp(p.y / H, 0, 1.2), 2);
    const ax = (t) => P(a, 0.15 * (idx === 2) + lean * (1 - (1 - t) ** 1.8), lerp(-0.6, H, t));
    const top = palmTrunk(W, [ax(0), ax(0.25), ax(0.55), ax(0.8), ax(1)], r0, lod, sway, col);
    tops.push({ top, H, ax });
    if (lod < 2) {
      const nut = lin(0x7a6a34);
      for (let i = 0; i < (lod ? 2 : 4); i++) {
        const c = top.clone().add(P(i * 1.9 + idx, 0.3, -0.35 - (i % 2) * 0.15));
        lathe(W, [[0.001, -0.2, nut, 0.6], [0.17, -0.08, nut, 0.8], [0.16, 0.1, nut, 0.9], [0.001, 0.2, nut, 1]], lod ? 5 : 7, M4(c));
        for (let q = W.count - (lod ? 24 : 32); q < W.count; q++) W.w[q * 4] = sway(c);
      }
    }
    const sw0 = sway(top), len = H * 0.5 + 0.4, LR = rng(idx * 7 + Math.round(H * 10));
    L.pal = 20;
    const tiers = [[5, 1.05, 1.5, 0.8, 0.1], [7, 0.55, 1.7, 1, 0], [5, 0.05, 1.3, 0.9, -0.12]];
    tiers.forEach(([n, lift, droop, k, bias], ti) => {
      const m = lod === 2 ? Math.ceil(n * 0.6) : n;
      for (let i = 0; i < m; i++) frond(L, top, (i / m) * TAU + ti * 0.6 + LR() * 0.4, len * k * (0.85 + LR() * 0.25), lift + (LR() - 0.5) * 0.25, droop, len * (lod === 2 ? 0.26 : 0.2), lod, sw0, LR, bias);
    });
  }
  palmTop[idx] = tops;
  const g = out(W, L); g.userData = { idx }; return g;
}

// Distant palms keep their star of fronds.
const farFor = (idx) => () => {
  const Q = { v: [] }, uv = tileUV(TILE.solid, 0.5, 0.5), col = scl(lin(0xb49a78), 0.85);
  const vert = (p, n, pal, ao, bias, c) => Q.v.push([p.x, p.y, p.z, pal, n.x, n.y, n.z, ao, uv[0], uv[1], 0, 0, c[0], c[1], c[2], bias]);
  const quad = (ps, ns, pal, ao, bias, c = [1, 1, 1]) => ps.forEach((p, i) => vert(p, ns[i], pal, ao, bias, c));
  const tops = palmTop[idx], per = Math.floor(18 / tops.length);
  for (const { top, H, ax } of tops) {
    const b = ax(0), m = ax(0.5);
    for (const [p, q, r0, r1] of [[b, m, 0.36, 0.28], [m, top, 0.28, 0.22]]) for (const a of [0, 1.57]) {
      const s = dirA(a), n = dirA(a + 1.57, 0.3).normalize();
      quad([p.clone().addScaledVector(s, -r0), p.clone().addScaledVector(s, r0), q.clone().addScaledVector(s, r1), q.clone().addScaledVector(s, -r1)], [n, n, n, n], 0, 0.8, 0, col);
    }
    const n = per - 4, len = H * 0.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, d = dirA(a), s = dirA(a + 1.57), hi = i % 2;
      const mid = top.clone().addScaledVector(d, len * 0.5).add(V(0, hi ? 1.1 : 0.4, 0)), tip = top.clone().addScaledVector(d, len).add(V(0, hi ? -0.2 : -1.4, 0));
      const nn = d.clone().multiplyScalar(0.6).setY(1).normalize();
      quad([top, mid.clone().addScaledVector(s, -0.9).add(V(0, -0.5, 0)), tip, mid.clone().addScaledVector(s, 0.9).add(V(0, 0.2, 0))], [nn, nn, nn, nn], 20, 0.95, hi ? 0.1 : -0.05);
    }
  }
  while (Q.v.length < 72) vert(V(), UP, 20, 1, 0, [1, 1, 1]);
  return Q;
};

// ---------- acacia ----------
function makeAcacia(idx, lod) {
  const seed = 9300 + idx * 37, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0x7a6452);
  const H = [6.4, 7.2, 5.6][idx], spread = [3.6, 3.2, 4.0][idx], fork = H * 0.36;
  const sway = (p) => 0.1 * Math.pow(clamp(p.y / H, 0, 1.2), 2) + 0.015 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.55, smooth(H - 2.5, H - 0.5, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), 0, 0.3];
  const a0 = R() * TAU, F = P(a0, 0.4, fork);
  tube(W, [V(0, -0.7, 0), V(0, 0.4, 0), P(a0 + 1, 0.25, fork * 0.55), F, F.clone().add(V(0, 0.5, 0))], (t) => 0.36 * (1 + 0.6 * smooth(0.35, 0.05, t)) * lerp(1, 0.7, t), { seg: [8, 4, 2][lod], sides: [10, 6, 4][lod], col, attr });
  roots(W, R, 4, 0.34, 0.7, col, lod, attr);
  const lobes = [], n = idx === 1 ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (R() - 0.5) * 0.5, sp = spread * (0.75 + R() * 0.3), y = H - 0.5 + (R() - 0.5) * 0.5 - (idx === 1 && i === 2 ? 1.6 : 0);
    const end = F.clone().add(P(a, sp, 0)).setY(y), mid = F.clone().add(P(a + 0.15, sp * 0.45, 0)).setY(lerp(fork, y, 0.62));
    tube(W, [F.clone().add(V(0, -0.3, 0)), mid, end], (t) => lerp(0.24, 0.06, t), { seg: [7, 3, 2][lod], sides: [7, 5, 3][lod], col, attr, seed: R() });
    lobes.push(lobe(end.clone().add(V(0, 0.35, 0)), 2.0 + R() * 0.4, 0.62, { pal: 21, mix: idx === 2 ? 22 : 0 }));
    for (const sd of [-1, 1]) {
      const e2 = F.clone().add(P(a + sd * 0.5, sp * (1.0 + R() * 0.25), 0)).setY(y - 0.25 - R() * 0.3);
      if (lod < 2) tube(W, [mid, mid.clone().lerp(e2, 0.5).add(V(0, 0.2, 0)), e2], (t) => lerp(0.12, 0.03, t), { seg: lod ? 2 : 4, sides: lod ? 3 : 5, col, attr });
      lobes.push(lobe(e2.clone().add(V(0, 0.3, 0)), 1.5 + R() * 0.3, 0.5, { pal: 21 }));
    }
  }
  const top = F.clone().setY(H + 0.1);
  if (lod < 2) tube(W, [F, F.clone().lerp(top, 0.5).add(V(0.2, 0, 0)), top], (t) => lerp(0.18, 0.05, t), { seg: 3, sides: 5, col, attr });
  lobes.push(lobe(top, 2.6, 0.7, { pal: 21 }));
  fillCanopy(L, lobes, rng(seed + 3 + lod), { ...leaves(FINE, lod), sway, size: 1.25, density: 1.15, global: 0.35, minY: -0.55, aoMin: 0.45, flat: 2.4, bias: 0.02 });
  return out(W, L);
}

// ---------- baobab ----------
function makeBaobab(idx, lod) {
  const seed = 9500 + idx * 11, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), col = lin(0xa88c78);
  const H = idx ? 6.2 : 7, sway = (p) => 0.06 * smooth(H, H + 4, p.y);
  const attr = (t, p) => [sway(p), lerp(0.7, 1, smooth(-0.3, 1.2, p.y)) * lerp(1, 0.7, smooth(H, H + 2.5, p.y)), 0, 0.4];
  W.style = STYLE.bark;
  const rad = (t) => (1.35 - 0.5 * smooth(0.5, 1, t)) * (1 + 0.35 * smooth(0.25, 0, t)) + 0.12 * Math.sin(t * 5);
  tube(W, [V(0, -1, 0), V(0.1, H * 0.3, 0), V(-0.1, H * 0.7, 0.1), V(0, H + 0.6, 0)], (t) => rad(t) * lerp(1, 0.5, smooth(0.9, 1, t)), { seg: [12, 6, 3][lod], sides: [16, 9, 6][lod], col, attr, shape: lod === 2 ? null : (t, a) => 1 + 0.1 * Math.sin(a * 6 + t * 2) + 0.05 * Math.sin(a * 3 - t * 5) });
  const lobes = [], n = 6, a0 = R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + R() * 0.5, sp = 2.6 + R() * 1.2, y = H + 1.8 + R() * 1.4;
    const st = P(a, 0.4, H - 0.6), mid = P(a, sp * 0.6, H + 0.9), end = P(a + 0.2, sp, y);
    tube(W, [st, mid, end], (t) => lerp(0.5, 0.1, t), { seg: [6, 3, 2][lod], sides: [8, 5, 3][lod], col, attr });
    lobes.push(lobe(end.clone().add(V(0, 0.3, 0)), 1.5, 0.8, { pal: 21 }));
    const e2 = P(a - 0.5, sp * 1.15, y - 0.6);
    if (lod < 2) tube(W, [mid, mid.clone().lerp(e2, 0.5), e2], (t) => lerp(0.22, 0.06, t), { seg: 3, sides: 4, col, attr });
    if (lod < 2 || i % 2) lobes.push(lobe(e2.clone().add(V(0, 0.25, 0)), 1.1, 0.65, { pal: 22 }));
  }
  lobes.push(lobe(V(0, H + 3.2, 0), 1.8, 0.9, { pal: 21 }));
  fillCanopy(L, lobes, rng(seed + 5 + lod), { ...leaves(FINE, lod), sway, size: 1.2, density: 0.9, global: 0.4, minY: -0.6, aoMin: 0.45, flat: 1.8 });
  return out(W, L);
}

// ---------- gnarled bare tree ----------
function makeGnarled(idx, lod) {
  const R = rng(9700 + idx * 13), W = new WoodGeo(), col = lin([0x6e6470, 0x7a6c70, 0x8a7a6a][idx]);
  const attr = (t, p) => [0.03 * smooth(2, 7, p.y), lerp(0.65, 1, smooth(-0.3, 1, p.y)), idx === 2 ? 0 : 0.25 * smooth(1.5, 0, p.y), 0.4];
  const H = [3.0, 3.6, 2.6][idx], a0 = R() * TAU;
  const top = P(a0, 0.7, H);
  tube(W, [V(0, -0.8, 0), V(0, 0.5, 0), P(a0 + 2, 0.35, H * 0.5), top, top.clone().add(V(0, 0.4, 0))], (t) => 0.42 * (1 + 0.7 * smooth(0.3, 0, t)) * lerp(1, 0.6, t), { seg: [10, 5, 3][lod], sides: [10, 6, 4][lod], col, attr, twist: 2, shape: lod ? null : (t, a) => 1 + 0.15 * Math.sin(a * 4 + t * 4) });
  roots(W, R, 5, 0.4, 1.0, col, lod, attr);
  const branch = (p, dir, len, r, depth) => {
    const pts = [p.clone()]; let d = dir.clone(), c = p.clone();
    for (let i = 0; i < 3; i++) { d = d.clone().add(V((R() - 0.5) * 0.9, (R() - 0.35) * 0.6, (R() - 0.5) * 0.9)).normalize(); c = c.clone().addScaledVector(d, len / 3); pts.push(c); }
    if (depth <= [2, 2, 1][lod]) tube(W, pts, (t) => Math.max(lod ? 0.05 : 0.02, r * lerp(1, 0.35, t)), { seg: [6, 3, 2][lod], sides: [depth ? 5 : 7, 4, 3][lod], col, attr });
    if (depth >= 2) return;
    const kids = depth ? 2 : 3;
    for (let i = 0; i < kids; i++) {
      const from = pts[i === 0 ? 3 : 2 - (i % 2)], nd = d.clone().add(V((R() - 0.5) * 1.6, R() * 0.5, (R() - 0.5) * 1.6)).normalize();
      branch(from, nd, len * (0.55 + R() * 0.2), r * 0.5, depth + 1);
    }
  };
  const n = 4;
  for (let i = 0; i < n; i++) branch(top.clone().add(V(0, -i * 0.25, 0)), dirA(a0 + (i / n) * TAU + R() * 0.6, 0.7 + R() * 0.5).normalize(), 2.4 + R() * 0.8, 0.24, 0);
  const L = new LeafGeo2();
  if (idx === 0) { L.pal = 24; for (let i = 0; i < (lod === 2 ? 0 : 5); i++) hangStrip(L, top.clone().add(P(i * 1.3, 1.6, 1.5)), dirA(i), 1.4 + R(), 0.4, dirA(i * 1.3, 0.4).normalize(), TILE2.moss, { segs: 2, ph: R() }); }
  return out(W, L);
}

// ---------- recolored stock models ----------
const repaint = (make, map) => (i, l) => {
  const g = make(i, l);
  if (g.leaf) { const D = g.leaf.attributes.aD; for (let k = 0; k < D.count; k++) { const p = Math.round(D.getZ(k)); if (map[p] !== undefined) D.setZ(k, map[p]); else if (map.all && p) D.setZ(k, map.all); } }
  return g;
};
const restone = (make, hex, moss = 0) => (i, l) => {
  const g = make(i, l), C = g.wood.attributes.color, A = g.wood.attributes.aW, c = lin(hex), ref = lin(0xaaa08c);
  for (let k = 0; k < C.count; k++) { C.setXYZ(k, (C.getX(k) / ref[0]) * c[0], (C.getY(k) / ref[1]) * c[1], (C.getZ(k) / ref[2]) * c[2]); A.setZ(k, A.getZ(k) * moss); }
  return g;
};

// ---------- cypress ----------
function makeCypress(idx, lod) {
  const seed = 9900 + idx * 7, R = rng(seed), W = new WoodGeo(), L = new LeafGeo2(), H = [8, 6.5, 8][idx];
  const sway = (p) => 0.12 * Math.pow(clamp(p.y / H, 0, 1.2), 2);
  tube(W, [V(0, -0.5, 0), V(0, 1.5, 0), V(0, H * 0.8, 0)], (t) => lerp(0.25, 0.05, t), { seg: 2, sides: [7, 5, 3][lod], col: lin(0x6e5a50), attr: (t, p) => [sway(p), 0.7, 0, 0.3] });
  const lobes = [], n = lod === 2 ? 5 : 8, pal = idx === 2 ? 24 : 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), r = (0.35 + 0.85 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.8)) ** 0.8) * (idx === 1 ? 1.15 : 1);
    lobes.push(lobe(P(i * 2.4, 0.12 * R(), lerp(1.6, H - 0.6, t)), r, (H / n) * 0.95, { pal }));
  }
  fillCanopy(L, lobes, rng(seed + lod), { ...leaves(FINE, lod), sway, size: 0.95, density: 1.2, global: 0.6, minY: -0.8, aoMin: 0.4 });
  return out(W, L);
}

// ---------- bushes ----------
function bushOf(seed, pals, S, o = {}) {
  return (idx, lod) => {
    const R = rng(seed + idx), L = new LeafGeo2(), [pal, alt, bloom] = pals[idx], flat = o.flat || 0.85;
    const lobes = [lobe(V(0, 0.6 * flat + 0.05, 0), 0.8, 0.75 * flat, { pal, mix: alt })];
    for (let i = 0; i < 3 + idx; i++) { const s = 0.45 + R() * 0.2; lobes.push(lobe(P((i / (3 + idx)) * TAU + R(), 0.55 + R() * 0.2, 0.45 * flat + R() * 0.1), s, s * flat, { pal: i % 2 ? alt : pal })); }
    fillCanopy(L, lobes, R, { ...leaves(S, lod ? 1 : 0), size: 0.62, density: o.density || 1.1, sprig: lod ? undefined : S.sprig, sway: (p) => 0.05 * clamp(p.y, 0, 1.5), global: 0.55, minY: -0.5, bias: 0.02, flat: 1.6 });
    if (bloom) {
      L.pal = 0; L.col = lin(bloom);
      for (let i = 0; i < (lod ? 8 : 18); i++) {
        const l = lobes[i % lobes.length], d = V(R() - 0.5, R() * 0.8 + 0.1, R() - 0.5).normalize();
        const p = l.c.clone().add(d.clone().multiply(l.r).multiplyScalar(1.15));
        L.card(p, d, lod ? 0.45 : 0.32, R() * 6, TILE2.tuft, { ph: R(), sw: 0.04, ao: 1, bias: 0.25, bend: 0.2 });
      }
    }
    return { leaf: L.build() };
  };
}

// Clipped hedge, long axis along X.
function makeHedge(idx, lod) {
  const R = rng(9950 + idx), L = new LeafGeo2(), lobes = [];
  for (let i = -2; i <= 2; i++) lobes.push(lobe(V(i * 0.6, 0.6, 0), 0.55, 0.55, { pal: idx ? 16 : 7 }));
  fillCanopy(L, lobes, R, { ...leaves(BROAD, lod ? 1 : 0), size: 0.55, density: 1.3, sprig: undefined, sway: () => 0.01, global: 0.3, minY: -0.6, aoMin: 0.4 });
  return { leaf: L.build() };
}

// ---------- small plants ----------
function blade(L, base, a, h, w, lean, segs, c0, c1, sw, ph) {
  const d = dirA(a), s = dirA(a + 1.5708), n = d.clone().multiplyScalar(0.5).setY(1).normalize(); let prev = -1;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, p = base.clone().addScaledVector(d, lean * h * t * t); p.y += h * t * (1 - 0.3 * lean * t);
    L.col = mixc(c0, c1, t);
    if (k < segs) {
      const ww = w * (1 - t * t * 0.9), i0 = L.sv(p.clone().addScaledVector(s, -ww), n, sw * t * t, ph, 0.6 + 0.4 * t, 0.1);
      L.sv(p.clone().addScaledVector(s, ww), n, sw * t * t, ph, 0.6 + 0.4 * t, 0.1);
      if (prev >= 0) L.quad(prev, prev + 1, i0 + 1, i0);
      prev = i0;
    } else L.tri(prev, prev + 1, L.sv(p, n, sw, ph, 1, 0.12));
  }
}
function seedHead(L, c, r, h, col, sw, ph) {
  L.col = col;
  const top = L.sv(c.clone().add(V(0, h, 0)), UP, sw, ph, 1, 0.25), bot = L.sv(c.clone().add(V(0, -h, 0)), UP, sw, ph, 0.8, 0.1);
  const ring = [0, 1, 2, 3].map((i) => L.sv(c.clone().add(P(i * 1.5708, r, 0)), dirA(i * 1.5708, 0.8).normalize(), sw, ph, 1, 0.2));
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; L.tri(top, a, b); L.tri(bot, b, a); }
}
// A tussock of blades with optional seed heads.
const tussock = (seed, sets) => (idx, lod) => {
  const [c0, c1, head, H, n, lean] = sets[idx], R = rng(seed + idx), L = new LeafGeo(); L.pal = 0;
  const a0 = lin(c0), a1 = lin(c1), m = lod ? Math.ceil(n / 2.5) : n;
  for (let i = 0; i < m; i++) { const a = i * 2.4 + R(), b = P(a, R() * 0.22, -0.08); blade(L, b, a + (R() - 0.5), H * (0.6 + R() * 0.5), lod ? 0.08 : 0.045, lean * (0.5 + R()), lod ? 2 : 3, a0, a1, 0.1, R()); }
  if (head) for (let i = 0; i < (lod ? 3 : 6); i++) {
    const a = R() * TAU, b = P(a, 0.1, -0.05), h = H * (1.15 + R() * 0.35), l = 0.2 + R() * 0.2, ph = R();
    blade(L, b, a, h, 0.02, l, 2, a0, a1, 0.12, ph);
    seedHead(L, b.clone().add(P(a, l * h, h * (1 - 0.3 * l))), 0.045, 0.13, lin(head), 0.12, ph);
  }
  return { leaf: L.build() };
};

// Rosette of stiff pointed leaves.
const rosette = (seed, sets) => (idx, lod) => {
  const [c0, c1, tipc, bloom] = sets[idx], R = rng(seed + idx), L = new LeafGeo(); L.pal = 0; L.tr = 0.4;
  const n = lod ? 9 : 16;
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4, d = dirA(a), s = dirA(a + 1.5708), el = lerp(0.35, 1.25, t), len = lerp(0.85, 0.6, t) * (0.85 + R() * 0.3), w = 0.13;
    const f = d.clone().multiplyScalar(Math.cos(el)).setY(Math.sin(el)), nn = d.clone().multiplyScalar(Math.sin(el)).setY(Math.cos(el) + 0.3).normalize();
    const b = d.clone().multiplyScalar(0.06), m = b.clone().addScaledVector(f, len * 0.45).add(V(0, 0.06, 0)), e = b.clone().addScaledVector(f, len).addScaledVector(d, 0.1);
    L.col = lin(c0); const p0 = L.sv(b.clone().addScaledVector(s, -w * 0.7), nn, 0, 0, 0.5, 0), p1 = L.sv(b.clone().addScaledVector(s, w * 0.7), nn, 0, 0, 0.5, 0);
    L.col = lin(c1); const q0 = L.sv(m.clone().addScaledVector(s, -w), nn, 0.01, 0, 0.9, 0.05), q1 = L.sv(m.clone().addScaledVector(s, w), nn, 0.01, 0, 0.9, 0.1), qc = L.sv(m.clone().addScaledVector(nn, -0.05), nn, 0.01, 0, 0.75, 0);
    L.col = lin(tipc); const tp = L.sv(e, nn, 0.02, 0, 1, 0.15);
    L.quad(p0, p1, q1, q0); L.tri(q0, qc, tp); L.tri(qc, q1, tp);
  }
  if (bloom) {
    const top = V(0.05, 1.5, 0); blade(L, V(), 0, 1.5, 0.03, 0.03, 2, lin(c0), lin(c1), 0.06, 0);
    for (let i = 0; i < (lod ? 4 : 9); i++) seedHead(L, top.clone().add(P(i * 2.4, 0.09 * (1 - i / 12), -0.4 + i * (lod ? 0.12 : 0.055))), 0.06, 0.08, lin(bloom), 0.06, 0);
  }
  return { leaf: L.build() };
};

// Broad tropical leaves.
const broadleaf = (seed, sets) => (idx, lod) => {
  const [pal, bloom] = sets[idx], R = rng(seed + idx), L = new LeafGeo(); L.pal = pal;
  const n = lod ? 6 : 10;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.3, d = dirA(a), s = dirA(a + 1.5708), len = 0.9 + R() * 0.5, lift = 0.9 + R() * 0.5, ph = R(), segs = lod ? 3 : 5;
    let prev = -1; const p = d.clone().multiplyScalar(0.05).setY(-0.05);
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, el = lift - t * 1.5, w = k < 1 ? 0.03 : 0.26 * Math.sin(Math.PI * Math.min(0.97, (t - 0.1) / 0.92)) + 0.01;
      const nn = d.clone().multiplyScalar(Math.sin(el)).setY(Math.cos(el) + 0.6).normalize(), ao = lerp(0.45, 1, Math.min(1, t * 1.6));
      const i0 = L.sv(p.clone().addScaledVector(s, -w).add(V(0, -w * 0.3, 0)), nn, t * 0.1, ph, ao, 0);
      L.sv(p, nn, t * 0.1, ph, ao, 0.12);
      L.sv(p.clone().addScaledVector(s, w).add(V(0, -w * 0.3, 0)), nn, t * 0.1, ph, ao, 0.02);
      if (prev >= 0) { L.quad(prev, prev + 1, i0 + 1, i0); L.quad(prev + 1, prev + 2, i0 + 2, i0 + 1); }
      prev = i0; p.addScaledVector(d, (Math.cos(el) * len) / segs); p.y += (Math.sin(el) * len) / segs;
    }
  }
  if (bloom) { L.pal = 0; for (let i = 0; i < 3; i++) { const c = P(i * 2.1, 0.35, 0.95 + i * 0.1); seedHead(L, c, 0.14, 0.07, lin(bloom), 0.08, i); } }
  return { leaf: L.build() };
};

// Young palm on the ground.
function makePalmlet(idx, lod) {
  const R = rng(9400 + idx), L = new Fronds(); L.pal = idx ? 21 : 20;
  const n = lod ? 6 : 9;
  for (let i = 0; i < n; i++) frond(L, V(0, 0.05, 0), i * 2.4, 1.3 + R() * 0.5, 1.0 + R() * 0.4, 1.5, 0.3, lod ? 1 : 0, 0, R);
  return { leaf: L.build() };
}

// ---------- stone and earth ----------
// Hexagonal basalt columns.
function makeBasalt(idx, lod) {
  const R = rng(9600 + idx * 5), G = new SolidGeo(), r = 0.55, H = [3.2, 5, 1.6][idx];
  const cells = [[0, 0]]; for (let i = 0; i < 6; i++) cells.push([Math.cos(i * 1.0472) * r * 1.78, Math.sin(i * 1.0472) * r * 1.78]);
  if (idx !== 2) for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.5; cells.push([Math.cos(a) * r * 3.3, Math.sin(a) * r * 3.3]); }
  cells.forEach(([x, z], i) => {
    const h = H * (i === 0 ? 1 : i < 7 ? 0.5 + R() * 0.4 : 0.2 + R() * 0.3), c = scl(lin(0x5a5660), 0.85 + R() * 0.3), top = scl(c, 1.25), tilt = (R() - 0.5) * 0.2;
    const at = (j, y, k = 1) => V(x + Math.cos(j * 1.0472 + 0.5236) * r * k, y + (y > 0 ? Math.cos(j * 1.0472) * tilt * r : 0), z + Math.sin(j * 1.0472 + 0.5236) * r * k);
    for (let j = 0; j < 6; j++) {
      const n = dirA(j * 1.0472 + 1.0472);
      const q = [G.v(at(j, -1.5), n, 0.3, 0, c, [0, 0.4, 0, 0]), G.v(at(j + 1, -1.5), n, 0.3, 0, c, [0, 0.4, 0, 0]), G.v(at(j + 1, h - 0.08), n, 0.3, 0, c, [0.2, 1, 0, 0]), G.v(at(j, h - 0.08), n, 0.3, 0, c, [0.2, 1, 0, 0])];
      G.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      const nb = n.clone().setY(1).normalize();
      const e = [G.v(at(j, h - 0.08), nb, 0, 0, top, [1, 1, 0, 0]), G.v(at(j + 1, h - 0.08), nb, 0, 0, top, [1, 1, 0, 0]), G.v(at(j + 1, h, 0.85), nb, 0, 0, top, [0.5, 1, 0, 0]), G.v(at(j, h, 0.85), nb, 0, 0, top, [0.5, 1, 0, 0])];
      G.i.push(e[0], e[2], e[1], e[0], e[3], e[2]);
    }
    const ci = G.v(V(x, h, z), UP, 0, 0, top, [0, 1, 0, 0]), ring = [0, 1, 2, 3, 4, 5].map((j) => G.v(at(j, h, 0.85), UP, 0, 0, top, [0, 1, 0, 0]));
    for (let j = 0; j < 6; j++) G.i.push(ci, ring[(j + 1) % 6], ring[j]);
  });
  return { wood: G.build() };
}

// A low vent of dark rock around glowing embers.
function makeVent(idx, lod) {
  const R = rng(9650 + idx), W = new WoodGeo(), G = new LeafGeo2();
  const rock = lin(0x4e4850), hot = lin(0xff7a2a), core = lin(0xffc050);
  lathe(W, [[1.5, -0.3, rock, 0.6, 0], [1.1, 0.25, rock, 0.9, 0], [0.8, 0.5, scl(rock, 1.2), 1, 0], [0.62, 0.45, lin(0x8a4030), 1, 0.2], [0.5, 0.3, hot, 1, 1.6], [0.001, 0.28, core, 1, 2.2]], lod ? 7 : 12, M4(V()), { wob: (a) => [1 + 0.12 * Math.sin(a * 3 + idx), 0.05 * Math.sin(a * 5)] });
  for (let i = 0; i < (lod ? 3 : 7); i++) { const a = i * 0.9 + R(), s = 0.2 + R() * 0.2; lathe(W, [[s, -0.1, rock, 0.6], [s * 0.8, s * 0.7, rock, 1], [0.001, s, scl(rock, 1.2), 1]], 6, M4(P(a, 1.35, 0))); }
  G.col = hot; G.tr = 0.35; G.card(V(0, 0.7, 0), UP, 3.2, 0, 0, { sw: 0 });
  return { wood: W.build(), glow: G.build() };
}

function makeMound(idx, lod) {
  const W = new WoodGeo(), c0 = lin(0xa86a44), c1 = lin(0xc88a5a), R = rng(9750 + idx);
  const spire = (x, z, r, h) => lathe(W, [[r * 1.5, -0.4, c0, 0.6], [r * 1.05, h * 0.15, c0, 0.85], [r * 0.8, h * 0.4, mixc(c0, c1, 0.4), 1], [r * 0.62, h * 0.55, mixc(c0, c1, 0.5), 0.9], [r * 0.5, h * 0.75, c1, 1], [r * 0.25, h * 0.95, c1, 1], [0.001, h, c1, 1]].filter((_, i) => !lod || i % 2 === 0), lod ? 6 : 10, M4(V(x, 0, z)), { wob: (a, i) => [1 + 0.12 * Math.sin(a * 4 + i + idx), 0] });
  spire(0, 0, 0.75, 2.6 + idx * 0.6);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(); spire(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.4, 1 + R() * 0.8); }
  return { wood: W.build() };
}

// Rounded granite boulders piled into a kopje.
function makeKopje(idx, lod) {
  const R = rng(9800 + idx * 3), G = new SolidGeo(), col = lin(0xc09a78);
  const put = (x, y, z, s, o) => emit(G, stone(R, { cuts: lod ? 3 : 6, top: 0.9, taper: 0.2, ...o }), { bevel: 0.16, col: scl(col, 0.92 + R() * 0.15), M: M4(V(x, y, z), s, R() * 6), moss: 0, ground: 0, lod });
  put(0, 1.0, 0, 2.2, { sx: 1.3, sy: 0.9, sz: 1.1 });
  put(2.4, 0.6, 0.8, 1.5, { sx: 1.1, sy: 1, sz: 1 });
  put(-2.0, 0.5, -1.0, 1.4, { sx: 1.2, sy: 0.8, sz: 1 });
  put(0.3, 3.3, 0.1, 1.3 + idx * 0.2, { sx: 1.1, sy: 0.85, sz: 1 });
  if (idx) put(-0.6, 0.4, 2.2, 0.9, { sx: 1, sy: 1, sz: 1 });
  return { wood: G.build() };
}

function makeDriftwood(idx, lod) {
  const R = rng(9850 + idx), W = new WoodGeo(), col = lin(0xc8b8a0); W.style = STYLE.smooth;
  const attr = (t, p) => [0, lerp(0.7, 1, smooth(0, 0.3, p.y)), 0, 0.4];
  const len = 2.6 + idx;
  tube(W, [V(-len / 2, 0.1, 0), V(-0.4, 0.18, 0.15), V(0.5, 0.14, -0.1), V(len / 2, 0.22, 0.1)], (t) => lerp(0.2, 0.08, t), { seg: lod ? 3 : 8, sides: lod ? 5 : 8, col, attr });
  for (let i = 0; i < 3; i++) { const x = -0.6 + i * 0.7, s = i % 2 ? 1 : -1; tube(W, [V(x, 0.15, 0), V(x + 0.4, 0.3 + R() * 0.3, s * 0.4), V(x + 0.8, 0.3 + R() * 0.4, s * 0.7)], (t) => lerp(0.08, 0.02, t), { seg: 3, sides: 4, col, attr }); }
  return { wood: W.build() };
}

// Shells and a starfish.
function makeShells(idx, lod) {
  const R = rng(9870 + idx), G = new SolidGeo();
  for (let i = 0; i < (lod ? 4 : 8); i++) { const s = 0.05 + R() * 0.06; cragPebble(G, P(i * 2.4, 0.2 + R() * 0.6, 0), s, s * 0.6, s * 0.8, R() * 6, lin([0xf6e6d0, 0xf0c0b0, 0xe8d8c0][i % 3]), lod, R); }
  const c = V(0.1, 0.05, 0.1), col = lin(idx ? 0xe8604a : 0xf09040), ci = G.v(c.clone().add(V(0, 0.05, 0)), UP, 0, 0, col, [0, 1, 0, 0]);
  const ring = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 0.08 : 0.24; ring.push(G.v(c.clone().add(P(a, r, -0.02)), dirA(a, 1.5).normalize(), 0, 0, scl(col, i % 2 ? 0.8 : 1.1), [0, 1, 0, 0])); }
  for (let i = 0; i < 10; i++) G.i.push(ci, ring[(i + 1) % 10], ring[i]);
  return { wood: G.build() };
}

// Flat stepping stones.
function makeStones(idx, lod) {
  const R = rng(9880 + idx), G = new SolidGeo(), col = lin(idx ? 0x8a8690 : 0xb8ae9c);
  cragPebble(G, V(0, -0.02, 0), 0.5, 0.12, 0.42, R() * 6, col, lod, R);
  cragPebble(G, V(0.75, -0.02, 0.3), 0.32, 0.1, 0.3, R() * 6, scl(col, 0.92), lod, R);
  return { wood: G.build() };
}

// ---------- registration ----------
const tree = (n, make, h, r, o = {}) => ({ n, make, lods: [40, 95, 1e9], h, r, mat: 'leaf2', solid: 'wood', cast: 1, sh: 1.6, sink: 0.1, vary: 0.8, ...o });
const shrub = (n, make, o = {}) => ({ n, make, lods: [32, 120], h: 1.2, r: 1.3, mat: 'leaf2', cast: 1, sh: 0.5, sink: 0.08, vary: 0.8, tilt: 1, cut: 0.6, ...o });
const plant = (n, make, o = {}) => ({ n, make, lods: [20, 60], h: 0.8, r: 0.9, mat: 'plant', cast: 0, sh: 0.2, sink: 0.02, vary: 0.8, tilt: 1, ...o });
const prop = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, mat: 'prop', solid: 'woodS', cast: 1, sink: 0.04, vary: 0.4, fade: 1, ...o });
const crag = (n, make, lods, h, r, o = {}) => ({ n, make, lods, h, r, mat: 'rock', solid: 'crag', cast: 1, sink: 0.3, vary: 0.5, ...o });
const small = (n, make, o = {}) => crag(n, make, [18, 50], 0.2, 0.9, { solid: 'cragS', cast: 0, sink: 0, conform: 1, fade: 1, foot: 0.7, ...o });

const stones = (pre, hex, moss) => ({
  [pre + 'rock']: { n: 4, make: restone((i, l) => makeRock(i, l), hex, moss), lods: [35, 140], h: 1, r: 1, mat: 'rock', cast: 1, sink: 0.08, vary: 0.5 },
  [pre + 'boulder']: { n: 3, make: restone((i, l) => makeRock(i, l, true), hex, moss), lods: [60, 1e9], h: 2.5, r: 2.2, mat: 'rock', cast: 1, sink: 0.15, vary: 0.5 },
  [pre + 'spire']: crag(3, restone(makeSpire, hex, moss), [50, 120, 1e9], 8, 2.6, { foot: 1.6 }),
  [pre + 'cliff']: crag(3, restone(makeCliff, hex, moss), [50, 120, 1e9], 6, 4.6, { foot: 2.5 }),
  [pre + 'pebbles']: small(2, restone(makePebbles, hex, 0)),
});

addKinds({
  palm: tree(3, makePalm, 8.5, 4, { sh: 1.2, vary: 0.6, far: (g) => farFor(g.userData.idx)() }),
  acacia: tree(3, makeAcacia, 7, 5.5, { sh: 1.8, vary: 0.6, warm: 1 }),
  baobab: tree(2, makeBaobab, 11, 5, { sh: 2, foot: 1.6, sink: 0.3, vary: 0.5, warm: 1 }),
  gnarled: tree(3, makeGnarled, 7, 3.5, { lods: [35, 80, 220], fade: 1, sh: 1, vary: 0.4 }),
  cypress: tree(3, makeCypress, 8, 1.6, { sh: 1, vary: 0.6 }),
  duskpine: tree(2, repaint(makePine, { all: 24 }), 10, 3.2, { mat: 'leaf', solid: 'bark', sh: 1.3 }),
  duskwillow: tree(2, repaint(makeWillow, { all: 23 }), 8, 4.8, { sh: 1.8, vary: 0.5, warm: 1 }),
  scrub: shrub(3, bushOf(9200, [[21, 22], [22, 21], [21, 22, 0xffd040]], FINE, { flat: 0.7, density: 0.95 }), { warm: 1, vary: 0.6 }),
  duskbush: shrub(3, bushOf(9210, [[24, 24], [23, 24, 0xd8c8ff], [24, 23]], BROAD), { vary: 0.5 }),
  hibiscus: shrub(3, bushOf(9220, [[20, 16, 0xff4a5a], [20, 16, 0xffa030], [16, 20, 0xfff0e0]], BROAD), { vary: 0.5 }),
  emberbush: shrub(2, bushOf(9230, [[16, 21, 0xff6a30], [21, 16, 0xffb030]], BROAD, { flat: 0.75 }), { vary: 0.5 }),
  hedge: shrub(2, makeHedge, { r: 1.8, vary: 0.3, tilt: 0 }),
  palmlet: shrub(2, makePalmlet, { lods: [25, 80], h: 1.3, r: 1.4, sh: 0.3 }),
  tuft: plant(2, tussock(100, [[0x3a7438, 0x9cc24a, 0, 0.55, 16, 0.5], [0x3a7438, 0xa8c050, 0xd8d090, 0.6, 14, 0.45]]), { h: 0.6 }),
  drygrass: plant(2, tussock(110, [[0x8a7a3a, 0xe8cc78, 0xf0dca0, 0.9, 18, 0.5], [0x7a7a3a, 0xd8c070, 0, 0.75, 18, 0.55]]), { h: 0.9, lods: [22, 70] }),
  dunegrass: plant(2, tussock(120, [[0x5a8a50, 0xc8d088, 0xe8dcb0, 0.7, 16, 0.7], [0x6a9050, 0xb8c880, 0, 0.6, 16, 0.75]])),
  rustgrass: plant(2, tussock(130, [[0x7a5a30, 0xd8a850, 0xe8c080, 0.65, 16, 0.5], [0x6a6a34, 0xc8a848, 0, 0.6, 16, 0.5]])),
  duskgrass: plant(2, tussock(140, [[0x3a4a6a, 0x8a90b8, 0xc8b0f0, 0.7, 16, 0.5], [0x3a5a60, 0x80a0a0, 0, 0.6, 16, 0.5]])),
  ashgrass: plant(2, tussock(150, [[0x5a5a38, 0xb0a060, 0xd08050, 0.6, 14, 0.55], [0x4a6a3a, 0x98a858, 0, 0.55, 14, 0.55]])),
  aloe: plant(3, rosette(160, [[0x4a7a5a, 0x7aa878, 0xc8a070, 0xff7a30], [0x5a8060, 0x90b080, 0xd0b080, 0], [0x6a5a48, 0x8a8a50, 0xd85a30, 0xffb030]]), { h: 0.8 }),
  monstera: plant(3, broadleaf(170, [[20, 0], [16, 0xff5a40], [20, 0xffc040]]), { h: 1, r: 1.2 }),
  basalt: crag(3, makeBasalt, [50, 120, 1e9], 4, 2.4, { foot: 1.5 }),
  vent: prop(2, makeVent, [30, 110], 0.6, 1.6, { cast: 0, foot: 1, tilt: 1 }),
  mound: prop(2, makeMound, [35, 130], 2.8, 1.2, { foot: 0.8, sink: 0.1 }),
  kopje: { n: 2, make: makeKopje, lods: [60, 1e9], h: 4.5, r: 4, mat: 'rock', cast: 1, sink: 0.4, vary: 0.5, foot: 2.5 },
  driftwood: prop(2, makeDriftwood, [25, 80], 0.5, 1.6, { conform: 1, foot: 1.2, cast: 0 }),
  shells: small(2, makeShells),
  flagstones: small(2, makeStones),
  ...stones('lava', 0x5e5860, 0),
  ...stones('red', 0xc8946c, 0),
  ...stones('dusk', 0x8a8698, 0),
});
