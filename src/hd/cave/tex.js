import * as THREE from 'three';
import { rng } from '../../core.js';

// Tileable textures painted once for the cave: chiseled rock and worn flagstones.

const N = 384;
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function field(n, px, py, oct, R) {
  const out = new Float32Array(n * n), I0 = new Int32Array(n), I1 = new Int32Array(n), SU = new Float32Array(n); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++, px *= 2, py *= 2, amp *= 0.5) {
    const L = Float32Array.from({ length: px * py }, () => R() * amp);
    for (let x = 0; x < n; x++) { const u = (x / n) * px, i = u | 0, fu = u - i; I0[x] = i; I1[x] = (i + 1) % px; SU[x] = fu * fu * (3 - 2 * fu); }
    for (let y = 0; y < n; y++) {
      const v = (y / n) * py, j = v | 0, fv = v - j, sv = fv * fv * (3 - 2 * fv), r0 = j * px, r1 = ((j + 1) % py) * px;
      for (let x = 0; x < n; x++) {
        const i = I0[x], i1 = I1[x], su = SU[x];
        const a = L[r0 + i] + (L[r0 + i1] - L[r0 + i]) * su, b = L[r1 + i] + (L[r1 + i1] - L[r1 + i]) * su;
        out[y * n + x] += a + (b - a) * sv;
      }
    }
    tot += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i] / tot - 0.5;
  return out;
}

function tex(data) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// Periodic voronoi. cb(i, edge, id, ox, oy, ex, ey): edge distance in cell units, (ox,oy) from site to pixel, (ex,ey) toward the edge.
function cells(cx, cy, R, warp, jit, cb, aspect = 1) {
  const S = new Float32Array(cx * cy * 2);
  for (let i = 0; i < cx * cy; i++) { S[i * 2] = 0.5 + (R() - 0.5) * jit; S[i * 2 + 1] = 0.5 + (R() - 0.5) * jit; }
  const ky = (cx / cy) * aspect;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = (x / N) * cx + warp[0][i], v = (y / N) * cy + warp[1][i], gx = Math.floor(u), gy = Math.floor(v);
    let d1 = 1e9, d2 = 1e9, id = 0, ax = 0, ay = 0, bx = 0, by = 0;
    for (let j = -1; j <= 1; j++) {
      const row = (((gy + j) % cy) + cy) % cy * cx;
      for (let k = -1; k <= 1; k++) {
        const c = row + ((((gx + k) % cx) + cx) % cx);
        const dx = u - (gx + k + S[c * 2]), dy = (v - (gy + j + S[c * 2 + 1])) * ky, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; bx = ax; by = ay; d1 = d; id = c; ax = dx; ay = dy; } else if (d < d2) { d2 = d; bx = dx; by = dy; }
      }
    }
    const ex = ax - bx, ey = ay - by, el = Math.sqrt(ex * ex + ey * ey) || 1;
    cb(i, (d2 - d1) / (2 * el), id, ax, ay, ex / el, ey / el);
  }
}

// Rock: RG tilt, B value, A crevice. Tall chiseled blocks, each split by one ridge.
function bakeRock() {
  const R = rng(808), data = new Uint8Array(N * N * 4);
  const w1 = field(N, 4, 4, 3, R), w2 = field(N, 4, 4, 3, R), grain = field(N, 16, 4, 3, R), brk = field(N, 4, 4, 2, R);
  for (let i = 0; i < w1.length; i++) { w1[i] *= 0.8; w2[i] *= 0.3; }
  const cx = 8, cy = 3, P = Array.from({ length: cx * cy }, () => ({ tx: (R() - 0.5) * 0.8, ty: (R() - 0.35) * 0.5, v: (R() - 0.5) * 0.22, ra: (R() - 0.5) * 0.8, ro: (R() - 0.5) * 0.4, open: 0.2 + R() * 0.3 }));
  for (const p of P) { p.ca = Math.cos(p.ra); p.sa = Math.sin(p.ra); }
  cells(cx, cy, R, [w1, w2], 0.85, (i, e, id, ox, oy, ex, ey) => {
    const p = P[id];
    const s = ox * p.ca + oy * p.sa * 0.6 - p.ro, side = ss(-0.03, 0.03, s) * 2 - 1;
    const bev = 1 - ss(0, 0.16, e);
    let tx = p.tx + side * p.open, ty = p.ty + side * 0.12;
    tx += ex * bev * 0.7; ty += ey * bev * 0.7;
    const open = ss(-0.02, 0.12, brk[i]);
    const crack = (1 - ss(0.0, 0.035, e)) * open * (0.4 + 0.6 * Math.abs(ex));
    const val = 0.5 + p.v + oy * 0.16 + grain[i] * 0.35 + (ey > 0 ? bev * ey * 0.12 : bev * ey * 0.15);
    data[i * 4] = q8(tx * 0.4 + 0.5); data[i * 4 + 1] = q8(ty * 0.4 + 0.5); data[i * 4 + 2] = q8(val); data[i * 4 + 3] = q8(crack);
  });
  return tex(data);
}

// Floor: RG tilt, B per-stone tone, A distance from the joint (0 in the joint).
function bakeFloor() {
  const R = rng(1212), data = new Uint8Array(N * N * 4);
  const w1 = field(N, 4, 4, 3, R), w2 = field(N, 4, 4, 3, R), grain = field(N, 8, 8, 3, R);
  for (let i = 0; i < w1.length; i++) { w1[i] *= 1.1; w2[i] *= 1.1; }
  const c = 6, P = Array.from({ length: c * c }, () => [(R() - 0.5) * 0.5, (R() - 0.5) * 0.5, R()]);
  cells(c, c, R, [w1, w2], 0.9, (i, e, id, ox, oy, ex, ey) => {
    const p = P[id], bev = 1 - ss(0.02, 0.2, e);
    data[i * 4] = q8((p[0] + ex * bev) * 0.5 + 0.5); data[i * 4 + 1] = q8((p[1] + ey * bev) * 0.5 + 0.5);
    data[i * 4 + 2] = q8(0.15 + p[2] * 0.7 + grain[i] * 0.3); data[i * 4 + 3] = q8(e * 2.5);
  });
  return tex(data);
}

let cache;
export function caveTextures() { return (cache ||= { rock: bakeRock(), floor: bakeFloor() }); }
