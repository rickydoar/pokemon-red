import * as THREE from 'three';
import { rng, lerp, smooth } from '../../core.js';
import { tube, V, UP, lin } from './geo.js';
import { LeafGeo2, WoodGeo, STYLE, TAU, dirA, mixc, scl, grid, lathe } from './geo2.js';

const mat4 = (p, dir, s = 1, spin = 0) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)), V(s, s, s));

// ---------- mushrooms ----------
const SHROOMS = [
  { cap: 0xd8402e, rim: 0xf07a48, stem: 0xf2e6cc, gill: 0xe6d2b0, spots: 1, glow: 0, shape: 0 },
  { cap: 0xb8743c, rim: 0xe0a860, stem: 0xeedcbc, gill: 0xd8b890, spots: 0, glow: 0, shape: 1 },
  { cap: 0x3ab8d8, rim: 0x8af0e0, stem: 0xc8e8f0, gill: 0x9affe8, spots: 1, glow: 1, shape: 2 },
  { cap: 0x8a6ae0, rim: 0xd0a0ff, stem: 0xe0d4f4, gill: 0xe8c0ff, spots: 1, glow: 1, shape: 2 },
];

// One mushroom of height 1 in local units.
function shroom(W, S, M, lod, R) {
  const cap = lin(S.cap), rim = lin(S.rim), stem = lin(S.stem), gill = lin(S.gill), g = S.glow;
  const sides = lod ? 7 : 14, ph = R() * 6;
  const [cr, ch, cy] = [[0.46, 0.36, 0.62], [0.44, 0.4, 0.6], [0.4, 0.42, 0.6]][S.shape];
  const sr = S.shape === 1 ? 0.15 : S.shape === 2 ? 0.075 : 0.11;
  const st = (r, y, ao, k = 0) => [r, y, mixc(stem, rim, k), ao, g * 0.35, STYLE.smooth];
  lathe(W, lod ? [st(sr * 1.3, -0.1, 0.6), st(sr, cy + 0.05, 0.8, 0.3)] : [st(sr * 1.5, -0.1, 0.55), st(sr * 1.35, 0.08, 0.75), st(sr * 1.05, 0.25, 0.95), st(sr * 0.95, cy * 0.75, 0.95, 0.15), st(sr * 0.9, cy + 0.06, 0.6, 0.3)], lod ? 5 : 8, M);
  const dome = (t) => {
    // t 0 rim .. 1 apex
    const a = t * Math.PI * 0.5;
    if (S.shape === 2) return [cr * Math.pow(Math.cos(a), 1.25) * (1 + 0.12 * (1 - t)), cy + ch * Math.pow(t, 0.8)];
    return [cr * Math.cos(a), cy + ch * Math.pow(Math.sin(a), 0.9)];
  };
  const cs = S.spots ? STYLE.spots : STYLE.smooth;
  const prof = [[sr * 0.8, cy + 0.04, scl(gill, 0.8), 0.6, g * 1.2, STYLE.gills], [cr * 0.96, cy - 0.03, gill, 0.85, g * 1.4, STYLE.gills]];
  if (!lod) prof.push([cr * 1.02, cy + 0.01, rim, 1, g * 1.1, STYLE.smooth]);
  const n = lod ? 3 : 6;
  for (let i = 0; i <= n; i++) {
    const t = (lod ? 0 : 0.08) + (i / n) * (lod ? 1 : 0.92), [r, y] = dome(t);
    prof.push([Math.max(r, 0.001), y, mixc(rim, cap, smooth(0, 0.55, t)), 1, g * lerp(1.0, 0.55, t), cs]);
  }
  lathe(W, prof, sides, M, { wob: lod ? null : (a, i) => [1 + 0.05 * Math.sin(a * 3 + ph), 0.015 * Math.sin(a * 2 + ph) * (i < 5 ? 1 : 0.4)], uvs: 1.2 });
  if (!lod && S.shape === 0) lathe(W, [[sr, cy - 0.2, stem, 0.8], [sr * 1.7, cy - 0.24, stem, 0.9], [sr * 1.05, cy - 0.14, stem, 1]], 8, M);
}

function mound(W, x, z, r, h, lod, R) {
  const c0 = lin(0x3f7a34), c1 = lin(0x7aa83c), ph = R() * 6;
  lathe(W, [[r, -0.04, c0, 0.7], [r * 0.75, h * 0.6, mixc(c0, c1, 0.5), 0.9], [r * 0.35, h, c1, 1], [0.001, h * 1.05, c1, 1]], lod ? 6 : 10, mat4(V(x, 0, z), UP), { style: STYLE.moss, wob: (a) => [1 + 0.15 * Math.sin(a * 3 + ph), 0] });
}

export const N_MUSHROOM = 3, GLOW_MUSHROOM = 2;
export function makeMushroom(idx, lod) {
  const S = SHROOMS[idx], R = rng(6000 + idx * 7), W = new WoodGeo();
  mound(W, 0, 0, 0.36, 0.07, lod, R);
  const set = S.glow ? [[0, 0, 0.52], [0.2, 0.08, 0.36], [-0.16, 0.14, 0.3], [0.02, -0.2, 0.26], [-0.2, -0.1, 0.2]] : [[0, 0, 0.5], [0.24, 0.1, 0.32], [-0.18, 0.16, 0.24], [0.05, -0.24, 0.17]];
  set.forEach(([x, z, h], i) => {
    if (lod && i > 2) return;
    const lean = V(x * 1.3 + (R() - 0.5) * 0.15, 1, z * 1.3 + (R() - 0.5) * 0.15);
    shroom(W, S, mat4(V(x, 0.02, z), lean, h, R() * 6), lod, R);
  });
  const res = { wood: W.build() };
  if (S.glow) {
    const G = new LeafGeo2(); G.col = lin(S.rim); G.tr = 0.32;
    G.card(V(0, 0.32, 0), UP, 1.5, 0, 12, { sw: 0 });
    res.glow = G.build();
  }
  return res;
}

// ---------- cut ends and shelf fungus ----------
function cap(W, c, n, u, r, sides, col, shape = () => 1, ao = 1) {
  const v = n.clone().cross(u).normalize(), prev = W.style; W.style = STYLE.cut;
  const w = [0, ao, 0, 0.2], ci = W.v(c.clone().addScaledVector(n, -r * 0.04), n, 0, 0, col, w);
  for (let j = 0; j < sides; j++) {
    const a = (j / sides) * TAU, k = shape(a), x = Math.cos(a), y = Math.sin(a);
    W.v(c.clone().addScaledVector(u, x * r * k).addScaledVector(v, y * r * k), n, x, y, col, w);
  }
  for (let j = 0; j < sides; j++) W.i.push(ci, ci + 1 + j, ci + 1 + ((j + 1) % sides));
  W.style = prev;
}
function shelf(W, p, d, s, lod) {
  const top = lin(0xd89a50), under = lin(0xf0dcb0);
  const M = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-d.z, d.x)), V(s, s, s * 1.2));
  lathe(W, [[0.001, -0.02, under, 0.7], [0.16, -0.01, under, 0.9], [0.17, 0.01, lin(0xf2c878), 1], [0.1, 0.05, top, 1], [0.001, 0.06, scl(top, 0.7), 0.9]], lod ? 5 : 10, M);
}

// ---------- fallen log ----------
export const N_LOG = 2;
export function makeLog(idx, lod) {
  const R = rng(6200 + idx * 11), W = new WoodGeo(), col = lin(0x8a705a), inner = lin(0xd0a878), dark = lin(0x4a3a30);
  const len = 4, r = 0.45, segs = lod ? 4 : 12, sides = lod ? 7 : 16, ph = R() * 6;
  const axis = (t) => V((t - 0.5) * len, r * 0.82 + 0.04 * Math.sin(t * 3 + ph), Math.sin(t * 2.5 + ph) * 0.12);
  const rad = (t) => r * lerp(1.08, 0.86, t) * (1 + 0.25 * smooth(0.12, 0, t) * idx);
  const shape = (a, t) => 1 + 0.06 * Math.sin(a * 5 + ph + t * 2) + 0.03 * Math.sin(a * 9);
  const jag = (a) => (idx ? 0.12 * Math.sin(a * 3 + ph) + 0.08 * Math.sin(a * 7) : 0);
  const ring = (t, k, inner2) => {
    const c = axis(t), row = [];
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU, rr = rad(t) * shape(a, t) * k, y = Math.cos(a), z = Math.sin(a);
      const p = V(c.x + (t > 0.99 ? jag(a) : 0), c.y + y * rr, c.z + z * rr);
      row.push(inner2 ? { p, c: dark, w: [0, t > 0.9 ? 0.9 : 0.3, 0, 0.5], uv: [j / sides, t], st: STYLE.smooth, n: V(0, -y, -z) }
        : { p, c: col, w: [0, lerp(0.55, 1, smooth(-0.8, 0.3, y)), 0.5, 0.5], uv: [(j / sides) * 2 + ph, (t * len) / 2.5], st: STYLE.bark });
    }
    return row;
  };
  const ts = Array.from({ length: segs + 1 }, (_, i) => i / segs);
  grid(W, ts.map((t) => ring(t, 1)), (i) => axis(ts[i] + 0.5 / segs));
  W.style = STYLE.bark;
  const u = V(0, 1, 0);
  // left end: clean cut
  cap(W, axis(0), V(-1, 0, 0), u, rad(0) * 1.01, sides, inner, (a) => shape(-a, 0));
  if (!idx) cap(W, axis(1), V(1, 0, 0), u, rad(1) * 1.01, sides, inner, (a) => shape(a, 1));
  else {
    // hollow, broken right end
    const o = ring(1, 1), inn = ring(1, 0.68, true), deep = ring(0.6, 0.62, true);
    grid(W, [o.map((q) => ({ ...q, c: inner, w: [0, 1, 0, 0.3], st: STYLE.smooth, n: V(1, 0, 0) })), inn.map((q) => ({ ...q, c: inner, w: [0, 1, 0, 0.3], n: V(1, 0, 0) }))], () => axis(0.5));
    grid(W, [inn, deep], () => axis(0.8).add(V(0, -50, 0))); // probe point outside flips the wall inward
    cap(W, axis(0.6), V(1, 0, 0), u, rad(0.6) * 0.7, sides, dark, () => 1, 0.3);
    W.style = STYLE.bark;
  }
  // branch stubs
  const attr = (t, p) => [0, lerp(0.7, 1, t), 0.3, 0.5];
  for (const [t, a, l] of [[0.35, 0.8, 0.45], [0.7, -1.0, 0.35], [0.55, 0.3, 0.25]].slice(0, lod ? 1 : 3)) {
    const c = axis(t), d = V(0.7, Math.cos(a), Math.sin(a)).normalize(), e = c.clone().addScaledVector(d, rad(t) + l);
    tube(W, [c, c.clone().lerp(e, 0.6), e], (q) => lerp(0.13, 0.08, q), { seg: lod ? 1 : 3, sides: lod ? 4 : 7, col, attr });
    cap(W, e, d, V(0, 0, 1).cross(d).normalize(), 0.08, lod ? 4 : 7, inner);
  }
  if (!lod) {
    for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.17 + R() * 0.05, s = i % 2 ? 1 : -1, d = V(0, 0, s); shelf(W, axis(t).add(V(0, (R() - 0.4) * 0.2, s * rad(t) * 0.9)), d, 0.9 + R() * 0.5, lod); }
    for (let i = 0; i < 3; i++) { const c = axis(0.15 + i * 0.33); mound(W, c.x, c.z + (i % 2 ? 0.4 : -0.4), 0.35, 0.14, 0, R); }
  }
  return { wood: W.build() };
}
// ---------- stump ----------
export const N_STUMP = 2;
export function makeStump(idx, lod) {
  const R = rng(6400 + idx * 13), W = new WoodGeo(), col = lin(0x8c725a), inner = lin(0xd4ac7c);
  const H = 0.8, r = 0.42, sides = lod ? 8 : 18, ph = R() * 6;
  const shape = (a, t) => 1 + (0.05 + 0.3 * (1 - t) ** 2) * Math.sin(a * 5 + ph);
  const rad = (t) => r * (1 + 0.55 * Math.pow(1 - t, 3));
  const topY = (a) => H + (idx ? 0.12 * Math.sin(a + ph) + 0.04 * Math.sin(a * 5) : 0.04 * Math.cos(a + ph));
  const ts = lod ? [0, 0.4, 1] : [0, 0.15, 0.3, 0.5, 0.75, 1];
  const rows = ts.map((t) => Array.from({ length: sides + 1 }, (_, j) => {
    const a = (j / sides) * TAU, rr = rad(t) * shape(a, t), y = lerp(-0.3, topY(a), t);
    return { p: dirA(a).multiplyScalar(rr).setY(y), c: col, w: [0, lerp(0.6, 1, smooth(0, 0.5, t)), lerp(0.6, 0.25, t), 0.5], uv: [(j / sides) * 2 + ph, y / 2.5] };
  }));
  grid(W, rows, (i) => V(0, lerp(-0.3, H, ts[i]), 0));
  // top
  W.style = STYLE.cut;
  const ci = W.v(V(0, H - (idx ? 0.08 : 0.01), 0), UP, 0, 0, idx ? scl(inner, 0.8) : inner, [0, 1, 0, 0.2]);
  for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU; W.v(rows[ts.length - 1][j].p, UP, Math.cos(a), Math.sin(a), idx ? scl(inner, 0.85) : inner, [0, 1, idx ? 0.3 : 0, 0.2]); }
  for (let j = 0; j < sides; j++) W.i.push(ci, ci + 1 + ((j + 1) % sides), ci + 1 + j);
  W.style = STYLE.bark;
  if (!lod) for (let i = 0; i < 5; i++) {
    const a = (Math.PI / 2 - ph) / 5 + (i / 5) * TAU, l = 0.9 + R() * 0.35, P = (q, y, da = 0) => dirA(a + da).multiplyScalar(q).setY(y);
    tube(W, [P(0.3, 0.35), P(0.6, 0.1, 0.05), P(l * 0.9, 0.0, 0.15), P(l + 0.2, -0.15, 0.1)], (t) => lerp(0.18, 0.05, t), { seg: 6, sides: 7, col, attr: (t, p) => [0, lerp(0.7, 1, smooth(-0.1, 0.3, p.y)), 0.25, 0.5], seed: R() });
  }
  if (!lod) {
    const a = R() * 6;
    for (let i = 0; i < 3; i++) { const d = dirA(a + i * 0.5); shelf(W, d.clone().multiplyScalar(r * 0.98).setY(0.3 + i * 0.13), d, 0.9 - i * 0.15, 0); }
    if (idx) for (let i = 0; i < 3; i++) { const d = dirA(a + 3 + i * 0.4); shroom(W, SHROOMS[1], mat4(d.clone().multiplyScalar(0.72).setY(0), d.clone().multiplyScalar(0.3).setY(1), 0.22 - i * 0.04), 1, R); }
  }
  return { wood: W.build() };
}
