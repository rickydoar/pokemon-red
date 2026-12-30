import { rng, lerp } from '../../../../../core.js';
import { tube, V, UP, lin } from '../../../../../hd/nature/geo.js';
import { WoodGeo, TAU, dirA, mixc } from '../../../../../hd/nature/geo2.js';
import { Leaves, T } from './atlas.js';
import { P } from './flora.js';
import { canopy } from './trees.js';

// Ground cover of the reserve: grass tussocks, thorn scrub, aloes, papyrus and marsh plants.

const out = (W, L) => ({ wood: W?.count ? W.build() : null, leaf: L?.count ? L.build() : null });

/** Crossed upright cards of grass. */
function tussock(L, R, { n, h, w, tile, spread = 0.3, sw = 0.15, segs = 2, x = 0, z = 0, lean = 0.25 }) {
  const a0 = R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI + R() * 0.3, s = dirA(a), d = dirA(a + 1.5708).multiplyScalar(i % 2 ? 1 : -1);
    const b = dirA(R() * TAU).multiplyScalar(R() * spread).add(V(x, -0.1, z)), hh = h * (0.8 + R() * 0.35), rows = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      rows.push({ c: b.clone().addScaledVector(d, lean * hh * t * t).setY(b.y + hh * t), s: s.clone().multiplyScalar(w * (0.7 + 0.4 * t)), n: d.clone().multiplyScalar(0.35).setY(1).normalize(), t, sw: sw * t * t, ao: lerp(0.65, 1, t), bias: lerp(-0.15, 0.12, t) });
    }
    L.strip(rows, tile, R());
  }
}

function blade(L, base, a, h, w, lean, segs, c0, c1, sw, ph, arch = 0.25) {
  const d = dirA(a), s = dirA(a + 1.5708), n = d.clone().multiplyScalar(0.5).setY(1).normalize(); let prev = -1;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, p = base.clone().addScaledVector(d, lean * h * t * t); p.y += h * t * (1 - arch * lean * t);
    L.col = mixc(c0, c1, t);
    if (k < segs) {
      const ww = w * (1 - t * t * 0.9);
      const i0 = L.sv(p.clone().addScaledVector(s, -ww), n, sw * t * t, ph, 0.6 + 0.4 * t, 0.1);
      L.sv(p.clone().addScaledVector(s, ww), n, sw * t * t, ph, 0.6 + 0.4 * t, 0.1);
      if (prev >= 0) L.quad(prev, prev + 1, i0 + 1, i0);
      prev = i0;
    } else L.tri(prev, prev + 1, L.sv(p, n, sw, ph, 1, 0.1));
  }
  return base.clone().addScaledVector(d, lean * h).setY(base.y + h * (1 - arch * lean));
}

// grass clumps: 0 low straw, 1 high plumed, 2 bronze high, 3 green sedge
export const N_TUFT = 4;
export function makeTuft(idx, lod) {
  const R = rng(300 + idx), L = new Leaves();
  const S = [[P.straw, 0.75, 0.6, T.grass, 0.1], [P.straw, 2.1, 0.95, T.plume, 0.3], [P.bronze, 1.8, 0.9, T.plume, 0.28], [P.reed, 1.1, 0.7, T.grass, 0.14]][idx];
  L.pal = S[0];
  const clumps = idx === 1 || idx === 2 ? 3 : 1;
  for (let i = 0; i < clumps; i++) {
    const o = clumps > 1 ? dirA(i * 2.1 + idx).multiplyScalar(0.7) : V();
    tussock(L, R, { n: lod ? 2 : 3, h: S[1] * (i ? 0.85 : 1), w: S[2], tile: i === 2 ? T.grass : S[3], sw: S[4], segs: lod ? 1 : 2, x: o.x, z: o.z, spread: 0.3 });
  }
  return out(null, L);
}

// scrub: 0 olive, 1 dry, 2 sage, 3 lush, 4 flowering
export const N_SCRUB = 5;
export function makeScrub(idx, lod) {
  const R = rng(400 + idx * 3), L = new Leaves(), W = new WoodGeo();
  const pal = [P.acacia, P.dry, P.sage, P.lush, P.flame][idx], lush = idx === 3;
  const set = idx === 4 ? { tiles: [T.bloom], dense: T.broadDense, sprig: T.sprig } : lush ? { tiles: [T.broad, T.broadDense], dense: T.broadDense, sprig: T.sprig } : { tiles: [T.acacia, T.acaciaDense], dense: T.acaciaDense, sprig: T.sprig };
  const lobes = [], k = lush ? 1.3 : 1;
  for (let i = 0; i < 4; i++) {
    const c = i ? dirA(i * 2.1 + idx).multiplyScalar(0.6 * k).setY(0.5 * k) : V(0, 0.75 * k, 0);
    lobes.push({ c, r: V(0.75 * k, (lush ? 0.65 : 0.5) * k, 0.75 * k), pal });
    if (!lod && !lush) tube(W, [V(c.x * 0.2, -0.1, c.z * 0.2), c.clone().multiplyScalar(0.6), c], (t) => lerp(0.05, 0.02, t), { seg: 2, sides: 3, col: lin(0x6a5040), attr: () => [0, 0.8, 0, 0] });
  }
  canopy(L, lobes, R, { lod: lod ? 1 : 0, set, sway: (p) => 0.05 * p.y, size: 0.7 * k, density: lush ? 1.1 : 0.95, global: 0.55, minY: -0.5, bias: 0.03 });
  return out(W, L);
}

export function makeAloe(idx, lod) {
  const R = rng(500 + idx), L = new Leaves(); L.pal = 0; L.tr = 0.4;
  const c0 = lin(0x4a7a5a), c1 = lin(idx ? 0xa8b070 : 0x8ab080), n = lod ? 7 : 12;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, inner = i / n;
    blade(L, dirA(a).multiplyScalar(0.08).setY(-0.05), a, lerp(0.55, 0.8, inner) * (0.9 + R() * 0.2), 0.11, lerp(1.3, 0.4, inner), lod ? 2 : 4, c0, c1, 0.01, 0, 0.35);
  }
  // flower spikes
  const red = lin(idx ? 0xffb030 : 0xf0502a), tip = lin(0xffd060);
  for (let s = 0; s < 1 + idx; s++) {
    const a = s * 2.5 + 0.5, top = blade(L, V(0, 0, 0), a, 1.3 + s * 0.2, 0.025, 0.15, 2, c0, c0, 0.05, 0.3);
    const k = lod ? 4 : 9;
    for (let j = 0; j < k; j++) {
      const t = j / k, c = top.clone().add(V(0, -0.4 + t * 0.45, 0)), d = dirA(j * 2.4), sd = dirA(j * 2.4 + 1.57), r = 0.13 * (1 - t * 0.6);
      L.col = mixc(red, tip, t * 0.7);
      const nn = d.clone().setY(0.8).normalize();
      const A = L.sv(c.clone().addScaledVector(d, r).add(V(0, -0.08, 0)), nn, 0.05, 0.3, 1, 0.3), B = L.sv(c.clone().addScaledVector(sd, 0.05), nn, 0.05, 0.3, 1, 0.3);
      const C = L.sv(c.clone().addScaledVector(sd, -0.05), nn, 0.05, 0.3, 1, 0.3), D = L.sv(c.clone().add(V(0, 0.08, 0)), nn, 0.05, 0.3, 1, 0.3);
      L.tri(A, B, D); L.tri(A, D, C); L.tri(A, C, B);
    }
  }
  return out(null, L);
}

export function makePapyrus(idx, lod) {
  const R = rng(600 + idx), L = new Leaves(), n = lod ? 5 : 8, c0 = lin(0x3a6a38), c1 = lin(0x7aa048);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), b = dirA(a).multiplyScalar(0.15 + R() * 0.3).setY(-0.4), h = 2.0 + R() * 1.0, ph = R(), d = dirA(a), lean = 0.3 + R() * 0.5;
    L.pal = 0;
    for (let k = 0; k < 2; k++) {
      const s = dirA(a + k * 1.57).multiplyScalar(0.03), top = b.clone().addScaledVector(d, lean).setY(h);
      L.col = c0; const A = L.sv(b.clone().sub(s), UP, 0, ph, 0.7, 0.1), B = L.sv(b.clone().add(s), UP, 0, ph, 0.7, 0.1);
      L.col = c1; L.quad(A, B, L.sv(top.clone().addScaledVector(s, 0.6), UP, 0.2, ph, 1, 0.1), L.sv(top.clone().addScaledVector(s, -0.6), UP, 0.2, ph, 1, 0.1));
    }
    L.pal = idx ? P.reed : P.lush;
    L.card(b.clone().addScaledVector(d, lean).setY(h + 0.1), d.clone().multiplyScalar(0.5).setY(1).normalize(), 1.0 + R() * 0.3, (R() - 0.5) * 0.6, T.papyrus, { ph, sw: 0.2, ao: 1, bias: 0.05, bend: 0.4 });
  }
  L.pal = P.reed; tussock(L, R, { n: 2, h: 1.0, w: 0.7, tile: T.grass, segs: 1 });
  return out(null, L);
}

/** Broad-leaved marsh plant (elephant ear). */
export function makeBroadleaf(idx, lod) {
  const R = rng(700 + idx), L = new Leaves(), n = lod ? 5 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.4, d = dirA(a), s = dirA(a + 1.5708), ph = R(), h = 0.6 + R() * 0.7;
    const st = d.clone().multiplyScalar(0.35).setY(h);
    L.pal = 0; L.col = lin(0x4a7a3a);
    const w = s.clone().multiplyScalar(0.025);
    L.quad(L.sv(V(0, -0.1, 0).sub(w), UP, 0, ph, 0.7, 0), L.sv(V(0, -0.1, 0).add(w), UP, 0, ph, 0.7, 0), L.sv(st.clone().add(w), UP, 0.06, ph, 1, 0), L.sv(st.clone().sub(w), UP, 0.06, ph, 1, 0));
    L.pal = idx ? P.palm : P.lush;
    const rows = [], p = st.clone(), segs = lod ? 2 : 4, len = 0.9 + R() * 0.3;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, el = 0.5 - t * 1.3;
      rows.push({ c: p.clone(), s: s.clone().multiplyScalar(0.42), n: d.clone().multiplyScalar(0.4).setY(1).normalize(), t, sw: 0.06 + t * 0.05, ao: lerp(0.7, 1, t), bias: t * 0.1 });
      p.addScaledVector(d, (Math.cos(el) * len) / segs); p.y += (Math.sin(el) * len) / segs;
    }
    L.strip(rows, T.blade, ph);
  }
  return out(null, L);
}
