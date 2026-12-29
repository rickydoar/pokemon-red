import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../core.js';
import { LeafGeo, SolidGeo, tube, V, UP, lin } from './geo.js';
import { TILE, tileUV } from './atlas.js';

const TAU = Math.PI * 2;
const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));

function fib(i, n, j = 0) {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j;
  return V(Math.cos(a) * r, y, Math.sin(a) * r);
}

// Fill a set of lobes {c, r: Vector3} with leaf cards.
export function canopy(G, lobes, R, o) {
  const { lod = 0, size = 1.5, density = 1, tiles, dense, sprig, sway, H, global = 0.5, minY = -0.75, bend = 0.55, bias = 0 } = o;
  // global bounds
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const l of lobes) { lo.min(l.c.clone().sub(l.r)); hi.max(l.c.clone().add(l.r)); }
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5);
  const k = [1, 1.5, 1.9][lod];
  const inside = (p, self, m) => { for (const l of lobes) { if (l === self) continue; const x = (p.x - l.c.x) / l.r.x, y = (p.y - l.c.y) / l.r.y, z = (p.z - l.c.z) / l.r.z; if (x * x + y * y + z * z < m) return true; } return false; };
  const occl = (p, n) => {
    // how much canopy sits above / around this point
    let occ = 0;
    for (const l of lobes) {
      const dy = l.c.y - p.y; if (dy < 0.2) continue;
      const dx = (l.c.x - p.x) / l.r.x, dz = (l.c.z - p.z) / l.r.z, d = dx * dx + dz * dz;
      occ += Math.max(0, 1 - d / 1.6) * 0.35;
    }
    const q = p.clone().sub(C).divide(E); const shell = q.length();
    return clamp(1.05 - occ * 0.6 - Math.max(0, 0.8 - shell) * 0.8, 0.25, 1);
  };
  for (const l of lobes) {
    const area = (l.r.x * l.r.z + l.r.y * (l.r.x + l.r.z)) / 3;
    const cs = size * k * (l.cs || 1);
    const n = Math.max(lod === 2 ? 4 : 6, Math.round((area * 12.5) / (cs * cs) * 1.9 * density));
    const j = R() * 6, lb = (R() - 0.5) * 0.08 + (l.bias || 0);
    if (l.pal) G.pal = l.pal;
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += (R() - 0.5) * 0.25; d.y += (R() - 0.5) * 0.25; d.z += (R() - 0.5) * 0.25; d.normalize();
      if (d.y < minY) continue;
      const rr = 0.72 + R() * 0.25 - (lod === 2 ? 0.08 : 0);
      const p = V(l.c.x + d.x * l.r.x * rr, l.c.y + d.y * l.r.y * rr, l.c.z + d.z * l.r.z * rr);
      if (inside(p, l, 0.7)) continue;
      const gn = p.clone().sub(C).divide(E).normalize();
      const nn = d.clone().lerp(gn, global); nn.y += 0.12; nn.normalize();
      const ao = occl(p, nn);
      const hgt = (p.y - lo.y) / (hi.y - lo.y);
      G.card(p, nn, cs * (0.8 + R() * 0.4), R() * TAU, lod === 2 ? dense : tiles[(R() * tiles.length) | 0], {
        ph: R(), sw: sway(p) + 0.04, ao, bias: bias + lb + (hgt - 0.5) * 0.16 + d.y * 0.03, bend, flip: R() < 0.5,
      });
    }
    // inner fill so the mass reads solid
    const nf = lod === 2 ? 2 : lod === 1 ? 3 : 5;
    for (let i = 0; i < nf; i++) {
      const d = fib(i, nf, j + 1);
      const p = V(l.c.x + d.x * l.r.x * 0.35, l.c.y + d.y * l.r.y * 0.35, l.c.z + d.z * l.r.z * 0.35);
      const gn = p.clone().sub(C).divide(E); if (gn.lengthSq() < 1e-4) gn.set(0, 1, 0); gn.normalize();
      const nn = d.clone().lerp(gn, 0.6).normalize();
      const fs = Math.max(l.r.x, l.r.z) * (lod === 2 ? 1.7 : 1.45);
      G.card(p, nn, fs * Math.min(1, l.r.y / l.r.x * 1.1), (R() - 0.5) * 0.6, dense, { ph: R(), sw: sway(p), ao: occl(p, nn) * 0.75, bias: bias - 0.12, bend: 0.7, aspect: Math.min(1.3, l.r.x / l.r.y) });
    }
    // loose sprigs breaking the silhouette
    if (sprig !== undefined && lod < 2) {
      const ns = Math.round(n * 0.22);
      for (let i = 0; i < ns; i++) {
        const d = V(R() - 0.5, R() * 1.2 - 0.45, R() - 0.5).normalize();
        const p = V(l.c.x + d.x * l.r.x * 1.05, l.c.y + d.y * l.r.y * 1.05, l.c.z + d.z * l.r.z * 1.05);
        if (inside(p, l, 1.1)) continue;
        const nn = d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global).normalize();
        G.card(p, nn, cs * 0.8, R() * TAU, sprig, { ph: R(), sw: sway(p) + 0.08, ao: 1, bias: bias + 0.05, bend: 0.4 });
      }
    }
  }
}

export function roots(G, R, n, r0, len, col, lod, attr, a0 = 0) {
  if (lod === 2) return;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (R() - 0.5) * 0.5, l = len * (0.7 + R() * 0.6), b = (R() - 0.5) * 0.5;
    const pts = [dirA(a).multiplyScalar(r0 * 0.3).setY(r0 * 2.0), dirA(a + b * 0.3).multiplyScalar(r0 * 1.15).setY(r0 * 0.5), dirA(a + b).multiplyScalar(r0 + l * 0.5).setY(0), dirA(a + b * 1.3).multiplyScalar(r0 + l).setY(-r0 * 0.9)];
    tube(G, pts, (t) => r0 * lerp(0.62, 0.15, t), { seg: lod ? 3 : 6, sides: lod ? 4 : 6, col, attr, seed: R() });
  }
}

const BROAD = [
  // classic round crown
  { H: 8, fork: 2.7, r: 0.4, lean: 0.45, pal: 1, bark: 0x8f7258, limbs: 5, spread: 2.0, rise: 2.1, lobe: [1.7, 1.4], top: 1.9, topY: 6.4 },
  // wide spreading oak
  { H: 7.6, fork: 2.2, r: 0.5, lean: 0.6, pal: 3, bark: 0x87705c, limbs: 5, spread: 2.8, rise: 1.9, lobe: [1.8, 1.25], top: 2.1, topY: 6.0 },
  // tall oval
  { H: 8.8, fork: 2.6, r: 0.36, lean: 0.3, pal: 2, bark: 0x9a8268, limbs: 6, spread: 1.5, rise: 2.0, lobe: [1.45, 1.5], top: 1.55, topY: 7.1, tiers: 1 },
  // leaning asymmetric
  { H: 7.8, fork: 2.8, r: 0.4, lean: 1.3, pal: 1, bark: 0x8a6e58, limbs: 4, spread: 2.1, rise: 1.9, lobe: [1.8, 1.35], top: 1.8, topY: 6.1, asym: 1 },
  // airy, separated clumps
  { H: 8.2, fork: 2.0, r: 0.42, lean: 0.5, pal: 2, bark: 0x927a62, limbs: 4, spread: 2.5, rise: 2.8, lobe: [1.5, 1.2], top: 1.7, topY: 6.7 },
];
const BLOSSOM = [
  { H: 7, fork: 1.8, r: 0.36, lean: 0.9, pal: 4, bark: 0x7a5c58, limbs: 5, spread: 2.7, rise: 2.2, lobe: [1.6, 1.05], top: 1.8, topY: 5.7, bloom: 1 },
  { H: 7.2, fork: 2.1, r: 0.34, lean: 0.5, pal: 4, bark: 0x80625c, limbs: 5, spread: 2.2, rise: 2.4, lobe: [1.5, 1.15], top: 1.7, topY: 5.9, bloom: 1 },
];
export const N_BROAD = BROAD.length, N_BLOSSOM = BLOSSOM.length;

export function skeleton(S, seed) {
  const R = rng(seed), la = R() * TAU, ld = dirA(la);
  const sway = (p) => 0.16 * Math.pow(clamp(p.y / S.H, 0, 1.2), 2) + 0.02 * Math.hypot(p.x, p.z);
  const fork = ld.clone().multiplyScalar(S.lean).setY(S.fork);
  const side = dirA(la + 1.57);
  const trunk = [V(0, -0.8, 0), V(0, 0.3, 0), ld.clone().multiplyScalar(S.lean * 0.3).addScaledVector(side, 0.28).setY(S.fork * 0.5), fork, fork.clone().addScaledVector(ld, 0.1).setY(S.fork + 1.0)];
  const limbs = [], lobes = [];
  const a0 = R() * TAU;
  for (let i = 0; i < S.limbs; i++) {
    const a = a0 + (i / S.limbs) * TAU + (R() - 0.5) * 0.6;
    let sp = S.spread * (0.8 + R() * 0.4), rise = S.rise * (0.7 + R() * 0.6);
    if (S.asym) sp *= 1.05 + 0.25 * Math.cos(a - la);
    if (S.tiers && i % 2) { rise += 1.6; sp *= 0.85; }
    const d = dirA(a), st = fork.clone().addScaledVector(ld, -0.05).setY(S.fork - 0.5 + R() * 0.7);
    const end = fork.clone().addScaledVector(d, sp).setY(S.fork + rise);
    const mid = st.clone().lerp(end, 0.5); mid.y -= S.bloom ? 0.45 : 0.3; mid.addScaledVector(dirA(a + 1.57), (R() - 0.5) * 0.5);
    limbs.push({ pts: [st, st.clone().lerp(mid, 0.35).add(V(0, 0.15, 0)), mid, end.clone().add(V(0, 0.3, 0))], r: S.r * 0.52 });
    const s = 0.85 + R() * 0.3;
    lobes.push({ c: end.clone().add(V(0, 0.35, 0)), r: V(S.lobe[0] * s, S.lobe[1] * s, S.lobe[0] * s) });
    // secondary lobe
    const b = a + (R() < 0.5 ? 0.7 : -0.7);
    const e2 = end.clone().addScaledVector(dirA(b), S.lobe[0] * 0.75); e2.y += (R() - 0.35) * 1.3;
    limbs.push({ pts: [mid.clone().lerp(end, 0.3), mid.clone().lerp(e2, 0.7), e2.clone().add(V(0, 0.3, 0))], r: S.r * 0.3, sub: 1 });
    lobes.push({ c: e2.clone().add(V(0, 0.2, 0)), r: V(S.lobe[0] * 0.72, S.lobe[1] * 0.75, S.lobe[0] * 0.72) });
  }
  const top = fork.clone().addScaledVector(ld, S.asym ? 0.6 : 0.1).setY(S.topY);
  limbs.push({ pts: [trunk[4].clone().setY(S.fork + 0.2), trunk[4].clone().lerp(top, 0.5).addScaledVector(side, 0.2), top], r: S.r * 0.5 });
  lobes.push({ c: top, r: V(S.top, S.top * 0.8, S.top) });
  const t2 = top.clone().addScaledVector(dirA(a0 + 1), S.top * 0.8); t2.y -= 0.3;
  lobes.push({ c: t2, r: V(S.top * 0.7, S.top * 0.6, S.top * 0.7) });
  return { trunk, limbs, lobes, sway };
}

export function makeBroadleaf(idx, lod, bloom = false) {
  const S = (bloom ? BLOSSOM : BROAD)[idx], seed = 100 + idx * 17 + (bloom ? 500 : 0);
  const K = skeleton(S, seed), R = rng(seed + 1);
  const W = new SolidGeo(), L = new LeafGeo();
  const col = lin(S.bark);
  const attr = (t, p) => [K.sway(p), lerp(1, 0.45, smooth(S.fork + 0.3, S.fork + 2.2, p.y)) * lerp(0.7, 1, smooth(-0.2, 0.8, p.y)), bloom ? 0.1 : 0.55 * smooth(2.2, 0, p.y), 0];
  const fl = R() * 6;
  tube(W, K.trunk, (t) => S.r * (1 + 0.7 * smooth(0.3, 0.05, t)) * lerp(1, 0.4, smooth(0.4, 1, t)), {
    seg: [12, 5, 3][lod], sides: [14, 7, 5][lod], col, attr, shape: lod ? null : (t, a) => 1 + 0.12 * Math.sin(a * 5 + fl + t * 2) * (1.4 - t),
  });
  roots(W, R, 5, S.r, 0.85, col, lod, attr);
  for (const l of K.limbs) {
    if ((lod === 2 && l.sub) || (lod === 1 && l.sub)) continue;
    tube(W, l.pts, (t) => l.r * lerp(1, 0.15, t), { seg: [7, 3, 2][lod], sides: [8, 5, 3][lod], col, attr, seed: R() });
  }
  L.pal = S.pal;
  canopy(L, K.lobes, rng(seed + 7 + lod), {
    lod, H: S.H, sway: K.sway, size: bloom ? 1.3 : 1.4, density: 1.25,
    tiles: bloom ? [TILE.bloom, TILE.bloom, TILE.bloomDense] : [TILE.leaf, TILE.leaf2, TILE.leaf],
    dense: bloom ? (lod === 2 ? TILE.bloomFar : TILE.bloomDense) : lod === 2 ? TILE.leafFar : TILE.leafDense,
    sprig: bloom ? TILE.bloom2 : TILE.sprig, global: 0.42, minY: bloom ? -0.6 : -0.8,
  });
  return { wood: W.build(), leaf: L.build() };
}

export function makePine(idx, lod) {
  const R = rng(900 + idx * 31), W = new SolidGeo(), L = new LeafGeo();
  const H = 10, col = lin(0x80644f);
  const sway = (p) => 0.14 * Math.pow(clamp(p.y / H, 0, 1.2), 2);
  const attr = (t, p) => [sway(p), lerp(1, 0.5, smooth(1.5, 3, p.y)), 0.3 * smooth(1.5, 0, p.y), 0];
  const bend = idx ? 0.25 : 0.1;
  const axis = (y) => V(Math.sin(y * 0.35) * bend, y, 0);
  tube(W, [axis(-0.8), axis(3), axis(6.5), axis(9)], (t) => lerp(0.32, 0.04, t) * (1 + 0.5 * smooth(0.15, 0, t)), { seg: [6, 3, 2][lod], sides: [8, 5, 4][lod], col, attr });
  roots(W, R, 4, 0.3, 0.6, col, lod, attr);
  L.pal = 5;
  const tiers = [7, 7, 6][lod] + (idx ? 1 : 0);
  const y0 = idx ? 2.4 : 2.0, maxR = idx ? 2.5 : 3.0;
  const step = (H - 0.8 - y0) / tiers;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, y = y0 + i * step;
    const rad = lerp(maxR, 0.8, Math.pow(t, 0.85)) * (0.93 + R() * 0.14);
    const th = step * (i === tiers - 1 ? 2.3 : 1.9);
    const c = axis(y), nb = Math.max(5, Math.round([10, 8, 6][lod] * (1 - t * 0.4)));
    const a0 = R() * TAU, sub = lod ? 1 : 2, M = nb * sub;
    const lens = Array.from({ length: nb }, () => 0.88 + R() * 0.24);
    const tb = (t - 0.5) * 0.16;
    // skirt: rings from apex to hem. Each bough is its own quad column so uvs map per bough.
    const rings = lod ? [0, 1] : [0, 0.5, 1];
    for (let k = 0; k < nb; k++) {
      const ph = R(), b0 = L.count, u0 = (k % 4) * 0.25;
      for (let q = 0; q < rings.length; q++) {
        const v = rings[q];
        for (let j = 0; j <= sub; j++) {
          const f = j / sub, a = a0 + ((k + f) / nb) * TAU, d = dirA(a);
          const edgeL = j === 0 ? lens[k] : j === sub ? lens[(k + 1) % nb] : (lens[k] + lens[(k + 1) % nb]) * 0.5 + 0.12;
          const prof = (i === tiers - 1 ? 0.02 : 0.1) + 0.9 * Math.pow(v, 0.85);
          const rr = rad * prof * lerp(1, edgeL, v);
          const p = c.clone().addScaledVector(d, rr); p.y = y + th * (1 - v) - (sub > 1 && j === 1 ? 0.25 * v : 0) - 0.2 * v;
          const n = d.clone().setY(lerp(1.0, 0.25, v)).normalize();
          const [uu, vv] = tileUV(TILE.pineTop, u0 + f * 0.25, 1 - v, 0.004);
          L.v(p, n, uu, vv, 0, 0, ph, sway(p) + v * 0.04, lerp(0.35, 1, v), tb + (v - 0.45) * 0.3, 0);
        }
        if (q) for (let j = 0; j < sub; j++) { const i0 = b0 + (q - 1) * (sub + 1) + j, i1 = i0 + sub + 1; L.quad(i0, i0 + 1, i1 + 1, i1); }
      }
    }
    // dark underside
    const cb = L.sv(c.clone().setY(y + th * 0.35), V(0, -1, 0), sway(c), 0, 0.3, -0.3);
    for (let k = 0; k <= 8; k++) { const d = dirA((k / 8) * TAU), p = c.clone().addScaledVector(d, rad * 0.7); p.y = y + th * 0.3; L.sv(p, d.clone().setY(-0.6).normalize(), sway(p), 0, 0.35, -0.3); if (k) L.tri(cb, cb + k, cb + k + 1); }
    // protruding boughs
    if (lod < 2) for (let k = 0; k < nb; k++) {
      if (lod && k % 2) continue;
      const a = a0 + ((k + 0.5) / nb) * TAU, d = dirA(a), s = dirA(a + Math.PI / 2);
      const len = rad * 1.12, w = Math.max(0.45, (TAU * len) / nb * 0.62), ph = R(), rows = [];
      const segs = lod ? 1 : 2;
      for (let q = 0; q <= segs; q++) {
        const u = q / segs, p = c.clone().addScaledVector(d, len * (0.3 + 0.7 * u));
        p.y = y + th * 0.72 * (1 - u) + 0.12 - 0.25 * u + (q === 1 && segs === 2 ? -0.15 : 0);
        rows.push({ c: p, s: s.clone().multiplyScalar(w), n: d.clone().setY(lerp(1, 0.35, u)).normalize(), t: 0.15 + u * 0.85, sw: sway(p) + u * 0.07, ao: lerp(0.55, 1, u), bias: tb + u * 0.15 });
      }
      L.strip(rows, TILE.pine, ph);
    }
  }
  for (let k = 0; k < 3; k++) {
    const s = dirA((k / 3) * Math.PI).multiplyScalar(0.55), c = axis(H - 1.5), n = V(s.z, 1, -s.x).normalize();
    L.strip([{ c, s, n, t: 0.1, sw: sway(c), ao: 0.9, bias: 0.1 }, { c: axis(H + 0.5), s: s.clone().multiplyScalar(0.5), n: UP, t: 1, sw: sway(axis(H)), ao: 1, bias: 0.15 }], TILE.pine, k * 0.3);
  }
  return { wood: W.build(), leaf: L.build() };
}

export function makeBush(idx, lod) {
  const R = rng(300 + idx), L = new LeafGeo();
  L.pal = [7, 2, 3][idx % 3];
  const lobes = [{ c: V(0, 0.62, 0), r: V(0.75, 0.6, 0.75) }];
  const n = 3 + idx;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(); const s = 0.45 + R() * 0.15; lobes.push({ c: dirA(a).multiplyScalar(0.5 + R() * 0.15).setY(0.38 + R() * 0.15), r: V(s, s * 0.85, s) }); }
  canopy(L, lobes, R, { lod: lod ? 1 : 0, size: 0.62, density: 1.1, tiles: [TILE.leaf, TILE.leaf2], dense: TILE.leafDense, sprig: lod ? undefined : TILE.sprig, sway: (p) => 0.05 * clamp(p.y, 0, 1.5), global: 0.55, minY: -0.5, bias: 0.02 });
  if (idx === 2 && lod === 0) {
    // small blossoms dotted over the bush
    L.pal = 0; L.col = lin(0xfff4e0);
    for (let i = 0; i < 22; i++) {
      const l = lobes[i % lobes.length], d = V(R() - 0.5, R() * 0.8 + 0.1, R() - 0.5).normalize();
      const p = l.c.clone().add(d.clone().multiply(l.r).multiplyScalar(1.12));
      L.card(p, d, 0.36, R() * 6, TILE.bloom2, { ph: R(), sw: 0.05 * p.y, ao: 1, bias: 0.2, bend: 0.2 });
    }
  }
  return { leaf: L.build() };
}

// ---------- the ancient tree ----------
export function makeGreat(lod, ground = null) {
  const R = rng(7777), W = new SolidGeo(), L = new LeafGeo();
  const col = lin(0x957a62);
  const gh = (x, z) => (ground ? ground(x, z) : 0);
  const sway = (p) => 0.25 * Math.pow(clamp((p.y - 5) / 17, 0, 1.2), 2) + 0.012 * Math.hypot(p.x, p.z) * smooth(6, 12, p.y);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.7, smooth(9, 15, p.y)) * clamp(0.92 + (m - 1) * 0.8, 0.8, 1.05), 0.3 * smooth(5, -1, p.y) + 0.25, 1];
  const hi = lod === 0;
  const spineC = new THREE.CatmullRomCurve3([V(0, -3, 0), V(0, 0.5, 0), V(0.7, 4, 0.3), V(0.1, 7.5, -0.4), V(-0.3, 11, 0)], false, 'centripetal');
  const core = (y) => 1.75 + 1.7 * Math.exp(-Math.max(y, -1) / 2.2);
  const at = (y) => spineC.getPointAt(clamp((y + 3) / 14, 0, 1)).setY(y);
  tube(W, spineC.points, (t) => core(t * 14 - 3) * 0.85 * lerp(1, 0.5, smooth(0.8, 1, t)), { seg: hi ? 20 : 8, sides: hi ? 24 : 10, col, attr, twist: 2, uvScale: 0.6, shape: (t, a) => 1 + 0.15 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + t * 9) });

  // Each strand starts as a root, twists up the trunk and leaves as a limb.
  const lobes = [], ns = 7, a0 = R() * 6;
  const addLobe = (c, rx, ry) => lobes.push({ c, r: V(rx, ry, rx) });
  for (let i = 0; i < ns; i++) {
    const a = a0 + (i / ns) * TAU + (R() - 0.5) * 0.3, len = 8 + R() * 4, wig = (R() - 0.5) * 0.6, th = 0.95 + R() * 0.3;
    const P = (d, da, y) => { const p = dirA(a + da).multiplyScalar(d); p.y = gh(p.x, p.z) + y; return p; };
    const tw = 1.5;
    const bump = R() * 0.2;
    const pts = [P(len, wig * 0.8, -0.9), P(lerp(5.4, len, 0.72), wig, -0.15), P(lerp(5.4, len, 0.38), wig * 0.8, bump - 0.05), P(5.2, wig * 0.4, 0.15), P(3.6, 0.05, 0.9)];
    for (let k = 0; k <= 4; k++) { const y = 3.2 + k * 1.4; pts.push(at(y).add(dirA(a + (k / 4) * tw).multiplyScalar(core(y) * (0.68 + (k === 4 ? 0.25 : 0))))); }
    const b = a + tw, sp = 8.2 + R() * 1.8, y = 13 + R() * 2.0 + (i % 2) * 1.0;
    const m1 = dirA(b + 0.2).multiplyScalar(3.6).setY(11.2 + R() * 0.8), m2 = dirA(b + 0.1).multiplyScalar(sp * 0.7).setY(y - 0.6), end = dirA(b).multiplyScalar(sp).setY(y);
    pts.push(m1, m2, end);
    tube(W, pts, (t) => th * (0.15 + 0.95 * Math.pow(Math.sin(Math.PI * clamp(t * 0.92 + 0.02, 0, 1)), 0.6) + 0.1 * t) * lerp(1, 0.72, smooth(0.58, 0.8, t)), { seg: hi ? 40 : 14, sides: hi ? 10 : 6, col, attr, seed: R(), uvScale: 0.7, shape: hi ? (t, an) => 1 + 0.08 * Math.sin(an * 3 + t * 20) : null });
    if (hi) {
      const s = R() < 0.5 ? 1 : -1;
      tube(W, [pts[3], P(len * 0.72, wig + s * 0.32, 0.0), P(len * 0.95, wig + s * 0.5, -0.7)], (t) => th * lerp(0.5, 0.1, t), { seg: 8, sides: 7, col, attr, seed: R() });
    }
    addLobe(end.clone().add(V(0, 0.8, 0)), 3.9 + R() * 0.5, 2.8);
    addLobe(m2.clone().add(V(0, 1.3, 0)), 2.8, 2.2);
    for (const s of [-1, 1]) {
      const e2 = dirA(b + s * 0.45).multiplyScalar(sp * (s > 0 ? 1.08 : 0.8)).setY(y + (s > 0 ? -1.2 : 3.0) + R());
      tube(W, [m2, m2.clone().lerp(e2, 0.5).add(V(0, -0.5, 0)), e2], (t) => lerp(0.5, 0.15, t), { seg: hi ? 6 : 2, sides: hi ? 6 : 4, col, attr });
      addLobe(e2.clone().add(V(0, 0.7, 0)), 2.7 + R() * 0.4, 2.0);
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = a0 + i * 1.57 + 0.5, end = dirA(a).multiplyScalar(4.6).setY(17.8 + R());
    tube(W, [at(8.5), dirA(a).multiplyScalar(1.8).setY(14), end], (t) => lerp(0.9, 0.3, t), { seg: hi ? 6 : 3, sides: hi ? 8 : 4, col, attr });
    addLobe(end.clone().add(V(0, 0.6, 0)), 4.1, 2.7);
  }
  addLobe(V(0.3, 19.8, 0), 4.0, 2.5);
  L.pal = 6;
  canopy(L, lobes, rng(99 + lod), { lod: hi ? 0 : 1, size: 2.3, density: 1.2, tiles: [TILE.leaf, TILE.leaf2, TILE.leafDense], dense: TILE.leafDense, sprig: TILE.sprig, sway, global: 0.42, minY: -0.85 });
  return { wood: W.build(), leaf: L.build() };
}
