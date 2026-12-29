import * as THREE from 'three';
import { rng } from '../../core.js';

// Tileable detail for biome ground, generated once and only when a field has biome data.
//   R: leaf rank (0 = no leaf). Thresholding R thins the litter leaf by leaf.
//   G: leaf tone. B: leaf shading. A: gravel height (0 between stones).

const N = 512;
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

function bake() {
  const R = rng(7331), n = N * N;
  const rank = new Float32Array(n), tone = new Float32Array(n).fill(0.5), gh = new Float32Array(n), shade = new Float32Array(n).fill(0.5);
  const at = (x, y) => (y & (N - 1)) * N + (x & (N - 1));

  // Leaves are painted from the rarest (highest rank) last, so the top leaf survives thinning.
  const count = 1500;
  for (let s = 0; s < count; s++) {
    const r = 0.04 + 0.96 * (s / count);
    const cx = (R() * N) | 0, cy = (R() * N) | 0, a = R() * 6.283, ca = Math.cos(a), sa = Math.sin(a);
    const L = 9 + R() * 7, W = L * (0.42 + R() * 0.2), lobed = R() < 0.3, band = R(), bend = (R() - 0.5) * 0.5;
    const ex = Math.ceil(Math.abs(ca) * L + Math.abs(sa) * W * 1.3) + 1, ey = Math.ceil(Math.abs(sa) * L + Math.abs(ca) * W * 1.3) + 1;
    for (let y = -ey; y <= ey; y++) for (let x = -ex; x <= ex; x++) {
      const u = (x * ca + y * sa) / L; if (u <= -1 || u >= 1) continue;
      let v = (-x * sa + y * ca) / W - bend * u * u;
      let w = (1 - u * u) * (1 - 0.25 * u);
      if (lobed) w *= 0.78 + 0.3 * Math.abs(Math.sin(u * 5));
      if (Math.abs(v) >= w) continue;
      const k = at(cx + x, cy + y);
      // one half lit, one shaded, with a darker midrib
      const sh = Math.abs(v) < 0.1 ? 0.15 : v > 0 ? 0.75 + 0.2 * u : 0.35 + 0.15 * u;
      rank[k] = r; tone[k] = band; shade[k] = sh;
    }
  }
  // Gravel: small stones first, larger ones on top.
  for (let s = 0; s < 1500; s++) {
    const big = s > 1300;
    const cx = (R() * N) | 0, cy = (R() * N) | 0, a = R() * 6.283, ca = Math.cos(a), sa = Math.sin(a);
    const rx = big ? 9 + R() * 7 : 3.5 + R() * 4.5, ry = rx * (0.6 + R() * 0.3), ph = R() * 6.28, cph = Math.cos(ph), sph = Math.sin(ph), ext = Math.ceil(rx * 1.15);
    for (let y = -ext; y <= ext; y++) for (let x = -ext; x <= ext; x++) {
      const u = (x * ca + y * sa) / rx, v = (-x * sa + y * ca) / ry, d = u * u + v * v; if (d >= 1.3) continue;
      const e = 1 + 0.15 * (u * cph + v * sph) * (1 - 2 * v * v), q = d / (e * e); if (q >= 1) continue;
      const k = at(cx + x, cy + y), h = Math.sqrt(1 - q) * (big ? 1 : 0.75);
      if (h > gh[k] * 0.6) { gh[k] = h; }
    }
  }
  const data = new Uint8Array(n * 4);
  for (let k = 0; k < n; k++) { data[k * 4] = q8(rank[k]); data[k * 4 + 1] = q8(tone[k]); data[k * 4 + 2] = q8(shade[k]); data[k * 4 + 3] = q8(gh[k]); }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

let cache;
export const biomeTexture = () => (cache ||= bake());
