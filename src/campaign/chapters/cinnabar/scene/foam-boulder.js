import * as THREE from 'three';
import { rng, smooth, lerp } from '../../../../core.js';
import { Mesh3, n3 } from '../../../../hd/cave/geo.js';
import { rgb } from '../../../../hd/town/kit.js';
import { crystal } from '../../../../hd/cave/forms.js';
import { lump, icicle, V } from './foam-forms.js';

// Frost-crusted Strength boulders. Built at unit scale; the block's `scale` (1.5) brings them to size.

const cache = {};
function geometry(seed) {
  if (cache[seed]) return cache[seed];
  const R = rng(seed), M = new Mesh3(2048), G = new Mesh3(256);
  const cy = 0.82, rx = 1.38, ry = 1.12, rz = 1.32;
  lump(M, R, 0, cy, 0, rx, ry, rz, 0x8c8aa4, { stone: true, snow: 0.95, glow: 0.6, sides: 28, rings: 18, planes: 10, rot: 0 });
  lump(M, R, 0.85, 0.4, 0.55, 0.6, 0.5, 0.55, 0x6c6e8c, { stone: true, snow: 0.8, sides: 12, rings: 8 });
  lump(M, R, -0.9, 0.35, -0.4, 0.55, 0.45, 0.55, 0x6c6e8c, { stone: true, snow: 0.8, sides: 12, rings: 8 });
  // cap of snow with a dripping lip
  const n = 28, v0 = M.n, i0 = M.ni, c = rgb(0xe0ecff), top = cy + ry * 0.8;
  const rows = [[0, 0.24], [0.45, 0.2], [0.8, 0.08], [1.02, -0.12], [1.1, -0.3], [0.95, -0.4]];
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832, w = 0.85 + (n3(Math.cos(a) * 1.5 + seed, 2, Math.sin(a) * 1.5) - 0.5) * 0.5;
    const drip = j >= 3 ? Math.max(0, Math.sin(a * 7 + seed)) * 0.12 : 0, [q, y] = rows[j];
    M.v(Math.cos(a) * q * w * 1.02, top + y - drip - q * 0.12, Math.sin(a) * q * w, 0, 1, 0, c, j > 4 ? 0.8 : 1.3, 1, 0, 0, 0);
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = v0 + j * n + i, b = v0 + j * n + ((i + 1) % n); M.tri(a, b, a + n); M.tri(b, b + n, a + n); }
  M.smooth(v0, i0);
  // icicles under the brow
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.2832 + R() * 0.3, d = 1.02 + R() * 0.12, l = 0.15 + R() * 0.35;
    icicle(M, Math.cos(a) * d, cy + 0.25 + R() * 0.2, Math.sin(a) * d, l, 0.04 + l * 0.1, { glow: 0.5 });
  }
  for (let i = 0; i < 5; i++) {
    const a = 2 + i * 0.25 + R() * 0.2, l = 0.3 + R() * 0.4;
    crystal(G, R, V(Math.cos(a) * 0.75, 1.35, Math.sin(a) * 0.75), V(Math.cos(a), 1.2, Math.sin(a)), l, l * 0.22, 0x70d0ff);
  }
  return (cache[seed] = [M.geometry().scale(1.15, 1.15, 1.15), G.geometry().scale(1.15, 1.15, 1.15)]);
}

export function frostBoulder(C, seed) {
  const [a, b] = geometry(seed), g = new THREE.Group();
  const m = new THREE.Mesh(a, C.iceMat); m.castShadow = m.receiveShadow = true;
  g.add(m, new THREE.Mesh(b, C.gemMat));
  return g;
}

/** Pose of a boulder pushed by k (0..1). Into a pit it rolls over the lip and settles. */
export function pushPose(obj, b, k, s, pit) {
  const [dx, dz] = b.push, l = Math.hypot(dx, dz) || 1;
  const slide = pit ? smooth(0, 0.75, k) : smooth(0, 1, k), drop = pit ? smooth(0.55, 1, k) : 0;
  obj.position.set(b.x + dx * slide, -drop * drop * 1.15 + Math.sin(drop * Math.PI) * 0.25, b.z + dz * slide);
  const tilt = Math.sin(k * 30) * 0.025 * (1 - k) + (pit ? Math.sin(drop * Math.PI) * 0.3 + drop * 0.12 : 0);
  obj.rotation.set(0, b.yaw || 0, 0);
  obj.rotateOnWorldAxis(V(dz / l, 0, -dx / l), tilt);
  obj.scale.setScalar(pit ? s * lerp(1, 0.85, drop) : s * (1 - smooth(0.7, 1, k)));
}
