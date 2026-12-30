import { rng, lerp } from '../../../../../core.js';
import { LeafGeo, V, UP, lin } from '../../../../../hd/nature/geo.js';
import { TAU, dirA, mixc } from '../../../../../hd/nature/geo2.js';
import { TILE } from '../../../../../hd/nature/atlas.js';

// The two plants the theme does not carry: plumed high grass of the north and papyrus of the marsh.

/** Crossed upright cards of grass. */
function tussock(L, R, { n, h, w, c0, c1, x = 0, z = 0, sw = 0.15, segs = 2, lean = 0.25 }) {
  const a0 = R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI + R() * 0.3, s = dirA(a), d = dirA(a + 1.5708).multiplyScalar(i % 2 ? 1 : -1);
    const b = dirA(R() * TAU).multiplyScalar(R() * 0.3).add(V(x, -0.1, z)), hh = h * (0.8 + R() * 0.35), rows = [], first = L.count;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      rows.push({ c: b.clone().addScaledVector(d, lean * hh * t * t).setY(b.y + hh * t), s: s.clone().multiplyScalar(w * (0.7 + 0.4 * t)), n: d.clone().multiplyScalar(0.35).setY(1).normalize(), t, sw: sw * t * t, ao: lerp(0.65, 1, t), bias: lerp(-0.15, 0.12, t) });
    }
    L.strip(rows, TILE.grass, R());
    for (let k = 0; k <= segs; k++) { const c = mixc(c0, c1, k / segs); for (const q of [0, 1]) L.c.splice((first + k * 2 + q) * 4, 3, ...c); }
  }
}

function stem(L, a, b, w, c0, c1, sw0, sw1, ph) {
  for (const s of [V(w, 0, 0), V(0, 0, w)]) {
    L.col = c0; const A = L.sv(a.clone().sub(s), UP, sw0, ph, 0.7, 0.1), B = L.sv(a.clone().add(s), UP, sw0, ph, 0.7, 0.1);
    L.col = c1; L.quad(A, B, L.sv(b.clone().addScaledVector(s, 0.7), UP, sw1, ph, 1, 0.1), L.sv(b.clone().addScaledVector(s, -0.7), UP, sw1, ph, 1, 0.1));
  }
}

// A spindle of seed fluff along `axis`.
function plume(L, c, axis, len, r, col, sw, ph, sides) {
  const u = V(axis.z, 0, -axis.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize();
  const v = axis.clone().cross(u);
  L.col = col;
  const top = L.sv(c.clone().addScaledVector(axis, len), UP, sw, ph, 1, 0.25), bot = L.sv(c.clone().addScaledVector(axis, -len), UP, sw, ph, 0.85, 0.1);
  const ring = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU, o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    ring.push(L.sv(c.clone().addScaledVector(o, r).addScaledVector(axis, -len * 0.2), o.setY(0.8).normalize(), sw, ph, 1, 0.2));
  }
  for (let i = 0; i < sides; i++) { const p = ring[i], q = ring[(i + 1) % sides]; L.tri(top, p, q); L.tri(bot, q, p); }
}

/** A broad stand of high grass with pale plumes: 0 straw, 1 bronze. */
export function makeHighGrass(idx, lod) {
  const R = rng(301 + idx), L = new LeafGeo(); L.pal = 0;
  const [c0, c1, head] = (idx ? [0x8a5a30, 0xd8a050, 0xe8c490] : [0x8a7a3a, 0xe4c470, 0xeedcaa]).map(lin);
  const H = idx ? 1.8 : 2.1;
  for (let i = 0; i < 3; i++) {
    const o = dirA(i * 2.1 + idx).multiplyScalar(0.7), h = H * (i ? 0.85 : 1);
    tussock(L, R, { n: lod ? 2 : 3, h: h * 0.95, w: 1.25, c0, c1, x: o.x, z: o.z, sw: 0.26, segs: lod ? 1 : 2 });
    for (let k = 0; k < (lod ? 2 : 5); k++) {
      const a = R() * TAU, d = dirA(a), ph = R(), b = o.clone().addScaledVector(d, 0.2).setY(0);
      const top = b.clone().addScaledVector(d, 0.3 + R() * 0.4).setY(h * (0.85 + R() * 0.3));
      if (!lod) stem(L, b, top, 0.018, c0, c1, 0, 0.3, ph);
      plume(L, top, top.clone().sub(b).normalize(), lod ? 0.3 : 0.26, lod ? 0.1 : 0.08, head, 0.3, ph, lod ? 3 : 4);
    }
  }
  return { leaf: L.build() };
}

export function makePapyrus(idx, lod) {
  const R = rng(600 + idx), L = new LeafGeo(); L.pal = 0;
  const c0 = lin(0x3a6a38), c1 = lin(0x7aa048), [h0, h1] = (idx ? [0x6a8a38, 0xb8b058] : [0x3e7a3c, 0x94c050]).map(lin);
  for (let i = 0; i < (lod ? 5 : 8); i++) {
    const a = i * 2.4 + R(), b = dirA(a).multiplyScalar(0.15 + R() * 0.3).setY(-0.4), ph = R();
    const top = b.clone().addScaledVector(dirA(a), 0.3 + R() * 0.5).setY(2.0 + R() * 1.0);
    stem(L, b, top, lod ? 0.045 : 0.03, c0, c1, 0, 0.2, ph);
    // a fountain of fine rays
    const rays = lod ? 10 : 22, len = 0.55 + R() * 0.15, w = lod ? 0.08 : 0.045;
    for (let k = 0; k < rays; k++) {
      const q = k * 2.4, d = dirA(q), s = dirA(q + 1.5708), el = lerp(-0.1, 1.4, (k % 5) / 4 + R() * 0.15);
      const mid = top.clone().addScaledVector(d, Math.cos(el) * len * 0.6).add(V(0, Math.sin(el) * len * 0.6 + 0.06, 0));
      const end = top.clone().addScaledVector(d, Math.cos(el) * len).add(V(0, Math.sin(el) * len - 0.12 * Math.cos(el), 0));
      const n = d.clone().multiplyScalar(0.6).setY(0.8).normalize();
      L.col = h0; const A = L.sv(top, n, 0.2, ph, 0.7, 0);
      L.col = mixc(h0, h1, 0.6);
      const B = L.sv(mid.clone().addScaledVector(s, -w), n, 0.22, ph, 0.95, 0.05), C = L.sv(mid.clone().addScaledVector(s, w), n, 0.22, ph, 0.95, 0.05);
      L.col = h1; const E = L.sv(end, n, 0.25, ph, 1, 0.15);
      L.tri(A, B, C); L.tri(B, E, C);
    }
  }
  tussock(L, R, { n: 2, h: 1.0, w: 0.9, c0, c1, segs: 1 });
  return { leaf: L.build() };
}
