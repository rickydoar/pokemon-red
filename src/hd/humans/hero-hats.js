import { K, lerp, ss, TAU, spow, add, norm, tint, spline, rotX, rotY, rotZ } from './geo.js';
import { B } from './rig.js';
import { HC } from './head.js';
import { paint } from './hero-gear.js';

const PI = Math.PI;
const C = (x, y, z) => [x, HC[1] + y, HC[2] + z];
const GOLD = 0xe8b840;

function seat(y, tilt) { const c = C(0, y, -0.01), R = rotX(tilt); return { c, R, at: (p) => add(c, R(p)) }; }
function lathe(b, s, pts, o = {}) {
  const P = spline(pts.map(([r, y]) => [r, y, 0])), zs = o.zs ?? 1.07;
  b.grid(o.nu ?? b.seg(44, 24), o.nv ?? b.seg(22, 12), (u, v, q) => {
    const p = P(v), a = (u - 0.5) * TAU, r = Math.max(0, p[0]);
    let l = [Math.sin(a) * r, p[1], Math.cos(a) * r * zs];
    if (o.warp) l = o.warp(l, a, v, p);
    q.p = s.at(l); q.u = a; q.v = p[0] + (0.15 - p[1]);
    if (o.fn) o.fn(q, a, v, p);
  }, { w: B.head, wrap: true, in: add(s.c, [0, 0.01, 0]), ...o });
}
const ring = (b, s, r0, r1, y0, y1, c, o = {}) => b.grid(b.seg(40, 22), 3, (u, v, q) => {
  const a = u * TAU, r = lerp(r0, r1, v) + 0.003 * Math.sin(v * PI);
  q.p = s.at([Math.sin(a) * r, lerp(y0, y1, v), Math.cos(a) * r * (o.zs ?? 1.07)]);
}, { c, w: B.head, wrap: true, in: add(s.c, [0, y0, 0]), line: 0.6, ...o });

// Eyewear frame helpers. shape(a) -> unit outline point.
function lensAt(s, cx, cy, w, h, shape, yaw = 0.25, z = 0.148) {
  const R = rotY(s * yaw), c = C(s * cx, cy, z);
  return { c, R, at: (a, k = 1, dz = 0) => { const [x, y] = shape(a); return add(c, R([s * x * w * k, y * h * k, dz - 0.01 * Math.max(0, x) * k])); } };
}
function lens(b, F, m, o = {}) {
  b.grid(24, 4, (u, v, q) => {
    const a = u * TAU; q.p = F.at(a, v, 0.006 * (1 - v * v));
    const [x, y] = o.shape(a); q.u = x * v * o.s; q.v = y * v;
  }, { ...m, w: B.head, wrap: true, in: add(F.c, [0, 0, -0.1]), line: 0 });
}
function frame(b, F, r, c, o = {}) {
  b.sweep((t) => F.at(t * TAU, 1, 0.002), () => [r, r], { nu: 6, nv: 28, up: [0, 0, 1], c, k: o.k ?? K.gloss, w: B.head, line: 0.4 });
}
function temples(b, x, y, z, c, r = 0.004) {
  b.sweep(spline([C(x, y, z), C(0.128, y + 0.004, 0.07), C(0.138, y, -0.01)]), () => [r, r], { nu: 4, nv: 6, c, w: B.head, mirror: {}, line: 0.2 });
  b.sweep((t) => C(lerp(-0.026, 0.026, t), y + 0.004 * Math.sin(t * PI), 0.15), () => [r, r], { nu: 4, nv: 4, c, w: B.head, line: 0.2 });
}
const circ = (a) => [Math.cos(a), Math.sin(a)];

export const HEADWEAR = {
  // Angular wraparound shades.
  surge(b) {
    const shape = (a) => { const x = spow(Math.cos(a), 0.55), y = spow(Math.sin(a), 0.55); return [x, y > 0 ? y * 0.8 + 0.25 * x : y * (1 - 0.35 * Math.max(0, x)) + 0.1 * x]; };
    for (const s of [1, -1]) {
      const F = lensAt(s, 0.058, -0.038, 0.04, 0.026, shape, 0.3);
      lens(b, F, paint('eLens', 0x1c2030, 0x4a5a80), { shape, s });
      frame(b, F, 0.0055, 0x24242c);
    }
    b.sweep((t) => { const x = lerp(-0.1, 0.1, t); return C(x, -0.016 + 0.006 * Math.abs(x) * 10, 0.154 - 3 * x * x); }, () => [0.006, 0.005], { nu: 6, nv: 12, c: 0x24242c, k: K.gloss, w: B.head, line: 0.3 });
    temples(b, 0.098, -0.02, 0.125, 0x24242c, 0.005);
  },
  // Round dark spectacles.
  blaine(b) {
    for (const s of [1, -1]) {
      const F = lensAt(s, 0.056, -0.04, 0.034, 0.034, circ, 0.22, 0.152);
      lens(b, F, paint('eLens', 0x1e1a24, 0x6a4a50), { shape: circ, s });
      frame(b, F, 0.005, 0x3a2a24);
    }
    temples(b, 0.09, -0.032, 0.135, 0x3a2a24);
  },
  // Red cat-eye glasses.
  lorelei(b) {
    const shape = (a) => { const x = Math.cos(a), y = Math.sin(a); return [x * (1 + 0.15 * Math.max(0, x * y)), y * 0.85 + 0.35 * Math.max(0, x) * Math.max(0, y + 0.3)]; };
    for (const s of [1, -1]) frame(b, lensAt(s, 0.057, -0.04, 0.036, 0.03, shape, 0.25, 0.152), 0.0055, 0xd82838);
    temples(b, 0.094, -0.028, 0.135, 0xd82838);
  },
  // Gold-rimmed spectacles.
  president(b) {
    const shape = (a) => [spow(Math.cos(a), 0.7), spow(Math.sin(a), 0.7)];
    for (const s of [1, -1]) frame(b, lensAt(s, 0.057, -0.04, 0.033, 0.024, shape, 0.25, 0.152), 0.0042, 0x8a6a3a, { k: K.metal });
    temples(b, 0.09, -0.034, 0.135, 0x8a6a3a, 0.0035);
  },

  // Captain's peaked cap with gold braid and an anchor badge.
  captain(b, L, G) {
    const s = seat(0.065, -0.16), navy = L.hat2;
    const lift = (a, y, r) => 0.04 * Math.cos(a) * ss(0.03, 0.12, y) * ss(0.02, 0.19, r);
    lathe(b, s, [[0, 0.125], [0.12, 0.128], [0.2, 0.115], [0.212, 0.098], [0.17, 0.05], [0.163, 0.0], [0.14, 0.0], [0.13, 0.03]], { c: L.hat, warp: (l, a, v, p) => [l[0], l[1] + lift(a, p[1], p[0]), l[2]] });
    ring(b, s, 0.17, 0.176, 0.0, 0.052, navy);
    // gold cord across the front
    b.sweep((t) => { const a = lerp(-1.3, 1.3, t); return s.at([Math.sin(a) * 0.178, 0.018, Math.cos(a) * 0.178 * 1.07]); }, () => [0.007, 0.007], { nu: 6, nv: 30, c: GOLD, k: K.metal, w: B.head, line: 0.3 });
    for (const sx of [1, -1]) b.blob(s.at([sx * Math.sin(1.3) * 0.18, 0.018, Math.cos(1.3) * 0.19]), [0.012, 0.012, 0.012], { c: GOLD, k: K.metal, w: B.head, nu: 8, nv: 6 });
    // visor with gold oak leaves
    const rows = [[0, 1], [0.35, 1], [0.7, 1], [1, 1], [1.04, 0], [1, -1], [0.5, -1], [0, -1]];
    const vis = (x, t, sd) => { const a = x * 1.15, reach = 0.095 * Math.pow(Math.max(0, Math.cos(x * PI / 2)), 0.6) * t; return s.at([Math.sin(a) * (0.163 + reach * 0.4), 0.005 - reach * 0.42 + sd * 0.006, Math.cos(a) * 0.174 + reach]); };
    b.grid(20, rows.length - 1, (u, v, q, i, j) => { q.p = vis(u * 2 - 1, ...rows[j]); }, { c: 0x23252e, k: K.gloss, w: B.head, flip: true });
    b.sweep((t) => vis(lerp(-0.85, 0.85, t), 0.82, 1.6), () => [0.006, 0.003], { nu: 6, nv: 20, up: [0, 1, 0.4], c: GOLD, k: K.metal, w: B.head, line: 0 });
    // badge in a laurel wreath
    const bc = s.at([0, 0.1, 0.212]);
    G.mark(bc, 0.032, 'eAnchor', navy, 0xf0c040, { w: B.head, pitch: 0.35, tall: 1.1, d: 0.01 });
    for (const sx of [1, -1]) for (let i = 0; i < 4; i++) {
      const a = -1.3 + i * 0.55;
      b.blob(add(bc, [sx * Math.cos(a) * 0.046, Math.sin(a) * 0.044, -0.008 + Math.sin(a) * 0.012]), [0.013, 0.007, 0.006], { c: GOLD, k: K.metal, w: B.head, nu: 6, nv: 4, rot: rotZ(sx * (a + 1.2)), line: 0.3 });
    }
  },

  // Pith helmet with a domed crown, sloping brim and a badge.
  safariman(b, L, G) {
    const s = seat(0.08, -0.16), c = L.hat;
    lathe(b, s, [[0, 0.185], [0.08, 0.175], [0.14, 0.125], [0.168, 0.05], [0.175, 0.005], [0.23, -0.02], [0.265, -0.055], [0.262, -0.064], [0.225, -0.032], [0.16, -0.008], [0.13, 0.03]],
      { c, c2: tint(c, 0.85), zs: 1.1, fn: (q, a, v) => { if (v > 0.72) { q.ao = 0.7; q.c = 0x6a7a48; } }, warp: (l, a, v, p) => { const k = 1 + 0.12 * Math.abs(Math.cos(a)) * ss(0.18, 0.26, p[0]); return [l[0], l[1], l[2] * k]; } });
    ring(b, s, 0.184, 0.176, 0.008, 0.05, L.hat2, { zs: 1.1, k: K.leather });
    // panel seams
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + PI / 6, P = spline([[0.03, 0.186, 0], [0.085, 0.177, 0], [0.143, 0.128, 0], [0.172, 0.055, 0]]);
      b.sweep((t) => { const p = P(t); return s.at([Math.sin(a) * p[0], p[1], Math.cos(a) * p[0] * 1.1]); }, () => [0.005, 0.004], { nu: 4, nv: 8, up: (t, p) => norm([p[0], p[1] - s.c[1], p[2] - s.c[2]]), c: tint(c, 0.8), w: B.head, line: 0 });
    }
    b.blob(s.at([0, 0.188, 0]), [0.03, 0.016, 0.03], { c: tint(c, 0.9), w: B.head, nu: 10, nv: 6 });
    G.mark(s.at([0, 0.085, 0.185]), 0.03, 'ePaw', 0x4a7a3a, 0xf4e8c0, { w: B.head, pitch: -0.35 });
  },
};
