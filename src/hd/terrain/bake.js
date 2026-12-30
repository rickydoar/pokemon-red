import * as THREE from 'three';
import { rng } from '../../core.js';

// Tileable detail textures for the terrain, generated once on the CPU.

const N = 512;

// Periodic fbm on an n x n grid.
function fbmField(n, p, oct, R, contrast = 2) {
  const out = new Float32Array(n * n), i0 = new Int32Array(n), i1 = new Int32Array(n), fw = new Float32Array(n);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++, p *= 2, amp *= 0.5) {
    const L = new Float32Array(p * p); for (let i = 0; i < L.length; i++) L[i] = R() * amp;
    tot += amp;
    for (let x = 0; x < n; x++) { const u = (x / n) * p, i = Math.floor(u), f = u - i; i0[x] = i; i1[x] = (i + 1) % p; fw[x] = f * f * (3 - 2 * f); }
    // blend each lattice column vertically once per row
    const col = new Float64Array(p + 1);
    for (let y = 0; y < n; y++) {
      const r0 = i0[y] * p, r1 = i1[y] * p, fy = fw[y], o2 = y * n;
      for (let i = 0; i < p; i++) { const a = L[r0 + i]; col[i] = a + (L[r1 + i] - a) * fy; }
      col[p] = col[0];
      for (let x = 0; x < n; x++) { const i = i0[x], a = col[i]; out[o2 + x] += a + (col[i + 1] - a) * fw[x]; }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / tot - 0.5) * contrast + 0.5));
  return out;
}

function makeTex(data, n) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Voronoi over a periodic grid of cx by cy cells. Calls fn(i, d1, edge, id, ox, oy).
function voronoi(n, cx, cy, R, warp, jitter, fn) {
  const px = new Float32Array(cx * cy), py = new Float32Array(cx * cy);
  for (let i = 0; i < px.length; i++) { px[i] = 0.5 + (R() - 0.5) * jitter; py[i] = 0.5 + (R() - 0.5) * jitter; }
  const sy = cx / cy; // metric in x-cell units
  const wx = (v) => ((v % cx) + cx) % cx, wy = (v) => ((v % cy) + cy) % cy;
  // sites of the 3 x 3 neighbourhood, reused while consecutive pixels share a cell
  const NX = new Float64Array(9), NY = new Float64Array(9), NC = new Int32Array(9);
  let lx = NaN, ly = NaN;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    let u = (x / n) * cx, v = (y / n) * cy;
    if (warp) { u += warp[0][i]; v += warp[1][i]; }
    const gx = Math.floor(u), gy = Math.floor(v);
    if (gx !== lx || gy !== ly) {
      lx = gx; ly = gy;
      for (let j = -1, q = 0; j <= 1; j++) for (let k = -1; k <= 1; k++, q++) {
        const c = wy(gy + j) * cx + wx(gx + k);
        NC[q] = c; NX[q] = gx + k + px[c]; NY[q] = gy + j + py[c];
      }
    }
    let d1 = 1e9, d2 = 1e9, id = 0, ox = 0, oy = 0, qx = 0, qy = 0;
    for (let q = 0; q < 9; q++) {
      const dx = NX[q] - u, dy = (NY[q] - v) * sy, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; qx = ox; qy = oy; d1 = d; id = NC[q]; ox = dx; oy = dy; } else if (d < d2) { d2 = d; qx = dx; qy = dy; }
    }
    // distance to the bisector between the two nearest sites
    const ex = qx - ox, ey = qy - oy, el = Math.sqrt(ex * ex + ey * ey) || 1;
    const edge = ((ox + qx) * 0.5 * ex + (oy + qy) * 0.5 * ey) / el;
    fn(i, Math.sqrt(d1), edge, id, ox, oy, ex / el, ey / el);
  }
}

// Paint overlapping leaf-like dabs into a float field.
function dabs(n, count, R, len, wid, spread, base) {
  const out = new Float32Array(n * n).fill(base);
  for (let s = 0; s < count; s++) {
    const cx = R() * n, cy = R() * n, a = (R() - 0.5) * spread + Math.PI / 2;
    const L = len * (0.6 + R() * 0.8), W = wid * (0.6 + R() * 0.8), val = R(), alpha = 0.35 + R() * 0.4;
    const ca = Math.cos(a), sa = Math.sin(a), r = Math.ceil(L);
    const ex = Math.min(r, Math.ceil(Math.abs(ca) * L + Math.abs(sa) * W)), ey = Math.min(r, Math.ceil(Math.abs(sa) * L + Math.abs(ca) * W));
    for (let y = -ey; y <= ey; y++) {
      const row = (((cy | 0) + y) & (n - 1)) * n, yc = y * ca, ys = y * sa;
      for (let x = -ex; x <= ex; x++) {
        const across = (-x * sa + yc) / W; if (across >= 1 || across <= -1) continue;
        const along = (x * ca + ys) / L;
        const w = 1 - along * along; if (w <= 0) continue;
        const e = Math.abs(across) / w; if (e >= 1) continue;
        const k = alpha * sstep(1, 0.55, e);
        const i = row + (((cx | 0) + x) & (n - 1));
        out[i] += (val * (0.8 + 0.2 * along) + 0.1 - out[i]) * k;
      }
    }
  }
  return out;
}

function bakePaint() {
  const R = rng(4242), data = new Uint8Array(N * N * 4);
  const strokes = dabs(N, 2600, R, 16, 5, 2.2, 0.5);
  const blot = fbmField(N, 6, 4, R, 2.2);
  const w1 = fbmField(N, 4, 2, R), w2 = fbmField(N, 4, 2, R);
  for (let i = 0; i < w1.length; i++) { w1[i] = (w1[i] - 0.5) * 0.7; w2[i] = (w2[i] - 0.5) * 0.7; }
  const caust = new Float32Array(N * N);
  voronoi(N, 8, 8, R, [w1, w2], 0.9, (i, d1, e) => { caust[i] = Math.exp(-e * 8); });
  const fine = dabs(N, 1800, R, 9, 6, 6.3, 0.5);
  const fine2 = fbmField(N, 16, 3, R, 2.4);
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = q8((strokes[i] - 0.5) * 1.5 + 0.5);
    data[i * 4 + 1] = q8(blot[i]);
    data[i * 4 + 2] = q8(caust[i]);
    data[i * 4 + 3] = q8((fine[i] * 0.55 + fine2[i] * 0.45 - 0.5) * 1.9 + 0.5);
  }
  return makeTex(data, N);
}

// Rock: RG facet tilt, B painted value, A crevice (1 = crack).
// Overlapping chiseled slabs painted back to front; each has a ridge, a bevelled crown and an underside.
function bakeRock() {
  const R = rng(5150), n = 512;
  const TX = new Float32Array(n * n), TY = new Float32Array(n * n), V = new Float32Array(n * n).fill(0.4), K = new Float32Array(n * n).fill(0.3);
  const grain = fbmField(n, 6, 4, R, 2);
  const strokes = dabs(n, 1600, R, 20, 6, 0.6, 0.5);
  const slab = (cx, cy, hw, hh, strength) => {
    const ridge = (R() - 0.5) * 0.8, skew = (R() - 0.5) * 0.5, bias = (R() - 0.5) * 0.7;
    const open = (0.35 + R() * 0.35) * strength, ty0 = (R() - 0.4) * 0.4, v0 = 0.5 + (R() - 0.5) * 0.22;
    const topL = 0.75 + R() * 0.25, topR = 0.75 + R() * 0.25, crown = 0.12 + R() * 0.2;
    const botL = -0.6 - R() * 0.4, botR = -0.6 - R() * 0.4, taper = 0.1 + R() * 0.3, lean = (R() - 0.5) * 0.5;
    const notch = R() < 0.5 ? (R() - 0.5) : 9, notchS = (R() - 0.5) * 0.8;
    const ext = Math.ceil(hw * 1.6), eyt = Math.ceil(hh * 1.1), m = strength < 1 ? 0.55 : 1;
    for (let y = -eyt - 10; y <= eyt; y++) {
      const fy = y / hh, shift = lean * fy, row = ((cy + y) & (n - 1)) * n;
      const width = 1 - taper * Math.max(0, fy) - 0.15 * Math.max(0, -fy);
      const r = ridge + skew * fy;
      // more than 5 pixels beside the slab nothing changes
      const reach = width * hw + 6, xa = Math.max(-ext, Math.floor(shift * hw - reach)), xb = Math.min(ext, Math.ceil(shift * hw + reach));
      for (let x = xa; x <= xb; x++) {
        const fx = x / hw - shift;
        const top = fx < r ? topL + (1 - topL) * (fx + 1) / (r + 1) : 1 + (topR - 1) * (fx - r) / (1 - r);
        const bot = fx < r ? botL + (-1 - botL) * (fx + 1) / (r + 1) : -1 + (botR + 1) * (fx - r) / (1 - r);
        const i = row + ((cx + x) & (n - 1)), inset = (width - Math.abs(fx)) * hw;
        const dEdge = Math.min(inset, (top - fy) * hh, (fy - bot) * hh);
        if (dEdge < 0) {
          // contact shadow cast around and below the slab
          const below = (bot - fy) * hh;
          let sh;
          if (Math.abs(fx) < width && below > 0) { if (below >= 10) continue; sh = 1 - sstep(0, 10, below); }
          else { if (dEdge <= -5) continue; sh = (1 - sstep(0, 5, -dEdge)) * 0.6; }
          V[i] = Math.max(0.15, V[i] - sh * 0.12 * strength); K[i] = Math.max(K[i], sh * 0.7 * strength);
          continue;
        }
        const side = sstep(-1.2, 1.2, (fx - r) * hw);
        let tx = bias + (side * 2 - 1) * open, ty = ty0;
        const cr = sstep(-1, 1, (fy - (top - crown)) * hh);
        ty += cr * 0.7 * strength; tx *= 1 - 0.4 * cr;
        const un = 1 - sstep(-1, 1, (fy - (bot + 0.18)) * hh);
        ty -= un * 0.5 * strength;
        if (notch < 5) { const q = sstep(-1, 1, (fy - notch - fx * notchS) * hh); tx += (q - 0.5) * 0.35 * strength; ty += (q - 0.5) * 0.2; }
        if (inset < 4) tx += Math.sign(fx) * (1 - sstep(0, 4, inset)) * 0.4;
        const val = v0 + fy * 0.14 + cr * 0.1 - un * 0.1;
        TX[i] += (tx - TX[i]) * m; TY[i] += (ty - TY[i]) * m; V[i] += (val - V[i]) * m; K[i] *= 1 - m;
      }
    }
  };
  // large masses on a jittered grid, drawn top row first so lower rows overlap
  const gx = 6, gy = 3, list = [];
  for (let layer = 0; layer < 2; layer++) for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++)
    list.push([Math.round(((i + layer * 0.5 + R() * 0.6) / gx) * n), Math.round(((j + layer * 0.5 + R() * 0.6) / gy) * n), 48 + R() * 30, 110 + R() * 70, R()]);
  list.sort((a, b) => a[4] - b[4]);
  for (const [x, y, w, h] of list) slab(x, y, w, h, 1);
  for (let s = 0; s < 28; s++) slab(Math.round(R() * n), Math.round(R() * n), 22 + R() * 22, 36 + R() * 36, 0.6);
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = q8(TX[i] * 0.5 + 0.5); data[i * 4 + 1] = q8(TY[i] * 0.5 + 0.5);
    data[i * 4 + 2] = q8(V[i] + (grain[i] - 0.5) * 0.12 + (strokes[i] - 0.5) * 0.2); data[i * 4 + 3] = q8(K[i]);
  }
  return makeTex(data, n);
}

let cache;
export function detailTextures() { return (cache ||= { paint: bakePaint(), rock: bakeRock() }); }
