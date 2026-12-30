import * as THREE from 'three';
import { rng } from '../../../../core.js';

// Tileable ice detail, painted once.
// R: fracture lines (1 on a crack), G: per-plate tone, B: melt dimples (0 in the hollow, 1 on the ridge), A: cloudy inclusions.

const N = 512;
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

function field(p, oct, R) {
  const out = new Float32Array(N * N); let amp = 1, tot = 0;
  const I0 = new Int32Array(N), I1 = new Int32Array(N), S = new Float32Array(N);
  for (let o = 0; o < oct; o++, p *= 2, amp *= 0.5) {
    const L = Float32Array.from({ length: p * p }, () => R() * amp);
    for (let x = 0; x < N; x++) { const u = (x / N) * p, i = u | 0, f = u - i; I0[x] = i; I1[x] = (i + 1) % p; S[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) {
      const r0 = I0[y] * p, r1 = I1[y] * p, sv = S[y], row = y * N;
      for (let x = 0; x < N; x++) {
        const a = L[r0 + I0[x]], b = L[r1 + I0[x]], su = S[x];
        const t = a + (L[r0 + I1[x]] - a) * su, u = b + (L[r1 + I1[x]] - b) * su;
        out[row + x] += t + (u - t) * sv;
      }
    }
    tot += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i] / tot - 0.5;
  return out;
}

function cells(c, R, jit, w1, w2, k, cb) {
  const S = new Float32Array(c * c * 2);
  for (let i = 0; i < c * c * 2; i++) S[i] = 0.5 + (R() - 0.5) * jit;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = (x / N) * c + w1[i] * k, v = (y / N) * c + w2[i] * k, gx = Math.floor(u), gy = Math.floor(v);
    let d1 = 1e9, d2 = 1e9, id = 0, ax = 0, ay = 0, bx = 1, by = 0;
    for (let j = -1; j <= 1; j++) {
      const row = ((((gy + j) % c) + c) % c) * c;
      for (let q = -1; q <= 1; q++) {
        const s = row + ((((gx + q) % c) + c) % c);
        const dx = u - (gx + q + S[s * 2]), dy = v - (gy + j + S[s * 2 + 1]), d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; bx = ax; by = ay; d1 = d; id = s; ax = dx; ay = dy; } else if (d < d2) { d2 = d; bx = dx; by = dy; }
      }
    }
    const el = Math.hypot(ax - bx, ay - by) || 1;
    cb(i, (d2 - d1) / (2 * el), Math.sqrt(d1), id);
  }
}

let cache;
export function iceTexture() {
  if (cache) return cache;
  const R = rng(1440), data = new Uint8Array(N * N * 4);
  const w1 = field(8, 4, R), w2 = field(8, 4, R), brk = field(4, 3, R), cloud = field(4, 5, R);
  const tone = Array.from({ length: 36 }, () => R());
  const j1 = field(32, 2, R), j2 = field(32, 2, R);
  cells(6, R, 0.95, j1, j2, 0.12, (i, e, d, id) => {
    const open = Math.min(1, Math.max(0, brk[i] * 5 + 0.5));
    const line = Math.max(0, 1 - e / 0.014), haze = Math.exp(-e * 14) * 0.4;
    data[i * 4] = q8(Math.max(line, haze) * open);
    data[i * 4 + 1] = q8(tone[id]);
    data[i * 4 + 3] = q8(cloud[i] * 2.6 + 0.5);
  });
  cells(9, R, 0.8, w2, w1, 0.8, (i, e, d) => { data[i * 4 + 2] = q8(Math.pow(Math.min(1, d / 0.75), 1.6)); });
  // finer hairline fractures
  cells(13, R, 1, j2, j1, 0.25, (i, e) => {
    if (brk[i] < 0.02) return;
    const l = Math.max(0, 1 - e / 0.025) * 150;
    if (l > data[i * 4]) data[i * 4] = l;
  });
  const t = (cache = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
