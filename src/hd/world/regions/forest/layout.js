import * as THREE from 'three';
import { clamp, smooth, fbm } from '../../../../core.js';

// Trail frame, fixed spots and the map of sunlight reaching the forest floor.

// NPC and pickup spots from tools/dev/spots.md, kept here so the layout never depends on load order.
export const SPOTS = { f1: [-24.2, -95.1], f2: [-6.7, -110.7], f3: [29.3, -129.2], i5: [-36.5, -100.2], i6: [28, -113.4], s4: [8, -162], i7: [-16, -170] };

export function makeTrail(pts) {
  const segs = []; let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    segs.push({ ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, l, s0: len }); len += l;
  }
  const raw = (s) => {
    s = clamp(s, 0, len - 1e-4);
    let g = segs[0]; for (const q of segs) if (s >= q.s0) g = q;
    const d = s - g.s0; return [g.ax + g.dx * d, g.az + g.dz * d];
  };
  /** Point at distance s along the trail, offset sideways (positive = right of travel). */
  const at = (s, off = 0, sm = 0) => {
    const [x, z] = raw(s), a = raw(s - 1 - sm), b = raw(s + 1 + sm), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    return { x: x - dz * off, z: z + dx * off, dx, dz };
  };
  /** Nearest distance along the trail and signed offset. */
  const near = (x, z) => {
    let best = 1e9, s = 0, off = 0;
    for (const g of segs) {
      const d = clamp((x - g.ax) * g.dx + (z - g.az) * g.dz, 0, g.l), px = g.ax + g.dx * d, pz = g.az + g.dz * d, q = Math.hypot(x - px, z - pz);
      if (q < best) { best = q; s = g.s0 + d; off = ((x - px) * -g.dz + (z - pz) * g.dx) < 0 ? -q : q; }
    }
    return { s, off, d: best };
  };
  return { len, at, near };
}

// Area covered by the sunlight map.
export const MAP = { x0: -110, z0: -200, size: 220 };

/**
 * Sunlight map on the ground plane.
 * R: openness of the canopy shadow (1 = full sun). G: enclosure of the deep forest. B: strength of the shafts.
 */
export function makeLightMap(G, trail, pools, glades) {
  const N = 256, data = new Uint8Array(N * N * 4), px = MAP.size / N;
  // enclosure on a coarse grid
  const M = 56, E = new Float32Array(M * M), cs = MAP.size / (M - 1);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = MAP.x0 + i * cs, z = MAP.z0 + j * cs, { s, d } = trail.near(x, z);
    const ends = smooth(2, 16, s) * smooth(trail.len - 4, trail.len - 20, s);
    const other = Math.min(G.zoneDist(G.ZONE.pewter, x, z) - G.ZONE.pewter.w, G.zoneDist(G.ZONE.route2, x, z) - G.ZONE.route2.w);
    E[j * M + i] = smooth(52, 30, d) * ends * smooth(-6, 8, other);
  }
  const enc = (x, z) => {
    const fx = clamp((x - MAP.x0) / cs, 0, M - 1.001), fz = clamp((z - MAP.z0) / cs, 0, M - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * M + i;
    return (E[k] * (1 - u) + E[k + 1] * u) * (1 - v) + (E[k + M] * (1 - u) + E[k + M + 1] * u) * v;
  };
  const O = new Float32Array(N * N), S = new Float32Array(N * N);
  const splat = (arr, x, z, r, k, soft) => {
    const e = r + soft, i0 = Math.max(0, Math.floor((x - e - MAP.x0) / px)), i1 = Math.min(N - 1, Math.ceil((x + e - MAP.x0) / px));
    const j0 = Math.max(0, Math.floor((z - e - MAP.z0) / px)), j1 = Math.min(N - 1, Math.ceil((z + e - MAP.z0) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(MAP.x0 + (i + 0.5) * px - x, MAP.z0 + (j + 0.5) * px - z), v = smooth(r + soft, r - soft, d) * k;
      if (v > arr[j * N + i]) arr[j * N + i] = v;
    }
  };
  for (const p of pools) { splat(O, p.x, p.z, p.r, 1, 0.9); splat(S, p.x, p.z, p.r, p.k ?? 1, 1.6); }
  for (const g of glades) splat(O, g.x, g.z, g.r, g.k ?? 1, 2.5);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, e = enc(MAP.x0 + (i + 0.5) * px, MAP.z0 + (j + 0.5) * px);
    data[k * 4] = Math.round(255 * Math.max(O[k], 1 - e)); data[k * 4 + 1] = Math.round(255 * e); data[k * 4 + 2] = Math.round(255 * S[k]); data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { enc, uniforms: { uFMap: { value: tex }, uFRect: { value: new THREE.Vector3(MAP.x0, MAP.z0, 1 / MAP.size) } } };
}

export const patchy = (x, z, f = 0.08) => fbm(x * f + 31, z * f + 17, 3);
