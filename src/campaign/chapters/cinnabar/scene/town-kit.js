import * as THREE from 'three';
import { Kit, FX, mix, mul, rgb, sag, curve } from '../../../../hd/town/kit.js';
import { tuft } from '../../../../hd/town/parts.js';
import { toon, U, GLSL, QUALITY } from '../../../../hd/shared.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';

// Cinnabar's shared vocabulary: basalt, whitewash, terracotta, palms, hibiscus and lanterns.

export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const Q = Math.max(0.4, Math.min(1.3, QUALITY.k));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));

export const COL = {
  basalt: 0x5a5258, basaltDark: 0x433d44, basaltLight: 0x746a6c, basalts: [0x5a5258, 0x645a5e, 0x504a52, 0x6c605e, 0x585058],
  white: 0xfbf1de, cream: 0xf6e2c0, lime: 0xe8d6b6, terra: 0xd0683a, terraDark: 0xa84a2c, ochre: 0xe0a040,
  wood: 0x9a6440, woodDark: 0x6e4430, woodLight: 0xc08a58, bamboo: 0xc8b060, iron: 0x3a3640, brass: 0xe8b04a,
  teal: 0x2a9a94, coral: 0xf06a50, rope: 0xdcc08a, ember: 0xff7a2a,
};
export const HIBISCUS = [0xf0303a, 0xff5a7a, 0xff8a2a, 0xffc83a, 0xff4a6a];
export const LANTERNS = [0xd8502a, 0xe08a30, 0xd03a40, 0xe0a838];

// ---------------- foliage material ----------------
const SWAY = /* glsl */`
if (aS.y > 0.) {
  float g = hdGust(transformed.xz);
  float ph = aS.w*6.283;
  float fl = sin(uTime*1.7 + ph)*.5 + sin(uTime*3.9 + ph*1.7 + transformed.x*.8 + transformed.z*.6)*.3;
  float amp = aS.y*(.4 + g);
  transformed.xz += uWind.xy*amp*(.6 + fl*.5 + g*.6);
  transformed.xz += vec2(-uWind.y, uWind.x)*amp*.3*sin(uTime*2.3 + ph + transformed.y);
  transformed.y += amp*.25*sin(uTime*3.1 + ph*2. + transformed.x);
}`;
let leafM, leafD;
export function leafMat() {
  return (leafM ||= toon({
    vertexColors: true, key: 'cin-leaf', side: THREE.DoubleSide, keepNormal: true, soft: 0.25, ramp: -0.05, trans: 0.55, amb: 1.15,
    vhead: 'attribute vec4 aS;', vert: SWAY,
    frag: /* glsl */`
      if (uCut.w > 0.) {
        vec3 ax = uCut.xyz - cameraPosition; float L = length(ax); ax /= max(L, .01);
        vec3 r = vHdW - cameraPosition; float t = dot(r, ax); float d = length(r - ax*t);
        float k = smoothstep(1.1, 2.6, d); k = mix(k, 1., smoothstep(L - 1.8, L - .4, t));
        k = min(k, smoothstep(.8, 2.4, length(r)));
        if (k < .999 && hdIGN(gl_FragCoord.xy) >= k) discard;
      }`,
    outc: 'outgoingLight += diffuseColor.rgb*uSunCol*.08;',
  }));
}
function leafDepth() {
  if (leafD) return leafD;
  leafD = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  leafD.customProgramCacheKey = () => 'cin-leaf-d';
  leafD.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\nattribute vec4 aS;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY}`);
  };
  return leafD;
}
export function leafMesh(K, cast = true) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), leafMat());
  m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = leafDepth(); m.matrixAutoUpdate = false;
  m.geometry.boundingSphere.radius += 1; m.name = 'cin-foliage';
  return m;
}

// ---------------- palms ----------------
/** One frond from (x,y,z) heading along angle a. `two` duplicates faces for single-sided kits. */
function frond(V, x, y, z, a, len, lift, droop, col, sway, two, lod) {
  const cx = Math.cos(a), cz = Math.sin(a), sx = -cz, sz = cx;
  const n = lod ? 5 : count(9, 6);
  const P = (t) => { const f = len * t * (1 - 0.18 * t * droop); return [x + cx * f, y + len * (lift * t - droop * t * t), z + cz * f]; };
  const c0 = rgb(col), tip = mix(col, 0xc8d050, 0.45), base = mul(col, 0.7);
  const emit = (p, nx, ny, nz, k, t, cc) => { V.c = cc; V.sway = sway * (0.25 + t * 0.75); return V.v(p[0], p[1], p[2], nx, ny, nz, 0, 0, k); };
  const tri = (A, B, C) => { V.otri(A, B, C); if (two) { const I = V.I, i = V.ni; V.tri(I[i - 3], I[i - 1], I[i - 2]); } };
  const quad = (A, B, C, D) => { tri(A, B, C); tri(A, C, D); };
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = P(t), w = len * 0.2 * Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.88)) ;
    const cc = t < 0.5 ? mix(base, c0, t * 2) : mix(c0, tip, (t - 0.5) * 2);
    const hang = w * 0.45;
    const row = [emit([p[0] - sx * w * 0.55, p[1] - hang * 0.5, p[2] - sz * w * 0.55], cx * 0.4 - sx * 0.5, 1, cz * 0.4 - sz * 0.5, 0.95, t, cc),
      emit(p, cx * 0.4, 1, cz * 0.4, 1.08, t, cc),
      emit([p[0] + sx * w * 0.55, p[1] - hang * 0.5, p[2] + sz * w * 0.55], cx * 0.4 + sx * 0.5, 1, cz * 0.4 + sz * 0.5, 0.95, t, cc)];
    if (prev) {
      quad(prev.row[0], prev.row[1], row[1], row[0]); quad(prev.row[1], prev.row[2], row[2], row[1]);
      // leaflets
      for (const s of [-1, 1]) {
        const e = prev.row[s < 0 ? 0 : 2], f2 = row[s < 0 ? 0 : 2];
        const reach = w * (lod ? 1.1 : 1.35), fw = len / n * 1.3;
        const tp = [p[0] + sx * s * reach + cx * fw, p[1] - hang * 1.9, p[2] + sz * s * reach + cz * fw];
        const T = emit(tp, cx * 0.4 + sx * s * 0.6, 0.8, cz * 0.4 + sz * s * 0.6, 1.05, Math.min(1, t + 0.1), mix(cc, tip, 0.5));
        if (lod) { tri(e, f2, T); continue; }
        const mp = [lerp3(prev.p, p, 0.5, 0) + sx * s * reach * 0.8 - cx * fw * 0.2, lerp3(prev.p, p, 0.5, 1) - hang * 1.3, lerp3(prev.p, p, 0.5, 2) + sz * s * reach * 0.8 - cz * fw * 0.2];
        const M = emit(mp, cx * 0.4 + sx * s * 0.6, 0.8, cz * 0.4 + sz * s * 0.6, 0.95, t, cc);
        quad(e, f2, T, M);
      }
    }
    prev = { row, p };
  }
  V.sway = 0;
}
const lerp3 = (a, b, t, i) => a[i] + (b[i] - a[i]) * t;

/**
 * Coconut palm rooted at (x,y,z). Trunk goes to K, fronds to V (a foliage kit) or to K when V is omitted.
 * o: { h, lean, dir, lod }
 */
export function palm(K, V, x, y, z, o = {}) {
  const R = o.R || K.R, h = o.h ?? 5 + R() * 3, dir = o.dir ?? R() * TAU, lean = o.lean ?? h * (0.12 + R() * 0.22), lod = !!o.lod;
  const dx = Math.cos(dir), dz = Math.sin(dir), two = !V; V ||= K;
  const at = (t) => { const b = lean * (t * 0.45 + t * t * 0.55); return [x + dx * b, y + h * t, z + dz * b]; };
  const rings = lod ? 4 : Math.round(h * 1.7), seg = lod ? 5 : 7, r0 = 0.16 + h * 0.022;
  K.mat(mix(0xa88a68, 0x8a7058, R()), 'wood');
  const ph = R();
  // ringed trunk
  let prev = -1;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, p = at(t), rr = r0 * (1 - 0.4 * t) + r0 * 0.45 * Math.max(0, 1 - t * 8) ** 2;
    for (const [o2, k, dr] of lod ? [[0, 0.8 + t * 0.25, 1]] : [[0, 0.8, 0.97], [0.2, 1.04, 1.03]]) {
      if (i === rings && o2) continue;
      const q = at(Math.min(1, t + o2 / rings)), id = K.n;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        K.v(q[0] + ca * rr * dr, q[1] - (i === 0 && !o2 ? 0.6 : 0), q[2] + sa * rr * dr, ca, o2 ? 0.2 : -0.2, sa, t * h, j * 0.2, k * (0.8 + 0.25 * t));
      }
      if (prev >= 0) for (let j = 0; j < seg; j++) K.quad(prev + j, prev + j + 1, id + j + 1, id + j);
      prev = id;
    }
  }
  const [tx, ty, tz] = at(1);
  K.mat(0x7a6a40, 'thatch'); K.ball(tx, ty - 0.1, tz, r0 * 1.5, r0 * 1.8, r0 * 1.5, 6, 4);
  if (!lod) { K.mat(0x6a4a2a, 'plain', FX.gloss); for (let i = 0; i < 4; i++) { const a = i * 1.7 + ph * 6; K.ball(tx + Math.cos(a) * 0.26, ty - 0.38 - (i % 2) * 0.12, tz + Math.sin(a) * 0.26, 0.17, 0.19, 0.17, 6, 4); } }
  V.mat(0x4a9a3a, 'plain', FX.leaf); V.phase = ph;
  const L = 2.3 + h * 0.2, green = mix(0x3f8a3a, 0x6aa83a, R());
  const lo = lod ? 6 : count(7, 5), hi = lod ? 3 : count(5, 3);
  for (let i = 0; i < lo; i++) frond(V, tx, ty, tz, (i / lo) * TAU + R() * 0.4, L * (0.9 + R() * 0.2), 0.55 + R() * 0.25, 1.0 + R() * 0.25, mul(green, 0.85 + R() * 0.15), 0.28, two, lod);
  for (let i = 0; i < hi; i++) frond(V, tx, ty + 0.1, tz, (i / hi) * TAU + 0.5 + R() * 0.4, L * (0.75 + R() * 0.15), 1.0 + R() * 0.3, 0.85 + R() * 0.2, mix(green, 0x9ac040, 0.35), 0.3, two, lod);
  return [tx, ty, tz];
}

// ---------------- flowers and shrubs ----------------
/** Hibiscus bloom facing d. */
export function bloom(K, x, y, z, r, col, d) {
  const l = Math.hypot(d[0], d[1], d[2]), n = [d[0] / l, d[1] / l, d[2] / l];
  let a = Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [-n[2], 0, n[0]]; const al = Math.hypot(...a); a = a.map((v) => v / al);
  const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  const P = (ang, rr, h, k) => { const u = Math.cos(ang) * rr, v = Math.sin(ang) * rr; return K.v(x + a[0] * u + b[0] * v + n[0] * h, y + a[1] * u + b[1] * v + n[1] * h, z + a[2] * u + b[2] * v + n[2] * h, n[0] + (a[0] * u + b[0] * v) / r * 0.6, n[1] + 0.4, n[2] + (a[2] * u + b[2] * v) / r * 0.6, 0, 0, k); };
  K.mat(mul(mix(col, 0x8a0a20, 0.6), 0.8), 'plain', FX.leaf);
  const ctr = P(0, 0, 0, 1); K.col(K.vary(col, 0.06));
  const rot = K.R() * 6, st = TAU / 5;
  for (let i = 0; i < 5; i++) {
    const g = rot + i * st, p1 = P(g - st * 0.55, r * 0.8, r * 0.3, 1), p2 = P(g, r * 1.08, r * 0.22, 1.12), p3 = P(g + st * 0.55, r * 0.8, r * 0.3, 1);
    K.otri(ctr, p1, p2); K.otri(ctr, p2, p3);
  }
  K.col(0xffd040);
  const s0 = P(0, r * 0.12, r * 0.1, 1), s1 = P(3.14, r * 0.12, r * 0.1, 1), s2 = P(0, 0, r * 0.9, 1.2), s3 = P(1.57, r * 0.14, r * 0.1, 1);
  K.otri(s0, s1, s2); K.otri(s1, s3, s2);
}

/** Hibiscus shrub. */
export function hibiscus(K, x, y, z, r = 0.8, col = HIBISCUS[0], o = {}) {
  const ph = K.R(); K.phase = ph;
  K.mat(0x3c7a3a, 'leaf', FX.leaf);
  const n = o.n ?? 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + ph * 6, d = i ? r * 0.5 : 0, s = i ? r * 0.62 : r * 0.8;
    K.col(K.vary(mix(0x35703a, 0x5a9a3a, i ? 0.2 : 0.5), 0.08));
    tuft(K, x + Math.cos(a) * d, y + r * (i ? 0.45 : 0.7), z + Math.sin(a) * d, s, s * 0.85, s, count(8 + r * 10, 5));
  }
  const nf = count(o.nf ?? 5 + r * 6, 3);
  for (let i = 0; i < nf; i++) {
    const a = i * 2.4 + ph * 6, e = 0.15 + ((i * 0.618) % 1) * 1.2, d = r * 0.95;
    const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
    bloom(K, x + dx * d, y + r * 0.55 + dy * d * 0.85, z + dz * d, (o.fs ?? 0.17) * K.rnd(0.85, 1.2), Array.isArray(col) ? K.pick(col) : col, [dx, dy + 0.35, dz]);
  }
}

/** Broad tropical leaf in a foliage kit (double sided material). */
export function blade(V, x, y, z, a, len, wid, rise, droop, col, sway = 0.08, seg = 4) {
  const cx = Math.cos(a), cz = Math.sin(a), c0 = mul(col, 0.65), c1 = rgb(col);
  let prev = null;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = wid * 0.5 * Math.sin(Math.PI * Math.min(0.98, t * 0.9 + 0.08)), f = len * t * (1 - rise * 0.35), h = len * (rise * t - droop * t * t);
    const px = x + cx * f, py = y + h, pz = z + cz * f;
    V.c = mix(c0, c1, t); V.sway = sway * t;
    const row = [V.v(px - cz * w, py + w * 0.25, pz + cx * w, cx * 0.4 - cz * 0.4, 1, cz * 0.4 + cx * 0.4, 0, 0, 1), V.v(px, py, pz, cx * 0.4, 1, cz * 0.4, 0, 0, 0.85), V.v(px + cz * w, py + w * 0.25, pz - cx * w, cx * 0.4 + cz * 0.4, 1, cz * 0.4 - cx * 0.4, 0, 0, 1)];
    if (prev) { V.quad(prev[0], prev[1], row[1], row[0]); V.quad(prev[1], prev[2], row[2], row[1]); }
    prev = row;
  }
  V.sway = 0;
}

/** Clump of broad leaves, optionally with bird-of-paradise spikes. */
export function tropical(V, x, y, z, s = 1, o = {}) {
  V.mat(0x3f8a3a); V.phase = V.R();
  const n = count(o.n ?? 8, 5), col = o.col ?? mix(0x3a8a40, 0x78b040, V.R());
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + V.R() * 0.6, up = i % 2;
    blade(V, x, y - 0.05, z, a, s * V.rnd(0.9, 1.4), s * (o.wid ?? 0.42), up ? 1.3 : 0.9, up ? 0.7 : 0.85, V.vary(col, 0.1), 0.1);
  }
  if (o.spike) for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + V.R(), px = x + Math.cos(a) * 0.2 * s, pz = z + Math.sin(a) * 0.2 * s, top = y + s * V.rnd(1.0, 1.3);
    blade(V, px, y, pz, a, top - y, 0.05, 1.0, 0, 0x4a7a3a, 0.05, 1);
    const tx = px + Math.cos(a) * (top - y) * 0.65;
    const tz = pz + Math.sin(a) * (top - y) * 0.65;
    blade(V, tx, top, tz, a, 0.35 * s, 0.12 * s, 0.3, 0.1, 0xc04a6a, 0.05, 2);
    for (let k = 0; k < 3; k++) blade(V, tx + Math.cos(a) * 0.1 * k * s, top + 0.05, tz + Math.sin(a) * 0.1 * k * s, a + (k - 1) * 0.5, 0.3 * s, 0.1 * s, 1.4, 0.2, o.spike, 0.05, 2);
  }
}

/** Dry or lush grass tuft. */
export function grassTuft(V, x, y, z, s, col, n = 6) {
  V.mat(col); V.phase = V.R();
  const c0 = mul(col, 0.6), c1 = mul(col, 1.15);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + V.R(), ca = Math.cos(a), sa = Math.sin(a), h = s * V.rnd(0.6, 1.1), w = s * 0.07, o = s * V.rnd(0.2, 0.5);
    V.c = c0; V.sway = 0;
    const A = V.v(x - sa * w, y - 0.05, z + ca * w, ca * 0.5, 1, sa * 0.5), B = V.v(x + sa * w, y - 0.05, z - ca * w, ca * 0.5, 1, sa * 0.5);
    V.c = c1; V.sway = 0.08 * s;
    const T = V.v(x + ca * o, y + h, z + sa * o, ca * 0.5, 1, sa * 0.5);
    V.otri(A, B, T);
  }
  V.sway = 0;
}

// ---------------- stone ----------------
/** Hexagonal basalt column standing on y. */
export function column(K, x, y, z, r, h, col = COL.basalt, o = {}) {
  K.mat(K.vary(col, 0.1, 0.04), 'stone');
  const a0 = o.a0 ?? K.R(), tilt = o.tilt ?? 0.15, ta = K.R() * TAU, sink = o.sink ?? 0.8;
  const top = (a) => y + h + Math.cos(a - ta) * r * tilt;
  const ring = [];
  for (let i = 0; i < 6; i++) {
    const a = a0 + (i / 6) * TAU, b = a0 + ((i + 1) / 6) * TAU, m = (a + b) / 2;
    const ax = x + Math.cos(a) * r, az = z + Math.sin(a) * r, bx = x + Math.cos(b) * r, bz = z + Math.sin(b) * r;
    const nx = Math.cos(m), nz = Math.sin(m), ya = top(a), yb = top(b), bev = Math.min(0.12, r * 0.2);
    const i0 = K.v(ax, y - sink, az, nx, 0, nz, 0, 0, 0.55), i1 = K.v(bx, y - sink, bz, nx, 0, nz, r, 0, 0.55);
    const i2 = K.v(bx, yb - bev, bz, nx, 0, nz, r, h, 1.0), i3 = K.v(ax, ya - bev, az, nx, 0, nz, 0, h, 1.0);
    K.quad(i0, i1, i2, i3);
    const j0 = K.v(ax, ya - bev, az, nx, 0.6, nz, 0, h, 1.1), j1 = K.v(bx, yb - bev, bz, nx, 0.6, nz, r, h, 1.1);
    const cx2 = x + Math.cos(b) * (r - bev), cz2 = z + Math.sin(b) * (r - bev), dx2 = x + Math.cos(a) * (r - bev), dz2 = z + Math.sin(a) * (r - bev);
    const j2 = K.v(cx2, yb, cz2, nx * 0.5, 1, nz * 0.5, r, h, 1.25), j3 = K.v(dx2, ya, dz2, nx * 0.5, 1, nz * 0.5, 0, h, 1.25);
    K.quad(j0, j1, j2, j3);
    ring.push(K.v(dx2, ya, dz2, -Math.cos(ta) * tilt, 1, -Math.sin(ta) * tilt, dx2, dz2, 1.3));
  }
  for (let i = 1; i < 5; i++) K.otri(ring[0], ring[i], ring[i + 1]);
}

/** Cluster of basalt columns, tallest in the middle. */
export function columns(K, x, y, z, R, h, o = {}) {
  const r = o.r ?? Math.max(0.35, R / 3.2), col = o.col ?? COL.basalt, gy = o.gy;
  const dx = r * 1.75, dz = r * 1.52;
  let row = 0;
  for (let v = -R; v <= R; v += dz, row++) for (let u = -R + (row % 2) * dx / 2; u <= R; u += dx) {
    const d = Math.hypot(u, v) / R; if (d > 1) continue;
    const hh = h * (1 - d * d * 0.85) * K.rnd(0.7, 1.15);
    const g = gy ? gy(x + u, z + v) : y;
    column(K, x + u, g, z + v, r * 1.02, Math.max(0.3, hh + (y - g) * 0.6), col, { a0: Math.PI / 6, sink: o.sink ?? 1.5 });
  }
}

/** Faceted boulder, cheaper and craggier than the civic rock. */
export function boulder(K, x, y, z, rx, ry, rz = rx, col = COL.basalt, o = {}) {
  K.mat(K.vary(col, 0.1, 0.05), 'stone');
  const n = o.n ?? 7, a0 = K.R() * TAU, jit = Array.from({ length: n }, () => K.rnd(0.8, 1.15));
  const rings = o.rings || [[0.9, -0.4], [1.05, 0.25], [0.8, 0.72], [0.4, 1]];
  const ox = K.rnd(-0.2, 0.2) * rx, oz = K.rnd(-0.2, 0.2) * rz;
  const P = rings.map(([q, t], j) => Array.from({ length: n }, (_, i) => {
    const a = a0 + (i / n) * TAU + j * 0.15, rr = q * jit[(i + j * 2) % n];
    return [x + Math.cos(a) * rr * rx + ox * t, y + (t + (j ? (jit[(i + j) % n] - 1) * 0.4 : 0)) * ry, z + Math.sin(a) * rr * rz + oz * t];
  }));
  const c0 = K.c, topc = o.top ? rgb(o.top) : null;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const A = P[j][i], B = P[j][(i + 1) % n], C = P[j + 1][(i + 1) % n], D = P[j + 1][i];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (A[0] + C[0]) / 2 - x, mz = (A[2] + C[2]) / 2 - z;
    if (nx * mx + nz * mz + ny * 0.2 < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k0 = 0.6 + 0.5 * Math.max(0, rings[j][1]), k1 = 0.65 + 0.5 * rings[j + 1][1];
    K.c = topc && ny > 0.6 ? mix(c0, topc, 0.7) : mul(c0, K.rnd(0.92, 1.08));
    K.face([A, B, C, D], [nx, ny, nz], [k0, k0, k1, k1]);
  }
  K.c = topc || c0;
  K.face(P[rings.length - 1], [0, 1, 0], 1.15);
  K.c = c0;
}
export const spire = (K, x, y, z, r, h, col = COL.basalt, o = {}) => boulder(K, x, y, z, r, h, r * (o.sq ?? 0.85), col, { n: 6, rings: [[1.15, -0.2], [1.0, 0.3], [0.72, 0.55], [0.55, 0.8], [0.15, 1]], ...o });

// ---------------- lights ----------------
/** Paper lantern centred at (x,y,z). */
export function paperLantern(K, x, y, z, s = 1, col = LANTERNS[0]) {
  K.mat(mul(col, 0.62), 'plain', CFX.lamp);
  K.lathe(x, y - 0.25 * s, z, [[0.1 * s, 0, 0.6], [0.19 * s, 0.08 * s, 0.9], [0.215 * s, 0.16 * s, 0.8], [0.23 * s, 0.25 * s, 1.25], [0.215 * s, 0.34 * s, 0.8], [0.19 * s, 0.42 * s, 0.9], [0.1 * s, 0.5 * s, 0.6]], 8, { crease: 0 });
  K.mat(0x3a2a28, 'plain');
  K.cyl(x, y + 0.23 * s, z, 0.11 * s, 0.11 * s, 0.06 * s, 6, { b: 0 });
  K.cyl(x, y - 0.29 * s, z, 0.11 * s, 0.11 * s, 0.06 * s, 6, { b: 0, bottom: true });
  if (s > 0.8) { K.mat(0xd83a2a, 'cloth'); K.cyl(x, y - 0.5 * s, z, 0.04 * s, 0.015 * s, 0.22 * s, 4, { top: false }); }
}

/** String of paper lanterns between two points. */
export function lanternString(K, A, B, drop = 0.8, n = 7, s = 0.8) {
  K.mat(0x4a3a30, 'rope'); K.tube(sag(A, B, drop, 10), 0.02, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    paperLantern(K, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.3 * s, A[2] + (B[2] - A[2]) * t, s, LANTERNS[i % 4]);
  }
}

/** Timber post with a hanging lantern; the arm points along local +X. */
export function lanternPost(K, h = 3, col = LANTERNS[0]) {
  K.mat(COL.basalt, 'stone'); K.cyl(0, -0.4, 0, 0.3, 0.24, 0.8, 6, { k0: 0.7 });
  K.mat(COL.woodDark, 'wood'); K.box(0, h / 2, 0, 0.18, h + 0.2, 0.18, { ao: 0.3, b: 0.03 });
  K.box(0.35, h - 0.1, 0, 1.0, 0.12, 0.12, { b: 0.02 });
  K.beam([0.05, h - 0.6, 0], [0.45, h - 0.12, 0], 0.08, 0.08, { b: 0 });
  K.mat(COL.terra, 'clay'); K.lathe(0, h + 0.08, 0, [[0.2, 0], [0.2, 0.05], [0, 0.28]], 4, { a0: 0.785 });
  K.mat(COL.rope, 'rope'); K.rod([0.72, h - 0.15, 0], [0.72, h - 0.35, 0], 0.015, 0.015, 3, { top: false });
  K.cyl(0, h - 0.75, 0, 0.13, 0.13, 0.12, 6, { b: 0 });
  paperLantern(K, 0.72, h - 0.62, 0, 1.0, col);
}

/** Carved basalt lantern. Returns the light position. */
export function stoneLantern(K, s = 1, col = COL.basaltLight) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(col, 'stone');
  K.lathe(0, -0.3, 0, [[0.42, 0, 0.7], [0.4, 0.5], [0.2, 0.62], [0.15, 1.3], [0.36, 1.42], [0.36, 1.52], [0, 1.52]], 6);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.785; K.box(Math.cos(a) * 0.24, 1.42, Math.sin(a) * 0.24, 0.09, 0.42, 0.09, { b: 0 }); }
  K.lathe(0, 1.6, 0, [[0.2, 0, 0.6], [0.52, 0.02], [0.5, 0.1], [0.2, 0.3], [0.08, 0.38], [0.12, 0.46], [0, 0.62]], 6);
  K.mat(0xffa040, 'plain', FX.glow); K.cyl(0, 1.24, 0, 0.17, 0.17, 0.34, 6, { b: 0 });
  K.pop();
  return K.world(0, 1.4 * s, 0);
}

/** Iron fire bowl on y. Returns the flame position. */
export function fireBowl(K, x, y, z, r = 0.5) {
  K.mat(COL.iron, 'plain', FX.gloss);
  K.lathe(x, y, z, [[r * 0.4, 0], [r * 0.3, r * 0.2], [r * 0.85, r * 0.5], [r * 1.05, r * 0.85], [r * 0.92, r * 0.85, 0.5], [0, r * 0.6, 0.4]], 12);
  K.mat(COL.brass, 'plain', FX.gloss); c.hring(K, x, y + r * 0.8, z, r * 1.04, r * 0.07, 12, 4);
  K.mat(0xff5a1a, 'plain', CFX.pulse); K.lathe(x, y + r * 0.62, z, [[r * 0.85, 0], [r * 0.5, r * 0.18], [0, r * 0.22]], 8);
  return K.world(x, y + r * 0.75, z);
}

/** Tiki torch. Returns the flame position. */
export function torch(K, h = 2) {
  K.mat(COL.bamboo, 'wood'); K.cyl(0, -0.3, 0, 0.06, 0.05, h + 0.3, 6, { k0: 0.7, top: false });
  K.mat(0x8a7a40, 'wood'); for (const t of [0.3, 0.6]) K.cyl(0, h * t, 0, 0.07, 0.07, 0.05, 6, { b: 0 });
  K.mat(0x7a5030, 'thatch'); K.lathe(0, h - 0.25, 0, [[0.06, 0], [0.16, 0.3], [0.14, 0.45], [0, 0.42]], 7);
  K.mat(0xff6a20, 'plain', CFX.pulse); K.cyl(0, h + 0.17, 0, 0.11, 0.08, 0.06, 6, { b: 0 });
  return K.world(0, h + 0.2, 0);
}

// ---------------- small props ----------------
export function amphora(K, x, y, z, s = 1, col = COL.terra) {
  K.mat(K.vary(col, 0.08), 'clay');
  K.lathe(x, y, z, [[0.16, 0, 0.7], [0.3, 0.2], [0.34, 0.42], [0.26, 0.62], [0.14, 0.72], [0.18, 0.8, 1.1], [0.12, 0.8], [0, 0.7, 0.3]].map(([r, h, k]) => [r * s, h * s, k]), 10);
  K.mat(COL.cream, 'plain'); K.lathe(x, y + 0.4 * s, z, [[0.345 * s, 0], [0.335 * s, 0.07 * s]], 10);
}
export function pottedPlant(K, x, y, z, s = 1, col = HIBISCUS[0]) {
  K.mat(COL.terra, 'clay');
  K.lathe(x, y, z, [[0.2 * s, 0, 0.7], [0.3 * s, 0.4 * s], [0.35 * s, 0.42 * s], [0.35 * s, 0.52 * s, 1.1], [0.28 * s, 0.52 * s], [0, 0.46 * s, 0.5]], 10);
  hibiscus(K, x, y + 0.4 * s, z, 0.36 * s, col, { n: 2, nf: 5, fs: 0.12 * s });
}
export function ropeCoil(K, x, y, z, s = 1) {
  K.mat(COL.rope, 'rope');
  for (let i = 0; i < 3; i++) c.hring(K, x, y + (0.05 + i * 0.08) * s, z, (0.3 - i * 0.04) * s, 0.05 * s, 10, 4);
}
export function lifeRing(K, x, y, z, r = 0.32) {
  for (let i = 0; i < 8; i++) {
    K.mat(i % 2 ? 0xfff6ea : 0xe8452e, 'plain', FX.gloss);
    const pts = []; for (let k = 0; k <= 3; k++) { const a = ((i + k / 3) / 8) * TAU; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); }
    K.tube(pts, r * 0.28, 6);
  }
}
/** Cheaper crate for repeated cargo. */
export function box(K, x, y, z, s = 0.8, ry = 0, col = 0xc08a55) {
  K.push(x, y, z, ry);
  K.mat(K.vary(col, 0.08), 'planks'); K.box(0, s / 2, 0, s, s, s, { b: 0.03, ao: 0.25, skip: 'y' });
  K.mat(mul(col, 0.75), 'wood');
  for (const t of [0.08, 0.92]) K.box(0, s * t, 0, s + 0.04, s * 0.14, s + 0.04, { b: 0 });
  K.pop();
}
export function keg(K, x, y, z, s = 1, col = 0xa86c40) {
  K.mat(K.vary(col, 0.08), 'wood');
  K.lathe(x, y, z, [[0.28 * s, 0, 0.7], [0.36 * s, 0.45 * s], [0.29 * s, 0.9 * s, 1.05], [0.25 * s, 0.9 * s], [0, 0.86 * s, 0.9]], 10);
  K.mat(0x4a4a56, 'plain', FX.gloss);
  for (const t of [0.2, 0.68]) K.lathe(x, y + t * s, z, [[0.345 * s, 0], [0.35 * s, 0.06 * s]], 10);
}

/** Flat-topped stone bench. */
export function stoneBench(K) {
  K.mat(COL.basalt, 'stone'); for (const s of [-0.7, 0.7]) K.box(s, 0.15, 0, 0.35, 0.6, 0.5, { b: 0.05, ao: 0.3 });
  K.mat(COL.woodLight, 'wood'); for (let i = 0; i < 3; i++) { K.col(K.vary(COL.woodLight, 0.08)); K.box(0, 0.49, -0.2 + i * 0.2, 2.0, 0.08, 0.18, { b: 0.02 }); }
}

/** Parasol with striped canopy. */
export function parasol(K, col = COL.coral, r = 1.5, h = 2.5) {
  K.mat(COL.woodLight, 'wood'); K.cyl(0, -0.2, 0, 0.04, 0.04, h + 0.4, 6);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2;
    K.mat(i % 2 ? 0xfff4e0 : col, 'cloth');
    const A = [0, h + 0.15, 0], B = [Math.cos(a) * r, h - 0.35, Math.sin(a) * r], C = [Math.cos(b) * r, h - 0.35, Math.sin(b) * r];
    K.face([A, B, C], [Math.cos(m) * 0.4, 1, Math.sin(m) * 0.4]);
    K.face([A, B, C], [0, -1, 0], 0.7);
    const D = [B[0], B[1] - 0.18, B[2]], E = [C[0], C[1] - 0.18, C[2]];
    K.face([B, C, E, D], [Math.cos(m), 0, Math.sin(m)], 0.9); K.face([B, C, E, D], [-Math.cos(m), 0, -Math.sin(m)], 0.7);
  }
}

/** Irregular pool outline. */
export function blob(x, z, rx, rz, n = 18, seed = 1, amp = 0.12) {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = 1 + amp * Math.sin(a * 2 + seed) + amp * 0.6 * Math.sin(a * 3 + seed * 2.3); return [x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k]; });
}
/** Water disc with a deeper centre. */
export function water(K, x, y, z, pts, deep = 0x1a90b8, shallow = 0x70e0d0) {
  K.mat(deep, 'plain', CFX.water);
  const ctr = K.v(x, y, z, 0, 1, 0);
  K.col(mix(deep, shallow, 0.35));
  const mid = pts.map(([a, b]) => K.v(x + (a - x) * 0.65, y, z + (b - z) * 0.65, 0, 1, 0));
  K.col(shallow);
  const out = pts.map(([a, b]) => K.v(a, y, b, 0, 1, 0));
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; K.otri(ctr, mid[i], mid[j]); K.quad(mid[i], out[i], out[j], mid[j]); }
}

/** Flame silhouette in the XY plane, base at y=0, height ~1. */
export function flamePts(s = 1, n = 28) {
  const key = [[0, 0], [0.22, 0.03], [0.36, 0.16], [0.4, 0.34], [0.34, 0.52], [0.38, 0.7], [0.24, 0.6], [0.2, 0.74], [0.1, 0.9], [0.06, 1.08], [-0.08, 0.9], [-0.16, 0.72], [-0.2, 0.58], [-0.3, 0.66], [-0.34, 0.78], [-0.4, 0.56], [-0.4, 0.32], [-0.34, 0.14], [-0.2, 0.03]];
  const cv = new THREE.CatmullRomCurve3(key.map(([a, b]) => new THREE.Vector3(a, b, 0)), true, 'catmullrom', 0.3);
  return cv.getSpacedPoints(n * 2).slice(0, -1).map((p) => [p.x * s, p.y * s]);
}

/** Ammonite relief on the XY plane. */
export function ammonite(K, r, col = 0xe0c8a0, o = {}) {
  if (o.back !== false) { K.mat(o.back ?? mul(col, 0.7), 'stone'); c.disc(K, 0, 0, 0, r * 1.05, r * 0.12, 20); }
  K.mat(col, o.tex || 'stone', o.fx || 0);
  const N = o.n ?? 40, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = t * TAU * 2.5, q = r * (0.06 + 0.72 * t * t + 0.08 * t); pts.push([Math.cos(a) * q, Math.sin(a) * q, r * 0.16]); }
  K.tube(pts, (t) => r * (0.04 + 0.17 * t) * (1 + 0.08 * Math.sin(t * 90)), 6, { cap: true });
}

export { curve, sag, Kit };
