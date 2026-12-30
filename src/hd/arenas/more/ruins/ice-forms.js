import * as THREE from 'three';
import { lerp, clamp, smooth, fbm, noise } from '../../../../core.js';
import { surf, facets, shell, tri, aim, seg, mix, TAU, V } from './kit.js';
import { boulder, column } from '../../rock/geo.js';
import { I } from './ice-mat.js';

export const ICE = { pale: 0xb4e4f4, cyan: 0x6cc4e8, blue: 0x3c8cd0, deep: 0x2a5aa8, navy: 0x1e3a7a, rock: 0x46567c, rock2: 0x56688e, gem: 0x58d0ff, gem2: 0x7a90ff, mint: 0x50f0d0 };

/** A faceted crystal prism from p along dir. */
export function shard(K, p, dir, len, r, col = ICE.cyan, { kind = I.ice, gain = 0.3, sides = 6, tip = 0.3, both = false, k0 = 0.6, k1 = 1.15, flat = 1 } = {}) {
  surf(K, K.vary(col, 0.08, 0.03), kind, gain);
  aim(K, p, dir, K.R() * TAU);
  const a0 = K.R() * TAU, rad = Array.from({ length: sides }, () => r * (0.85 + K.R() * 0.3));
  const off = [(K.R() - 0.5) * r * 0.5, (K.R() - 0.5) * r * 0.5];
  const ring = (y, s) => Array.from({ length: sides }, (_, i) => { const a = a0 + (i / sides) * TAU; return [Math.cos(a) * rad[i] * s, y, Math.sin(a) * rad[i] * s * flat]; });
  const yb = both ? len * tip : -r * 0.6, yt = len * (1 - tip);
  const A = ring(yb, both ? 1 : 0.8), B = ring(yt, 1), T = [off[0], len, off[1]], D = [0, 0, 0];
  const km = lerp(k0, k1, 0.7);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, tk = 0.85 + K.R() * 0.3, ins = [0, (yb + yt) / 2, 0];
    // each face split around a center so the rims can carry an edge highlight
    const c = [(A[i][0] + B[j][0]) / 2, (yb + yt) / 2, (A[i][2] + B[j][2]) / 2];
    const ka = k0 * tk, kb = km * tk, kc = (ka + kb) / 2;
    tri(K, A[i], A[j], c, ins, [ka, ka, kc], [1, 1, 0]);
    tri(K, A[j], B[j], c, ins, [ka, kb, kc], [1, 1, 0]);
    tri(K, B[j], B[i], c, ins, [kb, kb, kc], [1, 1, 0]);
    tri(K, B[i], A[i], c, ins, [kb, ka, kc], [1, 1, 0]);
    tri(K, B[i], B[j], T, [0, yt, 0], [kb, kb, k1 * tk], [0.2, 0.2, 0.8]);
    if (both) tri(K, A[i], A[j], D, [0, yb, 0], [ka, ka, k1 * tk], [0.2, 0.2, 0.8]);
  }
  K.pop();
}

/** Cluster of shards fanning out around `up`. */
export function cluster(K, p, s, col = ICE.cyan, { n = 6, up = [0, 1, 0], spread = 0.7, kind = I.ice, gain = 0.3, thick = 0.2 } = {}) {
  const U = V(...up).normalize(), t = Math.abs(U.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), X = new THREE.Vector3().crossVectors(U, t).normalize(), Z = new THREE.Vector3().crossVectors(U, X);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + K.R(), lean = i ? spread * (0.5 + K.R() * 0.7) : spread * 0.15;
    const side = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a));
    const d = U.clone().addScaledVector(side, lean).normalize();
    const len = s * (i ? 0.35 + K.R() * 0.45 : 1), o = V(...p).addScaledVector(side, i ? s * 0.12 * (0.5 + K.R()) : 0).addScaledVector(U, -s * 0.05);
    shard(K, o.toArray(), d.toArray(), len, len * thick * (0.8 + K.R() * 0.5), col, { kind, gain, tip: 0.35 + K.R() * 0.25 });
  }
}

/** Hanging icicle with a soft taper. */
export function icicle(K, x, y, z, len, r, col = ICE.pale, kind = I.ice, gain = 0) {
  surf(K, K.vary(col, 0.08, 0.02), kind, gain);
  const n = len > 4 ? 7 : 5, a0 = K.R() * 3, bx = (K.R() - 0.5) * r * 0.6, bz = (K.R() - 0.5) * r * 0.6;
  const prof = len > 3 ? [[0, 1.25, 0.7], [0.12, 1, 0.8], [0.3, 0.72, 0.9], [0.36, 0.74, 0.95], [0.65, 0.36, 1.1], [1, 0.02, 1.3]] : [[0, 1.1, 0.75], [0.4, 0.6, 0.95], [1, 0.03, 1.25]];
  const G = prof.map(([t, s, k]) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((i % n) / n) * TAU, w = 1 + 0.15 * Math.sin((i % n) * 2.1 + a0); return [x + Math.cos(a) * r * s * w + bx * t, y - t * len, z + Math.sin(a) * r * s * w + bz * t, k, 0]; }));
  facets(K, G, (p) => [x, p[1] + 0.01, z], { fold: 0.6, tint: 0.06 });
}

/**
 * Great fluted pillar of flowstone ice: a bundle of fused columns that flare at foot and head.
 */
export function pillar(K, x, y0, z, h, r, { col = ICE.cyan, col2 = ICE.pale, waist = 0.62, flare = 1.9, lobes = 7, lean = [0, 0], snow = 0.45, lo = false, top = true } = {}) {
  const R = K.R, ph = R() * 10, tw = (R() - 0.5) * 1.2;
  const nu = lo ? 14 : seg(36, 22), nv = lo ? 10 : seg(26, 16);
  const prof = (t) => {
    const foot = Math.exp(-t * 9), head = top ? Math.exp(-(1 - t) * 8) : 0;
    const w = waist + (1 - waist) * Math.abs(t - 0.45) * 1.6;
    const bulge = 1 + 0.08 * Math.sin(t * 17 + ph) + 0.05 * Math.sin(t * 31 + ph * 2);
    return r * (w + (flare - 1) * (foot + head * 0.9)) * bulge * (top ? 1 : lerp(1, 0.15, smooth(0.55, 1, t)));
  };
  const axis = (t) => [x + lean[0] * t + Math.sin(t * 3 + ph) * r * 0.25, y0 + t * h, z + lean[1] * t + Math.cos(t * 2.5 + ph) * r * 0.25];
  const lobe = (a, t) => { const q = a + tw * t; return 0.5 + 0.5 * Math.cos(q * lobes + ph) ; };
  surf(K, col, I.ice, snow);
  const G = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, c = axis(t), row = [];
    for (let i = 0; i <= nu; i++) {
      const a = ((i % nu) / nu) * TAU, l = lobe(a, t), l2 = Math.sin(a * lobes * 2 + ph * 3 + t * 4);
      const rr = prof(t) * (0.78 + 0.34 * Math.pow(l, 0.7) + 0.05 * l2 + 0.12 * (noise(Math.cos(a) * 1.5 + ph, Math.sin(a) * 1.5 + t * 5) - 0.5));
      row.push([c[0] + Math.cos(a) * rr, c[1], c[2] + Math.sin(a) * rr, lerp(0.62, 1.12, l) * lerp(0.85, 1, smooth(0, 0.1, t)), 0]);
    }
    G.push(row);
  }
  facets(K, G, (p, i, j) => axis((j + 0.5) / nv), { fold: 0.75, tint: 0.04 });
  if (lo) return { axis, prof };
  // fused satellite columns
  const ns = 5;
  for (let s = 0; s < ns; s++) {
    const a = (s / ns) * TAU + R(), hh = h * (0.18 + R() * 0.3), sr = r * (0.28 + R() * 0.2), d = r * (0.85 + R() * 0.35);
    const bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
    spire(K, bx, y0, bz, hh, sr * 1.5, mix(col, col2, R() * 0.6), { snow, lean: [-Math.cos(a) * r * 0.5, -Math.sin(a) * r * 0.5] });
    if (top && s % 2 === 0) { const c = axis(0.95); icicle(K, c[0] + Math.cos(a + 0.6) * r * 1.3, c[1] + h * 0.05, c[2] + Math.sin(a + 0.6) * r * 1.3, h * (0.2 + R() * 0.2), r * 0.4, mix(col, col2, 0.5)); }
  }
  return { axis, prof };
}

/** Fluted ice stalagmite. */
export function spire(K, x, y, z, h, r, col = ICE.cyan, { snow = 0.45, lean = [0, 0], kind = I.ice, blunt = 0 } = {}) {
  const ph = K.R() * 10, nu = h > 8 ? seg(16, 10) : seg(10, 7), nv = h > 8 ? seg(12, 8) : 7, lobes = 4 + Math.floor(K.R() * 3);
  surf(K, K.vary(col, 0.07, 0.03), kind, snow);
  const ax = (t) => [x + lean[0] * t * t, y - 0.5 + t * (h + 0.5), z + lean[1] * t * t];
  const G = [];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, c = ax(t), row = [];
    const base = r * (lerp(1, 0.04 + blunt, Math.pow(t, 0.85)) + 0.35 * Math.exp(-t * 8)) * (1 + 0.07 * Math.sin(t * 14 + ph));
    for (let i = 0; i <= nu; i++) {
      const a = ((i % nu) / nu) * TAU, l = 0.5 + 0.5 * Math.cos(a * lobes + ph + t);
      const rr = base * (0.82 + 0.3 * l);
      row.push([c[0] + Math.cos(a) * rr, c[1], c[2] + Math.sin(a) * rr, lerp(0.7, 1.12, l) * lerp(0.8, 1.1, t), 0]);
    }
    G.push(row);
  }
  facets(K, G, (p, i, j) => { const c = ax((j + 0.5) / nv); c[1] -= 0.2; return c; }, { fold: 0.7, tint: 0.04 });
}

/** Soft snow drift. */
export function drift(K, x, y, z, rx, h, rz = rx, ry = 0) {
  surf(K, 0xffffff, I.snow, 1);
  const ph = K.R() * 10;
  K.push(x, y, z, ry);
  shell(K, seg(18, 10), 6, (u, v) => {
    const a = u * TAU, q = v, w = 1 + 0.18 * Math.sin(a * 2 + ph) + 0.1 * Math.sin(a * 3 + ph * 2);
    const s = Math.cos(q * 1.5708), yy = h * Math.pow(Math.sin(q * 1.5708), 1.6) - 0.15 * (1 - q);
    return [Math.cos(a) * rx * s * w, yy, Math.sin(a) * rz * s * w, lerp(0.8, 1, smooth(0, 0.6, q))];
  }, [0, -h, 0]);
  K.pop();
}

/** Chunky faceted block of ice or rock. */
export function block(K, x, y, z, rx, h, rz = rx, col = ICE.blue, { kind = I.ice, gain = 0.5, ry = null, taper = 0.8, sides = 7, tilt = 0.15 } = {}) {
  const R = K.R, a0 = R() * 6;
  surf(K, K.vary(col, 0.08, 0.03), kind, gain);
  K.push(x, y, z, ry ?? R() * TAU, (R() - 0.5) * tilt, (R() - 0.5) * tilt);
  const rad = Array.from({ length: sides }, () => 0.8 + R() * 0.35), hs = Array.from({ length: sides }, () => 0.85 + R() * 0.25);
  const rows = [[-0.15, 1.05, 0.6, 0], [0.45, 1, 0.9, 0], [0.88, taper * 1.02, 1.05, 0.3], [1, taper * 0.85, 1.1, 0.6]];
  const G = rows.map(([t, s, k, e]) => Array.from({ length: sides + 1 }, (_, i) => { const q = i % sides, a = a0 + (q / sides) * TAU; return [Math.cos(a) * rx * rad[q] * s, t * h * hs[q], Math.sin(a) * rz * rad[q] * s, k, kind === I.rock ? 0 : e]; }));
  facets(K, G, (p) => [0, Math.min(p[1], h * 0.5), 0], { fold: 0.97, tint: 0.08 });
  const top = G[3], c = [rx * 0.1, h * 1.08, 0];
  for (let i = 0; i < sides; i++) tri(K, top[i], top[i + 1], c, [0, 0, 0], 1.1);
  K.pop();
}

/** Natural arch of ice swept along points. */
export function arch(K, pts, rad, col = ICE.cyan, { n = 14, steps = 30, snow = 0.5, flat = 1, kind = I.ice } = {}) {
  surf(K, col, kind, snow);
  const cur = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), P = cur.getSpacedPoints(steps), fr = cur.computeFrenetFrames(steps, false), ph = K.R() * 9;
  n = seg(n, 8);
  const G = P.map((c, j) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((i % n) / n) * TAU, t = j / steps, l = 0.5 + 0.5 * Math.cos(a * 5 + ph + t * 3);
    const r = rad(t) * (0.85 + 0.25 * l + 0.2 * (fbm(t * 6 + ph, (i % n) * 0.5, 2) - 0.5));
    const d = fr.normals[j].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r * flat);
    return [c.x + d.x, c.y + d.y, c.z + d.z, lerp(0.7, 1.1, l) * (0.85 + 0.2 * clamp(d.y / r + 0.5, 0, 1)), 0];
  }));
  facets(K, G, (p, i, j) => P[j].toArray(), { fold: 0.75, tint: 0.04 });
  return cur;
}

/** Six-armed snowflake of crystal in the XY plane. */
export function snowflake(K, R, { col = ICE.gem, gain = 1, depth = 0.12 } = {}) {
  const bar = (x0, y0, x1, y1, w, c = col, g = gain) => {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
    surf(K, c, I.gem, g);
    const P = (t, s, z) => [x0 + dx * t + nx * s, y0 + dy * t + ny * s, z];
    const d = w * 0.9 + R * depth * 0.1, mid = P(0.45, 0, 0);
    const rim = [P(0, 0, 0), P(0.18, w, 0), P(0.75, w * 0.7, 0), P(1, 0, 0), P(0.75, -w * 0.7, 0), P(0.18, -w, 0)];
    for (const s of [1, -1]) {
      const apex = [mid[0], mid[1], d * s];
      for (let i = 0; i < 6; i++) tri(K, rim[i], rim[(i + 1) % 6], apex, mid, [0.7 + (i % 2) * 0.3, 0.7 + (i % 2) * 0.3, 1.3], [0.9, 0.9, 0]);
    }
  };
  for (let i = 0; i < 6; i++) {
    K.push(0, 0, 0, 0, 0, (i / 6) * TAU);
    bar(0, R * 0.1, 0, R, R * 0.075);
    for (const s of [-1, 1]) {
      bar(0, R * 0.42, s * R * 0.3, R * 0.62, R * 0.045, ICE.pale);
      bar(0, R * 0.66, s * R * 0.2, R * 0.82, R * 0.035, ICE.pale);
      bar(0, R * 0.24, s * R * 0.2, R * 0.35, R * 0.035, ICE.gem2);
    }
    bar(0, R * 0.36, R * 0.31, R * 0.18, R * 0.025, ICE.gem2, gain * 0.8);
    K.pop();
  }
  // core jewel
  surf(K, 0xc8f4ff, I.gem, gain * 1.3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + TAU / 12, b = a + TAU / 6, r = R * 0.2;
    for (const s of [1, -1]) tri(K, [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0], [0, 0, s * r * 0.8], [0, 0, 0], [0.8, 0.8, 1.4], [1, 1, 0]);
  }
}

/** Chiseled boulder of frosted rock or glacier ice. */
export function rock(K, x, y, z, r, h = r * 1.3, col = ICE.rock, { kind = I.rock, gain = 0.55, ...o } = {}) {
  boulder(K, x, y, z, r, h, col, { kind, detail: gain, ...o });
}
/** Tall chiseled crag. */
/** Cliff face behind a fall: a wall of columns that stays behind z. */
export function backing(K, w, h, z, col = ICE.rock) {
  for (let x = -w / 2; x <= w / 2 + 0.1; x += 4) column(K, x, -1, z - 3.5, 3, h * (0.9 + K.R() * 0.3), col, { kind: I.rock, detail: 0.5 });
}
export function crag(K, x, y, z, r, h, col = ICE.rock, { kind = I.rock, gain = 0.5, n = 3 } = {}) {
  column(K, x, y, z, r * 0.7, h, col, { kind, detail: gain });
  const a0 = K.R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + K.R() * 0.6, d = r * (0.5 + K.R() * 0.2);
    column(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, r * (0.4 + K.R() * 0.2), h * (0.35 + K.R() * 0.4), col, { kind, detail: gain });
  }
}

/** One rounded column of frozen flow, from the lip down to a spreading foot. */
function flow(K, x, z, h, r, reach, ph) {
  const nu = seg(10, 7), nv = seg(14, 9), G = [];
  const at = (t) => [x + Math.sin(t * 4 + ph) * r * 0.3, t * h, z + reach * (1 - t) ** 3 + Math.sin(t * 9 + ph) * r * 0.15 - smooth(0.88, 1, t) * r * 2.5];
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, c = at(t), row = [];
    const rr = r * (0.8 + 0.3 * (1 - t) + 1.2 * (1 - t) ** 5 + 0.1 * Math.sin(t * 13 + ph) + 0.08 * Math.sin(t * 29 + ph * 2)) * lerp(1, 0.5, smooth(0.85, 1, t));
    for (let i = 0; i <= nu; i++) {
      const a = lerp(-0.15, 1.15, i / nu) * Math.PI, f = Math.sin(a);
      row.push([c[0] + Math.cos(a) * rr, c[1], c[2] + f * rr * 0.8, (0.5 + 0.6 * Math.max(f, 0)) * lerp(1.1, 0.8, t), 0]);
    }
    G.push(row);
  }
  facets(K, G, (p, i, j) => { const c = at((j + 0.5) / nv); c[2] -= r * 0.5; return c; }, { fold: 0.5, uv: (u, v) => [u * 0.8 + ph, v * h * 0.25] });
}

/** Frozen waterfall in the XY plane, pouring toward +Z. */
export function frozenFall(K, w, h, { col = ICE.cyan, gain = 1, bulge = 2 } = {}) {
  const R = K.R;
  // backing sheet
  surf(K, mix(col, ICE.deep, 0.6), I.fall, gain * 0.6);
  const G = [];
  for (let j = 0; j <= 8; j++) {
    const t = j / 8, row = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12; row.push([(u - 0.5) * w * (1 + 0.3 * (1 - t) ** 3), t * h, -0.6 + bulge * (1 - t) ** 3 + Math.sin(u * 20) * 0.3 - smooth(0.9, 1, t) * 2, 0.8, 0]); }
    G.push(row);
  }
  facets(K, G, (p) => [p[0], p[1], p[2] - 5], { fold: 0.5, uv: (u, v) => [u * w * 0.25, v * h * 0.25] });
  const n = Math.round(w / 0.9);
  for (let i = 0; i < n; i++) {
    const u = (i + R() * 0.8) / n, mid = 1 - Math.abs(u - 0.5) * 2;
    surf(K, K.vary(mix(col, ICE.pale, R() * 0.35), 0.12, 0.03), I.fall, gain * (0.5 + 0.7 * mid));
    flow(K, (u - 0.5) * w, R() * 0.6 + mid * 0.8, h * (0.8 + 0.2 * mid + R() * 0.08), 0.35 + R() * 0.55, bulge * (0.8 + R() * 0.8), R() * 9);
  }
  // lower tiers and curtains of icicles
  for (let i = 0; i < n * 0.6; i++) {
    const x = (R() - 0.5) * w;
    surf(K, K.vary(mix(col, ICE.pale, 0.3 + R() * 0.4), 0.1, 0.03), I.fall, gain);
    flow(K, x, 1.4 + R(), h * (0.25 + R() * 0.35), 0.4 + R() * 0.5, bulge, R() * 9);
  }
  for (let i = 0; i < n * 1.5; i++) { const l = 1.5 + R() * 4; icicle(K, (R() - 0.5) * w, h * (0.55 + R() * 0.4), 1.6 + R() * 0.8, l, l * 0.12, ICE.pale); }
  // plunge mounds
  for (let i = 0; i < n * 0.7; i++) {
    const x = (R() - 0.5) * w * 1.3, s = 0.8 + R() * 1.6;
    surf(K, K.vary(ICE.pale, 0.08), I.ice, 0.55);
    K.ball(x, s * 0.1, bulge + 1 + R() * 2.5, s * 1.2, s * 0.8, s, seg(10, 7), 6, { ao: 0.35 });
  }
}
