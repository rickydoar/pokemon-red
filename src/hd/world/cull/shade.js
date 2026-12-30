import * as THREE from 'three';

// Which casters can darken anything a given shadow cascade is sampled for. Receivers read a
// cascade only inside its slice of the view, so a caster whose shadow misses that slice is idle.

/** Flattens a frustum into [nx, ny, nz, c] per plane. */
export function planes(fr, out = new Float64Array(24)) {
  for (let i = 0; i < 6; i++) { const p = fr.planes[i], o = i * 4; out[o] = p.normal.x; out[o + 1] = p.normal.y; out[o + 2] = p.normal.z; out[o + 3] = p.constant; }
  return out;
}

/** Box B[o..o+5], grown by m, against flattened planes. */
export function hits(F, B, o, m = 0) {
  for (let i = 0; i < 24; i += 4) {
    const x = F[i], y = F[i + 1], z = F[i + 2];
    const d = x * (x > 0 ? B[o + 3] : B[o]) + y * (y > 0 ? B[o + 4] : B[o + 1]) + z * (z > 0 ? B[o + 5] : B[o + 2]) + F[i + 3];
    if (d < -m) return false;
  }
  return true;
}

/** The same for the box swept by (sx, sy, sz). */
export function sweeps(F, B, o, sx, sy, sz, m) {
  for (let i = 0; i < 24; i += 4) {
    const x = F[i], y = F[i + 1], z = F[i + 2];
    let d = x * (x > 0 ? B[o + 3] : B[o]) + y * (y > 0 ? B[o + 4] : B[o + 1]) + z * (z > 0 ? B[o + 5] : B[o + 2]) + F[i + 3];
    const k = x * sx + y * sy + z * sz; if (k > 0) d += k;
    if (d < -m) return false;
  }
  return true;
}

export function dist(B, o, x, y, z) {
  const dx = Math.max(B[o] - x, 0, x - B[o + 3]), dy = Math.max(B[o + 1] - y, 0, y - B[o + 4]), dz = Math.max(B[o + 2] - z, 0, z - B[o + 5]);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

const _c = new THREE.Matrix4(), _f = new THREE.Frustum(), _m = new THREE.Matrix4();
/** Planes of the slice of a perspective camera's view between depths a and b. */
export function slice(camera, a, b, out) {
  const n = Math.max(camera.near, a), f = Math.max(n + 1, b), e = _c.copy(camera.projectionMatrix).elements;
  e[2] = e[6] = 0; e[10] = -(f + n) / (f - n); e[14] = (-2 * f * n) / (f - n);
  return planes(_f.setFromProjectionMatrix(_m.multiplyMatrices(_c, camera.matrixWorldInverse)), out);
}

/** Coarse grid of the lowest ground around each point, for bounding how far a shadow can fall. */
export function groundFloor(fields) {
  const S = 8, list = fields.filter(Boolean);
  if (!list.length) return null;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const F of list) { x0 = Math.min(x0, F.x0); z0 = Math.min(z0, F.z0); x1 = Math.max(x1, F.x0 + F.w); z1 = Math.max(z1, F.z0 + F.d); }
  const nx = Math.ceil((x1 - x0) / S) + 1, nz = Math.ceil((z1 - z0) / S) + 1, lo = new Float32Array(nx * nz).fill(Infinity);
  for (const F of list) {
    const st = Math.max(1, Math.round(2 / F.step));
    for (let j = 0; j < F.nz; j += st) {
      const r = (((F.z0 + j * F.step - z0) / S) | 0) * nx;
      for (let i = 0; i < F.nx; i += st) {
        const k = r + (((F.x0 + i * F.step - x0) / S) | 0), h = Math.max(F.H[j * F.nx + i], F.waterY);
        if (h < lo[k]) lo[k] = h;
      }
    }
  }
  const at = (x, z) => { const i = ((x - x0) / S) | 0, j = ((z - z0) / S) | 0; return x < x0 || z < z0 || i >= nx || j >= nz || lo[j * nx + i] === Infinity ? -1e9 : lo[j * nx + i]; };
  /** Lowest ground under box B[o..] and along the path its shadow takes in direction (dx, dy, dz). */
  return (B, o, dx, dy, dz) => {
    let f = B[o + 1];
    const w = B[o + 3] - B[o], d = B[o + 5] - B[o + 2], ni = Math.max(1, Math.ceil(w / S)), nj = Math.max(1, Math.ceil(d / S));
    for (let t = 0; t < 200; t += S) {
      if (t && B[o + 4] + dy * t < f - 2) break;
      const x = B[o] + dx * t, z = B[o + 2] + dz * t;
      for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const h = at(x + (w * i) / ni, z + (d * j) / nj); if (h < f) f = h; }
    }
    return f;
  };
}
