import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core.js';
import { rgb, mix, mul } from '../town/kit.js';
import { QUALITY } from '../shared.js';
import { n3, f3 } from './geo.js';

// Natural formations: crystals, stalagmites, columns, boulders and glowcaps.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(QUALITY.k, 0.6, 1.2)));

function frame(dir) {
  const Y = dir.clone().normalize();
  const X = V().crossVectors(Math.abs(Y.y) > 0.95 ? V(1, 0, 0) : UP, Y).normalize();
  const Z = V().crossVectors(X, Y);
  return { X, Y, Z };
}

/** One hexagonal crystal growing from base along dir. */
export function crystal(M, R, base, dir, len, rad, col, seed = R()) {
  const { X, Y, Z } = frame(dir), c = rgb(col), sides = 6, rot = R() * 6.28;
  const shoulder = 0.68 + R() * 0.12, tipOff = (R() - 0.5) * rad * 0.5, tipOff2 = (R() - 0.5) * rad * 0.5;
  const ring = [];
  for (let i = 0; i < sides; i++) { const a = rot + (i / sides) * Math.PI * 2; ring.push([Math.cos(a), Math.sin(a), 0.85 + R() * 0.3]); }
  const P = (i, t, k) => { const [cx, cz, s] = ring[i % sides]; return base.clone().addScaledVector(Y, t * len).addScaledVector(X, cx * rad * s * k).addScaledVector(Z, cz * rad * s * k); };
  const tip = base.clone().addScaledVector(Y, len).addScaledVector(X, tipOff).addScaledVector(Z, tipOff2);
  const nrm = (a, b, d) => { const n = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize(); const mid = a.clone().add(b).add(d).multiplyScalar(1 / 3).sub(base); mid.addScaledVector(Y, -mid.dot(Y)); if (n.dot(mid) < 0) n.negate(); return n; };
  for (let i = 0; i < sides; i++) {
    const fr = R();
    const a = P(i, -0.15, 0.8), b = P(i + 1, -0.15, 0.8), d = P(i + 1, shoulder, 1), e = P(i, shoulder, 1);
    const n = nrm(a, b, d);
    const v = (p, h, u, nn = n) => M.v(p.x, p.y, p.z, nn.x, nn.y, nn.z, c, 1, h, u, seed, fr);
    M.quad(v(a, 0, -1), v(b, 0, 1), v(d, shoulder, 1), v(e, shoulder, -1));
    const n2 = nrm(e, d, tip);
    M.otri(v(e, shoulder, -1, n2), v(d, shoulder, 1, n2), v(tip, 1.05, 0, n2));
  }
}

/** A spray of crystals. Returns the approximate center of the glow. */
export function cluster(M, R, base, dir, size, col, count = 7) {
  const { X, Y, Z } = frame(dir), seed = R();
  const n = Math.max(3, Math.round(count * clamp(QUALITY.k, 0.6, 1.2)));
  const tilt = Y.clone().addScaledVector(X, (R() - 0.5) * 0.3).addScaledVector(Z, (R() - 0.5) * 0.3).normalize();
  crystal(M, R, base, tilt, size, size * 0.17, col, seed);
  for (let i = 1; i < n; i++) {
    const a = (i / (n - 1)) * 6.283 + R() * 0.8, k = i / n;
    const out = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a));
    const len = size * lerp(0.8, 0.28, k) * (0.8 + R() * 0.4);
    const d = Y.clone().addScaledVector(out, 0.3 + k * 0.75 + R() * 0.2).normalize();
    const p = base.clone().addScaledVector(out, size * (0.1 + k * 0.22));
    const c = mix(col, R() < 0.5 ? 0xffffff : mul(col, 0.8), R() * 0.18);
    crystal(M, R, p, d, len, len * (0.18 + R() * 0.06), c, seed);
  }
  return base.clone().addScaledVector(Y, size * 0.5);
}

/**
 * Lathe-like rock body along an axis. prof(t) -> radius. Built with smooth normals.
 * o: { rough, flute, bend, ao }
 */
export function spire(M, base, dir, len, prof, col, o = {}) {
  const { X, Y, Z } = frame(dir);
  const sides = o.sides || seg(12, 7), rings = o.rings || seg(12, 6), sd = o.seed ?? base.x * 1.7 + base.z * 3.1;
  const rough = o.rough ?? 0.22, flute = o.flute ?? 0.12, c = rgb(col), top = o.top ? rgb(o.top) : c;
  const v0 = M.n, i0 = M.ni, bend = o.bend || V();
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, r0 = prof(t);
    const ctr = base.clone().addScaledVector(Y, t * len).addScaledVector(bend, t * t);
    const cc = mix(c, top, t);
    const ao = o.ao ? o.ao(t) : lerp(0.7, 1.05, smooth(0, 0.5, t));
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nz = f3(ca * 1.3 + sd, t * len * 0.45, sa * 1.3 + sd * 0.7) - 0.5;
      const fl = Math.sin(a * 5 + sd + t * 2) * flute * (1 - t * 0.6);
      const r = Math.max(0, r0 * (1 + nz * rough * 2 + fl));
      const sx = o.sx || 1;
      M.v(ctr.x + (X.x * ca * sx + Z.x * sa) * r, ctr.y + (X.y * ca * sx + Z.y * sa) * r, ctr.z + (X.z * ca * sx + Z.z * sa) * r, 0, 1, 0, cc, ao * (0.92 + nz * 0.4 + fl), 0, 0, o.vein || 0, o.caus || 0);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    // X x Z = Y, so going a -> b -> up winds outward? X cross Y = Z means (X, Z) is clockwise seen from +Y.
    M.tri(a, a + sides, b); M.tri(b, a + sides, b + sides);
  }
  M.smooth(v0, i0);
}

export function stalagmite(M, x, y, z, h, r, col, o = {}) {
  const ph = x * 3 + z;
  spire(M, V(x, y - 0.3, z), UP, h + 0.3, (t) => {
    const body = r * Math.pow(1 - t, 0.85) * (1 + 0.7 * Math.pow(1 - t, 5));
    const drip = 1 + 0.1 * Math.sin(t * 13 + ph) * (1 - t);
    return t >= 1 ? 0 : Math.max(r * 0.08 * (1 - t) + 0.02, body * drip) * (t > 0.93 ? Math.sqrt(Math.max(0, (1 - t) / 0.07)) * 0.6 + 0.4 : 1);
  }, col, { top: mix(col, 0xd8d0e8, 0.35), bend: V(Math.sin(ph) * h * 0.06, 0, Math.cos(ph) * h * 0.06), ...o });
}

export function stalactite(M, x, y, z, h, r, col, o = {}) {
  spire(M, V(x, y + 0.6, z), V(0, -1, 0), h + 0.6, (t) => (t >= 1 ? 0 : r * Math.pow(1 - t, 1.3) * (1 + 0.8 * Math.pow(1 - t, 6)) * (1 + 0.08 * Math.sin(t * 11 + x))), col,
    { top: mix(col, 0xc8c0e0, 0.3), ao: (t) => lerp(0.6, 1.1, t), sides: seg(9, 6), rings: seg(8, 5), ...o });
}

export function column(M, x, z, h, r, col, o = {}) {
  spire(M, V(x, -0.5, z), UP, h + 1.5, (t) => {
    const w = Math.abs(t - 0.55) * 2;
    return r * (0.55 + 1.3 * Math.pow(Math.min(1.2, w), 2.6)) * (1 + 0.07 * Math.sin(t * 17 + x));
  }, col, { sides: seg(16, 10), rings: seg(22, 12), flute: 0.14, ao: (t) => 0.75 + 0.3 * Math.sin(t * Math.PI), ...o });
}

/** Chiseled boulder: a sphere clipped by random planes, with softened edges. */
export function boulder(M, R, x, y, z, sx, sy, sz, col, o = {}) {
  const sides = o.sides || seg(sx > 1 ? 16 : 10, 6), rings = o.rings || seg(sx > 1 ? 10 : 6, 4);
  const planes = [];
  const np = o.planes || 7;
  for (let i = 0; i < np; i++) { const a = R() * 6.283, e = (R() - 0.25) * 1.6; planes.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.68 + R() * 0.2]); }
  planes.push([0.1, 0.99, 0.05, 0.78]);
  const rot = o.rot ?? R() * 6.283, cr = Math.cos(rot), sr = Math.sin(rot), c = rgb(col), sd = R() * 50;
  const v0 = M.n, i0 = M.ni;
  for (let j = 0; j <= rings; j++) {
    const th = (j / rings) * Math.PI, cy = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, dx = Math.cos(a) * s, dz = Math.sin(a) * s;
      let r = 1.15;
      for (const p of planes) { const d = dx * p[0] + cy * p[1] + dz * p[2]; if (d > 0.05) { const lim = p[3] / d; const k = 0.12, hh = Math.max(k - Math.abs(r - lim), 0) / k; r = Math.min(r, lim) - hh * hh * k * 0.25; } }
      r *= 1 + (n3(dx * 1.5 + sd, cy * 1.5, dz * 1.5) - 0.5) * 0.18;
      const lx = dx * r * sx, lz = dz * r * sz, ly = cy * r * sy;
      M.v(x + lx * cr + lz * sr, y + ly, z - lx * sr + lz * cr, 0, 1, 0, c, lerp(0.62, 1.1, smooth(-0.5, 0.8, cy)), 0, 0, o.vein || 0, o.caus || 0);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    if (j > 0) M.tri(a, b, a + sides);
    if (j < rings - 1) M.tri(b, b + sides, a + sides);
  }
  M.smooth(v0, i0);
}

/** Small glowing mushroom, emitted into the prop kit. */
export function glowcap(K, x, y, z, s, col, fx) {
  const h = s * (1.2 + K.R() * 0.8), lean = (K.R() - 0.5) * 0.5;
  K.push(x, y - 0.03, z, K.R() * 6.28, lean * 0.5, lean * 0.4);
  K.mat(0xcfc8e0, 'plain'); K.cyl(0, 0, 0, s * 0.16, s * 0.11, h, 5, { top: false, k0: 0.6 });
  K.phase = K.R();
  K.mat(col, 'plain', fx);
  K.lathe(0, h - s * 0.08, 0, [[s * 0.1, 0, 1.3], [s * 0.55, -s * 0.04, 1.1], [s * 0.6, s * 0.04, 0.9], [s * 0.42, s * 0.28, 0.7], [0, s * 0.4, 0.55]], 8, { crease: 0.2 });
  K.phase = 0; K.pop();
}

/** A tall chiseled rock buttress with a few stacked, slightly offset tiers. */
export function buttress(M, R, x, y, z, h, r, col, o = {}) {
  const tiers = h > 5 ? 3 : 2, sides = seg(9, 7);
  const cuts = Array.from({ length: sides }, () => 0.78 + R() * 0.4);
  let yy = y - 0.5, rr = r, ox = 0, oz = 0;
  const c = rgb(col), rot = R() * 6.28;
  for (let k = 0; k < tiers; k++) {
    const th = (h / tiers) * (0.8 + R() * 0.4) + (k ? 0.4 : 0.5);
    const v0 = M.n, i0 = M.ni, lean = (R() - 0.5) * 0.25;
    // profile: foot, body, bevel, crown
    const prof = [[1.25, 0, 0.6], [1.05, 0.18, 0.85], [0.98, 0.55, 1], [0.95, 0.86, 1.08], [0.8, 0.97, 1.15], [0.45, 1.02, 1.15], [0, 1.03, 1.15]];
    const tiltA = R() * 6.28;
    for (const [pr, pt, ao] of prof) for (let i = 0; i < sides; i++) {
      const a = rot + k * 0.3 + (i / sides) * Math.PI * 2, q = rr * pr * cuts[(i + k) % sides];
      const lift = Math.cos(a - tiltA) * rr * 0.18 * pt;
      M.v(x + ox + Math.cos(a) * q + lean * pt * rr, yy + pt * th + lift, z + oz + Math.sin(a) * q, 0, 1, 0, c, ao, 0, 0, o.vein || 0, o.caus || 0);
    }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < sides; i++) {
      const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
      M.tri(a, a + sides, b); M.tri(b, a + sides, b + sides);
    }
    M.smooth(v0, i0);
    yy += th * 0.85; rr *= 0.78; ox += (o.dx || 0) * r * 0.3 + (R() - 0.5) * r * 0.3; oz += (o.dz || 0) * r * 0.3 + (R() - 0.5) * r * 0.3;
  }
}
