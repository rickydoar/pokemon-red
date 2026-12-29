import { rng, lerp } from '../../core.js';
import { LeafGeo, V, UP, lin } from './geo.js';
import { TILE } from './atlas.js';

const TAU = Math.PI * 2;
const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function makeFern(idx, lod) {
  const R = rng(60 + idx), L = new LeafGeo(); L.pal = idx ? 8 : 7;
  const n = lod ? 7 : 12;
  for (let i = 0; i < n; i++) {
    const inner = i >= 8 || (lod && i >= 5);
    const a = i * 2.4 + R() * 0.4, d = dirA(a), s = dirA(a + 1.5708);
    const len = (inner ? 0.95 : 1.1) * (0.85 + R() * 0.3), lift = inner ? 1.4 : 1.1 + R() * 0.2;
    const segs = lod ? 3 : 6, rows = [], p = d.clone().multiplyScalar(0.04).setY(-0.03), ph = R();
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, el = lift - t * (inner ? 1.0 : 1.6);
      const nrm = d.clone().multiplyScalar(Math.sin(el)).setY(Math.cos(el) + 0.6).normalize();
      rows.push({ c: p.clone(), s: s.clone().multiplyScalar(len * (lod ? 0.34 : 0.27)), n: nrm, t, sw: t * 0.1, ao: lerp(0.4, 1, Math.min(1, t * 1.5)), bias: t * 0.15 - 0.1 });
      p.addScaledVector(d, (Math.cos(el) * len) / segs); p.y += (Math.sin(el) * len) / segs;
    }
    L.strip(rows, TILE.fern, ph);
  }
  return { leaf: L.build() };
}

// curved blade
function blade(L, base, a, h, w, lean, segs, c0, c1, sw, ph) {
  const d = dirA(a), s = dirA(a + 1.5708); let prev = -1;
  const n = d.clone().multiplyScalar(0.5).setY(1).normalize();
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, p = base.clone().addScaledVector(d, lean * h * t * t); p.y += h * t * (1 - 0.25 * lean * t);
    L.col = mixc(c0, c1, t);
    const ww = w * (1 - t * t * 0.95) * (k === segs ? 0 : 1);
    if (k < segs) {
      const i0 = L.sv(p.clone().addScaledVector(s, -ww), n, sw * t * t, ph, 0.6 + 0.4 * t, 0.1);
      L.sv(p.clone().addScaledVector(s, ww), n, sw * t * t, ph, 0.6 + 0.4 * t, 0.1);
      if (prev >= 0) L.quad(prev, prev + 1, i0 + 1, i0);
      prev = i0;
    } else { const i0 = L.sv(p, n, sw, ph, 1, 0.1); L.tri(prev, prev + 1, i0); }
  }
}

export function makeReeds(idx, lod) {
  const R = rng(80 + idx), L = new LeafGeo(); L.pal = 0;
  const g0 = lin(0x2f6a40), g1 = lin(0x86ae4c), brown = lin(0x6e4a34), brown2 = lin(0x8c6448);
  const nb = lod ? 8 : 18;
  for (let i = 0; i < nb; i++) { const a = R() * TAU, b = dirA(a).multiplyScalar(R() * 0.25).setY(-0.3); blade(L, b, a + (R() - 0.5), 0.9 + R() * 0.7, lod ? 0.055 : 0.04, 0.2 + R() * 0.35, lod ? 2 : 4, g0, g1, 0.14, R()); }
  const nc = 4 + idx;
  for (let i = 0; i < nc; i++) {
    const a = R() * TAU, b = dirA(a).multiplyScalar(R() * 0.22).setY(-0.3), h = 1.35 + R() * 0.4, ph = R();
    const top = b.clone().addScaledVector(dirA(a), 0.1 + R() * 0.2); top.y += h;
    const ax = top.clone().sub(b).normalize();
    const at = (t) => b.clone().lerp(top, t);
    const sw = (t) => 0.12 * t * t;
    L.col = lin(0x6a9a40); L.tr = 1;
    for (let k = 0; k < (lod ? 1 : 2); k++) {
      const s = dirA(a + k * 1.57).multiplyScalar(lod ? 0.02 : 0.012), n = V(0.3, 1, 0.3).normalize();
      L.quad(L.sv(at(0).sub(s), n, 0, ph, 0.7, 0.1), L.sv(at(0).add(s), n, 0, ph, 0.7, 0.1), L.sv(at(1).addScaledVector(s, 0.4), n, sw(1), ph, 1, 0.1), L.sv(at(1).addScaledVector(s, -0.4), n, sw(1), ph, 1, 0.1));
    }
    // cattail head
    L.tr = 0.2;
    const sides = lod ? 4 : 6, prof = lod ? [[0.75, 0.034], [0.9, 0.034]] : [[0.74, 0.01], [0.76, 0.034], [0.89, 0.034], [0.91, 0.01]];
    const u = V(1, 0, 0).cross(ax).normalize(), v = ax.clone().cross(u);
    let first = L.count;
    prof.forEach(([t, r], q) => {
      for (let k = 0; k < sides; k++) {
        const an = (k / sides) * TAU, n = u.clone().multiplyScalar(Math.cos(an)).addScaledVector(v, Math.sin(an));
        L.col = mixc(brown, brown2, q / (prof.length - 1));
        L.sv(at(t).addScaledVector(n, r), n, sw(t), ph, 1, 0.15);
        if (q) { const i0 = first + (q - 1) * sides + k, i1 = first + (q - 1) * sides + ((k + 1) % sides); L.quad(i0, i1, i1 + sides, i0 + sides); }
      }
    });
    L.tr = 1;
  }
  return { leaf: L.build() };
}

// [petal, petal2, center, style]
export const FLOWER_PALS = [
  [0xffffff, 0xfff6e6, 0xffc21a, 'daisy'],
  [0xffd23a, 0xffe680, 0xf08a1a, 'cup'],
  [0xff7a9c, 0xffb0c4, 0xffd84a, 'cup'],
  [0x6f9cff, 0xa8c4ff, 0xfff0a0, 'bell'],
  [0xb48cff, 0xd2b8ff, 0xffe070, 'spike'],
  [0xff6a4a, 0xff9a5a, 0xffd040, 'cup'],
  [0xffffff, 0xffe14a, 0xf0a020, 'daisy'],
  [0xff9ad0, 0xc8a0ff, 0xfff0a0, 'daisy'],
];

function frame(n) { const u = (Math.abs(n.y) > 0.95 ? V(1, 0, 0) : UP.clone()).cross(n).normalize(); return [u, n.clone().cross(u)]; }

function head(L, c, n, r, petals, cup, col, col2, ctr, sw, ph, lod, rot) {
  const [u, v] = frame(n);
  const nn = n.clone().lerp(UP, 0.4).normalize();
  const P = (a, d, h) => c.clone().addScaledVector(u, Math.cos(a) * d).addScaledVector(v, Math.sin(a) * d).addScaledVector(n, h);
  if (lod) {
    L.col = col; const ci = L.sv(c, nn, sw, ph, 1, 0.3); const k = 5;
    for (let i = 0; i < k; i++) L.sv(P(rot + (i / k) * TAU, r * 1.15, cup * r), nn, sw, ph, 1, 0.3);
    for (let i = 0; i < k; i++) L.tri(ci, ci + 1 + i, ci + 1 + ((i + 1) % k));
    return;
  }
  const wa = (Math.PI / petals) * 0.95;
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * TAU;
    L.col = col2; const b = L.sv(P(a, r * 0.1, 0), nn, sw, ph, 0.9, 0.2);
    L.col = col;
    const l = L.sv(P(a - wa, r * 0.6, cup * r * 0.45), nn, sw, ph, 1, 0.3), rr = L.sv(P(a + wa, r * 0.6, cup * r * 0.45), nn, sw, ph, 1, 0.3);
    const l2 = L.sv(P(a - wa * 0.55, r * 0.97, cup * r), nn, sw, ph, 1, 0.3), r2 = L.sv(P(a + wa * 0.55, r * 0.97, cup * r), nn, sw, ph, 1, 0.3);
    L.tri(b, l, rr); L.quad(l, l2, r2, rr);
  }
  L.col = ctr; const ci = L.sv(P(0, 0, r * 0.22), nn, sw, ph, 1, 0.3);
  for (let i = 0; i < 5; i++) L.sv(P((i / 5) * TAU, r * 0.3, r * 0.06), nn, sw, ph, 1, 0.3);
  for (let i = 0; i < 5; i++) L.tri(ci, ci + 1 + i, ci + 1 + ((i + 1) % 5));
}

function stem(L, b, top, w, sw, ph, a) {
  const s = dirA(a).multiplyScalar(w), n = UP;
  L.quad(L.sv(b.clone().sub(s), n, 0, ph, 0.7, 0.1), L.sv(b.clone().add(s), n, 0, ph, 0.7, 0.1), L.sv(top.clone().add(s), n, sw, ph, 1, 0.1), L.sv(top.clone().sub(s), n, sw, ph, 1, 0.1));
}

export function makeFlowers(pi, lod) {
  const [h1, h2, h3, style] = FLOWER_PALS[pi];
  const R = rng(200 + pi), L = new LeafGeo(); L.pal = 0; L.tr = 0.6;
  const c1 = lin(h1), c2 = lin(h2), c3 = lin(h3), g0 = lin(0x3c7c38), g1 = lin(0x7aae40);
  const n = style === 'spike' ? 8 : 14;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), d = 0.72 * Math.sqrt((i + 0.3) / n) * (0.8 + R() * 0.3);
    const b = dirA(a).multiplyScalar(d).setY(-0.08), ph = R(), sw = 0.07;
    const h = (style === 'spike' ? 0.78 : 0.56) * (0.75 + R() * 0.5) * (1.15 - d * 0.4);
    const top = b.clone().addScaledVector(dirA(a), 0.08 + R() * 0.08); top.y += h;
    const col = R() < 0.65 ? c1 : c2, inner = mixc(col, c3, 0.25).map((x) => x * 0.85);
    if (lod && i % 3 === 2) continue;
    L.col = g0; stem(L, b, top, lod ? 0.018 : 0.012, sw, ph, a + 1.57);
    if (!lod) { stem(L, b, top, 0.012, sw, ph, a); blade(L, b, a + 2, h * 0.6, 0.035, 0.6, 2, g0, g1, sw * 0.6, ph); }
    const nrm = dirA(a).multiplyScalar(0.55).setY(1).normalize();
    if (style === 'spike') {
      const k = lod ? 4 : 12;
      for (let j = 0; j < k; j++) {
        const t = j / k, c = b.clone().lerp(top, 0.58 + t * 0.47), r = (0.06 * (1 - t * 0.5)) * (lod ? 1.7 : 1), s2 = sw * (0.6 + t * 0.45);
        const an = j * 2.4 + ph * 6, dd = dirA(an), sd = dirA(an + 1.5708), nn = dd.clone().setY(0.9).normalize();
        const o = c.clone().addScaledVector(dd, r * 0.5);
        L.col = mixc(col, [1, 1, 1], t * 0.35);
        const tip = L.sv(o.clone().addScaledVector(dd, r).add(V(0, -r * 0.2, 0)), nn, s2, ph, 1, 0.3);
        const l = L.sv(o.clone().addScaledVector(sd, r * 0.8), nn, s2, ph, 1, 0.3), rr = L.sv(o.clone().addScaledVector(sd, -r * 0.8), nn, s2, ph, 1, 0.3);
        L.col = col.map((x) => x * 0.7);
        const up = L.sv(o.clone().add(V(0, r * 0.9, 0)), nn, s2, ph, 0.9, 0.2), dn = L.sv(o.clone().add(V(0, -r * 0.8, 0)), nn, s2, ph, 0.8, 0.2);
        L.tri(tip, l, up); L.tri(tip, up, rr); L.tri(tip, rr, dn); L.tri(tip, dn, l);
      }
    } else if (style === 'daisy') head(L, top, nrm, 0.12 + R() * 0.03, 8, 0.15, col, inner, c3, sw, ph, lod, R() * 6);
    else if (style === 'bell') head(L, top, dirA(a).setY(0.5).normalize(), 0.11 + R() * 0.02, 5, 0.8, col, inner, c3, sw, ph, lod, R() * 6);
    else head(L, top, nrm, 0.12 + R() * 0.03, 5, 0.45, col, inner, c3, sw, ph, lod, R() * 6);
  }
  return { leaf: L.build() };
}

export function makeLily(idx, lod) {
  const R = rng(400 + idx), L = new LeafGeo(); L.pal = 0; L.tr = 0.3;
  const pads = [[0, 0, 0.42], [0.62, 0.25, 0.3], [-0.3, 0.6, 0.24], [0.15, -0.6, 0.2]].slice(0, 3 + (idx % 2));
  const g0 = lin(0x3f8a48), g1 = lin(0x6aae4c);
  pads.forEach(([x, z, r], pi) => {
    const c = V(x, 0.03 + pi * 0.004, z), k = lod ? 7 : 14, a0 = R() * 6, gap = 0.45;
    L.col = g0; const ci = L.sv(c, UP, 0.02, pi * 0.3, 1, 0.15);
    for (let i = 0; i <= k; i++) {
      const a = a0 + gap / 2 + (i / k) * (TAU - gap), rr = r * (1 + 0.04 * Math.sin(i * 1.7));
      L.col = mixc(g0, g1, 0.7 + 0.3 * Math.sin(i * 0.9));
      L.sv(c.clone().addScaledVector(dirA(a), rr).setY(c.y + 0.015), dirA(a).multiplyScalar(0.25).setY(1).normalize(), 0.02, pi * 0.3, 1, 0.15);
      if (i) L.tri(ci, ci + i + 1, ci + i);
    }
  });
  // lotus
  const c = V(0.05, 0.06, 0.02), pink = lin(idx ? 0xfff0f4 : 0xff9cc0), white = lin(0xfff4f0);
  const rings = lod ? [[7, 0.26, 0.5]] : [[8, 0.28, 0.35], [7, 0.23, 0.85], [5, 0.17, 1.25]];
  rings.forEach(([k, len, el], ri) => {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * TAU + ri * 0.4, d = dirA(a), s = dirA(a + 1.5708);
      const f = d.clone().multiplyScalar(Math.cos(el)).setY(Math.sin(el)), n = d.clone().multiplyScalar(0.6).setY(1).normalize();
      L.col = white; const b = L.sv(c.clone().addScaledVector(d, 0.03), n, 0.02, 0, 0.9, 0.3);
      L.col = mixc(white, pink, 0.6);
      const m = c.clone().addScaledVector(f, len * 0.5), m2 = c.clone().addScaledVector(f, len * 0.82).add(V(0, 0.01, 0));
      const l = L.sv(m.clone().addScaledVector(s, -len * 0.32), n, 0.02, 0, 1, 0.3), r = L.sv(m.clone().addScaledVector(s, len * 0.32), n, 0.02, 0, 1, 0.3);
      L.col = pink;
      const l2 = L.sv(m2.clone().addScaledVector(s, -len * 0.22), n, 0.02, 0, 1, 0.3), r2 = L.sv(m2.clone().addScaledVector(s, len * 0.22), n, 0.02, 0, 1, 0.3);
      const t = L.sv(c.clone().addScaledVector(f, len).add(V(0, 0.025, 0)), n, 0.02, 0, 1, 0.3);
      L.tri(b, l, r); L.quad(l, l2, r2, r); L.tri(l2, t, r2);
    }
  });
  L.col = lin(0xffc830); const ci = L.sv(c.clone().setY(c.y + 0.09), UP, 0.02, 0, 1, 0.3);
  for (let i = 0; i < 6; i++) L.sv(c.clone().addScaledVector(dirA((i / 6) * TAU), 0.05).setY(c.y + 0.06), UP, 0.02, 0, 1, 0.3);
  for (let i = 0; i < 6; i++) L.tri(ci, ci + 1 + i, ci + 1 + ((i + 1) % 6));
  return { leaf: L.build() };
}
