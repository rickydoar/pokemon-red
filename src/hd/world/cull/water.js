import * as THREE from 'three';
import { mirrorReach } from '../../water/reflect.js';

// Decides whether enough open water is in sight to be worth a mirror pass.

const C = 8;

export function waterSight(fields, waterY, full = 90) {
  const height = (x, z) => { for (const F of fields) if (F.contains(x, z)) return F.height(x, z); return null; };
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const F of fields) { x0 = Math.min(x0, F.x0); z0 = Math.min(z0, F.z0); x1 = Math.max(x1, F.x0 + F.w); z1 = Math.max(z1, F.z0 + F.d); }
  const nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C);
  // one wet sample per cell, with the share of the cell that is wet
  const wet = new Float32Array(nx * nz * 3), top = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let n = 0, sx = 0, sz = 0, hi = -1e9, bx = 0, bz = 0;
    for (let b = 1; b < C; b += 2) for (let a = 1; a < C; a += 2) {
      const x = x0 + i * C + a, z = z0 + j * C + b, h = height(x, z);
      if (h === null) continue;
      if (h > hi) hi = h;
      if (h < waterY - 0.1) { n++; sx += x; sz += z; bx = x; bz = z; }
    }
    top[k] = hi;
    if (n) { const cx = sx / n, cz = sz / n, ok = height(cx, cz) < waterY; wet[k * 3] = ok ? cx : bx; wet[k * 3 + 1] = ok ? cz : bz; wet[k * 3 + 2] = n / 16; }
  }
  const clear = (p, x, z, d) => {
    const n = Math.ceil(d / 4);
    for (let s = 1; s < n; s++) {
      const t = s / n, px = p.x + (x - p.x) * t, pz = p.z + (z - p.z) * t, y = p.y + (waterY - p.y) * t;
      const k = Math.floor((pz - z0) / C) * nx + Math.floor((px - x0) / C);
      if (top[k] < y) continue;
      const h = height(px, pz); if (h !== null && h > y + 0.3) return false;
    }
    return true;
  };
  const v = new THREE.Sphere(new THREE.Vector3(), C * 0.7), last = new THREE.Vector3(1e9, 0, 0), lastN = new THREE.Vector3();
  let seen = false, reach = full;
  return (fr, p) => {
    const nrm = fr.planes[4].normal, now = full * mirrorReach();
    if (now === reach && p.distanceToSquared(last) < 0.25 && nrm.dot(lastN) > 0.9995) return seen;
    last.copy(p); lastN.copy(nrm); reach = now;
    const r = Math.ceil(reach / C), ci = Math.floor((p.x - x0) / C), cj = Math.floor((p.z - z0) / C);
    let score = 0; seen = false;
    for (let j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r) && !seen; j++) for (let i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) {
      const k = (j * nx + i) * 3, w = wet[k + 2]; if (!w) continue;
      const x = wet[k], z = wet[k + 1], d = Math.hypot(x - p.x, z - p.z);
      if (d > reach || !fr.intersectsSphere((v.center.set(x, waterY, z), v))) continue;
      if (d > 10 && !clear(p, x, z, d)) continue;
      score += (w * C * C) / Math.max(100, d * d);
      if (score > 0.03) { seen = true; break; }
    }
    return seen;
  };
}
