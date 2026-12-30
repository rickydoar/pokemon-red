import { noise, rng } from '../../../core.js';

// Grids, distance fields and cached noise for the land builder.

export const sm = (a, b, v) => { let t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Smooth minimum. */
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

/** A regular grid of samples. */
export function grid(x0, z0, nx, nz, step, fill = 0) {
  const A = new Float32Array(nx * nz); if (fill) A.fill(fill);
  const inv = 1 / step, mx = nx - 1.001, mz = nz - 1.001;
  const at = (x, z) => {
    let fx = (x - x0) * inv, fz = (z - z0) * inv;
    fx = fx < 0 ? 0 : fx > mx ? mx : fx; fz = fz < 0 ? 0 : fz > mz ? mz : fz;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    const a = A[k], b = A[k + nx];
    return (a + (A[k + 1] - a) * u) * (1 - v) + (b + (A[k + nx + 1] - b) * u) * v;
  };
  at.A = A; at.x0 = x0; at.z0 = z0; at.nx = nx; at.nz = nz; at.step = step;
  return at;
}
export const like = (G, fill = 0) => grid(G.x0, G.z0, G.nx, G.nz, G.step, fill);

function span(G, x0, z0, x1, z1) {
  return [Math.max(0, Math.ceil((x0 - G.x0) / G.step)), Math.max(0, Math.ceil((z0 - G.z0) / G.step)), Math.min(G.nx - 1, Math.floor((x1 - G.x0) / G.step)), Math.min(G.nz - 1, Math.floor((z1 - G.z0) / G.step))];
}

// Lowers D toward the distance to one compiled shape.
function stamp(G, D, s, reach) {
  const { x0, z0, nx, step } = G;
  if (s.segs) {
    for (const g of s.segs) {
      const [i0, j0, i1, j1] = span(G, g.x0 - reach, g.z0 - reach, g.x1 + reach, g.z1 + reach);
      const { ax, az, aw, dw, dx, dz, l2 } = g, il = 1 / l2;
      for (let j = j0; j <= j1; j++) {
        const oz = z0 + j * step - az, row = j * nx;
        for (let i = i0; i <= i1; i++) {
          const ox = x0 + i * step - ax;
          let u = (ox * dx + oz * dz) * il; u = u < 0 ? 0 : u > 1 ? 1 : u;
          const ex = ox - dx * u, ez = oz - dz * u, d = Math.sqrt(ex * ex + ez * ez) - (aw + dw * u), k = row + i;
          if (d < D[k]) D[k] = d;
        }
      }
    }
    return;
  }
  const b = s.box, [i0, j0, i1, j1] = span(G, b[0] - reach, b[1] - reach, b[2] + reach, b[3] + reach);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const d = s.d(x0 + i * step, z0 + j * step), k = j * nx + i;
    if (d < D[k]) D[k] = d;
  }
}

/** Exact signed distance to a shape set, capped at `reach`, written into G. */
export function raster(G, set, reach) {
  const D = G.A; D.fill(reach);
  let tmp = null;
  for (const s of set.shapes) {
    if (!s.cut) { stamp(G, D, s, reach); continue; }
    tmp ||= new Float32Array(D.length);
    tmp.fill(1e9); stamp(G, tmp, s, reach);
    for (let k = 0; k < D.length; k++) if (D[k] < reach && -tmp[k] > D[k]) D[k] = Math.min(reach, -tmp[k]);
  }
  return G;
}

/** Chamfer distance in meters to the nearest cell where mask[k] is set. */
export function chamfer(mask, nx, nz, step = 1) {
  const D = new Float32Array(nx * nz), dg = step * Math.SQRT2;
  for (let k = 0; k < D.length; k++) D[k] = mask[k] ? 0 : 1e6;
  for (let j = 0; j < nz; j++) for (let i = 0, k = j * nx; i < nx; i++, k++) {
    let d = D[k], v; if (d === 0) continue;
    if (i > 0 && (v = D[k - 1] + step) < d) d = v;
    if (j > 0) {
      if ((v = D[k - nx] + step) < d) d = v;
      if (i > 0 && (v = D[k - nx - 1] + dg) < d) d = v;
      if (i < nx - 1 && (v = D[k - nx + 1] + dg) < d) d = v;
    }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1, k = j * nx + i; i >= 0; i--, k--) {
    let d = D[k], v; if (d === 0) continue;
    if (i < nx - 1 && (v = D[k + 1] + step) < d) d = v;
    if (j < nz - 1) {
      if ((v = D[k + nx] + step) < d) d = v;
      if (i < nx - 1 && (v = D[k + nx + 1] + dg) < d) d = v;
      if (i > 0 && (v = D[k + nx - 1] + dg) < d) d = v;
    }
    D[k] = d;
  }
  return D;
}

/** Signed distance from a mask (negative inside), in meters. */
export function signed(mask, nx, nz, step) {
  const inv = new Uint8Array(mask.length); for (let k = 0; k < mask.length; k++) inv[k] = mask[k] ? 0 : 1;
  const out = chamfer(mask, nx, nz, step), inn = chamfer(inv, nx, nz, step);
  for (let k = 0; k < mask.length; k++) out[k] = mask[k] ? -(inn[k] - step / 2) : out[k] - step / 2;
  return out;
}

export function blur(src, nx, nz, r, passes = 1) {
  if (r < 1) return src;
  const a = new Float32Array(src), b = new Float32Array(src.length), inv = 1 / (2 * r + 1), acc = new Float64Array(nx);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < nz; j++) {
      const o = j * nx; let s = 0;
      for (let i = -r; i <= r; i++) s += a[o + (i < 0 ? 0 : i >= nx ? nx - 1 : i)];
      for (let i = 0; i < nx; i++) { b[o + i] = s * inv; s += a[o + (i + r + 1 < nx ? i + r + 1 : nx - 1)] - a[o + (i > r ? i - r : 0)]; }
    }
    acc.fill(0);
    for (let j = -r; j <= r; j++) { const o = (j < 0 ? 0 : j >= nz ? nz - 1 : j) * nx; for (let i = 0; i < nx; i++) acc[i] += b[o + i]; }
    for (let j = 0; j < nz; j++) {
      const o = j * nx, add = (j + r + 1 < nz ? j + r + 1 : nz - 1) * nx, rem = (j > r ? j - r : 0) * nx;
      for (let i = 0; i < nx; i++) { a[o + i] = acc[i] * inv; acc[i] += b[add + i] - b[rem + i]; }
    }
  }
  return a;
}

// ---------- cached tileable noise ----------
// Four channels over a 256² tile: 0 broad fbm, 1 another fbm, 2 ridged, 3 cellular (1 at cell centers).
// One tile holds 8 base cells. Values are stretched to fill 0..1.
const N = 256, MASK = N - 1;
let TEX = null;
function bake() {
  TEX = [];
  const fbmT = (u, v, p, oct, s) => { let a = 0.5, t = 0, n = 0; for (let o = 0; o < oct; o++) { t += a * noise(u * p + s * p * 7, v * p + s * p * 3, p); n += a; a *= 0.5; p *= 2; } return t / n; };
  const norm = (A) => { let m = 0, q = 0; for (const v of A) { m += v; q += v * v; } m /= A.length; const sd = Math.sqrt(q / A.length - m * m) || 1; for (let k = 0; k < A.length; k++) A[k] = sat(0.5 + ((A[k] - m) / sd) * 0.2); return A; };
  const make = (f) => { const A = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) A[j * N + i] = f(i / N, j / N); return A; };
  TEX.push(norm(make((u, v) => fbmT(u, v, 8, 4, 1))));
  TEX.push(norm(make((u, v) => fbmT(u, v, 8, 4, 2))));
  TEX.push(norm(make((u, v) => {
    let a = 0.5, t = 0, p = 8, w = 1;
    for (let o = 0; o < 4; o++) { let r = 1 - Math.abs(noise(u * p + p * 5, v * p + p * 11, p) * 2 - 1); r *= r; t += r * a * w; w = sat(r * 1.6); a *= 0.5; p *= 2; }
    return t;
  })));
  const C = 8, R = rng(77), pts = Array.from({ length: C * C }, () => [R(), R()]);
  TEX.push(make((u, v) => {
    const cx = Math.floor(u * C), cy = Math.floor(v * C); let d = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, p = pts[((gy + C) % C) * C + ((gx + C) % C)]; d = Math.min(d, Math.hypot(gx + p[0] - u * C, gy + p[1] - v * C)); }
    return sat(1 - d);
  }));
}

/** Noise channel c with features about `size` meters across. */
export function nz(c, x, z, size) {
  if (!TEX) bake();
  const A = TEX[c], f = N / 8 / size, u = x * f, v = z * f, fu = Math.floor(u), fv = Math.floor(v);
  const i = fu & MASK, j = fv & MASK, i1 = (i + 1) & MASK, r0 = j * N, r1 = ((j + 1) & MASK) * N, tu = u - fu, tv = v - fv;
  const a = A[r0 + i], b = A[r1 + i];
  return (a + (A[r0 + i1] - a) * tu) * (1 - tv) + (b + (A[r1 + i1] - b) * tu) * tv;
}

/** Evenly spaced points along a polyline of [x, z, w]. */
export function walkLine(pts, gap, w0 = 3) {
  const out = []; let carry = 0, s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az, aw = w0] = pts[i], [bx, bz, bw = w0] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-6) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; carry <= l; carry += gap) { const t = carry / l; out.push({ x: ax + dx * carry, z: az + dz * carry, w: mix(aw, bw, t), dx, dz, nx: -dz, nz: dx, s: s + carry }); }
    carry -= l; s += l;
  }
  for (const p of out) p.len = s;
  return out;
}
