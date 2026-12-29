import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core.js';
import { rgb, mix, mul } from '../town/kit.js';
import { QUALITY } from '../shared.js';
import { n3, f3 } from './geo.js';

// Natural formations: crystals, stalagmites, columns, crags and glowcaps.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(QUALITY.k, 0.65, 1.2)));

function frame(dir) {
  const Y = dir.clone().normalize();
  const X = V().crossVectors(Math.abs(Y.y) > 0.95 ? V(1, 0, 0) : UP, Y).normalize();
  const Z = V().crossVectors(X, Y);
  return { X, Y, Z };
}

/**
 * One hexagonal crystal growing from base along dir. Larger crystals get bevelled edges.
 * o.both makes a double-terminated shard centered on base.
 */
export function crystal(M, R, base, dir, len, rad, col, seed = R(), o = {}) {
  const { X, Y, Z } = frame(dir), c = rgb(col), sides = 6, rot = R() * 6.28;
  const bevel = len > 1.6 && !QUALITY.low;
  const shoulder = o.both ? 0.6 : 0.66 + R() * 0.14, t0 = o.both ? 0.3 : -0.12;
  const off = o.both ? 0.5 : 0;
  const ring = [];
  for (let i = 0; i < sides; i++) { const a = rot + (i / sides) * Math.PI * 2 + (R() - 0.5) * 0.15; ring.push([Math.cos(a), Math.sin(a), 0.85 + R() * 0.3, (R() - 0.5) * 0.06]); }
  const P = (cx, cz, s, t, k) => base.clone().addScaledVector(Y, (t - off) * len).addScaledVector(X, cx * rad * s * k).addScaledVector(Z, cz * rad * s * k);
  const corner = (i, t, k) => { const q = ring[(i + sides) % sides]; return P(q[0], q[1], q[2], t, k); };
  const tip = P(o.both ? 0 : (R() - 0.5) * 0.5, o.both ? 0 : (R() - 0.5) * 0.5, 1, 1, 1), tail = P(0, 0, 1, 0, 1);
  const axis = base.clone();
  const nrm = (a, b, d) => {
    const n = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize();
    const mid = a.clone().add(b).add(d).multiplyScalar(1 / 3).sub(axis); mid.addScaledVector(Y, -mid.dot(Y));
    if (n.dot(mid) < 0) n.negate(); return n;
  };
  const k0 = o.both ? 1 : 0.82, bw = bevel ? 0.06 : 0;
  const edgePt = (i, j, t, k, w) => corner(i, t, k).lerp(corner(j, t, k), w);
  const hOf = (t) => (o.both ? 0.55 + Math.abs(t - 0.45) * 0.9 : Math.max(0, t));
  for (let i = 0; i < sides; i++) {
    const fr = R() * 0.99, sh0 = shoulder + ring[i][3], sh1 = shoulder + ring[(i + 1) % sides][3];
    const a = edgePt(i, i + 1, t0, k0, bw), b = edgePt(i + 1, i, t0, k0, bw), d = edgePt(i + 1, i, sh1, 1, bw), e = edgePt(i, i + 1, sh0, 1, bw);
    const n = nrm(a, b, d);
    const v = (p, h, u, nn = n, f = fr) => M.v(p.x, p.y, p.z, nn.x, nn.y, nn.z, c, 1, h, u, seed, f);
    M.quad(v(a, hOf(t0), -1), v(b, hOf(t0), 1), v(d, hOf(sh1), 1), v(e, hOf(sh0), -1));
    const n2 = nrm(e, d, tip);
    M.otri(v(e, hOf(sh0), -1, n2), v(d, hOf(sh1), 1, n2), v(tip, 1.1, 0, n2));
    if (o.both) { const n3_ = nrm(a, b, tail); M.otri(v(a, hOf(t0), -1, n3_), v(b, hOf(t0), 1, n3_), v(tail, 1.05, 0, n3_)); }
    if (bevel) {
      const a2 = edgePt(i + 1, i + 2, t0, k0, bw), d2 = edgePt(i + 1, i + 2, sh1, 1, bw), nb = nrm(b, a2, d2), fb = fr + 2;
      M.quad(v(b, hOf(t0), 0, nb, fb), v(a2, hOf(t0), 0, nb, fb), v(d2, hOf(sh1), 0, nb, fb), v(d, hOf(sh1), 0, nb, fb));
      const nt = nrm(d, d2, tip); M.otri(v(d, hOf(sh1), 0, nt, fb), v(d2, hOf(sh1), 0, nt, fb), v(tip, 1.1, 0, nt, fb));
      if (o.both) { const n4 = nrm(b, a2, tail); M.otri(v(b, hOf(t0), 0, n4, fb), v(a2, hOf(t0), 0, n4, fb), v(tail, 1.05, 0, n4, fb)); }
    }
  }
}

/** A spray of crystals. Returns the approximate center of the glow. */
export function cluster(M, R, base, dir, size, col, count = 7, alt) {
  const { X, Y, Z } = frame(dir), seed = R() * 0.99;
  const n = Math.max(3, Math.round(count * clamp(QUALITY.k, 0.6, 1.2)));
  const tilt = Y.clone().addScaledVector(X, (R() - 0.5) * 0.25).addScaledVector(Z, (R() - 0.5) * 0.25).normalize();
  crystal(M, R, base, tilt, size, size * 0.16, col, seed);
  const a0 = R() * 6.28;
  for (let i = 1; i < n; i++) {
    const a = a0 + i * 2.4 + R() * 0.5, k = i / n;
    const out = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a));
    const len = size * lerp(0.78, 0.25, k) * (0.8 + R() * 0.4);
    const d = Y.clone().addScaledVector(out, 0.28 + k * 0.8 + R() * 0.2).normalize();
    const p = base.clone().addScaledVector(out, size * (0.08 + k * 0.25));
    const c = alt ? mix(col, alt, R() * 0.6) : mix(col, R() < 0.5 ? 0xffffff : mul(col, 0.85), R() * 0.15);
    crystal(M, R, p, d, len, len * (0.17 + R() * 0.06), c, seed);
  }
  return base.clone().addScaledVector(Y, size * 0.5);
}

/** Floating shard. */
export function shard(M, R, p, len, col) {
  crystal(M, R, p, V((R() - 0.5) * 0.6, 1, (R() - 0.5) * 0.6), len, len * 0.2, col, 1.01 + R() * 0.98, { both: true });
}

/**
 * Lathe-like rock body along an axis. prof(t) -> radius. Built with smooth normals.
 */
export function spire(M, base, dir, len, prof, col, o = {}) {
  const { X, Y, Z } = frame(dir);
  const sides = o.sides || seg(12, 7), rings = o.rings || seg(12, 6), sd = o.seed ?? base.x * 1.7 + base.z * 3.1;
  const rough = o.rough ?? 0.22, flute = o.flute ?? 0.12, c = rgb(col), top = o.top ? rgb(o.top) : c;
  const v0 = M.n, i0 = M.ni, bend = o.bend || V(), nf = o.flutes || 5;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, r0 = prof(t);
    const ctr = base.clone().addScaledVector(Y, t * len).addScaledVector(bend, t * t);
    const cc = mix(c, top, t);
    const ao = o.ao ? o.ao(t) : lerp(0.65, 1.05, smooth(0, 0.5, t));
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nz = f3(ca * 1.3 + sd, t * len * 0.4, sa * 1.3 + sd * 0.7) - 0.5;
      const fl = Math.sin(a * nf + sd + t * 1.5) * flute * (1 - t * 0.5);
      const r = Math.max(0, r0 * (1 + nz * rough * 2 + fl));
      const ox = X.x * ca + Z.x * sa, oy = X.y * ca + Z.y * sa, oz = X.z * ca + Z.z * sa;
      M.v(ctr.x + ox * r, ctr.y + oy * r, ctr.z + oz * r, 0, 1, 0, cc, ao * (0.95 + nz * 0.4 + fl * 1.6), o.form ?? 0.8, 0, o.vein || 0, o.caus || 0);
    }
  }
  // X cross Y = Z, so a -> up -> b winds outward
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    M.tri(a, a + sides, b); M.tri(b, a + sides, b + sides);
  }
  M.smooth(v0, i0);
}

// Stacked drip tiers: each swells and tucks in.
const drips = (t, n, ph) => 1 + 0.07 * Math.sin((t * n + ph) * 6.283) * (1 - t * 0.7);

export function stalagmite(M, x, y, z, h, r, col, o = {}) {
  const ph = (x * 3 + z) % 1, n = 2.5 + h * 0.8;
  spire(M, V(x, y - 0.3, z), UP, h + 0.3, (t) => {
    if (t >= 1) return 0;
    const body = r * Math.pow(1 - t, 0.75) * (1 + 0.8 * Math.pow(1 - t, 5)) * drips(t, n, ph);
    return Math.max(r * 0.1, body) * (t > 0.9 ? Math.sqrt(Math.max(0, (1 - t) / 0.1)) : 1);
  }, col, { top: mix(col, 0xd8d0e8, 0.3), rings: seg(h > 2 ? 13 : 8, 5), sides: seg(h > 2 ? 11 : 8, 6), flute: 0.1, bend: V(Math.sin(x) * h * 0.05, 0, Math.cos(z) * h * 0.05), ...o });
}

export function stalactite(M, x, y, z, h, r, col, o = {}) {
  spire(M, V(x, y + 0.8, z), V(0, -1, 0), h + 0.8, (t) => (t >= 1 ? 0 : r * Math.pow(1 - t, 1.25) * (1 + 0.9 * Math.pow(1 - t, 6)) * drips(t, 3, x)), col,
    { top: mix(col, 0xc8c0e0, 0.3), ao: (t) => lerp(0.55, 1.1, t), sides: seg(8, 6), rings: seg(8, 5), ...o });
}

export function column(M, x, z, h, r, col, o = {}) {
  spire(M, V(x, (o.y ?? 0) - 0.5, z), UP, h + 2, (t) => {
    const w = Math.abs(t - 0.55) * 1.9;
    return r * (0.55 + 1.5 * Math.pow(Math.min(1.2, w), 2.8)) * drips(t, 7, x);
  }, col, { sides: seg(20, 12), rings: seg(28, 14), flute: 0.13, flutes: 7, form: 0.6, ao: (t) => 0.7 + 0.35 * Math.sin(t * Math.PI), ...o });
}

/**
 * Chiseled rock block: an irregular prism with bevelled rims. Faces are mostly flat with
 * softened corners. Sits on y.
 */
export function crag(M, R, x, y, z, rx, h, rz, col, o = {}) {
  const sides = o.sides || 7, c = rgb(col), rot = o.rot ?? R() * 6.283, cr = Math.cos(rot), sr = Math.sin(rot);
  const taper = o.taper ?? 0.82, bev = o.bev ?? 0.16, tiltA = R() * 6.28, tilt = o.tilt ?? 0.18;
  const lx = (o.lean?.[0] ?? (R() - 0.5) * 0.3) , lz = (o.lean?.[1] ?? (R() - 0.5) * 0.3);
  const out = [];
  for (let i = 0; i < sides; i++) { const a = ((i + (R() - 0.5) * 0.5) / sides) * Math.PI * 2, q = 0.8 + R() * 0.3; out.push([Math.cos(a) * q, Math.sin(a) * q]); }
  // insert bevel points around each corner
  const ring = [];
  for (let i = 0; i < sides; i++) {
    const p = out[i], a = out[(i + sides - 1) % sides], b = out[(i + 1) % sides], w = 0.16;
    ring.push([lerp(p[0], a[0], w), lerp(p[1], a[1], w)], [lerp(p[0], b[0], w), lerp(p[1], b[1], w)]);
  }
  const m = ring.length, bh = Math.min(0.3, (bev * Math.min(rx, rz)) / h + 0.02);
  const prof = o.simple ? [[1.08, 0, 0.6], [taper, 1 - bh, 1.05], [taper * (1 - bev * 1.4), 1, 1.15]]
    : [[1.12, -0.05, 0.55], [1.02, 0.2, 0.82], [lerp(1, taper, 0.6) * 1.03, 0.55, 0.98], [taper, 1 - bh, 1.06], [taper * (1 - bev * 0.6), 1 - bh * 0.25, 1.18], [taper * (1 - bev * 1.6), 1, 1.15]];
  const v0 = M.n, i0 = M.ni, bulge = Array.from({ length: m }, () => 1 + (R() - 0.5) * 0.08);
  const W = (px, py, pz) => [x + px * cr + pz * sr, y + py, z - px * sr + pz * cr];
  prof.forEach(([k, t, ao], j) => {
    for (let i = 0; i < m; i++) {
      const [ux, uz] = ring[i], kk = k * (j === 2 ? bulge[i] : 1);
      const lift = (ux * Math.cos(tiltA) + uz * Math.sin(tiltA)) * tilt * Math.min(rx, rz) * Math.max(0, t);
      const p = W(ux * rx * kk + lx * h * t, t * h + lift, uz * rz * kk + lz * h * t);
      M.v(p[0], p[1], p[2], 0, 1, 0, c, ao, o.form ?? 0.7, 0, o.vein || 0, o.caus || 0);
    }
  });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < m; i++) {
    const a = v0 + j * m + i, b = v0 + j * m + ((i + 1) % m);
    M.tri(a, a + m, b); M.tri(b, a + m, b + m);
  }
  const ctr = W(lx * h, h * 1.01 + 0.02, lz * h), ci = M.v(ctr[0], ctr[1], ctr[2], 0, 1, 0, c, 1.15, o.form ?? 0.7, 0, o.vein || 0, o.caus || 0);
  const last = v0 + (prof.length - 1) * m;
  for (let i = 0; i < m; i++) M.tri(last + i, ci, last + ((i + 1) % m));
  M.smooth(v0, i0);
}

/** Rounded chiseled boulder: a sphere clipped by random planes. Centered near y. */
export function boulder(M, R, x, y, z, sx, sy, sz, col, o = {}) {
  const big = sx > 1.2, small = sx < 0.35;
  const sides = o.sides || (small ? 6 : seg(big ? 18 : 11, 7)), rings = o.rings || (small ? 4 : seg(big ? 11 : 7, 4));
  const planes = [], np = o.planes || 8;
  for (let i = 0; i < np; i++) { const a = (i / np) * 6.283 + R() * 0.8, e = i % 2 ? 0.5 + R() * 0.5 : (R() - 0.3) * 0.6; planes.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.7 + R() * 0.18]); }
  planes.push([0.1, 0.99, 0.05, 0.8]);
  const rot = o.rot ?? R() * 6.283, cr = Math.cos(rot), sr = Math.sin(rot), c = rgb(col), sd = R() * 50;
  const v0 = M.n, i0 = M.ni;
  for (let j = 0; j <= rings; j++) {
    const th = (j / rings) * Math.PI, cy = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, dx = Math.cos(a) * s, dz = Math.sin(a) * s;
      let r = 1.2;
      for (const p of planes) { const d = dx * p[0] + cy * p[1] + dz * p[2]; if (d > 0.05) { const lim = p[3] / d; const k = 0.08, hh = Math.max(k - Math.abs(r - lim), 0) / k; r = Math.min(r, lim) - hh * hh * k * 0.25; } }
      r *= 1 + (n3(dx * 1.5 + sd, cy * 1.5, dz * 1.5) - 0.5) * 0.12;
      const lx = dx * r * sx, lz = dz * r * sz, ly = cy * r * sy;
      M.v(x + lx * cr + lz * sr, y + ly, z - lx * sr + lz * cr, 0, 1, 0, c, lerp(0.6, 1.12, smooth(-0.5, 0.8, cy)), o.form ?? 0.8, 0, o.vein || 0, o.caus || 0);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    if (j > 0) M.tri(a, b, a + sides);
    if (j < rings - 1) M.tri(b, b + sides, a + sides);
  }
  M.smooth(v0, i0);
}

/** A cluster of tall rock pillars stepping back into the wall along (dx,dz). */
export function buttress(M, R, x, y, z, h, r, col, o = {}) {
  const dx = o.dx || 0, dz = o.dz || 0, n = o.n || 3;
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : i / (n - 1), side = (i - (n - 1) / 2) * r * 1.1 + (R() - 0.5) * r * 0.5;
    const back = (i === 1 ? 0.5 : 0) * r + R() * 0.4 * r;
    const hh = h * (i === 1 || n === 1 ? 1 : 0.45 + R() * 0.35), rr = r * (i === 1 ? 1 : 0.7 + R() * 0.25);
    const c = mul(col, 0.92 + R() * 0.16);
    crag(M, R, x - dz * side + dx * back, y - 0.6, z + dx * side + dz * back, rr, hh + 0.6, rr * 0.9, c, { taper: 0.7 + R() * 0.2, lean: [(R() - 0.5) * 0.12, (R() - 0.5) * 0.12], form: 0.45, vein: o.vein, caus: o.caus, tilt: 0.3 + k * 0.1 });
  }
}

/** Natural arch spanning from a to b. */
export function arch(M, a, b, rise, r, col, o = {}) {
  const A = V(...a), B = V(...b), mid = A.clone().lerp(B, 0.5); mid.y += rise * 2;
  const cv = new THREE.QuadraticBezierCurve3(A, mid, B), len = cv.getLength();
  const n = seg(24, 12), sides = seg(12, 8), v0 = M.n, i0 = M.ni, c = rgb(col);
  const S = V().subVectors(B, A).setY(0).normalize(); const side = V(-S.z, 0, S.x);
  for (let j = 0; j <= n; j++) {
    const t = j / n, p = cv.getPoint(t), T = cv.getTangent(t), Nn = V().crossVectors(side, T).normalize();
    const w = Math.abs(t - 0.5) * 2, rr = r * (0.7 + 0.7 * w * w * w);
    for (let i = 0; i < sides; i++) {
      const an = (i / sides) * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an);
      const nz = f3(ca + t * len * 0.25, sa + a[0], t * 3) - 0.5, q = rr * (1 + nz * 0.5);
      M.v(p.x + (side.x * ca * 0.9 + Nn.x * sa) * q, p.y + (side.y * ca * 0.9 + Nn.y * sa) * q, p.z + (side.z * ca * 0.9 + Nn.z * sa) * q, 0, 1, 0, c, 0.75 + 0.3 * (Nn.y * sa * 0.5 + 0.5), 0.5, 0, o.vein || 0, 0);
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < sides; i++) {
    const p = v0 + j * sides + i, q = v0 + j * sides + ((i + 1) % sides);
    M.tri(p, q, p + sides); M.tri(q, q + sides, p + sides);
  }
  M.smooth(v0, i0);
  // make sure normals face outward
  const p0 = cv.getPoint(0.5), k = (v0 + (n >> 1) * sides) * 3;
  if ((M.P[k] - p0.x) * M.N[k] + (M.P[k + 1] - p0.y) * M.N[k + 1] + (M.P[k + 2] - p0.z) * M.N[k + 2] < 0) {
    for (let t = i0; t < M.ni; t += 3) { const s = M.I[t]; M.I[t] = M.I[t + 1]; M.I[t + 1] = s; }
    M.smooth(v0, i0);
  }
  return cv;
}

/** Small glowing mushroom, emitted into the prop kit. */
export function glowcap(K, x, y, z, s, col, fx) {
  const h = s * (1.1 + K.R() * 1.1), lean = (K.R() - 0.5) * 0.6;
  K.push(x, y - 0.03, z, K.R() * 6.28, lean * 0.5, lean * 0.4);
  K.mat(0xcfc8e0, 'plain'); K.cyl(0, 0, 0, s * 0.17, s * 0.1, h, 5, { top: false, k0: 0.6 });
  K.phase = K.R();
  K.mat(col, 'plain', fx);
  K.lathe(0, h - s * 0.08, 0, [[s * 0.1, 0.02, 1.4], [s * 0.55, -s * 0.06, 1.2], [s * 0.62, s * 0.02, 1], [s * 0.45, s * 0.26, 0.7], [s * 0.2, s * 0.4, 0.6], [0, s * 0.43, 0.6]], s > 0.4 ? 10 : 7, { crease: 0.2 });
  K.phase = 0; K.pop();
}

/** Tuft of luminous cave grass. */
export function glowgrass(K, x, y, z, s, col, fx) {
  const n = 5 + ((K.R() * 4) | 0); K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const a = K.R() * 6.28, h = s * (0.6 + K.R() * 0.7), lean = 0.3 + K.R() * 0.5, ca = Math.cos(a), sa = Math.sin(a), w = s * 0.07;
    const bx = x + ca * s * 0.15, bz = z + sa * s * 0.15;
    K.mat(col, 'plain', fx);
    for (const sg of [1, -1]) {
      let prev = null;
      for (let j = 0; j <= 3; j++) {
        const t = j / 3, o = lean * h * t * t, px = bx + ca * o, py = y + h * t - h * 0.2 * t * t * lean, pz = bz + sa * o, ww = w * (1 - t * 0.9);
        K.sway = t * t * 0.05 * s;
        const l = K.v(px - sa * ww, py, pz + ca * ww, ca * sg, 0.5, sa * sg, 0, 0, 0.15 + t * 0.9), r = K.v(px + sa * ww, py, pz - ca * ww, ca * sg, 0.5, sa * sg, 0, 0, 0.15 + t * 0.9);
        if (prev) K.quad(prev[0], prev[1], r, l);
        prev = [l, r];
      }
    }
  }
  K.sway = 0; K.phase = 0;
}
