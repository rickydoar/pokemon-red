import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../../core.js';
import { QUALITY } from '../../../../hd/shared.js';
import { rgb, mix } from '../../../../hd/town/kit.js';
import { n3, f3 } from '../../../../hd/cave/geo.js';
import { boulder } from '../../../../hd/cave/forms.js';

// Ice formations. Vertex data: snow, floor, glow, flow (negative for stone).

export const ICE = { deep: 0x1e4cb8, blue: 0x2f78e0, cyan: 0x40b4f4, pale: 0x88d0ff, white: 0xd0ecff, violet: 0x6a70e8, teal: 0x40c8d8 };
export const GEM = { ice: 0x40c0ff, azure: 0x3a78ff, aqua: 0x30e8d8, silver: 0x90c0ff, violet: 0xa080ff, rose: 0xff90d8, mint: 0x70ffc0 };

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), DOWN = V(0, -1, 0);
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(QUALITY.k, 0.6, 1.2)));

function frame(dir) {
  const Y = dir.clone().normalize();
  const X = V().crossVectors(Math.abs(Y.y) > 0.95 ? V(1, 0, 0) : UP, Y).normalize();
  return { X, Y, Z: V().crossVectors(X, Y) };
}

/** Rewrites the vertex data of everything added since v0. */
export function dress(M, v0, { snow = 0.6, glow = 0, flow = 0 } = {}) {
  for (let i = v0; i < M.n; i++) { const o = i * 4; M.D[o] = snow; M.D[o + 1] = 0; M.D[o + 2] = glow; M.D[o + 3] = flow; }
}

/**
 * Swept body along a path. at(t) -> Vector3 centre; prof(t) -> radius. o.flat squashes the section.
 */
export function body(M, at, prof, col, o = {}) {
  const sides = o.sides || seg(12, 7), rings = o.rings || seg(12, 6);
  const c0 = rgb(col), c1 = rgb(o.top ?? col), p0 = at(0), sd = (o.seed ?? p0.x * 1.7 + p0.z * 3.1) % 97;
  const rough = o.rough ?? 0.18, flute = o.flute ?? 0.1, nf = o.flutes || 6, flat = o.flat ?? 1, twist = o.twist || 0;
  const v0 = M.n, i0 = M.ni;
  let X = null;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, c = at(t), Y = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize();
    if (!X) X = o.side ? o.side.clone() : frame(Y).X;
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    const Z = V().crossVectors(X, Y), r0 = prof(t), cc = mix(c0, c1, t);
    const ao = o.ao ? o.ao(t) : lerp(0.7, 1.05, smooth(0, 0.5, t));
    const glow = typeof o.glow === 'function' ? o.glow(t) : o.glow || 0;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + twist * t, ca = Math.cos(a), sa = Math.sin(a);
      const nz = f3(ca * 1.3 + sd, t * (o.len || 6) * 0.35, sa * 1.3 + sd * 0.7) - 0.5;
      const fl = Math.sin(a * nf + sd + t * 1.2) * flute;
      const r = Math.max(0, r0 * (1 + nz * rough * 2 + fl));
      const u = ca * r, w = sa * r * flat;
      M.v(c.x + X.x * u + Z.x * w, c.y + X.y * u + Z.y * w, c.z + X.z * u + Z.z * w, 0, 1, 0, cc, ao * (0.95 + nz * 0.4 + fl * 1.4), o.snow ?? 0.5, 0, glow, o.flow ?? 0.6);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides);
    M.tri(a, a + sides, b); M.tri(b, a + sides, b + sides);
  }
  M.smooth(v0, i0);
}
const line = (base, dir, len, bend) => { const d = dir.clone().normalize(); return (t) => { const p = base.clone().addScaledVector(d, t * len); if (bend) p.addScaledVector(bend, t * t); return p; }; };
const ripple = (t, n, ph, k = 0.08) => 1 + k * Math.sin((t * n + ph) * 6.283) * (1 - t * 0.6);

/** Hanging icicle, rooted at y. */
export function icicle(M, x, y, z, len, r, o = {}) {
  const big = len > 2.2, ph = (x * 1.3 + z * 0.7) % 1, root = Math.min(0.4, len * 0.4);
  body(M, line(V(x, y + root, z), DOWN, len + root), (t) => (t >= 1 ? 0 : r * Math.pow(1 - t, 1.15) * (1 + 0.7 * Math.pow(1 - t, 7)) * ripple(t, 2 + len * 1.5, ph, 0.1)),
    o.col || ICE.blue, { top: o.top || ICE.pale, sides: big ? seg(9, 6) : 5, rings: big ? seg(10, 6) : 4, rough: big ? 0.15 : 0.08, flute: big ? 0.1 : 0, len, snow: 0, glow: o.glow ?? ((t) => 0.1 + t * 0.5), flow: 0.8, ao: (t) => lerp(0.6, 1.15, t) });
}

/** Rising ice spike. */
export function spike(M, x, y, z, h, r, o = {}) {
  const ph = (x * 3 + z) % 1, bend = o.bend || V(Math.sin(x * 2) * h * 0.06, 0, Math.cos(z * 2) * h * 0.06);
  body(M, line(V(x, y - 0.3, z), o.dir || UP, h + 0.3, bend), (t) => (t >= 1 ? 0 : r * Math.pow(1 - t, 0.85) * (1 + 0.7 * Math.pow(1 - t, 5)) * ripple(t, 2.5 + h, ph)),
    o.col || ICE.deep, { top: o.top || ICE.cyan, sides: seg(h > 2 ? 11 : 8, 6), rings: seg(h > 2 ? 12 : 7, 5), len: h, flute: 0.1, snow: o.snow ?? 0.6, glow: o.glow ?? ((t) => 0.05 + t * 0.35), flow: 0.7 });
}

/** Floor-to-ceiling column. */
export function pillar(M, x, y, z, h, r, o = {}) {
  body(M, line(V(x, y - 0.5, z), UP, h + 2), (t) => r * (0.55 + 1.4 * Math.pow(Math.min(1.2, Math.abs(t - 0.55) * 1.9), 2.6)) * ripple(t, 8, x, 0.06),
    o.col || ICE.blue, { top: o.top || ICE.deep, sides: seg(o.sides || 18, 10), rings: seg(o.rings || 24, 12), len: h, flute: o.flute ?? 0.14, flutes: o.flutes || 8, twist: o.twist || 0, rough: 0.16, snow: 0.6, glow: o.glow ?? ((t) => 0.1 + 0.3 * Math.sin(t * Math.PI)), flow: 0.8, ao: (t) => 0.7 + 0.35 * Math.sin(t * Math.PI) });
}

/** Soft mound of snow. */
export function drift(M, x, y, z, rx, h, rz, rot = 0) {
  const sides = seg(16, 10), rings = 6, cr = Math.cos(rot), sr = Math.sin(rot), c = rgb(0xa8c0e8), v0 = M.n, i0 = M.ni, sd = x * 0.7 + z;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, k = 1 - t, hh = h * smooth(0, 1, t) - 0.12 * (1 - t);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, w = 1 + (n3(Math.cos(a) + sd, 1.5, Math.sin(a)) - 0.5) * 0.6;
      const lx = Math.cos(a) * rx * k * w + t * rx * 0.15, lz = Math.sin(a) * rz * k * w;
      M.v(x + lx * cr + lz * sr, y + hh, z - lx * sr + lz * cr, 0, 1, 0, c, lerp(0.95, 1.08, t), 1, 1, 0, 0);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = v0 + j * sides + i, b = v0 + j * sides + ((i + 1) % sides); M.tri(a, a + sides, b); M.tri(b, a + sides, b + sides); }
  M.smooth(v0, i0);
}

/** Rounded lump of ice or stone. */
export function lump(M, R, x, y, z, sx, sy, sz, col = ICE.blue, o = {}) {
  const v0 = M.n; boulder(M, R, x, y, z, sx, sy, sz, col, o);
  dress(M, v0, { snow: o.snow ?? 0.75, glow: o.glow || 0, flow: o.stone ? -1 : o.flow ?? 0.2 });
}

/**
 * Faceted slab of ice: a leaning prism with a slanted crown. Flat-shaded faces with softened edges.
 */
export function slab(M, R, x, y, z, rx, h, rz, o = {}) {
  const n = o.sides || 6, rot = o.rot ?? R() * 6.283, cr = Math.cos(rot), sr = Math.sin(rot);
  const taper = o.taper ?? 0.7, [lx, lz] = o.lean || [(R() - 0.5) * 0.2, (R() - 0.5) * 0.2], tiltA = R() * 6.28, tilt = o.tilt ?? 0.5;
  const c0 = rgb(o.col || ICE.deep), c1 = rgb(o.top || ICE.cyan), glow = o.glow ?? 0.15, snow = o.snow ?? 0.7;
  const ring = Array.from({ length: n }, (_, i) => { const a = ((i + (R() - 0.5) * 0.4) / n) * 6.283, q = 0.8 + R() * 0.35; return [Math.cos(a) * q, Math.sin(a) * q]; });
  const P = (i, t, k) => {
    const [ux, uz] = ring[i % n], lift = (ux * Math.cos(tiltA) + uz * Math.sin(tiltA)) * tilt * Math.min(rx, rz) * t;
    const px = ux * rx * k + lx * h * t, pz = uz * rz * k + lz * h * t;
    return V(x + px * cr + pz * sr, y + t * h + lift, z - px * sr + pz * cr);
  };
  const rows = [[-0.05, 1.1], [0.45, lerp(1, taper, 0.45) * 1.04], [0.93, taper], [1, taper * 0.82]];
  const G = rows.map(([t, k]) => ring.map((_, i) => P(i, t, k)));
  const ctr = V(x + (lx * cr + lz * sr) * h, y + h * 1.02, z + (-lx * sr + lz * cr) * h);
  const face = (pts, ts, out) => {
    const nn = V().subVectors(pts[1], pts[0]).cross(V().subVectors(pts[2], pts[0])).normalize();
    const mid = pts.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / pts.length);
    if (nn.dot(out || mid.clone().sub(V(x + (ctr.x - x) * ts[0], mid.y, z + (ctr.z - z) * ts[0]))) < 0) nn.negate();
    const id = pts.map((p, i) => { const t = Math.max(0, ts[i]); const m = V(p.x - x, 0, p.z - z).normalize(); const q = out ? nn : nn.clone().lerp(m, 0.25).normalize(); return M.v(p.x, p.y, p.z, q.x, q.y, q.z, mix(c0, c1, t), lerp(0.65, 1.1, t), snow, 0, glow * (0.5 + t), o.flow ?? 0.3); });
    for (let i = 1; i < id.length - 1; i++) M.otri(id[0], id[i], id[i + 1]);
  };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = rows[j][0], b = rows[j + 1][0];
    face([G[j][i], G[j][k], G[j + 1][k], G[j + 1][i]], [a, a, b, b]);
  }
  for (let i = 0; i < n; i++) face([G[3][i], G[3][(i + 1) % n], ctr], [1, 1, 1], UP);
}

/** A cluster of slabs stepping back into the wall along (dx, dz). */
export function seracs(M, R, x, y, z, h, r, dx, dz, o = {}) {
  const n = o.n || 3;
  for (let i = 0; i < n; i++) {
    const mid = i === 0, s = mid ? 0 : (i % 2 ? 1 : -1) * r * (0.9 + R() * 0.5), back = mid ? r * 0.4 : -R() * r * 0.5;
    const hh = mid ? h : h * (0.4 + R() * 0.35), rr = mid ? r : r * (0.6 + R() * 0.3);
    slab(M, R, x - dz * s + dx * back, y - 0.6, z + dx * s + dz * back, rr, hh + 0.6, rr * 0.85, { taper: 0.25 + R() * 0.4, lean: [-dx * 0.06 + (R() - 0.5) * 0.16, -dz * 0.06 + (R() - 0.5) * 0.16], tilt: 1.3, ...o });
  }
}

/**
 * Frozen waterfall. (x, z) is the lip at height `top`; it pours toward (dx, dz) down to `foot`.
 * A mass of fused, swollen columns of ice that steps down in tiers to a rounded apron.
 */
export function frozenFall(M, R, x, z, top, foot, w, dx, dz, o = {}) {
  const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  const sx = -dz, sz = dx, reach = o.reach ?? 1.4, H = top - foot;
  const c0 = o.col || ICE.cyan, c1 = o.top || ICE.pale, glow = o.glow ?? 0.4, deep = mix(c0, ICE.deep, 0.7);
  const at = (u, out, y) => V(x + sx * u + dx * out, y, z + sz * u + dz * out);
  const side = V(sx, 0, sz);
  // one column of the cascade, from its lip down to the floor
  const col = (u, h, r, fw, k) => {
    const ph = R() * 6, tiers = 2 + ((R() * 3) | 0), lean = (R() - 0.5) * 0.4;
    body(M, (t) => at(u * (0.8 + t * 0.45) + lean * t, fw - 1.6 * (1 - smooth(0, 0.12, t)) + Math.sqrt(t) * reach + Math.pow(smooth(0.7, 1, t), 2) * 0.9, lerp(foot + h + 0.4, foot - 0.4, t)),
      (t) => {
        const f = (t * tiers + ph) % 1, swell = 1 + 0.28 * Math.sin(f * Math.PI) * (1 - f * 0.3);
        return r * (t < 0.04 ? 0.3 + t * 17 : 1) * (0.75 + t * 0.5) * swell * (1 + Math.pow(smooth(0.75, 1, t), 2) * 0.9) * ripple(t, h * 1.3, ph, 0.06);
      },
      mix(c0, c1, k * 0.6), { top: mix(deep, c0, k * 0.5), side, flat: 0.8, sides: seg(12, 8), rings: seg(Math.round(h * 3), 12), len: h, rough: 0.14, flute: 0.16, flutes: 7,
        snow: 0.55, glow: (t) => glow * (0.4 + k * 1.2) * (1.3 - t * 0.7), flow: 1, ao: (t) => lerp(1.05, 0.65, t) });
  };
  // back row, tallest in the middle
  const n = Math.max(4, Math.round(w / 0.9));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5, k = 1 - Math.abs(u) * 2;
    col(u * w + (R() - 0.5) * 0.3, H * (0.72 + 0.28 * k + (R() - 0.5) * 0.08), 0.55 + R() * 0.35, -Math.abs(u) * 1.5 + R() * 0.4, R() * 0.6);
  }
  // shorter, brighter columns in front
  const m = Math.max(3, Math.round(w / 1.3)) + (o.tiers > 2 ? 1 : 0);
  for (let i = 0; i < m; i++) {
    const u = (i + 0.5) / m - 0.5 + (R() - 0.5) * 0.1, h = H * (0.25 + R() * 0.4);
    col(u * w * 1.05, h, 0.45 + R() * 0.35, 0.9 + R() * 0.6, 0.6 + R() * 0.4);
  }
  // icicle fringes hanging off the shoulders
  for (let i = 0, q = seg(Math.round(w * 5), 8); i < q; i++) {
    const u = (R() - 0.5) * w, y = foot + H * (0.3 + R() * 0.55), t = 1 - (y - foot) / H, len = 0.5 + R() * 1.6;
    const p = at(u, Math.sqrt(t) * reach + 0.75 - Math.abs(u / w) * 1.5, y);
    icicle(M, p.x, p.y, p.z, len, 0.07 + len * 0.08, { col: c0, top: c1, glow: glow * 1.3 });
  }
  // apron
  for (let i = 0; i < 8; i++) {
    const u = (i / 7 - 0.5) * w * 1.3, p = at(u, reach + 1.6 + R() * 1.0 - Math.abs(u / w), foot), s = 0.6 + R() * 0.7;
    lump(M, R, p.x, foot - 0.05, p.z, s * 1.4, s * 0.45, s, mix(c0, ICE.blue, 0.4), { snow: 0.45, glow: glow * 0.7, flow: 0.5 });
    if (i % 2) spike(M, p.x + dx * 0.4, foot, p.z + dz * 0.4, 0.6 + R() * 1.4, 0.2 + R() * 0.15, { col: ICE.blue, top: c1, glow });
  }
  return at(0, reach + 2, foot);
}

/** Arch between two floor points. */
export function arch(M, a, b, h, r, o = {}) {
  const A = V(a[0], -0.5, a[1]), B = V(b[0], -0.5, b[1]), side = B.clone().sub(A).normalize(), nrm = V(-side.z, 0, side.x);
  const peak = o.peak || 0;
  const at = (t) => { const s = Math.sin(t * Math.PI), p = A.clone().lerp(B, 0.5 - Math.cos(t * Math.PI) * 0.5); p.y = -0.5 + (h + 0.5) * Math.pow(s, 0.8) + peak * Math.pow(1 - Math.abs(t * 2 - 1), 3); return p; };
  body(M, at, (t) => r * (0.7 + 0.9 * Math.pow(Math.abs(t * 2 - 1), 3)) * ripple(t, 10, a[0], 0.08), o.col || ICE.blue,
    { side: nrm, sides: seg(12, 8), rings: seg(28, 14), len: h * 2, flute: 0.12, snow: 0.7, glow: o.glow ?? 0.25, flow: 0.5, ao: () => 1 });
  return at;
}

/** Curved feather blade of ice, from base along dir, bending by `bend`. */
export function blade(M, base, dir, len, r, bend, side, o = {}) {
  body(M, line(base, dir, len, bend), (t) => (t >= 1 ? 0 : r * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.8), o.col || ICE.blue,
    { top: o.top || ICE.pale, side, flat: 0.35, sides: 8, rings: seg(12, 7), rough: 0.06, flute: 0.08, flutes: 4, len, snow: 0.2, glow: o.glow ?? ((t) => 0.2 + t * 0.7), flow: 0.6, ao: (t) => lerp(0.7, 1.15, t) });
}
