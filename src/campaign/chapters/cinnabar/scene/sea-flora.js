import { FX, mix, mul, rgb } from '../../../../hd/town/kit.js';
import { Q, TAU, count, seg } from './sea-kit.js';

// Tropical plants. Trunks go into the solid kit K, fronds into the double-sided foliage kit L.

const GREENS = [[0x2f7a3a, 0x6fb83c, 0xb4d84e], [0x2a7444, 0x5cae48, 0x9cd25a], [0x3a8034, 0x84c03c, 0xc8dc58]];

/**
 * One arching palm frond from (x, y, z) heading along angle a.
 * A folded blade with notched leaflets along both edges.
 */
function frond(L, x, y, z, a, len, { rise = 0.5, droop = 0.9, wid = 0.24, pal = GREENS[0], sway = 0.25, s0 = 0.05, lite = false, twist = 0 } = {}) {
  const n = lite ? 5 : seg(11, 7), ca = Math.cos(a), sa = Math.sin(a);
  const [dark, mid, light] = pal.map(rgb);
  L.mat(mid, 'plain', FX.leaf);
  const P = (t) => { const f = len * t * (1 - 0.25 * t * droop); return [x + ca * f, y + len * (rise * t - droop * t * t), z + sa * f]; };
  const W = (t) => len * wid * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.75);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = P(t), w = W(t), fold = w * 0.38;
    L.sway = s0 + sway * t * t;
    const col = t < 0.5 ? mix(dark, mid, t * 2) : mix(mid, light, (t - 0.5) * 1.6);
    const k = 0.7 + 0.4 * t;
    const V = (side, out, along, down, c, kk) => {
      L.c = c;
      const tw = twist * side * out;
      return L.v(p[0] - sa * side * out + ca * along, p[1] - down + tw, p[2] + ca * side * out + sa * along, ca * 0.45 - sa * side * 0.35, 1, sa * 0.45 + ca * side * 0.35, 0, 0, kk);
    };
    const inner = lite ? 1 : 0.7;
    const row = [V(-1, w * inner, 0, fold * inner, col, k * 0.92), V(0, 0, 0, 0, mix(col, light, 0.35), k * 1.05), V(1, w * inner, 0, fold * inner, col, k * 0.92)];
    if (prev) {
      L.quad(prev[0], prev[1], row[1], row[0]); L.quad(prev[1], prev[2], row[2], row[1]);
      if (!lite && i < n) {
        // leaflet sweeping forward off each edge
        const step = len / n;
        for (const s of [-1, 1]) {
          const tip = V(s, w * 1.2, step * 1.3, fold * 1.4 + w * 0.12, mix(col, light, 0.4), k * 1.05);
          L.otri(prev[s < 0 ? 0 : 2], row[s < 0 ? 0 : 2], tip);
        }
      }
    }
    prev = row;
  }
  L.sway = 0;
}

/**
 * Coconut palm. o: { h, lean (metres), dir (angle of the lean), pal, lite, nuts, fronds }
 * Returns the crown position.
 */
export function palm(K, L, x, y, z, o = {}) {
  const h = o.h ?? K.rnd(6, 9), dir = o.dir ?? K.R() * TAU, lean = o.lean ?? h * K.rnd(0.15, 0.35);
  const cd = Math.cos(dir), sd = Math.sin(dir), lite = o.lite || false, pal = o.pal || K.pick(GREENS);
  const r0 = o.r ?? 0.16 + h * 0.018;
  const at = (t) => { const f = lean * (t * 1.5 - t * t * 0.5); return [x + cd * f, y + h * t, z + sd * f]; };
  const rings = lite ? 5 : Math.round(h * (Q < 0.6 ? 1.2 : 2)), sides = lite ? 5 : 7;
  const bark = o.bark ?? K.vary(0xb08a64, 0.08);
  K.mat(bark, 'wood');
  const ph = K.R();
  const base = K.n; let rows = 0;
  const ring = (t, rr, k) => {
    const p = at(Math.max(0, t)); if (t < 0) p[1] = y + t * h;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU, c = Math.cos(a), s = Math.sin(a);
      K.v(p[0] + c * rr, p[1], p[2] + s * rr, c, 0.15, s, t * h, (i / sides) * 1.5, k);
    }
    if (rows) for (let i = 0; i < sides; i++) { const q = base + (rows - 1) * (sides + 1) + i; K.quad(q, q + 1, q + sides + 2, q + sides + 1); }
    rows++;
  };
  const rad = (t) => r0 * (1 - 0.4 * t) + r0 * 0.7 * Math.max(0, 1 - t * 9) ** 2;
  ring(-0.6 / h, rad(0), 0.7);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    if (lite) { ring(t, rad(t), 0.8 + t * 0.25); continue; }
    ring(t, rad(t) * 0.95, 0.78 + t * 0.15);
    if (i < rings) ring(t + 0.2 / rings, rad(t) * 1.07, 0.98 + t * 0.12);
  }
  const top = at(1);
  // crown shaft
  K.mat(0x7a8a3c, 'wood'); K.ball(top[0], top[1], top[2], r0 * 1.25, r0 * 1.6, r0 * 1.25, lite ? 5 : 7, 4);
  if (!lite && o.nuts !== false) {
    K.mat(o.nut ?? 0x7a6a30, 'plain', FX.gloss);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + ph * 6; K.ball(top[0] + Math.cos(a) * r0 * 1.3, top[1] - r0 * 1.5 - (i % 2) * 0.1, top[2] + Math.sin(a) * r0 * 1.3, 0.17, 0.2, 0.17, 6, 4); }
  }
  L.phase = ph;
  const len = o.len ?? 2.2 + h * 0.22, nf = o.fronds ?? (lite ? 8 : Math.max(8, count(12)));
  for (let i = 0; i < nf; i++) {
    const tier = i % 3, a = (i / nf) * TAU + L.rnd(-0.2, 0.2) + ph * 6;
    const rise = [1.0, 0.7, 0.4][tier] + L.rnd(-0.1, 0.1), droop = [1.0, 1.05, 1.0][tier] + L.rnd(-0.1, 0.15);
    frond(L, top[0], top[1] + 0.1 + (2 - tier) * 0.08, top[2], a, len * L.rnd(0.85, 1.1) * (tier === 0 ? 0.85 : 1), { rise, droop, pal, lite, wid: lite ? 0.22 : 0.19, twist: L.rnd(-0.25, 0.25), sway: 0.3 });
  }
  if (!lite) for (let i = 0; i < 2; i++) frond(L, top[0], top[1] + 0.2, top[2], i * 3 + ph * 5, len * 0.55, { rise: 1.6, droop: 0.8, pal, wid: 0.15 });
  return top;
}

/** Broad banana-like leaf. */
export function blade(L, x, y, z, a, len, wid, rise, droop, c0, c1, sway = 0.08, n = 4) {
  const ca = Math.cos(a), sa = Math.sin(a);
  L.mat(c0, 'plain', FX.leaf);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = wid * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.99, t * 0.95 + 0.04)), 0.7), f = len * t * (1 - rise * 0.25);
    const px = x + ca * f, py = y + len * (rise * t - droop * t * t), pz = z + sa * f;
    L.sway = sway * t; L.c = mix(c0, c1, t);
    const row = [-1, 0, 1].map((s) => L.v(px - sa * s * w, py + Math.abs(s) * w * 0.3, pz + ca * s * w, ca * 0.4 - sa * s * 0.4, 1, sa * 0.4 + ca * s * 0.4, 0, 0, s ? 1 : 0.8));
    if (prev) { L.quad(prev[0], prev[1], row[1], row[0]); L.quad(prev[1], prev[2], row[2], row[1]); }
    prev = row;
  }
  L.sway = 0;
}

/** Clump of broad tropical leaves. */
export function leafy(L, x, y, z, s = 1, o = {}) {
  const n = o.n ?? count(8), c0 = o.c0 ?? 0x2c7038, c1 = o.c1 ?? 0x7cc048;
  L.phase = L.R();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + L.R() * 0.5, up = i / n;
    blade(L, x, y - 0.05, z, a, s * L.rnd(0.9, 1.4), s * (o.wid ?? 0.42), 1.3 - up * 0.6, 0.9 - up * 0.1, c0, L.vary(c1, 0.1), 0.08 * s);
  }
}

/** Tuft of dune grass. */
export function duneGrass(L, x, y, z, s = 1, c0 = 0x6a8a3a, c1 = 0xd8d088) {
  const n = count(9); L.phase = L.R(); L.mat(c0, 'plain', FX.leaf);
  for (let i = 0; i < n; i++) {
    const a = L.R() * TAU, ca = Math.cos(a), sa = Math.sin(a), h = s * L.rnd(0.5, 0.95), out = s * L.rnd(0.2, 0.55), w = 0.045 * s, o = 0.12 * s;
    const P = (t, side) => [x + ca * (o + out * t * t) - sa * side * w * (1 - t), y - 0.05 + h * t, z + sa * (o + out * t * t) + ca * side * w * (1 - t)];
    L.c = rgb(c0); L.sway = 0;
    const A = L.v(...P(0, -1), ca * 0.3, 1, sa * 0.3, 0, 0, 0.7), B = L.v(...P(0, 1), ca * 0.3, 1, sa * 0.3, 0, 0, 0.7);
    L.c = mix(c0, c1, 0.5); L.sway = 0.05;
    const C = L.v(...P(0.55, -1), ca * 0.3, 1, sa * 0.3), D = L.v(...P(0.55, 1), ca * 0.3, 1, sa * 0.3);
    L.c = rgb(c1); L.sway = 0.12;
    const E = L.v(...P(1, 0), ca * 0.3, 1, sa * 0.3);
    L.quad(A, B, D, C); L.otri(C, D, E);
  }
  L.sway = 0;
}

/** Blossom facing direction (nx, ny, nz). */
export function bloom(L, x, y, z, r, col, nx = 0, ny = 1, nz = 0, fx = FX.leaf, petals = 5, eye = 0xffd040) {
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  let ax = -nz, ay = 0, az = nx; let al = Math.hypot(ax, az); if (al < 0.1) { ax = 1; az = 0; al = 1; } ax /= al; az /= al;
  const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
  L.mat(col, 'plain', fx);
  const P = (a, rr, h, k) => { const c = Math.cos(a) * rr, s = Math.sin(a) * rr; return L.v(x + ax * c + bx * s + nx * h, y + ay * c + by * s + ny * h, z + az * c + bz * s + nz * h, nx, ny + 0.5, nz, 0, 0, k); };
  const c = P(0, 0, 0, 0.6), st = TAU / petals, rot = L.R() * 6;
  for (let i = 0; i < petals; i++) {
    const a = rot + i * st, p = P(a - st * 0.45, r * 0.8, r * 0.25, 1), q = P(a, r * 1.05, r * 0.3, 1.1), w = P(a + st * 0.45, r * 0.8, r * 0.25, 1);
    L.otri(c, p, q); L.otri(c, q, w);
  }
  if (eye !== null) { L.c = rgb(eye); const m = P(0, 0, r * 0.45, 1.1), e = [0, 1, 2].map((i) => P(i * 2.1, r * 0.25, r * 0.1, 1)); for (let i = 0; i < 3; i++) L.otri(m, e[i], e[(i + 1) % 3]); }
}

/** Flowering shrub built from leaf cards over a soft core. */
export function shrub(K, L, x, y, z, r = 0.8, flowers = null, o = {}) {
  const c0 = o.c0 ?? 0x2f7a3c, c1 = o.c1 ?? 0x78b848;
  K.mat(mul(c0, 0.9), 'leaf', FX.leaf); K.ball(x, y + r * 0.4, z, r * 0.85, r * 0.65, r * 0.85, 8, 5, { wob: 0.15, ao: 0.4 });
  L.phase = L.R(); L.mat(c0, 'plain', FX.leaf);
  const n = Math.round((14 + r * 22) * Math.max(0.5, Q));
  for (let i = 0; i < n; i++) {
    const e = Math.asin(1 - (1.15 * (i + 0.5)) / n), a = i * 2.4, ce = Math.cos(e);
    const dx = Math.cos(a) * ce, dy = Math.sin(e), dz = Math.sin(a) * ce, s = r * L.rnd(0.3, 0.45);
    const px = x + dx * r * 0.85, py = y + r * 0.4 + dy * r * 0.65, pz = z + dz * r * 0.85;
    L.c = L.vary(mix(c0, c1, Math.max(0, dy) * 0.9), 0.1); L.sway = 0.03;
    const tx = -Math.sin(a), tz = Math.cos(a);
    const V = (u, v, w) => L.v(px + tx * u * s + dx * w * s, py + v * s, pz + tz * u * s + dz * w * s, dx, dy + 0.4, dz);
    const A = V(0, 0.5, -0.3), B = V(0.6, 0, 0.3), C = V(0, -0.6, 0.8), D = V(-0.6, 0, 0.3);
    L.quad(A, B, C, D);
  }
  L.sway = 0;
  if (flowers) for (let i = 0; i < count(o.nf ?? 8); i++) {
    const a = L.R() * TAU, e = L.rnd(0.1, 1.3), dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
    bloom(L, x + dx * r * 1.02, y + r * 0.4 + dy * r * 0.82, z + dz * r * 1.02, o.fs ?? 0.16, L.pick(flowers), dx, dy + 0.3, dz);
  }
}

/** Young palm or cycad on the ground. */
export function cycad(L, x, y, z, s = 1, pal = GREENS[1]) {
  L.phase = L.R();
  const n = count(8);
  for (let i = 0; i < n; i++) frond(L, x, y, z, (i / n) * TAU + L.R() * 0.4, s * L.rnd(1.1, 1.6), { rise: 1.1 + (i % 2) * 0.3, droop: 1.0, pal, wid: 0.2, sway: 0.08, s0: 0 });
}
