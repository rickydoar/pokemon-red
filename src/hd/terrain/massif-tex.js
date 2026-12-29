import * as THREE from 'three';
import { rng } from '../../core.js';

// Tileable cliff relief for the great massif, painted as overlapping columns of rock.
// RG: surface tilt, B: relief (1 = proud), A: fissure.

export const CLIFF_N = 512;
const N = CLIFF_N;
// steps of 4 keep the baked file compact
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 252 : ((v * 63 + 0.5) | 0) * 4);
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function deriveCliff() {
  const R = rng(8086), n = N * N;
  const TX = new Float32Array(n), TY = new Float32Array(n), Z = new Float32Array(n).fill(0.2), K = new Float32Array(n).fill(0.6);

  // One column: a chiseled prism with two or three faces, a slanted crown and a tapering foot.
  const column = (cx, cy, hw, hh, depth, lean) => {
    const r1 = -0.5 + R() * 0.5, r2 = 0.1 + R() * 0.5, three = R() < 0.6;
    const f0 = -0.9 + R() * 0.4, f1 = -0.25 + R() * 0.5, f2 = 0.5 + R() * 0.4;
    const crown = (R() - 0.5) * 0.5, lip = 0.1 + R() * 0.12, taper = 0.2 + R() * 0.5, wob = R() * 6.28, wobA = 0.05 + R() * 0.1;
    const cuts = []; const nc = 1 + ((R() * 3) | 0);
    for (let i = 0; i < nc; i++) cuts.push([(R() - 0.5) * 1.3, (R() - 0.5) * 0.4, R() < 0.5 ? -1 : 1, 1 - (0.4 + R() * 0.8) * 2]);
    const ext = Math.ceil(hw * 1.3 + Math.abs(lean) * hh) + 6, ey = Math.ceil(hh * 1.3) + 6;
    for (let y = -ey; y <= ey; y++) {
      const fy = y / hh;
      const zz = fy * 2.2 + wob, shift = lean * y + (Math.abs((zz - Math.floor(zz)) - 0.5) - 0.25) * 2 * wobA * hw;
      const width = 1 - taper * ss(0.2, -1, fy) - 0.3 * ss(0.75, 1.05, fy);
      const foot = ss(-0.4, -1, fy), rise = 0.8 + 0.2 * ss(-1, 0.6, fy), sink = ss(-1, -0.55, fy) * 0.85, row = ((cy + y) & (N - 1)) * N;
      const xa = Math.max(-ext, Math.floor(shift - width * hw - 8)), xb = Math.min(ext, Math.ceil(shift + width * hw + 8));
      for (let x = xa; x <= xb; x++) {
        const fx = (x - shift) / hw;
        const top = 1 + crown * fx - 0.3 * Math.abs(fx - r1) - (fx > r2 ? 0.12 : 0), bot = -1 + 0.25 * Math.abs(fx);
        const e = Math.min((width - Math.abs(fx)) * hw, (top - fy) * hh, (fy - bot) * hh);
        if (e < -7) continue;
        const k = row + ((cx + x) & (N - 1));
        if (e < 0) { const s = 1 - ss(0, 7, -e); Z[k] *= 1 - s * 0.35; K[k] = Math.max(K[k], s * 0.9); continue; }
        const q = fx / width;
        let tx = f0 + (f1 - f0) * ss(-0.04, 0.04, q - r1);
        tx += ((three ? f2 : f2 * 0.8) - tx) * ss(-0.04, 0.04, q - r2);
        tx += q * 0.15;
        let ty = 0.05;
        const dTop = (top - fy) * hh / Math.max(hh, 60);
        const cr = 1 - ss(lip * 0.8, lip * 1.05, dTop);
        ty += cr * 0.8; tx *= 1 - 0.5 * cr;
        ty -= 0.45 * foot;
        let crack = 0, z = depth * (0.85 + 0.15 * (1 - q * q)) * rise;
        for (let c = 0; c < nc; c++) {
          const cut = cuts[c], d = (fy - cut[0] - cut[1] * q * 0.5) * hh;
          if (d > 6 || d < -7) continue;
          const reach = ss(cut[3] - 0.2, cut[3] + 0.2, q * cut[2]);
          crack = Math.max(crack, (1 - ss(0.5, 2.2, Math.abs(d))) * reach);
          ty += (d < 0 ? 0.5 * (1 - ss(0, 7, -d)) : -0.3 * (1 - ss(0, 6, d))) * reach;
        }
        const rim = 1 - ss(0, 5, e);
        tx += Math.sign(q) * rim * 0.3;
        // feet sink into the rock behind
        const m = sink + 0.15 * ss(0, 3, e);
        const a = Math.min(1, m * 1.15) * ss(0, 1.5, e);
        TX[k] += (tx - TX[k]) * a; TY[k] += (ty - TY[k]) * a; Z[k] += (z - Z[k]) * a; K[k] += (crack * 0.8 - K[k]) * a;
      }
    }
  };
  const list = [];
  for (let i = 0; i < 46; i++) list.push([(R() * N) | 0, (R() * N) | 0, 26 + R() * 34, 70 + R() * 90, 0.45 + R() * 0.55, (R() - 0.5) * 0.25]);
  list.sort((a, b) => a[4] - b[4]);
  for (const c of list) column(...c);
  for (let i = 0; i < 24; i++) column((R() * N) | 0, (R() * N) | 0, 12 + R() * 14, 24 + R() * 30, 0.6 + R() * 0.4, (R() - 0.5) * 0.3);

  const data = new Uint8Array(n * 4);
  for (let k = 0; k < n; k++) { data[k * 4] = q8(TX[k] * 0.5 + 0.5); data[k * 4 + 1] = q8(TY[k] * 0.5 + 0.5); data[k * 4 + 2] = q8(Z[k]); data[k * 4 + 3] = q8(K[k]); }
  return data;
}

let cache, baked;
/** fn() may return prebaked deriveCliff() bytes. */
export function setCliffSource(fn) { baked = fn; }
export function massifTexture() {
  if (cache) return cache;
  const t = new THREE.DataTexture(baked?.() || deriveCliff(), N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (cache = t);
}
