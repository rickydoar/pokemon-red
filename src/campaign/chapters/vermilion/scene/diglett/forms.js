import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../../../core.js';
import { rgb, mix, mul, curve } from '../../../../../hd/town/kit.js';
import { leaf } from '../../../../../hd/town/parts.js';
import { n3, f3 } from '../../../../../hd/cave/geo.js';
import { boulder, cluster, crystal } from '../../../../../hd/cave/forms.js';
import { Burrow, many, segs } from './kit.js';
import { GLOW } from './mat.js';

// Natural forms of the burrow: mounds, holes, stones, roots, mushrooms and fossils.

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const SOIL = [0x8a6448, 0x966e50, 0x7e5c44, 0x9c7656];
export const STONES = [0xb8a48c, 0xa08a78, 0xc4ae90, 0x94806e, 0xb09a90];
const BARK = 0x86684e, BARK_D = 0x6a5040, BARK_L = 0xa88a68;
const BONE = 0xead8b4, BONE_D = 0xc8b08a;

/** Surface of revolution. prof: [[r, y, shade]], outside to inside. */
export function revolve(M, x, y, z, prof, sides, col, o = {}) {
  const v0 = M.n, i0 = M.ni, c = rgb(col), sd = x * 0.37 + z * 0.71, wob = o.wob ?? 0.12, sx = o.sx ?? 1, sz = o.sz ?? 1;
  const rot = o.rot ?? 0, cr = Math.cos(rot), sr = Math.sin(rot);
  for (let j = 0; j < prof.length; j++) {
    const [r, h, k = 1] = prof[j], t = j / (prof.length - 1);
    const cc = o.col ? o.col(t, j) : c;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nz = f3(ca * 1.2 + sd, h * 0.8 + t, sa * 1.2 + sd) - 0.5;
      const rr = r * (1 + nz * wob * 2 + (o.mod ? o.mod(a, t) : 0));
      const lx = ca * rr * sx, lz = sa * rr * sz;
      M.v(x + lx * cr + lz * sr, y + h + nz * wob * 0.6 * Math.min(1, r), z - lx * sr + lz * cr, 0, 1, 0, cc, k * (1 + nz * 0.3), 0, 0, o.loose ?? 1, o.stone ?? 0);
    }
  }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    M.tri(a, a + sides, b); M.tri(b, a + sides, b + sides);
  }
  M.smooth(v0, i0);
  return v0;
}

export function stone(C, M, x, y, z, s, col = C.pick(STONES), o = {}) {
  const v0 = M.n;
  boulder(M, C.R, x, y, z, s * (o.sx ?? 1.25), s * (o.sy ?? 0.8), s * (o.sz ?? 1), col, o);
  Burrow.kind(M, v0, 0, 1);
}
export function clod(C, M, x, y, z, s, col = C.pick(SOIL)) {
  const v0 = M.n;
  boulder(M, C.R, x, y, z, s * 1.2, s * 0.85, s, col, { sides: s > 0.3 ? 8 : 6, rings: s > 0.3 ? 5 : 4, planes: 5 });
  Burrow.kind(M, v0, 1, 0);
}

/** Smooth rounded pebble, half sunk. */
export function pebble(C, M, x, y, z, s, col = C.pick(STONES), flat = 0.65) {
  const c = rgb(col), v0 = M.n, i0 = M.ni, sides = s > 0.3 ? 10 : 7, rings = s > 0.3 ? 6 : 4, rot = C.r(0, 6.28), cr = Math.cos(rot), sr = Math.sin(rot), st = C.r(1, 1.5);
  for (let j = 0; j <= rings; j++) {
    const th = (j / rings) * Math.PI, cy = Math.cos(th), q = Math.sin(th);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * 6.2832, lx = Math.cos(a) * q * s * st, lz = Math.sin(a) * q * s;
      M.v(x + lx * cr + lz * sr, y + cy * s * flat, z - lx * sr + lz * cr, 0, 1, 0, c, lerp(0.6, 1.12, smooth(-0.6, 0.9, cy)), 0, 0, 0, 1);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    if (j > 0) M.tri(a, b, a + sides);
    if (j < rings - 1) M.tri(b, b + sides, a + sides);
  }
  M.smooth(v0, i0);
}

// Profile of a heap: domed, with a flared foot.
const heap = (t, hole, big) => (hole ? 1 - Math.pow(1 - t, 1.7) : big ? Math.pow(Math.sin(t * Math.PI * 0.5), 0.8) * (0.35 + 0.65 * smooth(0, 0.5, t)) : t * t * (3 - 2 * t) * 0.6 + t * 0.4);

/** A heap of dug earth. With `hole` its crown opens into a burrow. */
export function mound(C, x, z, r, h, hole = 0, o = {}) {
  const M = o.M || (r > 0.9 ? C.forms : C.decor), y = o.y ?? C.ground(x, z);
  const col = o.col || C.pick(SOIL), top = mix(col, 0xc8a888, 0.3), sides = segs(r > 2 ? 32 : r > 1 ? 22 : 16, 10), big = r > 1.3;
  const ph = C.r(0, 6), amp = big ? 1 : 0.8, mod = (a, t) => amp * (0.1 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7 + ph * 2 + t * 3)) * (1 - t * 0.6);
  const prof = [[1.3, -0.1, big ? 0.88 : 1.0]];
  const hr = hole ? clamp(r * 0.26, 0.2, 0.75) / r : 0, n = r > 1.5 ? 8 : 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = lerp(1.05, hr ? hr + 0.08 : 0, t);
    prof.push([q, heap(t, hole, big) - (big ? 0 : 0.05), (big ? 0.88 : 1.0) + t * (big ? 0.22 : 0.12)]);
  }
  if (hole) prof.push([hr + 0.02, 0.98, 0.9], [hr - 0.02, 0.85, 0.45], [hr - 0.04, 0.55, 0.15], [0, 0.45, 0.06]);
  revolve(M, x, y, z, prof.map(([a, b, k]) => [a * r, b * h, k]), sides, col, { wob: big ? 0.16 : 0.08, mod, col: (t) => (big || o.col ? mix(col, top, smooth(0, 0.7, t)) : mix(mix(col, 0xb48c68, 0.75), top, smooth(0.1, 0.6, t))), sx: o.sx, sz: o.sz, rot: o.rot });
  const hAt = (q) => h * heap(clamp((1.05 - q) / (1.05 - (hr ? hr + 0.08 : 0)), 0, 1), hole, big);
  const n2 = many(o.clods ?? Math.round(4 + r * 6));
  for (let i = 0; i < n2; i++) {
    const a = C.r(0, 6.28), q = C.r(Math.max(0.35, hr + 0.15), 1.2), s = clamp(r * C.r(0.07, 0.15), 0.05, 0.38);
    const lx = Math.cos(a) * q * r * (o.sx ?? 1), lz = Math.sin(a) * q * r, cr = Math.cos(o.rot ?? 0), sr = Math.sin(o.rot ?? 0);
    const px = x + lx * cr + lz * sr, pz = z - lx * sr + lz * cr, lift = hAt(q) * 0.92;
    if (C.R() < 0.18) pebble(C, C.small, px, y + lift, pz, s * 0.8); else clod(C, C.small, px, y + lift + s * 0.1, pz, s, mul(col, C.r(0.85, 1.15)));
  }
  // satellite heaps break up the outline of big mounds
  if (r > 1.4 && !o.M) for (let i = 0; i < 3; i++) {
    const a = ph + i * 2.1 + C.r(0, 0.8), d = r * 0.8;
    mound(C, x + Math.cos(a) * d, z + Math.sin(a) * d, r * C.r(0.3, 0.42), h * C.r(0.25, 0.4), 0, { M: C.decor, y, col, clods: 3 });
  }
}

/** Low ring of turned soil around a hole in the floor, like the one a Diglett leaves. */
export function burrow(C, x, z, r, o = {}) {
  const y = o.y ?? C.ground(x, z), col = o.col || C.pick(SOIL), h = r * 0.32;
  revolve(C.decor, x, y, z, [[r * 1.5, -0.04, 0.9], [r * 1.2, h * 0.5, 1], [r * 0.95, h, 1.12], [r * 0.75, h * 0.85, 0.8], [r * 0.62, h * 0.3, 0.3], [r * 0.5, 0.03, 0.08], [0, 0.02, 0.05]], segs(16, 10), col, { wob: 0.1 });
  const n = many(Math.round(6 + r * 6));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + C.r(-0.3, 0.3), d = r * C.r(0.9, 1.35), s = r * C.r(0.14, 0.26);
    if (i % 3) clod(C, C.small, x + Math.cos(a) * d, y + h * (d < r * 1.1 ? 0.8 : 0.3), z + Math.sin(a) * d, s, mul(col, 0.9)); else pebble(C, C.small, x + Math.cos(a) * d, y + h * 0.6, z + Math.sin(a) * d, s * 0.8, mul(C.pick(STONES), 0.8));
  }
}

/** Frame on a wall: Z points out of the wall. */
function frame(n) {
  const Z = n.clone().normalize(), X = V().crossVectors(V(0, 1, 0), Z);
  if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
  X.normalize(); return { X, Y: V().crossVectors(Z, X), Z };
}

/** A burrow mouth dug into a wall at p, opening along n. Its rings hug the earth. */
export function wallHole(C, p, n, r, o = {}) {
  const { X, Y } = frame(n), M = C.decor, sides = segs(r > 0.8 ? 20 : 14, 10), col = rgb(o.col || 0xa8846a);
  const v0 = M.n, i0 = M.ni, sd = p.x + p.z, tall = o.tall ?? 1.15, h = C.ground;
  const hx = n.x, hz = n.z, hl = Math.hypot(hx, hz) || 1, ox = hx / hl, oz = hz / hl;
  // find the wall surface behind a point on the ring plane
  const surf = (qx, qy, qz) => {
    let t = -2.5;
    for (let i = 0; i < 50 && h(qx - ox * t, qz - oz * t) < qy; i++) t += 0.1;
    let a = t - 0.1, b = t; for (let i = 0; i < 4; i++) { const m = (a + b) / 2; if (h(qx - ox * m, qz - oz * m) < qy) a = m; else b = m; }
    return [qx - ox * b, qy, qz - oz * b];
  };
  const prof = [[1.5, -0.1, 0.95], [1.28, 0.14, 1.1], [1.1, 0.24, 1.05], [0.98, 0.2, 0.55], [0.85, 0.18, 0.25], [0.55, 0.18, 0.08], [0, 0.2, 0.05]];
  const ring = [];
  for (let i = 0; i < sides; i++) { const a = (i / sides) * 6.2832; ring.push([Math.cos(a), Math.sin(a), 1 + (n3(Math.cos(a) * 1.3 + sd, Math.sin(a) * 1.3, 3.3) - 0.5) * 0.35]); }
  for (const [rr, dd, k] of prof) for (const [ca, sa, w] of ring) {
    // the dark core sits high so the mouth seems to run inward
    const u = ca * rr * r * w, v = sa * rr * r * w * tall + (rr < 1 ? (1 - rr) * r * 0.25 : 0);
    const s = surf(p.x + X.x * u + Y.x * v, Math.max(0.05, p.y + X.y * u + Y.y * v), p.z + X.z * u + Y.z * v);
    const lip = sa < 0 && rr > 1 ? dd * 1.8 : dd;
    const shade = rr < 1 ? k * (sa < 0 ? 1.6 : 0.8) : k;
    M.v(s[0] + ox * lip, s[1] + lip * 0.4, s[2] + oz * lip, ox, 0.3, oz, col, shade, 0, 0, 1, 0);
  }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    M.tri(a, b, a + sides); M.tri(b, b + sides, a + sides);
  }
  M.smooth(v0, i0);
}

/** Normal of the earth at (x, z). */
export function normalAt(C, x, z) {
  const e = 0.5, h = C.ground;
  return V(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
}

/** Rounded arch of packed earth spanning `w` across (dx, dz), the direction of travel. */
export function arch(C, x, z, dx, dz, w, h, thick = 1, o = {}) {
  const M = C.decor, l = Math.hypot(dx, dz); dx /= l; dz /= l;
  const sx = -dz, sz = dx, rows = segs(22, 12), sides = segs(12, 8), v0 = M.n, i0 = M.ni, white = [1, 1, 1];
  const hw = w / 2 + thick * 0.6, deep = o.deep ?? 1.3;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, a = lerp(-0.12, Math.PI + 0.12, t), ca = Math.cos(a), sa = Math.sin(a);
    const cu = ca * hw, cy = (o.y ?? 0) + sa * (h + thick * 0.5) - 0.3;
    const th = thick * (1 + 0.7 * Math.pow(Math.abs(ca), 3));
    for (let i = 0; i < sides; i++) {
      const b = (i / sides) * 6.2832, cb = Math.cos(b), sb = Math.sin(b);
      const nz = f3(t * 6 + x, cb + z, sb) - 0.5, k = 1 + nz * 0.5;
      const u = cu + ca * cb * th * k, y = cy + sa * cb * th * k, f = sb * th * deep * k;
      const ao = lerp(0.55, 1.05, smooth(-1, 0.8, cb)) * lerp(0.7, 1, smooth(0, 2, y)); M.v(x + sx * u + dx * f, y, z + sz * u + dz * f, 0, 1, 0, mix([0.36, 0.22, 0.13], rgb(o.col || 0xa08068), 0.55), ao, 0, 0, 0.55, 0);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    M.tri(a, b, a + sides); M.tri(b, b + sides, a + sides);
  }
  M.smooth(v0, i0);
  // make sure faces point outward
  const i = (v0 + Math.floor(rows / 2) * sides) * 3;
  if (M.N[i + 1] < 0) {
    for (let t = i0; t < M.ni; t += 3) { const q = M.I[t + 1]; M.I[t + 1] = M.I[t + 2]; M.I[t + 2] = q; }
    for (let k = v0 * 3; k < M.n * 3; k++) M.N[k] = -M.N[k];
  }
}

// ---------------- roots ----------------

/** Tapered, gnarled root along a list of points. */
export function root(K, pts, r0, r1 = r0 * 0.1, o = {}) {
  const n = o.n ?? Math.max(6, pts.length * 3), path = curve(pts, n), ph = K.R() * 6;
  K.mat(K.vary(o.col || BARK, 0.1), 'wood', GLOW.root);
  K.tube(path, (t) => lerp(r0, r1, Math.pow(t, o.pow ?? 0.8)) * (1 + 0.12 * Math.sin(t * 17 + ph) + 0.06 * Math.sin(t * 31 + ph * 2)), o.seg ?? segs(r0 > 0.3 ? 10 : r0 > 0.12 ? 7 : 5, 4), { k: (t) => (o.k ? o.k(t) : 0.8 + 0.25 * t), cap: r1 > 0.05 });
  return path;
}

/** A clump of thin roots dangling from (x, y, z). */
export function dangle(C, x, y, z, len, n = 4, o = {}) {
  const K = o.K || C.G, sp = o.spread ?? 0.5, [ox, oz] = o.out || [0, 0];
  for (let i = 0; i < n; i++) {
    const px = x + C.r(-sp, sp), pz = z + C.r(-sp, sp), L = len * C.r(0.5, 1.15), r = (o.r ?? 0.06) * C.r(0.7, 1.4);
    const pts = [[px - ox * 0.4, y + 0.25, pz - oz * 0.4]];
    let cx = px, cz = pz;
    for (let k = 1; k <= 4; k++) { cx += C.r(-0.15, 0.15) + ox * (k === 1 ? 0.35 : 0.05); cz += C.r(-0.15, 0.15) + oz * (k === 1 ? 0.35 : 0.05); pts.push([cx, y - (L * k) / 4, cz]); }
    K.phase = K.R(); K.swayFn = (a, b) => Math.max(0, y - b) * (o.sway ?? 0.03);
    const path = root(K, pts, r, 0.008, { n: 8, seg: 4, col: C.pick([BARK, BARK_L, 0x9a7048]), k: (t) => 0.7 + t * 0.5 });
    if (L > 1 && C.R() < 0.7) {
      const b = path[3 + ((C.R() * 3) | 0)], a = C.r(0, 6.28), l = L * 0.35;
      root(K, [b, [b[0] + Math.cos(a) * l * 0.4, b[1] - l * 0.4, b[2] + Math.sin(a) * l * 0.4], [b[0] + Math.cos(a) * l * 0.5, b[1] - l, b[2] + Math.sin(a) * l * 0.5]], r * 0.45, 0.006, { n: 4, seg: 3, col: BARK_L });
    }
    if (o.bud && C.R() < 0.5) { const e = pts[4]; K.mat(o.bud, 'plain', GLOW.soft); K.ball(e[0], e[1], e[2], 0.05, 0.07, 0.05, 6, 4); }
    K.swayFn = null;
  }
  K.phase = 0;
}

/** Thick root that spills over the top of a wall and grips the floor. (dx, dz) points into the wall. */
export function wallRoot(C, x, z, dx, dz, r, o = {}) {
  const S = C.shell, K = o.K || C.K, sx = -dz, sz = dx, drift = C.r(-1.5, 1.5), pts = [];
  const top = S.tall(x, z, dx, dz);
  const steps = [5.5, 4, 2.8, 1.8, 1.0, 0.4, -0.3, -1.1];
  steps.forEach((d, i) => {
    const t = i / (steps.length - 1), s = drift * t + Math.sin(t * 7 + x) * 0.35;
    const px = x + dx * d + sx * s, pz = z + dz * d + sz * s;
    let y = S.h(px, pz) + r * 0.5;
    if (i === 0) y -= r * 2;
    if (i >= 3 && i <= 5) y = Math.max(y, top * [0, 0, 0, 0.72, 0.45, 0.2][i] * (o.hug ?? 0.9));
    if (i === steps.length - 1) y = S.h(px, pz) - r * 0.4;
    pts.push([px, y, pz]);
  });
  const path = root(K, pts, r, r * 0.25, { n: 22, col: o.col || BARK, k: (t) => 0.75 + 0.3 * Math.sin(t * 3.14) });
  // side roots
  for (let b = 0; b < (o.branches ?? 3); b++) {
    const i = 8 + ((C.R() * 10) | 0), p = path[i], side = b % 2 ? 1 : -1, l = C.r(1.2, 2.4);
    const q = [p[0] + sx * side * l * 0.5 - dx * 0.3, 0, p[2] + sz * side * l * 0.5 - dz * 0.3];
    q[1] = Math.max(S.h(q[0], q[2]) + r * 0.3, p[1] * 0.55);
    const e = [p[0] + sx * side * l - dx * C.r(0.4, 1.2), 0, p[2] + sz * side * l - dz * C.r(0.4, 1.2)];
    e[1] = S.h(e[0], e[2]) - 0.15;
    root(K, [p, q, e], r * 0.5, r * 0.1, { n: 10, col: BARK_D });
  }
  return path;
}

/** Root arching over a passage from a to b. */
export function rootArch(C, a, b, h, r, o = {}) {
  const K = C.K, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
  const P = (t, y, off = 0) => [mx + ux * t * l * 0.5 - uz * off, y, mz + uz * t * l * 0.5 + ux * off];
  const strands = o.strands ?? 2;
  let main;
  for (let s = 0; s < strands; s++) {
    const off = (s - (strands - 1) / 2) * r * 1.6, rr = s ? r * 0.6 : r, hh = h + s * r * 0.5;
    const pts = [P(-1.25, -0.4, off), P(-1.08, hh * 0.45, off * 1.5), P(-0.75, hh * 0.88, -off), P(-0.2, hh, off), P(0.35, hh * 0.97, -off * 1.2), P(0.8, hh * 0.82, off), P(1.08, hh * 0.4, off), P(1.25, -0.4, off * 2)];
    const path = root(K, s ? pts.reverse() : pts, rr, rr * 0.45, { n: 28, col: s ? BARK_D : BARK, k: (t) => 0.7 + 0.35 * Math.sin(t * 3.14) });
    main ||= path;
  }
  for (let i = 0; i < many(o.hang ?? 6); i++) { const p = main[8 + ((C.R() * 13) | 0)]; dangle(C, p[0], p[1] - r * 0.3, p[2], C.r(0.6, 1.5), 2, { spread: 0.2, bud: o.bud, r: 0.05 }); }
  return main;
}

/** Twisted column of roots that climbs from the floor and bends back into the wall. */
export function rootColumn(C, x, z, r, gx, gz) {
  const K = C.K, S = C.shell, y = C.ground(x, z);
  const top = clamp(S.tall(x, z, gx, gz), 3, 5.5), back = [x + gx * 5, z + gz * 5];
  for (let i = 0; i < 4; i++) {
    const a0 = i * 1.57 + C.r(0, 0.5), pts = [];
    const o = (k, d) => [Math.cos(a0 + k) * d, Math.sin(a0 + k) * d];
    const P = (k, d, f, h) => { const [u, v] = o(k, d); pts.push([x + gx * f + u, h, z + gz * f + v]); };
    P(0, r * 2.4, 0, y - 0.3); P(0.5, r * 1.0, 0, y + 0.5); P(1.2, r * 0.5, 0.1, y + top * 0.4); P(1.9, r * 0.5, 0.4, y + top * 0.8);
    P(2.5, r * 0.7, 1.6, top + 0.5); P(3, r * 1.4, 3.2, Math.max(top, S.h(x + gx * 3.2, z + gz * 3.2)) + 0.3);
    pts.push([back[0] + o(3, r * 2)[0], S.h(back[0], back[1]) - 0.6, back[1] + o(3, r * 2)[1]]);
    root(K, pts, r * 0.62, r * 0.45, { n: 22, col: i % 2 ? BARK : BARK_D, k: (t) => 0.65 + 0.4 * Math.sin(t * 3) });
  }
}

// ---------------- mushrooms ----------------

/** One glowing mushroom with a spotted cap. */
export function shroom(K, x, y, z, s, col, o = {}) {
  const h = s * (o.h ?? K.rnd(1.0, 1.9)), lean = K.rnd(-0.25, 0.25), big = s > 0.5, sg = segs(big ? 14 : 9, 7);
  K.push(x, y - 0.04, z, K.R() * 6.28, lean, lean * 0.6);
  K.mat(mix(0xf0e4c8, col, 0.15), 'plain');
  K.lathe(0, 0, 0, [[s * 0.26, 0, 0.6], [s * 0.17, h * 0.3, 0.8], [s * 0.14, h, 1.1]], big ? 8 : 5);
  K.phase = K.R();
  const bell = o.bell ?? K.rnd(0.45, 0.8);
  K.mat(mix(col, 0xffffff, 0.45), 'plain', GLOW.soft);
  K.lathe(0, h, 0, [[s * 0.12, -s * 0.02, 1.2], [s * 0.6, -s * 0.1, 1.1]], sg);
  K.mat(col, 'plain', GLOW.soft);
  K.lathe(0, h, 0, [[s * 0.6, -s * 0.1, 1.15], [s * 0.66, -s * 0.02, 1.1], [s * 0.58, s * bell * 0.45, 0.75], [s * 0.36, s * bell * 0.85, 0.55], [0, s * bell, 0.5]], sg, { crease: 0.2 });
  if (s > 0.3) {
    K.mat(mix(col, 0xffffff, 0.7), 'plain', GLOW.soft);
    for (let i = 0; i < (big ? 6 : 3); i++) { const a = i * 2.4 + K.R(), rr = s * 0.47; K.ball(Math.cos(a) * rr, h + s * bell * 0.66, Math.sin(a) * rr, s * 0.08, s * 0.04, s * 0.08, 5, 3); }
  }
  K.phase = 0; K.pop();
}

export function shrooms(C, x, z, col, n = 5, s = 0.35, o = {}) {
  const y = C.ground(x, z);
  for (let i = 0; i < n; i++) {
    const a = C.r(0, 6.28), d = i ? C.r(0.8, 2.4) * s : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    shroom(C.G, px, C.ground(px, pz), pz, s * (i ? C.r(0.4, 0.85) : 1.2), col);
  }
  if (o.light !== 0) C.lightAt(x, y + 0.6 + s, z, col, o.light ?? 1.0, 3 + s * 4);
  C.halo(x, y + s * 1.6, z, s * 4, col, 0.14);
}

/** Tall mushroom with a broad glowing cap. */
export function giantShroom(C, x, z, h, r, col, lean = [0, 0.12]) {
  const K = C.G, y = C.ground(x, z) - 0.2, top = [x + lean[0] * h, y + h, z + lean[1] * h];
  const stem = curve([[x, y, z], [x + lean[0] * h * 0.1, y + h * 0.35, z + lean[1] * h * 0.1], [x + lean[0] * h * 0.6, y + h * 0.72, z + lean[1] * h * 0.6], top], 10);
  K.mat(0xeadcc0, 'plain');
  K.tube(stem, (t) => r * (0.16 + 0.2 * Math.pow(1 - t, 4) + 0.015 * Math.sin(t * 11)), segs(12, 8), { k: (t) => 0.55 + t * 0.6 });
  const s = stem[7];
  K.mat(mix(0xeadcc0, col, 0.3), 'plain');
  K.lathe(s[0], s[1] - r * 0.1, s[2], [[r * 0.14, 0, 0.6], [r * 0.3, -r * 0.12, 0.85], [r * 0.26, 0, 1], [r * 0.14, r * 0.1, 1]], 12);
  K.push(top[0], top[1], top[2], Math.atan2(lean[0], lean[1]), 0.18);
  K.phase = K.R();
  const sg = segs(24, 14);
  K.mat(mix(col, 0xffffff, 0.4), 'plain', GLOW.soft);
  K.lathe(0, 0, 0, [[r * 0.14, -r * 0.1, 1.2], [r * 0.55, -r * 0.05, 1], [r * 0.97, -r * 0.14, 0.9]], sg);
  K.mat(mul(col, 0.55), 'plain', GLOW.soft);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, c = Math.cos(a), q = Math.sin(a); K.beam([c * r * 0.25, -r * 0.11, q * r * 0.25], [c * r * 0.92, -r * 0.16, q * r * 0.92], 0.03, r * 0.05, { b: 0 }); }
  K.mat(col, 'plain', GLOW.soft);
  const prof = [[r * 0.97, -r * 0.14, 1.1], [r * 1.04, -r * 0.06, 1.1], [r, r * 0.1, 0.85], [r * 0.86, r * 0.32, 0.62], [r * 0.62, r * 0.52, 0.48], [r * 0.32, r * 0.64, 0.42], [0, r * 0.68, 0.42]];
  K.lathe(0, 0, 0, prof, sg, { crease: 0.3 });
  K.mat(mix(col, 0xffffff, 0.7), 'plain', GLOW.soft);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4 + K.R(), j = 2 + (i % 3), [pr, py] = prof[j], [qr, qy] = prof[j + 1], t = 0.3 + K.R() * 0.4;
    const rr = pr + (qr - pr) * t, yy = py + (qy - py) * t, sz = r * (0.07 + K.R() * 0.07);
    K.push(Math.cos(a) * rr, yy, Math.sin(a) * rr, -a, 0, -Math.atan2(qy - py, pr - qr));
    K.ball(0, 0, 0, sz, sz * 0.35, sz, 8, 4); K.pop();
  }
  K.phase = 0; K.pop();
  C.lightAt(top[0], top[1] - 0.8, top[2] + 0.5, col, 1.0 + r * 0.3, 6 + r * 3);
  C.halo(top[0], top[1] + r * 0.1, top[2], r * 2, col, 0.16);
  for (let i = 0; i < many(6 + r * 6); i++) { const a = C.r(0, 6.28), d = C.r(0.3, 1.2) * r; C.mote(top[0] + Math.cos(a) * d, top[1] - C.r(0, h * 0.8), top[2] + Math.sin(a) * d, col, { rise: 1.2, drift: 0.5 }); }
}

/** Shelf fungi stepping up a surface that faces (nx, nz). */
export function shelves(C, x, y, z, nx, nz, col, s = 0.4) {
  const K = C.G, ry = Math.atan2(nx, nz);
  for (let i = 0; i < 4; i++) {
    const k = s * C.r(0.6, 1.2);
    K.push(x, y + i * s * 0.7, z, ry + C.r(-0.6, 0.6));
    K.phase = K.R();
    K.mat(col, 'plain', GLOW.soft); K.lathe(0, 0, 0, [[k, 0, 1.1], [k * 0.8, k * 0.18, 0.7], [0, k * 0.25, 0.5]], 8, { a0: 0.01, arc: Math.PI - 0.02 });
    K.mat(mix(col, 0xffffff, 0.5), 'plain', GLOW.soft); K.lathe(0, 0, 0, [[0, -k * 0.08, 1], [k, 0, 1.1]], 8, { a0: 0.01, arc: Math.PI - 0.02 });
    K.pop();
  }
  K.phase = 0;
  C.lightAt(x + nx * 0.6, y + 0.5, z + nz * 0.6, col, 0.7, 3.5);
}

export function fern(C, x, z, s = 1, col = 0x5a8440) {
  const y = C.ground(x, z), n = many(7);
  for (let i = 0; i < n; i++) leaf(C.G, x, y, z, (i / n) * 6.283 + C.r(0, 0.6), s * C.r(0.7, 1.1), s * 0.3, 1.0, 0.9, i % 2 ? col : mix(col, 0xa8c850, 0.35), 0.03);
}
export function grassTuft(C, x, z, s = 0.5, col = 0x6a9040) {
  const K = C.G, y = C.ground(x, z) - 0.03; K.phase = K.R(); K.mat(K.vary(col, 0.12), 'plain');
  for (let i = 0; i < 6; i++) {
    const a = C.r(0, 6.28), h = s * C.r(0.6, 1.2), ca = Math.cos(a), sa = Math.sin(a), w = s * 0.09, bx = x + ca * s * 0.15, bz = z + sa * s * 0.15;
    for (const sg of [1, -1]) {
      let prev = null;
      for (let j = 0; j <= 2; j++) {
        const t = j / 2, o = h * 0.4 * t * t, ww = w * (1 - t * 0.9); K.sway = t * 0.04;
        const l = K.v(bx + ca * o - sa * ww, y + h * t, bz + sa * o + ca * ww, ca * sg * 0.5, 1, sa * sg * 0.5, 0, 0, 0.6 + t * 0.6), r = K.v(bx + ca * o + sa * ww, y + h * t, bz + sa * o - ca * ww, ca * sg * 0.5, 1, sa * sg * 0.5, 0, 0, 0.6 + t * 0.6);
        if (prev) { if (sg > 0) K.quad(prev[0], prev[1], r, l); else K.quad(prev[0], l, r, prev[1]); }
        prev = [l, r];
      }
    }
  }
  K.sway = 0; K.phase = 0;
}

// ---------------- fossils ----------------

/** Ribbed spiral shell in the XY plane. */
export function ammonite(K, r, col = BONE) {
  const pts = [], n = segs(r > 0.6 ? 64 : 36, 24), turns = 2.6;
  const g = (t) => Math.exp(-0.16 * (1 - t) * turns * 6.283);
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 6.283, q = r * 0.72 * g(t); pts.push([Math.cos(a) * q, Math.sin(a) * q, 0]); }
  K.push(0, 0, 0, 0, 0, 0, [1, 1, 0.7]);
  K.mat(col, 'stone');
  K.tube(pts, (t) => (r * 0.3 * g(t) + 0.01) * (1 + 0.1 * Math.sin(t * 150)), r > 0.6 ? 8 : 6, { cap: true, k: (t) => 0.8 + 0.25 * Math.sin(t * 150) });
  K.pop();
}

/** Domed horseshoe-crab shell. */
export function domeShell(K, r) {
  K.push(0, 0, 0, 0, Math.PI / 2);
  K.mat(BONE, 'stone');
  K.grid(segs(16, 10), 6, (u, v) => {
    const a = u * Math.PI, e = v * 1.5708, rr = Math.cos(e) * r;
    return [Math.cos(a) * rr, Math.sin(e) * r * 0.45, -Math.sin(a) * rr * 0.9 + r * 0.2, 0.75 + v * 0.35];
  }, { two: true });
  K.mat(BONE_D, 'stone');
  for (let i = 0; i < 4; i++) K.ball(0, r * 0.08, r * (0.3 + i * 0.2), r * (0.6 - i * 0.11), r * 0.16, r * 0.13, 10, 4);
  K.rod([0, r * 0.05, r * 0.95], [0, 0, r * 1.6], r * 0.1, 0.01, 5);
  K.mat(BONE_D, 'stone'); K.tube(curve([[-r * 0.95, 0.02, r * 0.2], [-r * 0.7, 0.05, -r * 0.45], [0, 0.05, -r * 0.72], [r * 0.7, 0.05, -r * 0.45], [r * 0.95, 0.02, r * 0.2]], 12), r * 0.08, 5);
  for (const s of [-1, 1]) K.ball(s * r * 0.42, r * 0.36, -r * 0.15, r * 0.1, r * 0.08, r * 0.16, 6, 4);
  K.pop();
}

/** Skeleton of an ancient fish lying along X. */
export function fishBones(K, len) {
  const L = len / 2, sp = (t) => [lerp(-L, L * 0.6, t), Math.sin(t * 3.5) * len * 0.06, 0];
  K.mat(BONE, 'stone');
  K.tube(curve([0, 0.25, 0.5, 0.75, 1].map(sp), 12), (t) => len * (0.012 + t * 0.015), 5);
  const n = 11;
  for (let i = 1; i < n; i++) {
    const t = i / n, [x, y] = sp(t), h = len * 0.2 * Math.sin(Math.pow(t, 1.3) * 3.0 + 0.1);
    K.ball(x, y, 0, len * 0.022, len * 0.028, len * 0.02, 5, 3);
    for (const s of [-1, 1]) K.tube([[x, y, 0], [x - len * 0.03, y + s * h * 0.6, 0.01], [x - len * 0.09, y + s * h, 0]], (q) => len * 0.012 * (1 - q * 0.7), 4);
  }
  const [tx, ty] = sp(0);
  for (let i = -3; i <= 3; i++) K.rod([tx, ty, 0], [tx - len * (0.16 - Math.abs(i) * -0.012), ty + i * len * 0.045, 0], len * 0.012, len * 0.005, 4);
  const [hx, hy] = sp(1);
  K.push(hx, hy, 0, 0, 0, 0, len);
  K.mat(BONE, 'stone');
  K.extrude([[-0.02, -0.13], [0.12, -0.1], [0.24, -0.02], [0.2, 0.06], [0.08, 0.14], [-0.02, 0.13]], -0.02, 0.03, { b: 0.01 });
  K.mat(BONE_D, 'stone'); K.extrude([[0.02, -0.12], [0.22, -0.07], [0.2, -0.11], [0.06, -0.17]], -0.02, 0.02, { b: 0.005 });
  K.mat(0x4a3226, 'plain'); K.ball(0.1, 0.04, 0.03, 0.035, 0.035, 0.012, 8, 4);
  K.pop();
}

/** Ribs and spine of something large, half out of the wall. */
export function ribcage(K, len) {
  const n = 9, sp = (t) => [lerp(-len / 2, len / 2, t), Math.sin(t * 3.14) * len * 0.18, 0.05];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, p = sp(t), r = len * (0.018 + 0.025 * Math.sin(t * 3.14));
    K.mat(i % 2 ? BONE : BONE_D, 'stone'); K.ball(p[0], p[1], p[2], r * 0.8, r, r, 7, 5);
    K.rod(p, [p[0] - r, p[1] + r * 2.6, p[2]], r * 0.4, r * 0.12, 4);
  }
  for (let i = 0; i < n; i++) {
    const t = 0.25 + (i / n) * 0.55, p = sp(t), h = len * 0.32 * Math.sin(((i + 1.5) / (n + 2)) * 3.14);
    K.mat(i % 2 ? BONE : mix(BONE, BONE_D, 0.5), 'stone');
    K.tube(curve([p, [p[0] + 0.05, p[1] - h * 0.3, len * 0.12], [p[0] - len * 0.03, p[1] - h * 0.75, len * 0.13], [p[0] - len * 0.08, p[1] - h, len * 0.02]], 8), (q) => len * 0.016 * (1 - q * 0.6), 5);
  }
  const e = sp(1);
  K.push(e[0] + len * 0.08, e[1] - len * 0.02, 0.1, 0, 0, -0.3, len * 0.1);
  K.mat(BONE, 'stone'); K.ball(0, 0, 0, 1, 0.75, 0.6, 10, 7); K.ball(1.1, -0.2, 0, 0.9, 0.42, 0.45, 10, 6);
  K.mat(BONE_D, 'stone'); K.rbox(0.9, -0.85, 0, 1.8, 0.25, 0.6, 0, 0, -0.2, { b: 0.08 });
  K.mat(0x4a3226, 'plain'); K.ball(0.3, 0.15, 0.52, 0.3, 0.28, 0.12, 8, 5); K.ball(1.6, -0.1, 0.36, 0.12, 0.1, 0.08, 6, 4);
  K.mat(0xf8f0dc, 'plain'); for (let i = 0; i < 5; i++) K.rod([0.6 + i * 0.28, -0.5, 0.3], [0.62 + i * 0.28, -0.8, 0.3], 0.08, 0.01, 4);
  K.pop();
}

export function bone(K, a, b, r = 0.05) {
  K.mat(K.vary(BONE, 0.06), 'stone'); K.rod(a, b, r, r, 6);
  for (const p of [a, b]) for (const s of [-1, 1]) K.ball(p[0] + s * r * 0.6, p[1], p[2] + s * r * 0.5, r * 1.5, r * 1.3, r * 1.5, 6, 4);
}

/** Sets a fossil into the wall at p, bending it to follow the earth. */
export function fossil(C, kind, p, n, s) {
  const K = C.K, wide = kind === 'fish' || kind === 'ribs', h = C.ground;
  const hl = Math.hypot(n.x, n.z) || 1, ox = n.x / hl, oz = n.z / hl, tx = oz, tz = -ox;
  const v0 = K.n;
  K.push(0, 0, 0, 0, 0, wide ? C.r(-0.12, 0.12) : kind === 'shell' ? C.r(0, 6.28) : C.r(-0.4, 0.4));
  if (kind === 'shell') ammonite(K, s);
  else if (kind === 'dome') domeShell(K, s);
  else if (kind === 'fish') fishBones(K, s);
  else ribcage(K, s);
  K.pop();
  const cache = new Map();
  const depth = (u, v) => {
    const key = Math.round(u * 5) * 1000 + Math.round(v * 5);
    let d = cache.get(key);
    if (d === undefined) {
      const qx = p.x + tx * u, qz = p.z + tz * u, qy = p.y + v;
      let t = -3; while (t < 3 && h(qx - ox * t, qz - oz * t) < qy) t += 0.15;
      let a = t - 0.15, b = t; for (let i = 0; i < 4; i++) { const m = (a + b) / 2; if (h(qx - ox * m, qz - oz * m) < qy) a = m; else b = m; }
      cache.set(key, (d = b));
    }
    return d;
  };
  const lift = wide ? 0.1 : s * 0.08;
  for (let i = v0; i < K.n; i++) {
    const a = i * 3, u = K.P[a], v = K.P[a + 1], w = K.P[a + 2];
    const d = (depth(u - 0.2, v) + depth(u + 0.2, v) + depth(u, v - 0.2) + depth(u, v + 0.2)) / 4 - w * 0.8 - lift;
    K.P[a] = p.x + tx * u - ox * d; K.P[a + 1] = p.y + v; K.P[a + 2] = p.z + tz * u - oz * d;
    const nx = K.N[a], nz = K.N[a + 2];
    K.N[a] = tx * nx + ox * nz; K.N[a + 2] = tz * nx + oz * nz;
  }
}

// ---------------- crystals ----------------

export function gems(C, x, y, z, size, col, dir = [0, 1, 0], o = {}) {
  const d = V(...dir).normalize(), b = V(x, y, z);
  const c = cluster(C.gems, C.R, b, d, size, col, o.n ?? 8, o.alt);
  if (o.base !== false) {
    const v0 = C.forms.n; boulder(C.forms, C.R, x, y - size * 0.08, z, size * 0.42, size * 0.22, size * 0.4, 0x7a6070); Burrow.kind(C.forms, v0, 0, 1);
  }
  const lp = b.clone().addScaledVector(d, size * 0.7 + 0.6);
  if (o.power !== 0) C.lightAt(lp.x, lp.y, lp.z, col, o.power ?? 0.8 + size * 0.2, o.reach ?? 4 + size * 2);
  C.halo(c.x, c.y, c.z, size * 1.2 + 0.4, col, o.glow ?? 0.1);
  for (let i = 0, n = many(2 + size * 3); i < n; i++) C.mote(c.x + C.r(-1, 1) * size * 0.6, c.y + C.r(-0.3, 1) * size * 0.6, c.z + C.r(-1, 1) * size * 0.6, col, { rise: 1 + size * 0.3, drift: 0.4 });
  for (let i = 0; i < Math.ceil(size); i++) C.glint(c.x + C.r(-0.4, 0.4) * size, c.y + C.r(-0.2, 0.5) * size, c.z + 0.3, 0.35 + size * 0.08, mix(col, 0xffffff, 0.5));
  return c;
}
export { crystal };
