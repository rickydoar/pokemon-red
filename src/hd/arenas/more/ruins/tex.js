import * as THREE from 'three';
import { rng } from '../../../../core.js';

// Tileable fracture map. R: long angular cracks, G: per-shard value, B: fine hairline cracks, A: soft halo around cracks.
let cache;

function shards(N, C, R, jitter = 0.9) {
  const P = new Float32Array(C * C * 3);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) P.set([(i + 0.5 + (R() - 0.5) * jitter) / C, (j + 0.5 + (R() - 0.5) * jitter) / C, R()], (j * C + i) * 3);
  const edge = new Float32Array(N * N), val = new Float32Array(N * N), pair = new Float32Array(N * N), nb = new Float32Array(27);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N, ci = Math.floor(u * C), cj = Math.floor(v * C);
    let d1 = 9, best = 0, q = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++, q += 3) {
      const gi = ci + i, gj = cj + j, o = (((gj + C) % C) * C + ((gi + C) % C)) * 3;
      const px = P[o] + Math.floor(gi / C) - u, py = P[o + 1] + Math.floor(gj / C) - v, d = px * px + py * py;
      nb[q] = px; nb[q + 1] = py; nb[q + 2] = P[o + 2];
      if (d < d1) { d1 = d; best = q; }
    }
    const ax = nb[best], ay = nb[best + 1], av = nb[best + 2];
    let e = 9, ov = 0;
    for (q = 0; q < 27; q += 3) {
      if (q === best) continue;
      const dx = nb[q] - ax, dy = nb[q + 1] - ay, t = ((nb[q] + ax) * 0.5 * dx + (nb[q + 1] + ay) * 0.5 * dy) / Math.sqrt(dx * dx + dy * dy);
      if (t < e) { e = t; ov = nb[q + 2]; }
    }
    const k = y * N + x; edge[k] = e * N; val[k] = av; pair[k] = ((av + ov) * 7.31) % 1;
  }
  return { edge, val, pair };
}

export function crackTex() {
  if (cache) return cache;
  const N = 512, R = rng(808), big = shards(N, 5, R), fine = shards(N, 13, R), d = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    const on = big.pair[k] > 0.3 ? 1 : 0, w = 0.8 + big.pair[k] * 1.4;
    d[k * 4] = on * 255 * Math.max(0, 1 - big.edge[k] / (w * 1.6));
    d[k * 4 + 1] = 255 * big.val[k];
    d[k * 4 + 2] = (fine.pair[k] > 0.55 ? 1 : 0) * 255 * Math.max(0, 1 - fine.edge[k] / 1.6);
    d[k * 4 + 3] = on * 255 * Math.exp(-big.edge[k] / 9);
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (cache = t);
}
