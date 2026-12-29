import * as THREE from 'three';
import { rng } from '../../core.js';

// Tileable VFX noise, baked once.
// R: smooth billow fbm   G: caustic web (1 on cell borders)   B: stretched flow streaks   A: soft cell blobs
let tex;
export function vfxTex() {
  if (tex) return tex;
  const N = 256, data = new Uint8Array(N * N * 4), R = rng(7331);
  const C = 6, pts = Array.from({ length: C * C }, () => [0.15 + R() * 0.7, 0.15 + R() * 0.7]);
  const fb = (u, v, px, py, o, s) => {
    let a = 0.5, t = 0, n = 0;
    for (let i = 0; i < o; i++) {
      // anisotropic noise: sample on a lattice that tiles in both axes
      const X = u * px, Y = v * py;
      t += a * aniso(X, Y, px, py, s + i * 7); n += a; a *= 0.5; px *= 2; py *= 2;
    }
    return t / n;
  };
  const st = (v, k) => Math.max(0, Math.min(1, (v - 0.5) * k + 0.5));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const a = fb(u, v, 4, 4, 4, 1), b = fb(u, v, 4, 4, 3, 20);
    const wu = u * C + (a - 0.5) * 1.6, wv = v * C + (b - 0.5) * 1.6;
    const cx = Math.floor(wu), cy = Math.floor(wv); let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const gx = cx + k, gy = cy + j, p = pts[(((gy % C) + C) % C) * C + (((gx % C) + C) % C)];
      const d = Math.hypot(gx + p[0] - wu, gy + p[1] - wv);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    data[i] = st(a, 2.3) * 255;
    data[i + 1] = Math.max(0, 1 - (d2 - d1) * 1.6) ** 1.5 * 255;
    data[i + 2] = st(fb(u + (b - 0.5) * 0.06, v, 12, 3, 3, 40), 2.4) * 255;
    data[i + 3] = Math.max(0, 1 - d1 * 1.25) * 255;
  }
  tex = new THREE.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

function h(x, y, s) { let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function aniso(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = h(x0, y0, s), b = h(x1, y0, s), c = h(x0, y1, s), d = h(x1, y1, s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
