// Small signed-distance sculpting kit: primitives and a surface-nets mesher.

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  return (k0 * (k0 - 1)) / Math.sqrt(qx * qx + qy * qy + qz * qz);
}
/** Tapered capsule. */
export function cap(x, y, z, ax, ay, az, bx, by, bz, r0, r1 = r0) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  let t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - (r0 + (r1 - r0) * t);
}
/** 2D tapered capsule. */
export function cap2(x, y, ax, ay, bx, by, r0, r1 = r0) {
  const dx = bx - ax, dy = by - ay, px = x - ax, py = y - ay;
  let t = (px * dx + py * dy) / (dx * dx + dy * dy); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - dx * t, ey = py - dy * t;
  return Math.sqrt(ex * ex + ey * ey) - (r0 + (r1 - r0) * t);
}
/** Rounded extrusion of a 2D distance. */
export function ext(d2, dz, r) { const a = d2 + r, b = dz + r, p = a > 0 ? a : 0, q = b > 0 ? b : 0; return Math.min(Math.max(a, b), 0) + Math.sqrt(p * p + q * q) - r; }

const AO = [0.05, 0.12, 0.22];

/**
 * Mesh sdf(x,y,z) inside [lo, hi] into kit K. shade(x,y,z,ao,n) sets K.c and returns a multiplier.
 */
export function sculpt(K, sdf, lo, hi, h, shade) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  // coarse pass, then refine only near the surface
  const S = 4, far = h * S * 1.2;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = sdf(lo[0] + (i + S / 2) * h, lo[1] + (j + S / 2) * h, lo[2] + (k + S / 2) * h), fine = Math.abs(c) < far;
    for (let kk = k; kk < Math.min(nz, k + S); kk++) for (let jj = j; jj < Math.min(ny, j + S); jj++) for (let ii = i; ii < Math.min(nx, i + S); ii++)
      F[id(ii, jj, kk)] = fine ? sdf(lo[0] + ii * h, lo[1] + jj * h, lo[2] + kk * h) : c;
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8), e = h * 0.5;
  const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) K.quad(a, b, c, d); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k), sl = nx * ny;
    v[0] = F[o]; v[1] = F[o + 1]; v[2] = F[o + nx]; v[3] = F[o + nx + 1]; v[4] = F[o + sl]; v[5] = F[o + sl + 1]; v[6] = F[o + sl + nx]; v[7] = F[o + sl + nx + 1];
    let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m++;
    if (m === 0 || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++;
    }
    const x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h;
    let gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    let ao = 0; for (const d of AO) ao += Math.max(0, Math.min(1, sdf(x + gx * d, y + gy * d, z + gz * d) / d));
    const kk = shade ? shade(x, y, z, ao / 3, gy) : 1;
    const c = (cell[o] = K.v(x, y, z, gx, gy, gz, x + z * 0.5, y, kk));
    const s0 = v[0] < 0;
    if (j > 0 && k > 0 && s0 !== v[1] < 0) quad(c, cell[o - nx], cell[o - nx - sl], cell[o - sl]);
    if (i > 0 && k > 0 && s0 !== v[2] < 0) quad(c, cell[o - 1], cell[o - 1 - sl], cell[o - sl]);
    if (i > 0 && j > 0 && s0 !== v[4] < 0) quad(c, cell[o - 1], cell[o - 1 - nx], cell[o - nx]);
  }
}
