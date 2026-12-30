import * as THREE from 'three';
import { lerp, smooth, clamp } from '../../../../../core.js';
import { rgb, mix, mul, curve } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { n3, f3 } from '../../../../../hd/cave/geo.js';
import { crag, boulder, spire } from '../../../../../hd/cave/forms.js';
import { TFX } from './mats.js';

// Rock formations of Rock Tunnel. Vertices written here use aD.x < 0 (see mats.js).

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const seg = (n, min = 6) => Math.max(min, Math.round(n * clamp(QUALITY.k, 0.6, 1.2)));

/** Marks vertices added since v0 as a sculpted form. */
export function own(M, v0, { form = 0.6, lichen = 0, wet = 0 } = {}) {
  for (let i = v0; i < M.n; i++) {
    const o = i * 4; M.D[o] = -form;
    M.D[o + 2] = typeof lichen === 'function' ? lichen(M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]) : lichen;
    M.D[o + 3] = wet;
  }
}

/** Stack of granite blocks filling a pillar cut-out. */
export function stack(C, x, z, r, h, col) {
  const M = C.forms, v0 = M.n, R = C.R;
  crag(M, R, x, -0.4, z, r * 1.05, h * 0.45, r, col, { taper: 0.85, lean: [0.02, 0], tilt: 0.12, sides: 8 });
  crag(M, R, x + 0.1, h * 0.45 - 0.7, z - 0.1, r * 0.78, h * 0.35, r * 0.74, mul(col, 1.06), { taper: 0.85, lean: [-0.04, 0.03], tilt: 0.15, sides: 7 });
  crag(M, R, x - 0.1, h * 0.8 - 1.0, z, r * 0.55, h * 0.3, r * 0.5, mul(col, 0.96), { taper: 0.7, lean: [0.06, -0.02], tilt: 0.3, sides: 6 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + R() * 0.5, d = r * 0.8;
    crag(M, R, x + Math.cos(a) * d, -0.3, z + Math.sin(a) * d, r * 0.38, h * (0.15 + R() * 0.25), r * 0.36, mul(col, 0.9 + R() * 0.15), { taper: 0.75, lean: [0, 0], tilt: 0.3 });
  }
  own(M, v0, { form: 0.5, lichen: (px, py, pz) => (1 - smooth(0.5, 3, py)) * smooth(0.45, 0.6, n3(px * 0.6, py * 0.5, pz * 0.6)) });
}

/** Flowstone column, waisted and broken off at the top. */
export function column(C, x, z, r, h, col) {
  const M = C.forms, v0 = M.n;
  spire(M, V(x, -0.4, z), V(0, 1, 0), h, (t) => {
    if (t >= 1) return 0;
    const body = r * (0.62 + 0.5 * Math.pow(1 - t, 3) + 0.12 * Math.sin(t * 9) * (1 - t)) * (1 + 0.06 * Math.sin(t * 40));
    return body * (t > 0.85 ? Math.sqrt(Math.max(0, (1 - t) / 0.15)) * 0.6 + 0.4 * (1 - (t - 0.85) / 0.15) : 1);
  }, col, { sides: seg(18, 12), rings: seg(22, 12), flute: 0.14, flutes: 7, top: mix(col, 0xc8b8a0, 0.35), ao: (t) => lerp(0.65, 1.08, smooth(0, 0.4, t)) });
  own(M, v0, { form: 0.8, wet: 0.3, lichen: (px, py, pz) => (1 - smooth(0.3, 2.5, py)) * smooth(0.5, 0.62, n3(px * 0.7, 1, pz * 0.7)) });
}

/** Overhanging lip of rock with dripstone teeth. (dx, dz) points out over the floor. */
export function overhang(C, x, y, z, dx, dz, w, reach, col, teeth = 5) {
  const M = C.forms, v0 = M.n, rot = Math.atan2(dx, dz);
  boulder(M, C.R, x + dx * reach * 0.3, y + 0.5, z + dz * reach * 0.3, w, 0.9, reach * 0.9 + 0.8, col, { rot, sides: 14, rings: 8 });
  const tips = [];
  for (let i = 0; i < teeth; i++) {
    const u = (i / Math.max(1, teeth - 1) - 0.5) * 1.5 * w, o = reach * C.r(0.55, 1.05) * (1 - Math.abs(u) / w * 0.4);
    const px = x + dx * o - dz * u, pz = z + dz * o + dx * u, h = C.r(0.7, 1.6);
    spire(M, V(px, y + 0.3, pz), V(0, -1, 0), h + 0.3, (t) => (t >= 1 ? 0 : 0.26 * Math.pow(1 - t, 1.2) * (1 + 0.8 * Math.pow(1 - t, 5))), col, { top: mix(col, 0xc8b8a0, 0.25), sides: 7, rings: 6, ao: (t) => lerp(0.6, 1.1, t) });
    tips.push([px, y - h, pz]);
  }
  own(M, v0, { form: 0.7, wet: 0.35 });
  return tips;
}

/**
 * A huge bore gouged into the rock. The mouth at (x, z) leans back so its dark throat shows from
 * above, ringed by scored ridges; the tube dives along (dx, dz) under a heavy hood of rock.
 */
export function bore(C, B, col) {
  const M = C.forms, { x, z, dx, dz, r, len, bend } = B, sx = -dz, sz = dx;
  const nu = seg(40, 24), nv = seg(16, 10), c = rgb(col), inner = rgb(0xa39280);
  const tilt = 0.62, cy = r * Math.cos(tilt) * 0.92;
  // centre line and the frame of each ring
  const frameAt = (t) => {
    const k = smooth(0, 0.7, t), a = lerp(tilt, 0.15, k), d = t * len, b = bend * t * t;
    return { x: x + dx * d + sx * b, y: cy - Math.sin(tilt) * Math.min(d, 5) * 0.55 - t, z: z + dz * d + sz * b, c: Math.cos(a), s: Math.sin(a) };
  };
  const pt = (t, a, k, push = 0) => {
    const F = frameAt(Math.max(0, t)), ca = Math.cos(a) * r * k, sa = Math.sin(a) * r * k, f = sa * F.s + push + Math.min(0, t) * len;
    return [F.x + sx * ca + dx * f, F.y + sa * F.c, F.z + sz * ca + dz * f];
  };
  const skin = (rows, f, inward) => {
    const v0 = M.n, i0 = M.ni;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= nu; i++) { const [p, cc, k, form] = f(j, (i / nu) * Math.PI * 2); M.v(p[0], p[1], p[2], 0, 1, 0, cc, k, form, 0, 0, 0); }
    // decide winding on a quad near the crown, midway along
    const jm = rows >> 1, A = (v0 + jm * (nu + 1) + (nu >> 2)) * 3, Bq = A + 3, Cq = A + (nu + 1) * 3, P = M.P, o = f.mid;
    const ux = P[Bq] - P[A], uy = P[Bq + 1] - P[A + 1], uz = P[Bq + 2] - P[A + 2], wx = P[Cq] - P[A], wy = P[Cq + 1] - P[A + 1], wz = P[Cq + 2] - P[A + 2];
    const toC = (uy * wz - uz * wy) * (o[0] - P[A]) + (uz * wx - ux * wz) * (o[1] - P[A + 1]) + (ux * wy - uy * wx) * (o[2] - P[A + 2]);
    const flip = inward ? toC < 0 : toC > 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < nu; i++) {
      const a = v0 + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      if (flip) { M.tri(a, e, b); M.tri(a, d, e); } else { M.tri(a, b, e); M.tri(a, e, d); }
    }
    M.smooth(v0, i0);
  };
  const throat = (j, a) => {
    const t = j / nv, g = Math.sin(a * 8 + t * 10 + n3(a * 2, t * 3, x) * 3), ring = Math.sin(t * 26 + a);
    const lump = (f3(Math.cos(a) * 1.3 + x, Math.sin(a) * 1.3, t * 4) - 0.5) * 0.3 * smooth(0, 0.3, t);
    const k = (1 + g * 0.05 + ring * 0.04 + lump - t * 0.15) * (j === nv ? 0.05 : 1);
    return [pt(t, a, k), inner, Math.max(0.01, Math.pow(1 - smooth(0, 0.8, t), 1.5) * (0.9 + g * 0.4 + ring * 0.25)), -0.8];
  };
  throat.mid = pt(0.5, 0, 0);
  skin(nv, throat, true);
  // scored collar, then the hood
  const prof = [[0, 1.0, 0, 0.85], [0, 1.07, -0.3, 1.2], [0, 1.15, -0.15, 0.75], [0, 1.24, -0.4, 1.15], [0, 1.34, -0.1, 0.85], [0.03, 1.46, 0.3, 1.05], [0.15, 1.6, 0.6, 1], [0.4, 1.7, 0.8, 0.9], [0.7, 1.7, 1, 0.8], [1, 1.5, 1.5, 0.7], [1, 0.8, 3.5, 0.6], [1, 0.02, 4, 0.6]];
  const hood = (j, a) => {
    const [t, k, push, ao] = prof[j], ca = Math.cos(a), sa = Math.sin(a), g = j < 6 ? Math.sin(a * 8 + n3(a * 2, 0, x) * 3) : 0;
    const wob = (f3(ca * 1.6 + x, sa * 1.6 + t * 3 + j * 0.1, z) - 0.5) * 0.5 * smooth(1, 6, j);
    const p = pt(t, a, k + wob + g * 0.03 * Math.min(1, j), push + (g * 0.15 + wob) * Math.min(1, j));
    if (j > 5 && sa < 0) p[1] -= -sa * 3;
    return [p, j < 5 ? mix(c, inner, 0.5) : c, ao + g * 0.25, j < 5 ? -0.7 : -0.3];
  };
  hood.mid = pt(0.15, 0, 0, 0.6);
  skin(prof.length - 1, hood, false);
  // broken blocks around the brow tie the bore into the wall
  const v1 = M.n;
  for (let i = 0; i < 7; i++) {
    const a = lerp(-0.1, Math.PI + 0.1, i / 6) + C.r(-0.15, 0.15), p = pt(0.08, a, 1.5, 0.8), s = C.r(1.1, 1.8);
    boulder(M, C.R, p[0], p[1], p[2], s * 1.2, s, s, mul(c, C.r(0.9, 1.05)), { sides: 10, rings: 6 });
  }
  own(M, v1, { form: 0.4 });
  // spoil heaped beside the sill
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const o = s * r * C.r(0.8, 1.4), d = C.r(-3.6, -1.2);
    C.stone(x + dx * d + sx * o, z + dz * d + sz * o, C.r(0.2, 0.65), col);
  }
}

/** One shed segment of a great stone serpent: a faceted husk, hollow where it split. */
export function husk(C, x, z, r, o = {}) {
  const M = r > 0.9 ? C.forms : C.decor, col = rgb(o.col ?? 0x8c8986), R = C.R;
  const nu = 10, nv = 5, y = C.ground(x, z) + r * (o.lift ?? 0.3);
  const yaw = o.yaw ?? R() * 6.28, pitch = o.pitch ?? C.r(0.2, 0.9), open = o.open ?? 1.0;
  const ax = V(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
  const X = V().crossVectors(ax, V(0, 1, 0)).normalize(), Y = V().crossVectors(X, ax), O = V(x, y, z);
  const jag = Array.from({ length: nu }, (_, i) => (i % 3 === 0 ? 0.3 : i % 3 === 1 ? -0.15 : 0.05) + C.r(-0.1, 0.1));
  const G = [];
  for (let j = 0; j <= nv; j++) {
    const row = [];
    for (let i = 0; i < nu; i++) {
      const t = j / nv, a = ((i + C.r(-0.15, 0.15)) / nu) * 6.2832, th = lerp(open + jag[i], Math.PI, t), w = j === nv ? 1 : 1 + C.r(-0.09, 0.09);
      row.push(V().addScaledVector(ax, Math.cos(th) * 0.85 * w).addScaledVector(X, Math.sin(th) * Math.cos(a) * w).addScaledVector(Y, Math.sin(th) * Math.sin(a) * w));
    }
    G.push(row);
  }
  const W = (j, i, s) => O.clone().addScaledVector(G[j][i % nu], r * s);
  const tri = (a, b, c, k, out) => {
    const n = V().subVectors(b, a).cross(V().subVectors(c, a)); if (n.lengthSq() < 1e-10) return; n.normalize();
    if (n.dot(out) < 0) n.negate();
    M.otri(...[a, b, c].map((p) => M.v(p.x, p.y, p.z, n.x, n.y, n.z, col, k * lerp(0.7, 1.1, smooth(-0.2, r * 1.2, p.y)), -1, 0, 0, 0)));
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const out = G[j][i].clone().add(G[j + 1][(i + 1) % nu]), k = C.r(0.88, 1.12);
    for (const [s, kk, n] of [[1, k, out], [0.8, lerp(0.55, 0.25, j / nv), out.clone().negate()]]) {
      const a = W(j, i, s), b = W(j, i + 1, s), c = W(j + 1, i + 1, s), d = W(j + 1, i, s);
      tri(a, b, c, kk, n); tri(a, c, d, kk, n);
    }
    if (j === 0) { const a = W(0, i, 1), b = W(0, i + 1, 1), c = W(0, i + 1, 0.8), d = W(0, i, 0.8); tri(a, b, c, 1.3, ax); tri(a, c, d, 1.3, ax); }
  }
}

/** Curved flakes broken off a husk. */
export function flakes(C, x, z, n, spread = 1.5) {
  for (let i = 0; i < n; i++) {
    const a = C.r(0, 6.28), d = C.r(0.3, 1) * spread, s = C.r(0.12, 0.32);
    const v0 = C.small.n, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    boulder(C.small, C.R, px, C.ground(px, pz) + 0.03, pz, s * 1.3, s * 0.35, s, 0x8a8680, { planes: 5 });
    own(C.small, v0, { form: 0.8 });
  }
}

/** Tall glowcap with a bell or parasol cap. */
export function glowcap(C, x, z, h, r, col, o = {}) {
  const y = C.ground(x, z) - 0.15, [lx, lz] = o.lean || [0, 0], bell = o.bell ?? false;
  const top = [x + lx * h, y + h, z + lz * h];
  const build = (K) => {
    const stem = curve([[x, y, z], [x + lx * h * 0.1, y + h * 0.4, z + lz * h * 0.1], [x + lx * h * 0.55, y + h * 0.75, z + lz * h * 0.55], top], 8);
    const n = h > 2 ? seg(16, 10) : 10;
    K.phase = K.R();
    K.mat(mix(0xd8ccb8, col, 0.25), 'plain', TFX.dim);
    K.tube(stem, (t) => r * (0.13 + 0.16 * Math.pow(1 - t, 4)), h > 2 ? 10 : 6, { k: (t) => 0.45 + t * 0.7 });
    K.push(top[0], top[1], top[2], Math.atan2(lx, lz), Math.hypot(lx, lz) * 0.9);
    K.mat(mix(col, 0xffffff, 0.35), 'plain', TFX.soft);
    K.lathe(0, 0, 0, [[r * 0.12, -r * 0.05, 1.1], [r * 0.6, -r * 0.04, 0.95], [r * 0.98, -r * 0.14, 0.8]], n);
    const prof = bell
      ? [[r * 0.98, -r * 0.14, 1.15], [r * 1.02, -r * 0.05, 1.1], [r * 0.8, r * 0.2, 0.75], [r * 0.62, r * 0.6, 0.55], [r * 0.4, r * 0.95, 0.45], [r * 0.15, r * 1.12, 0.42], [0, r * 1.15, 0.42]]
      : [[r * 0.98, -r * 0.14, 1.15], [r * 1.05, -r * 0.06, 1.1], [r * 0.95, r * 0.1, 0.8], [r * 0.7, r * 0.3, 0.58], [r * 0.4, r * 0.42, 0.48], [r * 0.15, r * 0.5, 0.5], [0, r * 0.52, 0.5]];
    K.mat(mul(col, 0.85), 'plain', TFX.soft); K.lathe(0, 0, 0, prof, n, { crease: 0.3 });
    if (h > 1.5) {
      K.mat(mix(col, 0xffffff, 0.6), 'plain', TFX.soft);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + K.R(), j = 2 + (i % 3), [pr, py] = prof[j], [qr, qy] = prof[j + 1], t = 0.3 + K.R() * 0.4, s = r * (0.06 + K.R() * 0.05);
        K.push(Math.cos(a) * lerp(pr, qr, t), lerp(py, qy, t), Math.sin(a) * lerp(pr, qr, t), -a, 0, -Math.atan2(qy - py, pr - qr));
        K.ball(0, 0, 0, s, s * 0.35, s, 6, 3); K.pop();
      }
    }
    K.pop(); K.phase = 0;
    C.halo(top[0], top[1], top[2], r * 2, col, 0.13);
  };
  if (h > 1.8) C.group(x, z, 1, build); else build(C.K);
  if (o.power !== 0) C.lightAt(top[0], Math.min(top[1], 3), top[2], col, o.power ?? 0.5 + r * 0.35, o.reach ?? 4 + r * 3);
  for (let i = 0, m = Math.round((3 + r * 4) * QUALITY.k); i < m; i++) { const a = C.r(0, 6.28), d = C.r(0.3, 1.2) * r; C.mote(top[0] + Math.cos(a) * d, top[1] - C.r(0, h * 0.7), top[2] + Math.sin(a) * d, col, { rise: 1.2, drift: 0.5 }); }
  if (C.P.walk(x, z) < r * 0.3 && h > 1.2) C.A.circ(x, z, Math.max(0.3, r * 0.3));
}

/** Shelf fungi stepping up a wall. (nx, nz) points out of the wall. */
export function shelves(C, x, y, z, nx, nz, col, n = 4) {
  C.group(x, z, 1, (K) => {
    K.push(x, y, z, Math.atan2(nx, nz)); K.phase = K.R();
    for (let i = 0; i < n; i++) {
      const r = K.rnd(0.35, 0.7) * (1 - i * 0.1), ox = K.rnd(-0.7, 0.7), oy = i * 0.45;
      K.mat(col, 'plain', TFX.soft);
      K.lathe(ox, oy, 0, [[0, -0.08, 0.9], [r, -0.04, 1.1], [r * 0.95, 0.04, 0.9], [r * 0.5, 0.14, 0.55], [0, 0.18, 0.5]], 8, { a0: -0.3, arc: Math.PI + 0.6 });
    }
    K.phase = 0; K.pop();
  });
}

/** Tufts of ordinary grass and ferns near daylight. */
export function tuft(C, x, z, s = 0.5, col = 0x6f9a40) {
  const K = C.K, y = C.ground(x, z) - 0.03; K.phase = K.R();
  for (let i = 0; i < 6; i++) {
    const a = K.R() * 6.28, h = s * K.rnd(0.6, 1.2), ca = Math.cos(a), sa = Math.sin(a), w = s * 0.09, lean = K.rnd(0.2, 0.6);
    K.mat(K.vary(col, 0.15));
    for (const sg of [1, -1]) {
      let prev = null;
      for (let j = 0; j <= 2; j++) {
        const t = j / 2, o = lean * h * t * t + 0.05, px = x + ca * o, pz = z + sa * o, ww = w * (1 - t * 0.95);
        K.sway = t * 0.04;
        const l = K.v(px - sa * ww, y + h * t, pz + ca * ww, ca * sg * 0.5, 1, sa * sg * 0.5, 0, 0, 0.55 + t * 0.6), r = K.v(px + sa * ww, y + h * t, pz - ca * ww, ca * sg * 0.5, 1, sa * sg * 0.5, 0, 0, 0.55 + t * 0.6);
        if (prev) K.quad(prev[0], prev[1], r, l); prev = [l, r];
      }
    }
  }
  K.sway = 0; K.phase = 0;
}
