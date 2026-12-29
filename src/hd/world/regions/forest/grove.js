import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../../core.js';
import { QUALITY } from '../../../shared.js';
import { Solid, Leaves, tube, V, TAU, dirA, lin, TILE } from './geo.js';

// Old-growth giants, the roof of leaves they carry, root arches and hanging growth.

const Q = clamp(QUALITY.k, 0.4, 1.4);
const BARK = [0x9a7a62, 0x8e7462, 0xa08066, 0x92705a];

/** Spatial buckets of merged geometry, each with a near and a far version. */
export function makeChunks(size = 36) {
  const map = new Map();
  const get = (x, z) => {
    const k = Math.floor(x / size) + ',' + Math.floor(z / size);
    let c = map.get(k);
    if (!c) map.set(k, (c = { S: new Solid(), L: new Leaves(), s: new Solid(), l: new Leaves(), P: new Solid(), F: new Leaves() }));
    return c;
  };
  return { get, all: () => [...map.values()] };
}

/** One clump of foliage around c with radii rx, ry. */
export function clump(L, R, c, rx, ry, o = {}) {
  const { size = 2.4, density = 1, sw = 0.18, bias = 0, ao = 1, far = false, under = -1, up = 0.1, out = null } = o;
  const cs = size * (far ? 1.7 : 1) / Math.sqrt(Math.max(0.6, Math.min(1.2, Q)));
  const n = Math.max(far ? 5 : 8, Math.round(((rx * rx * 2 + rx * ry * 2) / (cs * cs)) * 4.2 * density));
  const j = R() * 6, lb = (R() - 0.5) * 0.08;
  for (let i = 0; i < n; i++) {
    let dy = 1 - (2 * (i + 0.5)) / n; const rr = Math.sqrt(Math.max(0, 1 - dy * dy)), a = i * 2.39996 + j;
    if (dy < under) continue;
    const dx = Math.cos(a) * rr, dz = Math.sin(a) * rr, k = 0.7 + R() * 0.3;
    let nx = dx, ny = dy + up, nz = dz;
    if (out) { nx = lerp(nx, out.x, 0.4); ny = lerp(ny, out.y, 0.4); nz = lerp(nz, out.z, 0.4); }
    const tile = far ? TILE.leafFar : i % 3 === 0 ? TILE.leafDense : i % 3 === 1 ? TILE.leaf : TILE.leaf2;
    L.card(c.x + dx * rx * k, c.y + dy * ry * k, c.z + dz * rx * k, nx, ny, nz, cs * (0.8 + R() * 0.4), R() * TAU, tile, R(), sw + 0.04, ao * lerp(0.7, 1, dy * 0.5 + 0.5), bias + lb + dy * 0.1);
  }
  const nf = far ? 2 : 3;
  for (let i = 0; i < nf; i++) {
    const a = j + (i / nf) * TAU;
    L.card(c.x + Math.cos(a) * rx * 0.3, c.y + (i - 1) * ry * 0.25, c.z + Math.sin(a) * rx * 0.3, Math.cos(a) * 0.6, 0.1 + up, Math.sin(a) * 0.6, Math.min(ry * 1.9, rx * 1.6), (R() - 0.5) * 0.5, far ? TILE.leafFar : TILE.leafDense, R(), sw, ao * 0.6, bias - 0.14, 1.3);
  }
  if (!far) for (let i = 0; i < Math.round(n * 0.2); i++) {
    const d = V(R() - 0.5, R() - 0.6, R() - 0.5).normalize();
    L.card(c.x + d.x * rx * 1.08, c.y + d.y * ry * 1.08, c.z + d.z * rx * 1.08, d.x, d.y + up, d.z, cs * 0.85, R() * TAU, TILE.sprig, R(), sw + 0.08, 1, bias + 0.06);
  }
}

/** Curtain of hanging leaves. */
export function curtain(L, R, x, y, z, w, h, ang, bias = 0) {
  for (let k = 0; k < 2; k++) {
    const a = ang + k * 1.4, sx = Math.cos(a) * w * 0.5, sz = Math.sin(a) * w * 0.5, nx = -Math.sin(a) * 0.6, nz = Math.cos(a) * 0.6, rows = [];
    for (let i = 0; i <= 3; i++) { const t = i / 3; rows.push([x, y - h * t, z, sx, 0, sz, nx, 0.7, nz, 1 - t, 0.08 + t * t * 0.4, 0.6 + t * 0.4, bias + t * 0.12]); }
    L.strip(rows, TILE.vine, R());
  }
}

// ---------- giant tree templates ----------
function giant(seed, far) {
  const R = rng(seed), S = new Solid(), L = new Leaves();
  const col = lin(BARK[seed % BARK.length]), H = 17 + R() * 5, r0 = 1.15 + R() * 0.35, fork = 9 + R() * 2.5;
  const la = R() * TAU, lean = 0.5 + R() * 0.9, tw = (R() < 0.5 ? -1 : 1) * (0.8 + R() * 0.8), fl = R() * 6;
  const sway = (y) => 0.12 * smooth(8, 22, y);
  const axis = (y) => { const t = clamp(y / H, 0, 1); return dirA(la).multiplyScalar(lean * t * 1.6).addScaledVector(dirA(la + 1.57), Math.sin(t * 5 + fl) * 0.35).setY(y); };
  const core = (y) => r0 * (1 + 0.75 * Math.exp(-Math.max(y, -0.5) / 1.6)) * lerp(1, 0.45, smooth(fork - 2, H, y));
  S.set(col, 1, 0.3);
  const attr = (t, x, y, z, ny, m, st) => {
    st.k = lerp(0.72, 1, smooth(-0.3, 1.5, y)) * lerp(1, 0.62, smooth(fork + 1, fork + 6, y)) * clamp(1 + (m - 1) * 0.9, 0.75, 1.1);
    st.moss = 0.42 + 0.35 * smooth(5, 0, y) + 0.15 * Math.sin(x * 0.9 + z * 0.7 + y * 0.4);
    st.sway = sway(y);
  };
  const ribs = 6 + (seed % 2);
  tube(S, [axis(-2.5), axis(0.5), axis(3), axis(6.5), axis(fork), axis(fork + 4), axis(H - 2)], (t) => core(-2.5 + t * (H + 0.5)), {
    seg: far ? 7 : 22, sides: far ? 8 : 28, twist: tw, uvs: 0.55, seed: R(), attr,
    shape: far ? null : (t, a) => { const y = -2.5 + t * (H + 0.5), low = Math.exp(-Math.max(y, 0) / 2.2); return 1 + (0.09 + 0.32 * low) * Math.sin(a * ribs + fl) + 0.03 * Math.sin(a * 13 + t * 12); },
  });
  // buttress roots
  const nr = 6;
  for (let i = 0; i < nr; i++) {
    const a = (i / nr) * TAU + R() * 0.5, len = 2.6 + R() * 1.8, b = (R() - 0.5) * 0.7, th = 0.5 + R() * 0.2;
    if (far && i % 2) continue;
    const P = (d, da, y) => dirA(a + da).multiplyScalar(d).setY(y);
    tube(S, [P(r0 * 0.4, 0, 3.6), P(r0 * 1.05, b * 0.2, 1.3), P(r0 + 0.9, b * 0.5, 0.35), P(r0 + len * 0.7, b, 0.05), P(r0 + len, b * 1.3, -1.3)], (t) => th * lerp(1.15, 0.25, t), { seg: far ? 4 : 10, sides: far ? 4 : 8, attr, seed: R(), uvs: 0.7 });
    if (!far && i % 2 === 0) tube(S, [P(r0 + 1.0, b * 0.5, 0.3), P(r0 + len * 0.65, b + 0.45, 0.0), P(r0 + len * 0.95, b + 0.7, -1.0)], (t) => th * lerp(0.5, 0.15, t), { seg: 5, sides: 5, attr, seed: R() });
  }
  // limbs and crown
  L.pal = 1 + (seed % 3);
  const LR = rng(seed * 7 + (far ? 1 : 0));
  const nl = 5, a0 = R() * TAU;
  for (let i = 0; i < nl; i++) {
    const a = a0 + (i / nl) * TAU + (R() - 0.5) * 0.6, sp = 5.5 + R() * 2.5, y0 = fork - 1.5 + R() * 3, y1 = y0 + 3 + R() * 2.5, s = 2.8 + R() * 0.8;
    const st = axis(y0), d = dirA(a);
    const mid = st.clone().addScaledVector(d, sp * 0.5).setY(y0 + (y1 - y0) * 0.45 - 0.3), end = st.clone().addScaledVector(d, sp).setY(y1);
    tube(S, [st.clone().setY(y0 - 1), st.clone().addScaledVector(d, r0 * 1.3).setY(y0 + 0.5), mid, end], (t) => r0 * lerp(0.55, 0.12, t), { seg: far ? 3 : 9, sides: far ? 4 : 9, attr, seed: R(), uvs: 0.7 });
    clump(L, LR, end.clone().setY(y1 + 0.9), s, s * 0.62, { far, out: d.clone().setY(0.3), sw: 0.2 });
    const e2 = mid.clone().addScaledVector(dirA(a + (i % 2 ? 0.9 : -0.9)), 3.2).setY(y1 - 1.2);
    if (!far) tube(S, [mid, mid.clone().lerp(e2, 0.5).add(V(0, -0.3, 0)), e2], (t) => lerp(0.3, 0.08, t), { seg: 4, sides: 5, attr });
    clump(L, LR, e2.clone().setY(e2.y + 0.5), s * 0.75, s * 0.5, { far, out: d, sw: 0.2, bias: -0.04 });
    if (!far && i % 2 === 0) curtain(L, LR, mid.x, mid.y, mid.z, 2.2, 2.5 + LR() * 1.5, a);
  }
  for (let i = 0; i < 3; i++) { const c = axis(H - 2.5).addScaledVector(dirA(a0 + i * 2.1), 2.6); clump(L, LR, c, 3.6, 2.3, { far, sw: 0.22, bias: 0.05 }); }
  clump(L, LR, axis(H - 0.5), 3.6, 2.2, { far, sw: 0.22, bias: 0.08 });
  if (!far) {
    // shelf fungi and a climbing vine
    const fa = R() * TAU;
    for (let i = 0; i < 5; i++) {
      const y = 1.4 + i * 0.45 + R() * 0.2, a = fa + (i % 2) * 0.5, p = axis(y).addScaledVector(dirA(a), core(y) * 1.02);
      shelf(S, p.x, y, p.z, 0.42 - i * 0.04, seed % 2 ? 0xf0a04a : 0xe8c890);
    }
    const va = R() * TAU, pts = [];
    for (let k = 0; k <= 10; k++) { const y = k * 0.9, a = va + k * 0.45; pts.push(axis(y).addScaledVector(dirA(a), core(y) * 1.06)); }
    S.set(0x5a6a3a, 0.5, 0.4);
    tube(S, pts, (t) => lerp(0.13, 0.06, t), { seg: 20, sides: 5 });
    L.pal = 4;
    for (let k = 1; k < 20; k++) { const y = k * 0.45 + R() * 0.2, a = va + (y / 0.9) * 0.45 + (R() - 0.5) * 0.3, p = axis(y).addScaledVector(dirA(a), core(y) * 1.15); L.card(p.x, y, p.z, Math.cos(a), 0.4, Math.sin(a), 0.8 + R() * 0.5, R() * 6, TILE.leaf2, R(), 0.03, 0.9, 0.02); }
  }
  return { S, L, r: r0 };
}

export function shelf(S, x, y, z, r, col) {
  S.set(col, 0, 0, 0);
  S.lathe(x, y, z, [[0, -r * 0.12, 0.8, 0xf4e2c0], [r, -r * 0.04, 0.9, 0xf4e2c0], [r * 1.02, r * 0.06, 1.1, 0xfff0d0], [r * 0.7, r * 0.2, 1, col], [0, r * 0.28, 0.85, col]], 9, { wob: 0.08, ph: x });
}

let TEMPL;
export function templates() {
  return (TEMPL ||= [3, 4, 5, 6].map((s) => ({ near: giant(s, false), far: giant(s, true) })));
}

/** A limb reaching from a trunk out over the trail, carrying leaves. */
export function bough(C, R, from, to, r, pal) {
  const d = to.clone().sub(from), side = V(-d.z, 0, d.x).normalize();
  const m1 = from.clone().lerp(to, 0.3).add(V(0, 1.6, 0)), m2 = from.clone().lerp(to, 0.68).addScaledVector(side, (R() - 0.5) * 2).add(V(0, 0.5, 0));
  const pts = [from, m1, m2, to], attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.95, 0.7, t); st.moss = 0.6; st.sway = t * 0.1; };
  C.S.set(BARK[1], 1, 0.5); C.s.set(BARK[1], 1, 0.5);
  const cv = tube(C.S, pts, (t) => r * lerp(1, 0.2, t), { seg: 12, sides: 9, attr, seed: R(), uvs: 0.7 });
  tube(C.s, pts, (t) => r * lerp(1, 0.25, t), { seg: 4, sides: 5, attr });
  C.L.pal = C.l.pal = pal;
  for (const [t, s] of [[0.55, 2.6], [0.8, 3.0], [1, 3.3]]) {
    const p = cv.getPointAt(t).add(V(0, 1.5, 0));
    clump(C.L, R, p, s, s * 0.55, { sw: 0.18 }); clump(C.l, R, p, s, s * 0.55, { sw: 0.18, far: true });
  }
  for (let i = 0; i < 2; i++) { const p = cv.getPointAt(0.45 + i * 0.3 + R() * 0.1); curtain(C.L, R, p.x, p.y + 0.2, p.z, 2.4, Math.min(3, Math.max(1, p.y - 6) * (0.5 + R() * 0.4)), R() * 3); }
  return cv;
}

/** Intertwined roots arching over the trail. f = frame from trail.at(). */
export function arch(C, R, f, F, half, H, glows) {
  const y0 = F.height(f.x, f.z), nx = -f.dz, nz = f.dx;
  const W = (u, y, w) => V(f.x + nx * u + f.dx * w, y0 + y, f.z + nz * u + f.dz * w);
  const gy = (u, w) => { const p = W(u, 0, w); return F.height(p.x, p.z) - y0; };
  const skew = (R() - 0.5) * 0.25, col = BARK[(R() * 4) | 0];
  const prof = (t, hh = H, hw = half, w = 0) => {
    const a = Math.PI * t, c = Math.cos(a), s = Math.sin(a);
    const u = -Math.sign(c) * Math.pow(Math.abs(c), 0.8) * hw;
    return W(u, Math.pow(s, 0.75) * hh * (1 + skew * c) + gy(u, w) * (1 - s), w);
  };
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.75, 1, smooth(0, 1.5, y - y0)) * clamp(1 + (m - 1), 0.8, 1.1); st.moss = 0.62; };
  const strands = [[0, 0, 0.78, 0], [0.7, 1.5, 0.45, 1], [-0.5, -1.4, 0.4, -1], [0.3, 0.4, 0.34, 2]];
  const curves = [];
  for (const [dh, w, r, k] of strands) {
    const ph = R() * 6, pts = [], n = 12;
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = Math.sin(Math.PI * t);
      const ww = w * (1 - s * 0.6) + Math.sin(t * 9 + ph) * 0.45 * (k ? 1 : 0.4);
      const p = prof(t, H + dh * (k === 2 ? Math.sin(t * 12) * 1.6 : 1), half + (k ? 0.5 + Math.abs(w) * 0.5 : 0), ww);
      if (i === 0 || i === n) { p.y -= 1.6; p.x += nx * (i ? 0.8 : -0.8); p.z += nz * (i ? 0.8 : -0.8); }
      pts.push(p);
    }
    const rad = (t) => r * (0.75 + 0.75 * Math.pow(Math.abs(t * 2 - 1), 2.2));
    C.S.set(col, 1, 0.6); C.s.set(col, 1, 0.6);
    curves.push(tube(C.S, pts, rad, { seg: 40, sides: k ? 8 : 14, attr, seed: R(), uvs: 0.8, twist: 3, shape: k ? null : (t, a) => 1 + 0.1 * Math.sin(a * 4 + t * 10) }));
    if (Math.abs(k) < 2) tube(C.s, pts, rad, { seg: 12, sides: 5, attr });
  }
  // roots spreading from the feet
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const w = (i - 1.5) * 1.6, u = s * (half + 1.5 + R() * 2);
    tube(C.S, [W(s * half, gy(s * half, 0) + 1.6, w * 0.2), W(s * (half + 0.6), gy(s * half, w * 0.6) + 0.3, w * 0.6), W(u, gy(u, w * 1.4) - 0.6, w * 1.4)], (t) => lerp(0.42, 0.1, t), { seg: 6, sides: 6, attr, seed: R() });
  }
  // foliage, blossoms and dangling growth
  const cv = curves[0];
  C.L.pal = C.l.pal = 3;
  for (let i = 0; i < 9; i++) {
    const t = 0.14 + (i / 8) * 0.72 + (R() - 0.5) * 0.04, p = cv.getPointAt(t).add(V(0, 0.75, 0)), s = 1.0 + R() * 0.7;
    if (i % 4 === 2) continue;
    clump(C.L, R, p, s * 1.2, s * 0.75, { size: 1.3, sw: 0.06, bias: 0.05 });
    clump(C.l, R, p, s * 1.2, s * 0.75, { size: 1.5, sw: 0.06, far: true, bias: 0.05 });
    C.L.pal = 0; C.L.c = lin(i % 2 ? 0xfff2f6 : 0xffb0d0);
    for (let k = 0; k < 5; k++) { const a = R() * TAU; C.L.card(p.x + Math.cos(a) * s * 1.1, p.y + (R() - 0.3) * s * 0.7, p.z + Math.sin(a) * s * 1.1, Math.cos(a), 0.5, Math.sin(a), 0.55, R() * 6, TILE.bloom2, R(), 0.06, 1, 0.25); }
    C.L.c = [1, 1, 1]; C.L.pal = 3;
  }
  const ang = Math.atan2(nz, nx);
  for (let i = 0; i < 7; i++) {
    const t = 0.22 + (i / 6) * 0.56, p = cv.getPointAt(t), room = p.y - y0 - 4.6;
    if (room > 0.8) curtain(C.L, R, p.x, p.y, p.z, 1.6, Math.min(room, 1.2 + R() * 1.4), ang + (R() - 0.5), 0.05);
  }
  // glowing seed pods
  for (const t of [0.3, 0.42, 0.58, 0.7]) {
    const p = cv.getPointAt(t + (R() - 0.5) * 0.03), len = Math.min(1.8, p.y - y0 - 4.4) * (0.6 + R() * 0.4);
    if (len < 0.5) continue;
    pod(C.S, p, len, glows);
  }
  return [W(-half, 0, 0), W(half, 0, 0)];
}

/** Hanging luminous pod on a tendril. */
export function pod(S, p, len, glows, col = 0x7af0d0) {
  S.set(0x4a6a3a, 0, 0, 0);
  tube(S, [p.clone(), V(p.x + 0.08, p.y - len * 0.5, p.z), V(p.x, p.y - len, p.z)], 0.025, { seg: 4, sides: 3, attr: (t, x, y, z, ny, m, st) => { st.sway = t * 0.05; } });
  S.set(col, 0, 0, 1.3, 0.05);
  S.lathe(p.x, p.y - len - 0.42, p.z, [[0, 0, 1], [0.1, 0.08, 1], [0.15, 0.22, 1], [0.1, 0.36, 0.9], [0.03, 0.45, 0.8]], 8);
  glows.push({ x: p.x, y: p.y - len - 0.22, z: p.z, r: 0.9, c: lin(col), k: 0.5 });
}

export function finishChunks(chunks, M, root) {
  const list = [], nearD = 62 * clamp(0.5 + 0.5 * Q, 0.7, 1.2);
  const mk = (B, mat, o = {}) => {
    if (!B.n) return null;
    const m = new THREE.Mesh(B.build(o.pad || 0), mat);
    m.matrixAutoUpdate = false; m.castShadow = !!o.cast; m.receiveShadow = mat === M.solid; m.name = 'forest-' + o.name;
    if (o.noReflect) m.userData.noReflect = true;
    root.add(m); return m;
  };
  for (const c of chunks.all()) {
    const near = [mk(c.S, M.solid, { cast: true, name: 'wood' }), mk(c.L, M.leaf, { pad: 4, name: 'leaves' })].filter(Boolean);
    const far = [mk(c.s, M.solid, { cast: !QUALITY.low, name: 'wood-far' }), mk(c.l, M.leaf, { pad: 5, name: 'leaves-far' })].filter(Boolean);
    const small = [mk(c.P, M.solid, { cast: Q >= 1, name: 'floor', noReflect: true }), mk(c.F, M.leaf, { pad: 1, name: 'plants', noReflect: true })].filter(Boolean);
    const any = near[0] || far[0] || small[0]; if (!any) continue;
    const sph = new THREE.Sphere(); let first = true;
    for (const m of [...near, ...far, ...small]) { if (first) { sph.copy(m.geometry.boundingSphere); first = false; } else sph.union(m.geometry.boundingSphere); }
    list.push({ near, far, small, sph, isNear: false });
  }
  return (cam) => {
    for (const c of list) {
      const d = Math.max(0, c.sph.center.distanceTo(cam) - c.sph.radius * 0.6);
      c.isNear = d < nearD * (c.isNear ? 1.08 : 1);
      for (const m of c.near) m.visible = c.isNear;
      for (const m of c.far) m.visible = !c.isNear && d < 260;
      for (const m of c.small) m.visible = d < 55 * clamp(0.5 + 0.5 * Q, 0.7, 1.2);
    }
  };
}
