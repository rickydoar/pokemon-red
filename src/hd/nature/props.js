import * as THREE from 'three';
import { rng, lerp, smooth, clamp } from '../../core.js';
import { tube, V, UP, lin } from './geo.js';
import { LeafGeo2, WoodGeo, STYLE, TAU, dirA, mixc, scl, grid, lathe, fin } from './geo2.js';

const mat4 = (p, dir, s = 1, spin = 0) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)), V(s, s, s));

// ---------- mushrooms ----------
const SHROOMS = [
  { cap: 0xd23c2c, rim: 0xf08048, stem: 0xf4e8d0, gill: 0xead6b4, spots: 1, glow: 0, shape: 0 }, // fly agaric
  { cap: 0xa8643a, rim: 0xe0aa68, stem: 0xf0e0c0, gill: 0xdcc098, spots: 0, glow: 0, shape: 1 }, // porcini
  { cap: 0x2a78c8, rim: 0x50e0d0, stem: 0xa8d0e0, gill: 0x80ffe8, spots: 1, glow: 1, shape: 2 }, // glowing teal
  { cap: 0x6a48c0, rim: 0xd088f0, stem: 0xc8b8e8, gill: 0xf0b8ff, spots: 1, glow: 1, shape: 2 }, // glowing violet
];

// One mushroom rooted at `base`, `h` tall, leaning along `lean`.
function shroom(W, S, base, lean, h, lod, R) {
  const cap = lin(S.cap), rim = lin(S.rim), stem = lin(S.stem), gill = lin(S.gill), g = S.glow;
  const sides = lod === 2 ? 8 : lod ? 7 : 12, ph = R() * 6;
  const [cr, ch, cy, sr] = [[0.46, 0.36, 0.64, 0.1], [0.44, 0.4, 0.6, 0.15], [0.36, 0.44, 0.6, 0.065]][S.shape];
  // curved stem: rises, then bends outward
  const top = base.clone().add(V(lean.x * h * 0.5, cy * h, lean.z * h * 0.5));
  const mid = base.clone().add(V(lean.x * h * 0.08, cy * h * 0.55, lean.z * h * 0.08));
  const curve = new THREE.CatmullRomCurve3([base.clone().add(V(0, -0.1 * h, 0)), mid, top.clone().add(V(lean.x * h * 0.04, 0.05 * h, lean.z * h * 0.04))]);
  const segs = lod === 2 ? 2 : lod ? 1 : 5, ss = lod ? 6 : 8, rows = [], cs = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPoint(t), T = curve.getTangent(t), u = V(1, 0, 0).cross(T).normalize(), v = T.clone().cross(u);
    const r = sr * h * (S.shape === 1 ? 1 + 0.35 * Math.sin(t * 3.4) : 1 + 0.5 * (1 - t) ** 3), row = [];
    cs.push(c);
    for (let j = 0; j <= ss; j++) {
      const a = (j / ss) * TAU;
      row.push({ p: c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r), c: mixc(stem, rim, t * 0.3), w: [0, lerp(0.55, 1, smooth(0, 0.4, t)) * lerp(1, 0.65, smooth(0.7, 1, t)), 0, 0.5], g: g * lerp(0.15, 0.4, t), st: STYLE.smooth, uv: [j / ss, t] });
    }
    rows.push(row);
  }
  grid(W, rows, (i) => cs[i]);
  W.style = STYLE.bark; W.glow = 0;
  const M = mat4(top, curve.getTangent(0.95).lerp(UP, 0.4), h, R() * 6);
  const dome = (t) => {
    const a = t * Math.PI * 0.5;
    if (S.shape === 2) return [cr * Math.cos(a) * (1 - 0.35 * Math.sin(a * 2) * 0.6) * (1 + 0.1 * (1 - t) ** 4), ch * Math.sin(a) ** 1.1];
    return [cr * Math.cos(a), ch * Math.pow(Math.sin(a), 0.85)];
  };
  const st = S.spots ? STYLE.spots : STYLE.smooth;
  const prof = [[sr * 0.8, 0.05, scl(gill, 0.8), 0.6, g * 1.3, STYLE.gills], [cr * 0.95, -0.03, gill, 0.85, g * 1.5, STYLE.gills]];
  if (!lod) prof.push([cr * 1.03, 0.0, rim, 1, g * 1.2, STYLE.smooth]);
  const n = lod === 2 ? 3 : lod ? 3 : 5;
  for (let i = 0; i <= n; i++) {
    const t = (lod ? 0 : 0.1) + (i / n) * (lod ? 1 : 0.9), [r, y] = dome(t);
    prof.push([Math.max(r, 0.001), y, mixc(rim, cap, smooth(0, 0.6, t)), 1, g * lerp(1.0, 0.35, t), st]);
  }
  lathe(W, prof, sides, M, { wob: lod ? null : (a, i) => [1 + 0.05 * Math.sin(a * 3 + ph), 0.018 * Math.sin(a * 2 + ph) * (i < 5 ? 1 : 0.4)], uvs: 1.2 });
  if (!lod && S.shape === 0) lathe(W, [[sr, -0.2, stem, 0.8], [sr * 1.8, -0.25, stem, 0.9], [sr * 1.0, -0.13, stem, 1]], 8, M);
  return V(0, ch * 0.4, 0).applyMatrix4(M);
}

// A few overlapping rounded clumps of moss.
function cushion(W, x, y, z, rx, h, rz, lod, R, rot = 0, n = 3) {
  const c0 = lin(0x356a34), c1 = lin(0x7aa83c), cs = Math.cos(rot), sn = Math.sin(rot);
  for (let i = 0; i < (lod ? 1 : n); i++) {
    const a = i * 2.4 + R(), d = i ? 0.55 : 0, k = i ? 0.5 + R() * 0.15 : 0.7, hh = h * (i ? 0.7 : 1);
    const ox = Math.cos(a) * rx * d, oz = Math.sin(a) * rz * d;
    const M = new THREE.Matrix4().compose(V(x + ox * cs + oz * sn, y, z - ox * sn + oz * cs), new THREE.Quaternion().setFromAxisAngle(UP, rot), V(rx * k, 1, rz * k));
    const prof = lod ? [[1, -0.05, c0, 0.7], [0.7, hh * 0.75, mixc(c0, c1, 0.6), 0.95], [0.001, hh, c1, 1]]
      : [[1.02, -0.06, c0, 0.7], [0.92, hh * 0.4, mixc(c0, c1, 0.35), 0.9], [0.6, hh * 0.85, mixc(c0, c1, 0.8), 1], [0.001, hh, c1, 1]];
    lathe(W, prof, lod ? 6 : 8, M, { style: STYLE.moss });
  }
}

export const N_MUSHROOM = 3, GLOW_MUSHROOM = 2;
export function makeMushroom(idx, lod) {
  const S = SHROOMS[idx], R = rng(6000 + idx * 7), W = new WoodGeo();
  if (!lod) cushion(W, 0, 0, 0, 0.3, 0.075, 0.28, lod, R, idx, 4);
  const set = S.glow ? [[0, 0, 0.52], [0.17, 0.08, 0.38], [-0.15, 0.12, 0.32], [0.03, -0.18, 0.28], [-0.19, -0.1, 0.2], [0.16, -0.14, 0.16]] : [[0, 0, 0.5], [0.22, 0.1, 0.33], [-0.17, 0.15, 0.25], [0.05, -0.22, 0.18], [-0.2, -0.1, 0.13]];
  const G = S.glow ? new LeafGeo2() : null;
  set.forEach(([x, z, h], i) => {
    const lean = V(x * 2.2 + (R() - 0.5) * 0.2, 0, z * 2.2 + (R() - 0.5) * 0.2), r2 = rng(idx * 100 + i);
    if (lod && i > 2) return;
    const c = shroom(W, S, V(x, 0.02, z), lean, h, lod || (i > 3 ? 2 : 0), r2);
    if (G && i < 3) { G.col = lin(S.rim); G.tr = 0.3; G.card(c, UP, h * 1.9, 0, 0, { sw: 0 }); }
  });
  const res = { wood: W.build() };
  if (G) { G.col = lin(S.rim); G.tr = 0.16; G.card(V(0, 0.25, 0), UP, 1.8, 0, 0, { sw: 0 }); res.glow = G.build(); }
  return res;
}

// ---------- cut ends and shelf fungus ----------
// End grain filling a ring of points, with a bark lip.
function endCap(W, ring, c, n, col, bark, ao = 1) {
  const prev = W.style; W.style = STYLE.cut;
  const u = ring[0].clone().sub(c).normalize(), v = n.clone().cross(u), k = ring.length;
  const rmax = Math.max(...ring.map((p) => p.distanceTo(c)));
  const put = (p, f, cc, w) => { const d = p.clone().sub(c); return W.v(c.clone().addScaledVector(d, f).addScaledVector(n, -0.02 * (1 - f)), n, (d.dot(u) / rmax) * f * (rmax / Math.max(d.length(), 1e-4)), (d.dot(v) / rmax) * f * (rmax / Math.max(d.length(), 1e-4)), cc, w); };
  const w = [0, ao, 0, 0.2], ci = put(c, 0, col, w);
  const inner = ring.map((p) => put(p, 0.86, col, w)), lip = ring.map((p) => put(p, 0.86, scl(bark, 0.8), w)), outer = ring.map((p) => put(p, 1, scl(bark, 0.8), w));
  const flip = ring[0].clone().sub(c).cross(ring[1].clone().sub(c)).dot(n) < 0;
  const tri = (a, b, d) => (flip ? W.i.push(a, d, b) : W.i.push(a, b, d));
  for (let j = 0; j < k; j++) { const m = (j + 1) % k; tri(ci, inner[j], inner[m]); tri(lip[j], outer[j], outer[m]); tri(lip[j], outer[m], lip[m]); }
  W.style = prev;
}
function disc(W, c, n, r, sides, col, bark) {
  const u = (Math.abs(n.y) > 0.9 ? V(1, 0, 0) : UP.clone()).cross(n).normalize(), v = n.clone().cross(u);
  endCap(W, Array.from({ length: sides }, (_, j) => c.clone().addScaledVector(u, Math.cos((j / sides) * TAU) * r).addScaledVector(v, Math.sin((j / sides) * TAU) * r)), c, n, col, bark);
}
// Bracket fungus: a half disc growing out of the surface along d.
function shelf(W, p, d, s) {
  const top = lin(0xc8803c), band = lin(0xe8b060), under = lin(0xf2e0b8);
  const M = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-d.z, d.x)), V(s, s, s * 1.25));
  lathe(W, [[0.001, -0.03, under, 0.7], [0.15, -0.012, under, 0.9], [0.17, 0.005, lin(0xf6dca0), 1], [0.13, 0.035, band, 1], [0.08, 0.05, top, 1], [0.001, 0.06, scl(top, 0.7), 0.9]], 10, M, { wob: (a) => [Math.cos(a) < 0 ? 0.3 + 0.7 * (1 + Math.cos(a)) : 1, 0] });
}
function shelves(W, p, d, s, R) {
  const side = V(-d.z, 0, d.x);
  shelf(W, p, d, s);
  shelf(W, p.clone().addScaledVector(side, 0.16 * s).add(V(0, -0.1 * s, 0)), d, s * 0.7);
  if (R() < 0.7) shelf(W, p.clone().addScaledVector(side, -0.13 * s).add(V(0, 0.09 * s, 0)), d, s * 0.55);
}

// Open surface with authored normals.
function sheet(W, rows) {
  const C = rows[0].length, b = W.count;
  for (const row of rows) for (const q of row) { W.style = q.st; W.v(q.p, q.n, 0, 0, q.c, q.w); }
  const q0 = rows[1][1], flip = rows[1][2].p.clone().sub(q0.p).cross(rows[2][1].p.clone().sub(q0.p)).dot(q0.n) < 0;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < C - 1; j++) {
    const p = b + i * C + j, n = p + C;
    if (flip) W.i.push(p, n, p + 1, p + 1, n, n + 1); else W.i.push(p, p + 1, n, p + 1, n + 1, n);
  }
}

// ---------- fallen log ----------
export const N_LOG = 2;
export function makeLog(idx, lod) {
  const R = rng(6200 + idx * 11), W = new WoodGeo(), col = lin(0x8c725c), inner = lin(0xd8b080), dark = lin(0x4a3a30);
  const len = 4, r = 0.44, segs = lod ? 4 : 12, sides = lod ? 8 : 16, ph = R() * 6;
  const axis = (t) => V((t - 0.5) * len, r * 0.8 + 0.05 * Math.sin(t * 3 + ph), Math.sin(t * 2.6 + ph) * 0.14);
  const rad = (t) => r * lerp(1.1, 0.84, t) * (1 + (idx ? 0.35 : 0.08) * smooth(0.15, 0, t));
  const shape = (a, t) => 1 + 0.05 * Math.sin(a * 7 + ph + t * 1.5) + 0.025 * Math.sin(a * 11 + t * 4) + (idx ? 0.2 * smooth(0.15, 0, t) * Math.sin(a * 5) : 0);
  const jag = (a) => (idx ? 0.1 + 0.16 * Math.max(0, Math.sin(a * 3 + ph)) + 0.1 * Math.max(0, Math.sin(a * 5 + 1)) : 0);
  const P = (t, a, k = 1) => { const c = axis(t), rr = rad(t) * shape(a, t) * k; return V(c.x + (t > 0.99 ? jag(a) - 0.1 * idx : 0), c.y + Math.cos(a) * rr, c.z + Math.sin(a) * rr); };
  const ring = (t, k = 1, inside = false) => Array.from({ length: sides + 1 }, (_, j) => {
    const a = (j / sides) * TAU, y = Math.cos(a), z = Math.sin(a), m = shape(a, t);
    return inside ? { p: P(t, a, k), c: dark, w: [0, t > 0.9 ? 0.9 : 0.3, 0, 0.5], uv: [j / sides, t], st: STYLE.smooth, n: V(0, -y, -z) }
      : { p: P(t, a, k), c: col, w: [0, lerp(0.5, 1, smooth(-0.8, 0.3, y)) * clamp(1 + (m - 1) * 2, 0.85, 1.05), (0.2 + 0.28 * smooth(-0.2, 0.8, y)) * (0.6 + 0.6 * smooth(0, 0.25, t) * smooth(1, 0.8, t)), 0.5], uv: [(j / sides) * 3 + ph, (t * len) / 2], st: STYLE.bark };
  });
  const ts = Array.from({ length: segs + 1 }, (_, i) => i / segs);
  grid(W, ts.map((t) => ring(t)), (i) => axis(ts[i] + 0.5 / segs));
  const pts = (t, k = 1) => ring(t, k).slice(0, sides).map((q) => q.p);
  endCap(W, pts(0), axis(0), V(-1, 0, 0), inner, col);
  if (!idx) endCap(W, pts(1), axis(1), V(1, 0, 0), inner, col);
  else {
    // hollow, broken right end
    const o = ring(1), inn = ring(1, 0.7, true), deep = ring(0.62, 0.62, true);
    const face = (q, c) => ({ ...q, c, w: [0, 1, 0, 0.3], st: STYLE.smooth, n: V(1, 0, 0) });
    grid(W, [o.map((q) => face(q, scl(col, 0.85))), inn.map((q) => face(q, scl(inner, 0.85)))], () => axis(0.5));
    grid(W, [inn, deep], () => axis(0.8).add(V(0, 50, 0))); // a probe point outside turns the wall inward
    endCap(W, pts(0.62, 0.66), axis(0.62), V(1, 0, 0), dark, dark, 0.3);
  }
  W.style = STYLE.bark;
  // broken branch stubs
  const attr = (t) => [0, lerp(0.7, 1, t), 0.25, 0.5];
  for (const [t, a, l, w] of [[0.3, 0.75, 0.5, 0.13], [0.68, -0.9, 0.4, 0.11], [0.52, 0.25, 0.22, 0.1]].slice(0, lod ? 1 : 3)) {
    const c = axis(t), d = V(0.6, Math.cos(a), Math.sin(a)).normalize(), e = c.clone().addScaledVector(d, rad(t) + l);
    tube(W, [c, c.clone().lerp(e, 0.55).add(V(0, 0.03, 0)), e], (q) => w * lerp(1.3, 0.7, q), { seg: lod ? 1 : 4, sides: lod ? 5 : 8, col, attr });
    disc(W, e, d, w * 0.7, lod ? 5 : 8, inner, col);
  }
  // a thick blanket of moss draped over the back, with a scalloped hem
  {
    const ms = lod ? 6 : 22, mw = lod ? 4 : 8, m0 = lin(0x3c7434), m1 = lin(0x80ac3e), rows = [];
    for (let i = 0; i <= ms; i++) {
      const u = i / ms, t = lerp(0.06, 0.9, u), env = Math.sin(Math.PI * u) ** 0.5 * (0.65 + 0.35 * Math.sin(u * 9 + ph));
      const hem = 0.3 + 1.0 * env + 0.12 * Math.abs(Math.sin(u * 22 + ph)) * env, row = [];
      for (let j = 0; j <= mw; j++) {
        const v = (j / mw) * 2 - 1, a = v * hem * (v > 0 ? 1 : 0.8 + 0.3 * Math.sin(u * 13)), th = (1 - v * v) * env;
        const lump = 0.5 + 0.5 * Math.sin(u * 27 + v * 4 + ph) * Math.cos(u * 11 - v * 3);
        row.push({ p: P(t, a, 0.98 + (0.1 + 0.06 * lump) * Math.sqrt(th)), c: mixc(m0, m1, clamp(th * 1.1 + lump * 0.3, 0, 1)), w: [0, lerp(0.8, 1, th), 0, 0.6], n: V(0.12 * Math.cos(u * 27 + v * 4 + ph) * th, Math.cos(a), Math.sin(a)).normalize(), st: STYLE.moss });
      }
      rows.push(row);
    }
    sheet(W, rows);
    W.style = STYLE.bark;
  }
  if (!lod) {
    shelves(W, axis(0.42).add(V(0, 0.02, rad(0.42) * 0.95)), V(0, 0, 1), 1.1, R);
    shelves(W, axis(0.8).add(V(0, 0.05, -rad(0.8) * 0.95)), V(0, 0, -1), 1.0, R);
    for (let i = 0; i < 2; i++) { const c = axis(0.2 + i * 0.5); cushion(W, c.x, 0, c.z + (i % 2 ? 0.42 : -0.42), 0.45, 0.16, 0.28, 0, R); }
    for (let i = 0; i < 2; i++) { const c = axis(0.62 + i * 0.05); shroom(W, SHROOMS[idx ? 0 : 1], V(c.x, 0, c.z + rad(0.6) + 0.12 + (i % 2) * 0.1), V(0, 0, 0.3), 0.26 - i * 0.05, 2, R); }
  }
  return { wood: W.build() };
}

// ---------- stump ----------
export const N_STUMP = 2;
export function makeStump(idx, lod) {
  const R = rng(6400 + idx * 13), W = new WoodGeo(), col = lin(0x8c725a), inner = lin(idx ? 0xc4a47c : 0xdab484);
  const H = 0.8, r = 0.42, sides = lod ? 10 : 25, ph = R() * 6, ms = R() * 6;
  const lobeA = (a) => Math.sin(a * 5 + ph);
  const shape = (a, t) => 1 + 0.035 * Math.sin(a * 9) + 0.22 * (1 - t) ** 2.5 * lobeA(a);
  const rad = (t) => r * (1 + 0.5 * Math.pow(1 - t, 3));
  // the second stump is snapped off, leaving a raised splinter on one side
  const topY = (a) => H + (idx ? -0.06 + 0.12 * Math.cos(a - ph) + 0.03 * Math.sin(a * 4) : 0.05 * Math.cos(a + ph));
  const mossAt = (a, y) => (0.4 + 0.65 * smooth(-0.3, 0.8, Math.cos(a - ms))) * lerp(1.3, 0.7, smooth(0, H, y)) * (idx ? 1.15 : 1);
  const ts = lod ? [0, 0.35, 0.7, 1] : [0, 0.12, 0.25, 0.4, 0.6, 0.8, 1];
  const rows = ts.map((t) => Array.from({ length: sides + 1 }, (_, j) => {
    const a = (j / sides) * TAU, m = shape(a, t), y = lerp(-0.3, topY(a), t);
    return { p: dirA(a).multiplyScalar(rad(t) * m).setY(y), c: col, w: [0, lerp(0.55, 1, smooth(0, 0.5, t)) * clamp(1 + (m - 1) * 1.2, 0.75, 1.05), mossAt(a, y), 0.5], uv: [(j / sides) * 3 + ph, y / 2] };
  }));
  grid(W, rows, (i) => V(0, lerp(-0.3, H, ts[i]), 0));
  endCap(W, rows[ts.length - 1].slice(0, sides).map((q) => q.p), V(0, H - (idx ? 0.06 : 0), 0), idx ? V(-Math.cos(ph) * 0.3, 1, -Math.sin(ph) * 0.3).normalize() : UP, inner, col);
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI / 2 - ph) / 5 + (i / 5) * TAU, l = 0.8 + R() * 0.25, b = (R() - 0.5) * 0.4, P = (q, y, da = 0) => dirA(a + da).multiplyScalar(q).setY(y);
    fin(W, [P(0.3, 0.55), P(0.5, 0.3, b * 0.2), P(0.68, 0.17, b * 0.6), P(l + 0.1, 0.08, b), P(l + 0.25, -0.1, b)], (t) => lerp(0.17, 0.09, t),
      { seg: lod ? 3 : 7, sides: lod ? 4 : 8, col, floor: -0.3, flare: 0.7, attr: (t, p) => [0, lerp(0.65, 1, smooth(-0.1, 0.3, p.y)), mossAt(a, p.y) * 0.6, 0.5], seed: R() });
  }
  const a = ms + 2.6 + R() * 0.8;
  if (!lod) {
    shelves(W, dirA(a).multiplyScalar(r * 1.02).setY(0.45), dirA(a), 1.0, R);
    cushion(W, Math.cos(ms) * 0.62, 0, Math.sin(ms) * 0.62, 0.3, 0.14, 0.26, 0, R, a);
    for (let i = 0; i < 2; i++) { const d = dirA(ms + 0.5 + i * 0.35); shroom(W, SHROOMS[idx ? 1 : 0], d.clone().multiplyScalar(0.78 + (i % 2) * 0.1), d.clone().multiplyScalar(0.4), 0.24 - i * 0.05, 2, R); }
  }
  return { wood: W.build() };
}
