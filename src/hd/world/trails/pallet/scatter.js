import * as L from '../../../layout.js';
import { trailDist, trailPathDist, trailGrass } from '../../../../explore/trails.js';

// The slice scatters its trees from one random stream, so any change to the ground would move
// every tree. This replays that scatter on the ground as it was before side trails, then clears
// only what the trails need and sets the rest back on the new ground.

const b8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
const cleared = [];

/** Removes original scenery within r of (x, z). Call from reserve(). `keep(it)` spares matching items. */
export const clearArea = (x, z, r, keep) => cleared.push({ x, z, r, keep });

function originalField(F, legacy) {
  const { x0, z0, nx, nz, step } = F, H = new Float32Array(nx * nz).fill(NaN), M = new Map();
  // 4 m cells that side trails can reshape (hills in layout.js recover by 24 m)
  const cw = Math.ceil(F.w / 4) + 1, cd = Math.ceil(F.d / 4) + 1, near = new Uint8Array(cw * cd);
  for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) {
    const x = x0 + i * 4, z = z0 + j * 4;
    near[j * cw + i] = trailDist(x, z) < 30 || trailPathDist(x, z) < 14 || trailGrass(x, z, 2.5) ? 1 : 0;
  }
  const touched = (x, z) => near[Math.max(0, Math.min(cd - 1, Math.round((z - z0) / 4))) * cw + Math.max(0, Math.min(cw - 1, Math.round((x - x0) / 4)))];
  const h = (i, j) => {
    const k = j * nx + i;
    if (Number.isNaN(H[k])) { const x = x0 + i * step, z = z0 + j * step, v = L.sliceHeight(x, z); H[k] = legacy ? legacy(x, z) + (v - legacy(x, z)) * L.blend(x, z) : v; }
    return H[k];
  };
  const sample = (k) => {
    let o = M.get(k);
    if (!o) {
      const x = x0 + (k % nx) * step, z = z0 + Math.floor(k / nx) * step, a = {};
      L.sampleSlice(x, z, a, legacy);
      o = { rock: b8(a.rock), grass: b8(a.grass) };
      // keep grass that town props mowed
      const now = F.B[k * 4];
      if (now < o.grass) { const b = {}; L.withoutTrails(() => L.sampleSlice(x, z, b, legacy), false); if (now < b8(b.grass) - 1) o.grass = now; }
      M.set(k, o);
    }
    return o;
  };
  const rock = (i, j) => sample(j * nx + i).rock, grass = (i, j) => sample(j * nx + i).grass;
  const tall = (i, j) => b8(L.tallAt(x0 + i * step, z0 + j * step));
  const get = { rock, grass, tall };
  const at = (f, x, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v;
  };
  return {
    touched, contains: F.contains,
    height: (x, z) => (touched(x, z) ? at(h, x, z) : F.height(x, z)),
    mask: (name, x, z) => (touched(x, z) ? at(get[name], x, z) / 255 : F.mask(name, x, z)),
  };
}

/** Replays `scatter(field)` without trails and fits the result to them. */
export function keepScatter(F, legacy, scatter) {
  const F0 = originalField(F, legacy);
  const items = L.withoutTrails(() => scatter(F0));
  const out = [];
  for (const it of items) {
    if (it.kind !== 'great' && !it.solid) {
      if (cleared.some((c) => Math.hypot(c.x - it.x, c.z - it.z) < c.r && !c.keep?.(it))) continue;
      if (it.kind === 'flowers' && trailPathDist(it.x, it.z) < 0.6) continue;
    }
    if (it.kind !== 'lily' && F0.touched(it.x, it.z)) {
      const d = F.height(it.x, it.z) - L.withoutTrails(() => F0.height(it.x, it.z));
      if (Math.abs(d) > 1e-4) it.y += d;
    }
    out.push(it);
  }
  cleared.length = 0;
  return out;
}
