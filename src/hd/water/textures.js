import * as THREE from 'three';
import { rng } from '../../core.js';

// Tileable textures generated once and shared by every water surface and waterfall.

const cache = {};

function finish(data, n, aniso = 4) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

// Periodic gradient noise on a px * py lattice, output roughly -1..1.
function perlin(px, py, R) {
  const g = new Float32Array(px * py * 2);
  for (let i = 0; i < px * py; i++) { const a = R() * 6.2832; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  return (u, v) => {
    const x = u * px, y = v * py; let xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    xi = ((xi % px) + px) % px; yi = ((yi % py) + py) % py;
    const x1 = (xi + 1) % px, y1 = (yi + 1) % py;
    const a = (yi * px + xi) * 2, b = (yi * px + x1) * 2, c = (y1 * px + xi) * 2, d = (y1 * px + x1) * 2;
    const n00 = g[a] * xf + g[a + 1] * yf, n10 = g[b] * (xf - 1) + g[b + 1] * yf;
    const n01 = g[c] * xf + g[c + 1] * (yf - 1), n11 = g[d] * (xf - 1) + g[d + 1] * (yf - 1);
    const sx = xf * xf * xf * (xf * (xf * 6 - 15) + 10), sy = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    return ((n00 + (n10 - n00) * sx) * (1 - sy) + (n01 + (n11 - n01) * sx) * sy) * 1.5;
  };
}

// Periodic Worley noise. Returns f1 and f2 through `o`.
function worley(c, R, jit = 0.9) {
  const p = new Float32Array(c * c * 2);
  for (let i = 0; i < c * c * 2; i++) p[i] = 0.5 + (R() - 0.5) * jit;
  return (u, v, o) => {
    const x = u * c, y = v * c, cx = Math.floor(x), cy = Math.floor(y);
    let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j, k = ((((gy % c) + c) % c) * c + (((gx % c) + c) % c)) * 2;
      const dx = gx + p[k] - x, dy = gy + p[k + 1] - y, d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    o[0] = Math.sqrt(f1); o[1] = Math.sqrt(f2);
    return o;
  };
}

/**
 * RG: surface slope (0.5 = flat). B: height. A: crest sharpness.
 * Built from a spectrum of periodic waves with sharpened crests.
 */
export function waveTex() {
  if (cache.wave) return cache.wave;
  const N = 256, R = rng(4242), H = new Float32Array(N * N);
  const waves = [];
  for (let i = 0; i < 26; i++) {
    const f = 2 + Math.pow(i / 26, 1.3) * 11, a = (R() - 0.5) * 2.6 + (i % 5 === 0 ? 1.6 : 0);
    let kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f);
    if (!kx && !ky) kx = 2;
    const k = Math.hypot(kx, ky);
    waves.push([kx, ky, 1 / Math.pow(k, 1.25), R() * 6.2832]);
  }
  const warp = perlin(4, 4, R);
  let lo = 1e9, hi = -1e9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, w = warp(u, v) * 1.6;
    let h = 0;
    for (let i = 0; i < waves.length; i++) {
      const q = waves[i], s = Math.sin((q[0] * u + q[1] * v) * 6.2832 + q[3] + w * (0.6 + (i % 3) * 0.3)) * 0.5 + 0.5;
      h += q[2] * (s * s * 0.8 + s * 0.2);
    }
    H[y * N + x] = h; if (h < lo) lo = h; if (h > hi) hi = h;
  }
  for (let i = 0; i < H.length; i++) H[i] = (H[i] - lo) / (hi - lo);
  const at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  let mx = 0; const S = new Float32Array(N * N * 2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 2; S[i] = at(x + 1, y) - at(x - 1, y); S[i + 1] = at(x, y + 1) - at(x, y - 1);
    mx += S[i] * S[i];
  }
  const sc = 0.36 / Math.sqrt(mx / (N * N));
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, lap = (at(x + 3, y) + at(x - 3, y) + at(x, y + 3) + at(x, y - 3)) * 0.25 - H[i];
    d[i * 4] = b8(0.5 + 0.5 * S[i * 2] * sc); d[i * 4 + 1] = b8(0.5 + 0.5 * S[i * 2 + 1] * sc);
    d[i * 4 + 2] = b8(H[i]); d[i * 4 + 3] = b8(0.5 - lap * 9);
  }
  return (cache.wave = finish(d, N, 8));
}

/**
 * Hand-placed tapered strokes running along V, for falling water.
 * R: broad soft columns. G: medium strokes. B: thin bright strokes. A: slow column variation.
 */
export function strokeTex() {
  if (cache.stroke) return cache.stroke;
  const N = 512, R = rng(2024), ch = [0, 1, 2, 3].map(() => new Float32Array(N * N));
  const stroke = (buf, count, wMin, wMax, lMin, lMax, soft) => {
    for (let s = 0; s < count; s++) {
      const cx = R() * N, cy = R() * N, w = lerpN(wMin, wMax, R()), l = lerpN(lMin, lMax, R()), amp = 0.55 + R() * 0.45, sway = (R() - 0.5) * w;
      for (let j = 0; j < l; j++) {
        const t = j / l, prof = Math.sin(Math.PI * Math.pow(t, 1.5)); // head at +V
        const hw = Math.max(0.6, w * Math.pow(prof, 0.7)), x0 = cx + sway * Math.sin(t * 3.14);
        const y = (Math.floor(cy) + j) % N;
        for (let i = Math.floor(x0 - hw); i <= Math.ceil(x0 + hw); i++) {
          const q = Math.abs(i - x0) / hw; if (q >= 1) continue;
          const v = amp * Math.min(1, (1 - q) / soft) * Math.min(1, prof * 1.6);
          const k = y * N + (((i % N) + N) % N); if (v > buf[k]) buf[k] = v;
        }
      }
    }
  };
  stroke(ch[0], 34, 14, 32, 200, 500, 0.8);
  stroke(ch[1], 44, 6, 15, 140, 400, 0.5);
  stroke(ch[2], 70, 2.5, 6, 80, 260, 0.6);
  const p = perlin(8, 2, R), p2 = perlin(16, 3, R);
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x;
    d[k * 4] = b8(ch[0][k]); d[k * 4 + 1] = b8(ch[1][k]); d[k * 4 + 2] = b8(ch[2][k]);
    d[k * 4 + 3] = b8(0.5 + (p(x / N, y / N) * 0.75 + p2(x / N, y / N) * 0.35) * 1.0);
  }
  return (cache.stroke = finish(d, N, 4));
}
// Remaps values to a uniform distribution so a threshold equals the covered fraction.
function equalize(src, d, c) {
  let lo = Infinity, hi = -Infinity; for (const v of src) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const B = 1024, h = new Float32Array(B), bin = (v) => Math.min(B - 1, (((v - lo) / (hi - lo)) * B) | 0);
  for (const v of src) h[bin(v)]++;
  let acc = 0; for (let i = 0; i < B; i++) { const n = h[i]; h[i] = (acc + n / 2) / src.length; acc += n; }
  for (let i = 0; i < src.length; i++) d[i * 4 + c] = b8(h[bin(src[i])]);
}
const lerpN = (a, b, t) => a + (b - a) * t;

/**
 * Foam fields. Thresholding at a falling level grows foam from thin webs to solid cover.
 * R: rounded lace. G: finer lace. B: clumpy fbm. A: soft caustic web.
 */
export function foamTex() {
  if (cache.foam) return cache.foam;
  const N = 384, R = rng(5150), d = new Uint8Array(N * N * 4), o = [0, 0];
  const F0 = new Float32Array(N * N), F1 = new Float32Array(N * N);
  const w1 = worley(8, R, 1), w2 = worley(17, R, 1), w3 = worley(6, R, 1);
  const p1 = perlin(4, 4, R), p2 = perlin(4, 4, R), p3 = perlin(8, 8, R), p4 = perlin(16, 16, R), p5 = perlin(32, 32, R), p6 = perlin(8, 8, R);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const a = p1(u, v), b = p2(u, v), c = p3(u, v), e = p4(u, v), f = p5(u, v), g = p6(u, v);
    w1(u + a * 0.05 + c * 0.02, v + b * 0.05 + g * 0.02, o);
    const big = Math.min(1.2, 0.55 * o[0] * 1.3 + 0.45 * (1 - Math.min(1, (o[1] - o[0]) * 1.6)));
    w2(u + g * 0.025 + e * 0.008, v + c * 0.025 - e * 0.008, o);
    const small = Math.min(1.2, 0.55 * o[0] * 1.3 + 0.45 * (1 - Math.min(1, (o[1] - o[0]) * 1.6)));
    const clump = 0.5 + (b * 0.5 + c * 0.35 + e * 0.2 + f * 0.1) * 0.9;
    F0[i / 4] = big * 0.62 + small * 0.25 + clump * 0.3;
    F1[i / 4] = small * 0.8 + clump * 0.3;
    d[i + 2] = b8(clump);
    w3(u + b * 0.07 + g * 0.03 + e * 0.01, v + a * 0.07 + c * 0.03 - e * 0.01, o);
    d[i + 3] = b8(Math.exp(-(o[1] - o[0]) * 6));
  }
  equalize(F0, d, 0); equalize(F1, d, 1);
  return (cache.foam = finish(d, N, 4));
}
