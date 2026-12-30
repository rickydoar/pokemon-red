import * as THREE from 'three';
import { clamp, lerp, smooth, fbm } from '../../../../core.js';
import { U } from '../../../shared.js';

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
export const MAP = { x0: -110, z0: -240, size: 275 };

/** CPU lookup into the shared noise texture. */
function noiseAt(u, v, ch) {
  const img = U.uNoise.value.image, N = img.width, D = img.data;
  const x = (u - Math.floor(u)) * N - 0.5, y = (v - Math.floor(v)) * N - 0.5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const g = (a, b) => D[((((b % N) + N) % N) * N + (((a % N) + N) % N)) * 4 + ch] / 255;
  return lerp(lerp(g(i, j), g(i + 1, j), fx), lerp(g(i, j + 1), g(i + 1, j + 1), fx), fy);
}

/** Mirrors the dapple the biome ground paints, so shafts can land in its bright patches. */
export function groundDapple(x, y, z, sun) {
  const sy = Math.max(sun.y, 0.3), qx = x - (sun.x * y) / sy, qz = z - (sun.z * y) / sy;
  return noiseAt(qx / 38, qz / 38, 0) * 0.7 + noiseAt(qx / 13 + 0.5, qz / 13 + 0.5, 1) * 0.3;
}

/**
 * Sunlight map on the ground plane.
 * R: openness of the canopy shadow (1 = full sun). G: enclosure of the deep forest. B: strength of the shafts.
 */
// `more(x, z)` adds enclosure around the side trails.
export function makeLightMap(G, trail, pools, glades, more = () => 0) {
  const N = 320, data = new Uint8Array(N * N * 4), px = MAP.size / N;
  const M = 70, E = new Float32Array(M * M), cs = MAP.size / (M - 1);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = MAP.x0 + i * cs, z = MAP.z0 + j * cs, { s, d } = trail.near(x, z);
    const ends = smooth(0, 14, s) * smooth(trail.len - 2, trail.len - 18, s);
    const other = Math.min(G.zoneDist(G.ZONE.pewter, x, z) - G.ZONE.pewter.w, G.zoneDist(G.ZONE.route2, x, z) - G.ZONE.route2.w);
    E[j * M + i] = Math.max(smooth(56, 32, d) * ends, more(x, z)) * smooth(-4, 10, other);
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
      const d = Math.hypot(MAP.x0 + (i + 0.5) * px - x, MAP.z0 + (j + 0.5) * px - z), v = smooth(r + soft, Math.max(0, r - soft), d) * k;
      if (v > arr[j * N + i]) arr[j * N + i] = v;
    }
  };
  for (const p of pools) { splat(O, p.x, p.z, p.r * 1.15, 1, p.r * 0.6); splat(S, p.x, p.z, p.r * 1.1, p.k ?? 1, p.r * 0.8 + 0.8); }
  for (const g of glades) splat(O, g.x, g.z, g.r, g.k ?? 1, 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, e = enc(MAP.x0 + (i + 0.5) * px, MAP.z0 + (j + 0.5) * px);
    data[k * 4] = Math.round(255 * Math.max(O[k], 1 - e)); data[k * 4 + 1] = Math.round(255 * e); data[k * 4 + 2] = Math.round(255 * S[k]); data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { enc, uniforms: { uFMap: { value: tex }, uFRect: { value: new THREE.Vector3(MAP.x0, MAP.z0, 1 / MAP.size) } } };
}

/** Edit the terrain masks under the forest's own props before terrain and grass are built. */
export function paintGround(F, x, z, r, fn) {
  const i0 = Math.max(0, Math.floor((x - r - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((x + r - F.x0) / F.step));
  const j0 = Math.max(0, Math.floor((z - r - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((z + r - F.z0) / F.step));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = F.x0 + i * F.step, pz = F.z0 + j * F.step; fn((j * F.nx + i) * 4, px, pz, Math.hypot(px - x, pz - z)); }
}

export const patchy = (x, z, f = 0.08) => fbm(x * f + 31, z * f + 17, 3);
