import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../../../core.js';
import { tube, V, lin } from '../../../../../hd/nature/geo.js';
import { WoodGeo, STYLE, TAU, dirA, grid, fin, lathe, mixc } from '../../../../../hd/nature/geo2.js';
import { roots } from '../../../../../hd/nature/trees.js';
import { Leaves, T } from './atlas.js';
import { P } from './flora.js';

// Savanna trees: umbrella acacias, baobabs, palms, dead snags and the Elder tree.

const HP = Math.PI / 2;
const out = (W, L) => ({ wood: W?.count ? W.build() : null, leaf: L?.count ? L.build() : null });
const lobe = (c, rx, ry, pal, o = {}) => ({ c, r: V(rx, ry, o.rz ?? rx), pal, ...o });
const ACACIA = { tiles: [T.acacia, T.acacia, T.acaciaDense], dense: T.acaciaDense, sprig: T.sprig };
const BROAD = { tiles: [T.broad, T.broad, T.broadDense], dense: T.broadDense, sprig: T.sprig };

function fib(i, n, j = 0) {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j;
  return V(Math.cos(a) * r, y, Math.sin(a) * r);
}

/** Fills lobes with leaf cards, shaded as one crown. */
export function canopy(G, lobes, R, o) {
  const { lod = 0, size = 1.5, density = 1, set = BROAD, sway, global = 0.45, minY = -0.75, bend = 0.55, bias = 0, aoMin = 0.35, aspect = 1, lift = 0.12 } = o;
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const l of lobes) { lo.min(l.c.clone().sub(l.r)); hi.max(l.c.clone().add(l.r)); }
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5);
  const cs = size * [1, 1.55, 2.1][lod];
  const inside = (p, self, m) => lobes.some((l) => { if (l === self) return false; const x = (p.x - l.c.x) / l.r.x, y = (p.y - l.c.y) / l.r.y, z = (p.z - l.c.z) / l.r.z; return x * x + y * y + z * z < m; });
  const occl = (p) => {
    let occ = 0;
    for (const l of lobes) { if (l.c.y - p.y < 0.2) continue; const dx = (l.c.x - p.x) / l.r.x, dz = (l.c.z - p.z) / l.r.z; occ += Math.max(0, 1 - (dx * dx + dz * dz) / 1.6) * 0.35; }
    const shell = p.clone().sub(C).divide(E).length();
    return clamp(1.05 - occ * 0.6 - Math.max(0, 0.8 - shell) * 0.8, aoMin, 1);
  };
  for (const l of lobes) {
    const S = l.set || set, dense = lod === 2 ? T.far : S.dense;
    G.pal = l.pal;
    const area = (l.r.x * l.r.z + l.r.y * (l.r.x + l.r.z)) / 3;
    const n = Math.max(lod === 2 ? 4 : 6, Math.round(((area * 12.5) / (cs * cs * aspect)) * 1.9 * density));
    const j = R() * 6, lb = (R() - 0.5) * 0.1;
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += (R() - 0.5) * 0.25; d.y += (R() - 0.5) * 0.25; d.z += (R() - 0.5) * 0.25; d.normalize();
      if (d.y < minY) continue;
      const rr = 0.72 + R() * 0.25;
      const p = V(l.c.x + d.x * l.r.x * rr, l.c.y + d.y * l.r.y * rr, l.c.z + d.z * l.r.z * rr);
      if (inside(p, l, 0.7)) continue;
      const nn = d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global); nn.y += lift; nn.normalize();
      const hgt = (p.y - lo.y) / (hi.y - lo.y);
      G.pal = l.mix && R() < (l.mixK ?? 0.25) ? l.mix : l.pal;
      G.card(p, nn, cs * (0.8 + R() * 0.4), aspect > 1 ? (R() - 0.5) * 0.5 : R() * TAU, lod === 2 ? dense : S.tiles[(R() * S.tiles.length) | 0],
        { ph: R(), sw: sway(p) + 0.04, ao: occl(p), bias: bias + lb + (hgt - 0.5) * 0.16 + d.y * 0.05, bend, flip: R() < 0.5, aspect });
    }
    G.pal = l.pal;
    const nf = [4, 3, 2][lod];
    for (let i = 0; i < nf; i++) {
      const d = fib(i, nf, j + 1), p = V(l.c.x + d.x * l.r.x * 0.4, l.c.y + d.y * l.r.y * 0.35, l.c.z + d.z * l.r.z * 0.4);
      const gn = p.clone().sub(C).divide(E); if (gn.lengthSq() < 1e-4) gn.set(0, 1, 0); gn.normalize();
      const asp = clamp(l.r.x / l.r.y, 1, 2.2), fs = Math.min(l.r.x * 1.6, l.r.y * 1.9 * asp) * (lod === 2 ? 1.15 : 1);
      G.card(p, d.clone().lerp(gn, 0.6).normalize(), fs / asp, (R() - 0.5) * 0.3, dense, { ph: R(), sw: sway(p), ao: Math.max(aoMin, occl(p) * 0.8), bias: bias - 0.1, bend: 0.7, aspect: asp });
    }
    if (lod < 2) for (let i = 0; i < Math.round(n * 0.2); i++) {
      const d = V(R() - 0.5, R() * 0.8 - 0.3, R() - 0.5).normalize();
      const p = V(l.c.x + d.x * l.r.x * 1.05, l.c.y + d.y * l.r.y * 1.05, l.c.z + d.z * l.r.z * 1.05);
      if (inside(p, l, 1.1)) continue;
      G.card(p, d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global).normalize(), cs * 0.8, R() * TAU, S.sprig, { ph: R(), sw: sway(p) + 0.08, ao: 1, bias: bias + 0.05, bend: 0.4 });
    }
  }
}

/** Hanging curtain. */
export function hang(L, top, a, len, w, tile, { segs = 2, sw0 = 0.1, sw1 = 0.35, ao = 0.9, bias = 0, ph = 0 } = {}) {
  const side = dirA(a + 1.57), n = dirA(a).setY(0.5).normalize(), rows = [];
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    rows.push({ c: top.clone().setY(top.y - len * t), s: side.clone().multiplyScalar(w * (1 - 0.25 * t)), n, t: 1 - t, sw: lerp(sw0, sw1, t), ao: lerp(ao * 0.85, ao, t), bias: bias + 0.06 - t * 0.1 });
  }
  L.strip(rows, tile, ph);
}

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// ---------- acacia ----------
const ACACIAS = [
  { H: 7.2, fork: 2.6, r: 0.34, spread: 4.2, limbs: 4, lean: 0.5, pal: 'acacia', alt: 'acacia2', bark: 0x6e5444 },
  { H: 6.4, fork: 1.6, r: 0.3, spread: 4.6, limbs: 3, lean: 1.1, pal: 'acacia2', alt: 'acacia', bark: 0x66503f, twin: 1 },
  { H: 8.2, fork: 3.4, r: 0.4, spread: 4.8, limbs: 5, lean: 0.3, pal: 'acacia', alt: 'dry', bark: 0x725848 },
  { H: 5.2, fork: 1.4, r: 0.24, spread: 3.0, limbs: 3, lean: 0.8, pal: 'dry', alt: 'acacia', bark: 0x6a5040, twin: 1 },
];
export const N_ACACIA = ACACIAS.length;

export function makeAcacia(idx, lod, over) {
  const S = { ...ACACIAS[idx], ...over }, seed = 5100 + idx * 31, R = rng(seed), W = new WoodGeo(), L = new Leaves(), col = lin(S.bark);
  const sway = (p) => 0.1 * Math.pow(clamp(p.y / S.H, 0, 1.2), 2) + 0.02 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.6, smooth(S.H - 3, S.H - 0.5, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), 0, 0.3];
  const seg = (a, b, c) => [a, b, c][lod];
  const a0 = R() * TAU, ld = dirA(a0);
  const fork = ld.clone().multiplyScalar(S.lean).setY(S.fork);
  tube(W, [V(0, -0.8, 0), V(0, 0.4, 0), fork.clone().multiplyScalar(0.4).setY(S.fork * 0.55), fork, fork.clone().add(V(0, 0.5, 0))],
    (t) => S.r * (1 + 0.7 * smooth(0.35, 0.05, t)) * lerp(1, 0.7, smooth(0.5, 1, t)), { seg: seg(8, 4, 2), sides: seg(10, 6, 4), col, attr, shape: lod ? null : (t, a) => 1 + 0.08 * Math.sin(a * 5 + t * 3) });
  roots(W, R, 4, S.r, 0.7, col, lod, attr);
  const lobes = [], pal = P[S.pal], alt = P[S.alt];
  const top = S.H - 0.5;
  for (let i = 0; i < S.limbs; i++) {
    const a = a0 + (i / S.limbs) * TAU + (R() - 0.5) * 0.6, d = dirA(a), sp = S.spread * (0.6 + R() * 0.25);
    const st = S.twin ? fork.clone().setY(S.fork * (0.5 + R() * 0.5)) : fork.clone().setY(S.fork - R() * 0.6);
    const y = top - 0.25 - R() * 0.35;
    const end = fork.clone().addScaledVector(d, sp).setY(y);
    const m1 = st.clone().lerp(end, 0.35).addScaledVector(d, -0.2).add(V(0, 0.5, 0)), m2 = st.clone().lerp(end, 0.72).add(V(0, 0.15, 0));
    tube(W, [st, m1, m2, end], (t) => S.r * lerp(0.62, 0.16, t), { seg: seg(8, 4, 2), sides: seg(7, 5, 3), col, attr, seed: R() });
    const pr = S.spread * 0.55;
    lobes.push(lobe(end.clone().add(V(0, 0.3, 0)), pr, 0.62, i % 2 ? alt : pal, { mix: i % 2 ? pal : alt }));
    for (const s of [-1, 1]) {
      const b = a + s * (0.5 + R() * 0.3), e2 = fork.clone().addScaledVector(dirA(b), sp * (1.05 + R() * 0.25)).setY(y - 0.2 - R() * 0.5);
      if (lod < 2) tube(W, [m1.clone().lerp(m2, 0.5), m2.clone().lerp(e2, 0.5).add(V(0, -0.3, 0)), e2], (t) => S.r * lerp(0.3, 0.1, t), { seg: lod ? 2 : 4, sides: lod ? 3 : 5, col, attr });
      if (lod < 2 || s > 0) lobes.push(lobe(e2.clone().add(V(0, 0.2, 0)), pr * 0.72, 0.5, s > 0 ? pal : alt));
    }
    // weaver nests
    if (!lod && idx === 2 && i % 2 === 0) {
      const p = m2.clone().lerp(end, 0.4);
      tube(W, [p, p.clone().add(V(0, -0.6, 0))], () => 0.02, { seg: 1, sides: 3, col, attr });
      lathe(W, [[0, -0.35, lin(0xb08a50), 0.8], [0.2, -0.25, lin(0xc09a58), 0.9], [0.24, 0, lin(0xc8a460), 1], [0.12, 0.25, lin(0xc8a460), 1], [0, 0.35, lin(0xc8a460), 1]], 7, at(p.x, p.y - 0.9, p.z), { style: STYLE.moss });
    }
  }
  const c = fork.clone().setY(top + 0.1);
  tube(W, [fork, fork.clone().lerp(c, 0.5).add(V(0.2, 0, 0.1)), c], (t) => S.r * lerp(0.5, 0.15, t), { seg: seg(4, 2, 1), sides: seg(6, 4, 3), col, attr });
  lobes.push(lobe(c.clone().add(V(0, 0.45, 0)), S.spread * 0.7, 0.7, pal, { mix: alt }));
  // a lower shelf on some trees
  if (idx === 0 || idx === 2) {
    const d = dirA(a0 + 2), st = fork.clone().setY(S.fork + 0.2), e = st.clone().addScaledVector(d, S.spread * 0.95).setY(top - 2.1);
    tube(W, [st, st.clone().lerp(e, 0.5).add(V(0, -0.2, 0)), e], (t) => S.r * lerp(0.4, 0.12, t), { seg: seg(5, 2, 1), sides: seg(5, 4, 3), col, attr });
    lobes.push(lobe(e.clone().add(V(0, 0.2, 0)), 1.7, 0.5, alt));
  }
  canopy(L, lobes, rng(seed + 7 + lod), { lod, set: ACACIA, sway, size: 1.15, aspect: 1.5, density: 1.15, global: 0.4, minY: -0.6, aoMin: 0.45, lift: 0.35, bias: 0.04 });
  return out(W, L);
}

// ---------- baobab ----------
const BAOBABS = [
  { H: 5.6, r: 1.55, limbs: 7, spread: 4.4, bark: 0x9a8470, leaf: 1, pal: 'baobab' },
  { H: 6.4, r: 1.4, limbs: 7, spread: 4.6, bark: 0x92806e, leaf: 0.85, pal: 'acacia' },
  { H: 5.0, r: 1.7, limbs: 6, spread: 4.0, bark: 0xa08870, leaf: 0.6, pal: 'dry' },
];
export const N_BAOBAB = BAOBABS.length;

function baobabTrunk(W, { H, r, col, lod, flutes = 7, ph = 0, moss = 0, lean = V() }) {
  const segs = [18, 8, 4][lod], sides = [32, 14, 7][lod], rows = [], cs = [];
  const rad = (t) => r * (1.2 - 0.22 * smooth(0.05, 0.25, t) + 0.14 * Math.sin(Math.PI * clamp((t - 0.15) * 1.5, 0, 1)) - 0.3 * smooth(0.5, 0.9, t) - 0.6 * smooth(0.9, 1, t));
  const c0 = mixc(col, lin(0x7a6450), 0.5), c1 = mixc(col, lin(0xb4a490), 0.35);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, y = lerp(-1.2, H + 0.6, t), c = lean.clone().multiplyScalar(t).setY(y), row = [];
    cs.push(c);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU, f = Math.sin(a * flutes + ph + t * 1.5) * 0.6 + Math.sin(a * 3 + ph) * 0.4;
      const fold = Math.sin(t * 26 + Math.sin(a * 2 + ph) * 2) * smooth(0.2, 0.4, t) * smooth(0.95, 0.7, t);
      const m = 1 + (0.07 + 0.14 * smooth(0.35, 0.05, t)) * f + 0.025 * fold + 0.05 * Math.sin(a + t * 4 + ph);
      const d = dirA(a), p = c.clone().addScaledVector(d, Math.max(0.05, rad(t)) * m);
      row.push({ p, c: mixc(c0, c1, smooth(0.1, 0.7, t) * (0.8 + 0.2 * f)), w: [0, clamp(0.72 + 0.28 * smooth(0.1, 0.3, t) + f * 0.16 + fold * 0.06, 0.45, 1.05) * lerp(1, 0.8, smooth(0.8, 1, t)), moss * smooth(0.5, 0.1, t) * (0.6 + 0.4 * Math.sin(a)), 0.5], uv: [(j / sides) * 6, y / 2.5] });
    }
    rows.push(row);
  }
  grid(W, rows, (i) => cs[i]);
  return rad;
}

export function makeBaobab(idx, lod) {
  const S = BAOBABS[idx], seed = 5600 + idx * 37, R = rng(seed), W = new WoodGeo(), L = new Leaves(), col = lin(S.bark);
  const sway = (p) => 0.06 * smooth(S.H, S.H + 4, p.y) + 0.012 * Math.hypot(p.x, p.z) * smooth(S.H - 1, S.H + 2, p.y);
  const attr = (t, p) => [sway(p), lerp(0.85, 1, t), 0, 0.4];
  const lean = dirA(R() * TAU).multiplyScalar(0.4);
  baobabTrunk(W, { H: S.H, r: S.r, col, lod, ph: R() * 6, lean });
  const lobes = [], a0 = R() * TAU, crown = lean.clone().setY(S.H - 0.4);
  const limb = (st, a, len, rise, r, depth) => {
    const d = dirA(a), s = dirA(a + 1.57);
    const end = st.clone().addScaledVector(d, len).add(V(0, rise, 0));
    const m1 = st.clone().addScaledVector(d, len * 0.4).addScaledVector(s, (R() - 0.5) * 0.8).add(V(0, rise * 0.55, 0));
    const m2 = st.clone().addScaledVector(d, len * 0.75).addScaledVector(s, (R() - 0.5) * 0.6).add(V(0, rise * 0.6, 0));
    tube(W, [st, m1, m2, end], (t) => r * lerp(1, 0.3, Math.pow(t, 0.8)), { seg: [7, 3, 2][lod] - depth, sides: Math.max(3, [8, 5, 3][lod] - depth * 2), col, attr, seed: R() });
    return [m1, m2, end];
  };
  for (let i = 0; i < S.limbs; i++) {
    const a = a0 + (i / S.limbs) * TAU + (R() - 0.5) * 0.5, len = S.spread * (0.75 + R() * 0.4), rise = 1.4 + R() * 1.8;
    const st = crown.clone().addScaledVector(dirA(a), S.r * 0.3).add(V(0, -R() * 0.8, 0));
    const [m1, m2, end] = limb(st, a, len, rise, S.r * 0.34, 0);
    const leafy = R() < S.leaf + 0.2;
    if (leafy) lobes.push(lobe(end.clone().add(V(0, 0.4, 0)), 1.5 + R() * 0.5, 0.95, P[S.pal], { mix: P.acacia2 }));
    for (const s of [-1, 1]) {
      const from = s > 0 ? m2 : m1.clone().lerp(m2, 0.5);
      if (lod === 2 && s < 0) continue;
      const [, , e2] = limb(from, a + s * (0.6 + R() * 0.4), 1.6 + R() * 0.8, 0.6 + R() * 1.2, S.r * 0.15, 1);
      if (R() < S.leaf) lobes.push(lobe(e2.clone().add(V(0, 0.3, 0)), 1.1 + R() * 0.4, 0.75, P[S.pal]));
      else if (!lod) limb(e2, a + s, 0.8, 0.7, 0.08, 1);
    }
    // hanging fruit
    if (!lod && i % 2 === 0) {
      const p = m2.clone(), fc = lin(0xa8a070);
      tube(W, [p, p.clone().add(V(0, -0.8, 0))], () => 0.025, { seg: 1, sides: 3, col, attr });
      lathe(W, [[0, -0.3, fc, 0.8], [0.13, -0.18, fc, 0.9], [0.15, 0.05, fc, 1], [0.08, 0.22, fc, 1], [0, 0.28, fc, 1]], 6, at(p.x, p.y - 1.05, p.z));
    }
  }
  const [, , topE] = limb(crown, a0 + 1, 0.8, 3.2, S.r * 0.25, 0);
  lobes.push(lobe(topE.clone().add(V(0, 0.3, 0)), 1.7, 1.0, P[S.pal], { mix: P.acacia }));
  canopy(L, lobes, rng(seed + 3 + lod), { lod, set: BROAD, sway, size: 1.25, density: 1.0, global: 0.35, aoMin: 0.45 });
  return out(W, L);
}

// ---------- palm ----------
export const N_PALM = 3;
export function makePalm(idx, lod) {
  const seed = 5900 + idx * 13, R = rng(seed), W = new WoodGeo(), L = new Leaves();
  const H = [7, 5.5, 8.5][idx], bend = [1.6, 1.0, 2.2][idx], col = lin(0xa08868);
  const sway = (p) => 0.18 * Math.pow(clamp(p.y / H, 0, 1.2), 2);
  const ax = (t) => V(bend * t * t, lerp(-0.6, H, t), Math.sin(t * 3) * 0.2);
  const pts = [0, 0.25, 0.5, 0.75, 1].map(ax);
  tube(W, pts, (t) => (0.26 - 0.08 * t) * (1 + 0.6 * smooth(0.15, 0, t)) * (lod ? 1 : 1 + 0.07 * Math.sin(t * H * 14)), { seg: [28, 6, 3][lod], sides: [8, 6, 4][lod], col, attr: (t, p) => [sway(p), lerp(0.75, 1, smooth(0, 1, p.y)), 0, 0.3] });
  const top = ax(1);
  if (lod < 2) for (let i = 0; i < 5; i++) { const p = top.clone().addScaledVector(dirA(i * 1.3), 0.3).add(V(0, -0.35 - (i % 2) * 0.15, 0)), c = lin(0xc87a30); lathe(W, [[0, -0.16, c, 0.8], [0.14, -0.05, c, 1], [0.12, 0.08, c, 1], [0, 0.16, c, 1]], 6, at(p.x, p.y, p.z)); }
  const n = [11, 9, 6][lod];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.3, d = dirA(a), s = dirA(a + 1.5708), up = i / n;
    const len = 3.2 + R() * 0.9, lift = lerp(0.2, 1.1, up), segs = [6, 4, 3][lod], rows = [], p = top.clone(), ph = R();
    L.pal = i % 4 === 0 && up < 0.3 ? P.dry : P.palm;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, el = lift - t * 1.7;
      rows.push({ c: p.clone(), s: s.clone().multiplyScalar(lod === 2 ? 1.2 : 1.0), n: d.clone().multiplyScalar(0.5).setY(1).normalize(), t, sw: sway(p) + t * 0.25, ao: lerp(0.6, 1, t), bias: t * 0.15 - 0.05 });
      p.addScaledVector(d, (Math.cos(el) * len) / segs); p.y += (Math.sin(el) * len) / segs;
    }
    L.strip(rows, T.frond, ph);
  }
  return out(W, L);
}

// ---------- dead snag ----------
export function makeSnag(idx, lod) {
  const R = rng(6100 + idx * 7), W = new WoodGeo(), col = lin(idx ? 0x9a8a7a : 0x8a7868);
  const attr = (t, p) => [0, lerp(0.7, 1, smooth(0, 1, p.y)), 0, 0.3];
  const br = (st, dir, len, r, depth) => {
    const end = st.clone().addScaledVector(dir, len), mid = st.clone().lerp(end, 0.5).add(V((R() - 0.5) * len * 0.3, 0, (R() - 0.5) * len * 0.3));
    if (lod < 2 || depth < 2) tube(W, [st, mid, end], (t) => r * lerp(1, 0.45, t), { seg: [5, 2, 1][lod], sides: Math.max(3, [7, 5, 4][lod] - depth * 2), col, attr });
    if (depth < 2) for (let i = 0; i < (depth ? 2 : 3); i++) {
      const a = R() * TAU, nd = dir.clone().add(dirA(a).multiplyScalar(0.9)).normalize();
      br(i === 2 ? mid : end, nd, len * 0.65, r * 0.5, depth + 1);
    }
  };
  br(V(0, -0.5, 0), V(0.15 * (idx + 1), 1, 0).normalize(), 3.2 + idx, 0.3, 0);
  return out(W, null);
}

// ---------- the Elder: a colossal baobab wrapped in strangler roots ----------
export function makeElder(idx, lod) {
  const seed = 777, R = rng(seed), W = new WoodGeo(), L = new Leaves(), col = lin(0x8e7662), col2 = lin(0x7a6452);
  const H = 9.5, r = 3.3;
  const sway = (p) => 0.15 * smooth(8, 20, p.y) + 0.01 * Math.hypot(p.x, p.z) * smooth(7, 12, p.y);
  const attr = (t, p, n) => [sway(p), lerp(0.75, 1, smooth(-0.5, 2, p.y)) * lerp(1, 0.75, smooth(10, 15, p.y)), 0.3 + 0.55 * smooth(5, 0, p.y) * smooth(-0.5, 0.8, n.x * 0.6 + n.z * 0.8), 0.8];
  const rad = baobabTrunk(W, { H, r, col, lod, flutes: 9, ph: 1, moss: 0.9 });
  const rAt = (y) => rad(clamp((y + 1.2) / (H + 1.8), 0, 1));
  const lobes = [], hangs = [], a0 = 0.4, nb = 8;
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i / nb) * TAU + (R() - 0.5) * 0.3, Q = (d, y, da = 0) => dirA(a + da).multiplyScalar(d).setY(y);
    const e = 6.5 + R() * 2.5, wig = (R() - 0.5) * 0.4;
    fin(W, [Q(2.8, 5.5), Q(3.9, 3.0), Q(4.9, 1.2, wig * 0.3), Q(e, 0.5, wig), Q(e + 1.8, -0.5, wig * 1.2)], (t) => lerp(0.85, 0.35, t), { seg: [12, 6, 3][lod], sides: [8, 6, 4][lod], col: col2, attr, seed: R(), uvScale: 0.7, circ: 2, floor: -2, flare: 1.1 });
    // strands winding up the trunk and leaving as limbs
    const sp = 10 + R() * 3, y = 11.5 + R() * 3 + (i % 2) * 2.2, tw = 0.9;
    const pts = [];
    for (let k = 0; k <= 5; k++) { const yy = 1.5 + k * 1.5; pts.push(Q(rAt(yy) * 0.97, yy, (tw * k) / 5 + Math.sin(k * 1.7 + i) * 0.06)); }
    const b = a + tw, B = (d, yy, da = 0) => Q(d, yy, tw + da);
    const m1 = B(4.6, H + 0.6, 0.1), m2 = B(sp * 0.72, y - 1.2, -0.05), end = B(sp, y);
    tube(W, [...pts, m1, m2, end], (t) => (t < 0.45 ? lerp(0.45, 0.95, t / 0.45) : lerp(0.95, 0.28, (t - 0.45) / 0.55)), { seg: [22, 10, 5][lod], sides: [9, 6, 4][lod], col: col2, attr, seed: R(), uvScale: 0.7 });
    lobes.push(lobe(end.clone().add(V(0, 1, 0)), 4.4, 2.6, P.elder, { mix: P.lush }));
    lobes.push(lobe(m2.clone().add(V(0, 2, 0)), 3.6, 2.3, i % 2 ? P.deep : P.elder, { mix: P.elder }));
    const s = i % 2 ? 1 : -1, e2 = B(sp * 1.05, y - 2 + R() * 2, s * 0.42);
    if (lod < 2) tube(W, [m2, m2.clone().lerp(e2, 0.5).add(V(0, -0.6, 0)), e2], (t) => lerp(0.55, 0.15, t), { seg: lod ? 2 : 6, sides: lod ? 4 : 6, col: col2, attr });
    lobes.push(lobe(e2.clone().add(V(0, 0.8, 0)), 3.3, 2.1, i % 2 ? P.lush : P.blossom, { set: i % 2 ? BROAD : { tiles: [T.bloom, T.bloom, T.broad], dense: T.broadDense, sprig: T.sprig } }));
    hangs.push([m1.clone().lerp(m2, 0.7), b], [m2.clone().lerp(end, 0.6), b + 0.2], [e2.clone().add(V(0, -0.8, 0)), b + s * 0.4]);
    if (i % 3 === 1 && lod < 2 && Math.cos(b - HP) < 0.6) {
      const f = m1.clone().lerp(m2, 0.8);
      tube(W, [f, f.clone().lerp(V(f.x, 0, f.z), 0.5).add(V(0.3, 0, 0.2)), V(f.x + 0.2, -1, f.z)], (t) => 0.18 + 0.25 * smooth(0.8, 1, t) + 0.15 * smooth(0.15, 0, t), { seg: lod ? 3 : 8, sides: lod ? 4 : 6, col: col2, attr });
    }
    // glowing seed pods
    if (lod < 2) for (let k = 0; k < 2; k++) {
      const f = m2.clone().lerp(k ? e2 : end, 0.4), drop = 2 + R() * 2.5, gc = lin(k ? 0xffc860 : 0xffe0a0);
      tube(W, [f, f.clone().add(V(0, -drop, 0))], () => 0.04, { seg: 1, sides: 3, col, attr });
      lathe(W, [[0, -0.5, gc, 1, 1.6], [0.25, -0.25, gc, 1, 1.8], [0.28, 0.05, gc, 1, 1.8], [0.12, 0.3, gc, 1, 1.4], [0, 0.4, gc, 1, 1]], 8, at(f.x, f.y - drop - 0.35, f.z));
    }
  }
  // a braided sacred rope around the trunk with hanging paper charms, and tiers of glowing fungi
  {
    const straw = lin(0xd8b870), paper = lin(0xfff6e0), y0 = 5.2, rr = rAt(y0) + 0.6, pts = [];
    const n = lod ? 16 : 32;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push(dirA(a).multiplyScalar(rr).setY(y0 - 0.5 * Math.abs(Math.sin(a * 4)))); }
    tube(W, pts, (t) => 0.22 + 0.12 * Math.pow(Math.max(0, Math.sin(t * TAU)), 4), { seg: lod ? 24 : 64, sides: lod ? 5 : 8, col: straw, attr: () => [0, 1, 0, 0.6], shape: lod ? null : (t, a) => 1 + 0.15 * Math.sin(a * 3 + t * 300) });
    if (lod < 2) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.2, p = dirA(a).multiplyScalar(rr + 0.2).setY(y0 - 0.5 * Math.abs(Math.sin(a * 4)) - 0.1), sd = dirA(a + HP), nn = dirA(a);
      if (i % 2) { lathe(W, [[0, -1.3, straw, 0.9], [0.22, -1.25, straw, 1], [0.1, -0.4, straw, 1], [0.05, 0, straw, 1]], 6, at(p.x, p.y, p.z), { style: STYLE.gills }); continue; }
      W.style = STYLE.smooth; W.glow = 0.35;
      for (let k = 0; k < 4; k++) {
        const c = p.clone().add(V(0, -0.25 - k * 0.3, 0)).addScaledVector(sd, (k % 2 ? 0.1 : -0.1)), q = [c.clone().addScaledVector(sd, -0.16).add(V(0, 0.16, 0)), c.clone().addScaledVector(sd, 0.16).add(V(0, 0.16, 0)), c.clone().addScaledVector(sd, 0.16).add(V(0, -0.16, 0)), c.clone().addScaledVector(sd, -0.16).add(V(0, -0.16, 0))];
        for (const f of [1, -1]) { const id = q.map((v) => W.v(v, nn.clone().multiplyScalar(f), 0, 0, paper, [0, 1, 0, 0.5])); if (f > 0) W.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); else W.i.push(id[0], id[2], id[1], id[0], id[3], id[2]); }
      }
      W.style = STYLE.bark; W.glow = 0;
    }
    if (lod < 2) for (let k = 0; k < 9; k++) {
      // bracket fungi in little tiers
      const a = HP + (k % 2 ? 1 : -1) * (0.55 + Math.floor(k / 2) * 0.45), y = 1.2 + (k % 3) * 0.9 + R() * 0.4;
      for (let j = 0; j < 3; j++) {
        const aa = a + (j - 1) * 0.09, yy = y + j * 0.28, p = dirA(aa).multiplyScalar(rAt(yy) + 0.15).setY(yy), sc = 0.42 - j * 0.09, c = lin(0xf0b060);
        lathe(W, [[0, -0.06, c, 1, 0.9], [sc, 0, c, 1, 1.0], [sc * 0.7, 0.1, lin(0xc87838), 1, 0.4], [0, 0.14, lin(0xa86030), 1, 0.3]], 8, at(p.x, p.y, p.z));
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = a0 + i * 1.6, end = dirA(a).multiplyScalar(5).setY(17.5 + R());
    tube(W, [V(0, H - 1, 0), dirA(a).multiplyScalar(2).setY(13), end], (t) => lerp(1.1, 0.3, t), { seg: [6, 3, 2][lod], sides: [8, 5, 3][lod], col, attr });
    lobes.push(lobe(end.clone().add(V(0, 0.6, 0)), 4.6, 2.8, P.elder, { mix: P.baobab }));
  }
  lobes.push(lobe(V(0, 20, 0), 4.5, 2.6, P.elder));
  canopy(L, lobes, rng(seed + 9 + lod), { lod, set: BROAD, sway, size: 2.9, density: 1.05, global: 0.4, minY: -0.9, aoMin: 0.55 });
  if (lod < 2) for (const [p, a] of hangs) {
    const l = 3 + R() * 3.5, vine = R() < 0.6; L.pal = vine ? P.lush : P.moss;
    for (let k = 0; k < (lod ? 1 : 2); k++) hang(L, p.clone().add(V(0, -0.3, 0)), a + k * 1.3, l * (k ? 0.8 : 1), 1.2 + R() * 0.5, vine ? T.vine : T.moss, { segs: lod ? 1 : 3, sw0: sway(p), sw1: 0.45, ph: R(), ao: 0.95 });
  }
  return out(W, L);
}

// ---------- root arch over the hidden path ----------
export function makeArch(idx, lod) {
  const R = rng(4242), W = new WoodGeo(), L = new Leaves(), col = lin(0x7e6654);
  const attr = (t, p, n) => [0, lerp(0.7, 1, smooth(0, 1.5, p.y)), 0.5 + 0.5 * Math.max(0, n.y), 0.6];
  for (let k = 0; k < 3; k++) {
    const o = (k - 1) * 0.55, w = 2.9 + k * 0.15, h = 3.7 + (k % 2) * 0.5;
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; pts.push(V(-Math.cos(a) * w, Math.sin(a) * h - 0.5 + (i === 0 || i === 8 ? -0.5 : 0), o + Math.sin(i * 1.3 + k * 2) * 0.35)); }
    tube(W, pts, (t) => 0.3 + 0.25 * Math.pow(Math.abs(t - 0.5) * 2, 2) - k * 0.04, { seg: lod ? 10 : 20, sides: lod ? 5 : 8, col, attr, seed: k, twist: 1 });
  }
  const lobes = [];
  for (let i = 0; i < 7; i++) { const a = 0.25 + (i / 6) * (Math.PI - 0.5); lobes.push(lobe(V(-Math.cos(a) * 3.1, Math.sin(a) * 3.6 + 0.1, (R() - 0.5) * 0.8), 1.1, 0.8, i % 2 ? P.deep : P.lush)); }
  canopy(L, lobes, R, { lod, set: BROAD, sway: () => 0.04, size: 1.0, density: 1.1, aoMin: 0.5 });
  L.pal = P.lush;
  for (let i = 0; i < 9; i++) {
    const x = -2.4 + i * 0.6 + (R() - 0.5) * 0.3, y = Math.sqrt(Math.max(0, 1 - (x / 3.1) ** 2)) * 3.4 - 0.3;
    hang(L, V(x, y, (R() - 0.5) * 1.2), 1.57 + (R() - 0.5), 1.3 + R() * 1.2 + Math.abs(x) * 0.4, 0.6, i % 3 ? T.vine : T.moss, { sw0: 0.02, sw1: 0.15, ph: R() });
  }
  return out(W, L);
}

