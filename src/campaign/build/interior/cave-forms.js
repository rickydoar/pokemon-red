import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { rgb, mix, mul } from '../../../hd/town/kit.js';
import { QUALITY } from '../../../hd/shared.js';
import { n3 } from '../../../hd/cave/geo.js';
import { spire, crag, crystal } from '../../../hd/cave/forms.js';

// Extra formations for the campaign caves: steps, drifts, icicles, ice spires, mounds and roots.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const seg = (n, min = 4) => Math.max(min, Math.round(n * clamp(QUALITY.k, 0.6, 1.2)));

/** A local frame: +z along yaw. */
export function frame(x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    x, y, z, yaw, c, s,
    wx: (a, b) => x + a * c + b * s, wz: (a, b) => z - a * s + b * c,
    at: (a, h, b) => [x + a * c + b * s, y + h, z - a * s + b * c],
    dir: (a, h, b) => [a * c + b * s, h, -a * s + b * c],
    local: (px, pz) => { const dx = px - x, dz = pz - z; return [dx * c - dz * s, dx * s + dz * c]; },
  };
}

/** A worn slab of rock: flat top at `top`, sides down to `bot`, in frame f. */
export function slab(M, R, f, cx, cz, hw, hd, top, bot, col, o = {}) {
  const c = rgb(col), n = o.n || 16, bev = Math.min(o.bev ?? 0.08, hw * 0.3, hd * 0.3), wob = o.wob ?? 0.05, sd = R() * 50;
  const ring = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    // superellipse
    const e = o.round ?? 0.35, px = Math.sign(ca) * Math.pow(Math.abs(ca), e), pz = Math.sign(sa) * Math.pow(Math.abs(sa), e);
    const w = 1 + (n3(ca * 2 + sd, 1.3, sa * 2) - 0.5) * wob * 2;
    ring.push([px * w, pz * w]);
  }
  const rows = [[0.0, top, 1.08, 0], [1, top, 1.1, bev], [1, top - bev, 1.0, 0], [1.02, bot, 0.6, -0.03]];
  const v0 = M.n, i0 = M.ni, d0 = o.form ?? 0.6, d2 = o.d2 || 0;
  const ctr = f.at(cx, top + 0.01, cz), ci = M.v(ctr[0], ctr[1], ctr[2], 0, 1, 0, c, 1.05, d0, o.floor ?? 0, d2, 0);
  for (let r = 1; r < rows.length; r++) {
    const [k, y, ao, ins] = rows[r];
    for (const [px, pz] of ring) { const p = f.at(cx + px * (hw * k - ins), y, cz + pz * (hd * k - ins)); M.v(p[0], p[1], p[2], 0, 1, 0, c, ao, d0, r === 1 ? (o.floor ?? 0) : 0, d2, 0); }
  }
  const b = v0 + 1;
  for (let i = 0; i < n; i++) M.tri(ci, b + ((i + 1) % n), b + i);
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
    const a = b + r * n + i, q = b + r * n + ((i + 1) % n);
    M.tri(a, q, a + n); M.tri(q, q + n, a + n);
  }
  M.smooth(v0, i0);
}

/** Soft mound: snow drift or heap of earth. */
export function mound(M, R, x, y, z, rx, h, rz, col, o = {}) {
  const c = rgb(col), sides = seg(o.sides || 14, 8), rings = seg(6, 4), rot = o.rot ?? R() * 6.28, cr = Math.cos(rot), sr = Math.sin(rot), sd = R() * 40;
  const v0 = M.n, i0 = M.ni, skew = o.skew ?? 0.25;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, rr = 1 - t, prof = Math.pow(Math.sin(t * Math.PI * 0.5), 1.3) * (0.6 + 0.4 * smooth(0, 0.6, t));
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, w = 1 + (n3(Math.cos(a) * 1.2 + sd, 0.5, Math.sin(a) * 1.2) - 0.5) * 0.5;
      const lx = Math.cos(a) * rr * rx * w + skew * rx * t * 0.5, lz = Math.sin(a) * rr * rz * w;
      const ly = (j === 0 ? -0.15 : h * prof * (o.dip && t > 0.7 ? 1 - o.dip * smooth(0.7, 1, t) : 1));
      M.v(x + lx * cr + lz * sr, y + ly, z - lx * sr + lz * cr, 0, 1, 0, c, lerp(o.ao ?? 0.85, 1.05, t) * (o.dip && t > 0.8 ? 0.6 : 1), o.form ?? 1, o.floor ?? 0, o.d2 || 0, 0);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    M.tri(a, a + sides, b); if (j < rings - 1) M.tri(b, a + sides, b + sides);
  }
  M.smooth(v0, i0);
}

/** Icicle hanging from (x,y,z). */
export function icicle(M, x, y, z, len, r, col) {
  spire(M, V(x, y + 0.15, z), V(0, -1, 0), len + 0.15, (t) => (t >= 1 ? 0 : r * Math.pow(1 - t, 1.1) * (1 + 0.12 * Math.sin(t * 14 + x))), col,
    { sides: 6, rings: 5, flute: 0.05, ao: (t) => lerp(1.1, 1.5, t), top: mix(col, 0xe0f6ff, 0.6), form: 1, vein: -1 });
}

/** Sharp faceted spire of ice. */
export function iceSpire(M, R, x, y, z, h, r, col, lean = [0, 0]) {
  const c = rgb(col), tipc = mix(c, 0xd8f2ff, 0.5), sides = 5 + ((R() * 2) | 0), rot = R() * 6.28;
  const ring = Array.from({ length: sides }, (_, i) => { const a = rot + ((i + (R() - 0.5) * 0.4) / sides) * 6.283, q = 0.75 + R() * 0.45; return [Math.cos(a) * q, Math.sin(a) * q]; });
  const lv = [[-0.1, 1.15], [0.35, 0.85], [0.7, 0.45]];
  const P = (i, l) => { const [a, b] = ring[i % sides], [t, k] = lv[l]; return V(x + a * r * k + lean[0] * h * t, y + t * h, z + b * r * k + lean[1] * h * t); };
  const tip = V(x + lean[0] * h, y + h, z + lean[1] * h);
  const face = (pts, ts) => {
    const n = V().subVectors(pts[1], pts[0]).cross(V().subVectors(pts[2], pts[0])).normalize();
    const m = pts[0].clone().add(pts[1]).multiplyScalar(0.5);
    if (n.x * (m.x - x - lean[0] * h * ts[0]) + n.z * (m.z - z - lean[1] * h * ts[0]) < 0) n.negate();
    const k = 0.85 + R() * 0.3;
    const ids = pts.map((p, i) => M.v(p.x, p.y, p.z, n.x, n.y, n.z, mix(c, tipc, Math.max(0, ts[i])), k * lerp(0.75, 1.15, Math.max(0, ts[i])), 1, 0, -0.6, 0));
    M.otri(ids[0], ids[1], ids[2]); if (ids[3] !== undefined) M.otri(ids[0], ids[2], ids[3]);
  };
  for (let i = 0; i < sides; i++) {
    for (let l = 0; l < 2; l++) face([P(i, l), P(i + 1, l), P(i + 1, l + 1), P(i, l + 1)], [lv[l][0], lv[l][0], lv[l + 1][0], lv[l + 1][0]]);
    face([P(i, 2), P(i + 1, 2), tip], [0.7, 0.7, 1]);
  }
}

/** Jagged leaning spike of rock. */
export function spike(M, R, x, y, z, h, r, col, o = {}) {
  crag(M, R, x, y - 0.4, z, r, h + 0.4, r * (0.75 + R() * 0.3), mul(col, 0.9 + R() * 0.2), { sides: 6 + ((R() * 2) | 0), taper: 0.5 + R() * 0.25, tilt: 0.4, bev: 0.2, lean: o.lean || [(R() - 0.5) * 0.2, (R() - 0.5) * 0.2], form: 0.5, vein: o.vein });
}

/** Flat floe of ice floating at y. */
export function floe(M, R, x, y, z, r, col) {
  const f = frame(x, y, z, R() * 6.28);
  slab(M, R, f, 0, 0, r, r * (0.6 + R() * 0.3), 0.1 + R() * 0.1, -0.4, col, { n: 7, round: 0.9, wob: 0.3, bev: 0.05, d2: 0.1, form: 1 });
}

/** Gnarled root snaking down a wall. pts in world space. */
export function root(K, R, pts, r, col = 0x6e4c38) {
  K.mat(K.vary(col, 0.12), 'wood');
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(10);
  K.tube(cv, (t) => r * (1 - t * 0.85) * (1 + 0.15 * Math.sin(t * 20)), 6, { k: (t) => 0.7 + 0.4 * Math.sin(t * 3) });
}

/** Small cluster of crystals without the extras. */
export function chips(M, R, x, y, z, n, s, col) {
  for (let i = 0; i < n; i++) {
    const a = R() * 6.28, d = R() * s;
    crystal(M, R, V(x + Math.cos(a) * d, y - 0.03, z + Math.sin(a) * d), V(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6), s * (0.5 + R() * 0.7), s * 0.16, col);
  }
}

/** A free-standing pillar of stacked rock. */
export function pillar(M, R, x, y, z, r, h, col, ice) {
  if (ice) {
    crag(M, R, x, y - 0.3, z, r * 0.95, h, r * 0.9, col, { sides: 7, taper: 0.7, tilt: 0.5, lean: [0, 0], form: 0.5 });
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + R(); iceSpire(M, R, x + Math.cos(a) * r * 0.7, y, z + Math.sin(a) * r * 0.7, h * (0.35 + R() * 0.4), r * 0.4, col, [Math.cos(a) * 0.12, Math.sin(a) * 0.12]); }
    return;
  }
  crag(M, R, x, y - 0.3, z, r * 1.0, h * 0.45, r * 0.95, col, { sides: 8, taper: 0.85, tilt: 0.15, lean: [0, 0], form: 0.5 });
  crag(M, R, x + r * 0.08, y + h * 0.3, z, r * 0.78, h * 0.45, r * 0.75, mul(col, 1.05), { sides: 7, taper: 0.85, tilt: 0.2, lean: [0.03, 0], form: 0.5 });
  crag(M, R, x, y + h * 0.62, z - r * 0.06, r * 0.6, h * 0.4, r * 0.58, mul(col, 0.97), { sides: 6, taper: 0.7, tilt: 0.35, lean: [0, 0.03], form: 0.5 });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(); crag(M, R, x + Math.cos(a) * r * 0.75, y - 0.3, z + Math.sin(a) * r * 0.75, r * 0.42, h * (0.25 + R() * 0.3), r * 0.4, mul(col, 0.93), { sides: 6, taper: 0.7, tilt: 0.3, lean: [0, 0], form: 0.6 }); }
}

/** Overhanging lip of packed snow on a wall; (nx,nz) points into the wall. */
export function cornice(M, R, x, y, z, len, nx, nz, col) {
  const c = rgb(col), nu = 10, nv = 6, v0 = M.n, i0 = M.ni, sd = R() * 20;
  const prof = [[1.2, 0.5], [0.2, 0.42], [-0.6, 0.22], [-0.85, 0.02], [-0.7, -0.14], [0.0, -0.2], [1.2, -0.5]];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu - 0.5, e = Math.sqrt(Math.max(0, 1 - 4 * u * u)), [o, h] = prof[j], w = 0.8 + n3(u * 5 + sd, j, 1) * 0.4;
    const oo = o < 0 ? o * e * w : o, s = u * len;
    M.v(x - nz * s + nx * oo, y + h * (0.3 + 0.7 * e), z + nx * s + nz * oo, 0, 1, 0, c, j < 4 ? 1.05 : 0.7, 1, 0, j < 4 ? 1 : 0.2, 0);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * (nu + 1) + i; M.tri(a, a + 1, a + nu + 1); M.tri(a + 1, a + nu + 2, a + nu + 1); }
  M.smooth(v0, i0);
  // make sure faces point outward
  const mid = v0 + 1 * (nu + 1) + 5;
  if (M.N[mid * 3 + 1] < 0) { for (let t = i0; t < M.ni; t += 3) { const q = M.I[t]; M.I[t] = M.I[t + 1]; M.I[t + 1] = q; } M.smooth(v0, i0); }
}
