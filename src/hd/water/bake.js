import * as THREE from 'three';
import { clamp, smooth } from '../../core.js';

// Bakes per-field water data: signed shore distance, sea mask and river coordinates.

function halfTex(arr, nx, nz) {
  const h = new Uint16Array(arr.length), half = THREE.DataUtils.toHalfFloat;
  // neighbouring texels often share values, especially on dry land
  for (let c = 0; c < 4; c++) {
    let last = NaN, enc = 0;
    for (let i = c; i < arr.length; i += 4) { const v = arr[i]; if (v !== last) { last = v; enc = half(v); } h[i] = enc; }
  }
  const t = new THREE.DataTexture(h, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  return t;
}

// Two-pass chamfer distance (in cells) to the nearest cell where inside[i] !== want.
function chamfer(mask, nx, nz, want, init) {
  const D = new Float32Array(nx * nz).fill(1e6), dg = Math.SQRT2;
  for (let i = 0; i < D.length; i++) if (mask[i] !== want) D[i] = 0; else if (init) D[i] = init(i);
  for (let j = 0; j < nz; j++) for (let i = 0, k = j * nx; i < nx; i++, k++) {
    let d = D[k]; if (d === 0) continue;
    let v;
    if (i > 0 && (v = D[k - 1] + 1) < d) d = v;
    if (j > 0) {
      if ((v = D[k - nx] + 1) < d) d = v;
      if (i > 0 && (v = D[k - nx - 1] + dg) < d) d = v;
      if (i < nx - 1 && (v = D[k - nx + 1] + dg) < d) d = v;
    }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1, k = j * nx + i; i >= 0; i--, k--) {
    let d = D[k]; if (d === 0) continue;
    let v;
    if (i < nx - 1 && (v = D[k + 1] + 1) < d) d = v;
    if (j < nz - 1) {
      if ((v = D[k + nx] + 1) < d) d = v;
      if (i < nx - 1 && (v = D[k + nx + 1] + dg) < d) d = v;
      if (i > 0 && (v = D[k + nx - 1] + dg) < d) d = v;
    }
    D[k] = d;
  }
  return D;
}

function blur(src, nx, nz, r, passes = 2) {
  let a = new Float32Array(src), b = new Float32Array(src.length);
  const w = 2 * r + 1, acc = new Float64Array(nx);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < nz; j++) { let s = 0; const o = j * nx; for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { b[o + i] = s / w; s += a[o + (i + r + 1 < nx ? i + r + 1 : nx - 1)] - a[o + (i > r ? i - r : 0)]; } }
    acc.fill(0);
    for (let j = -r; j <= r; j++) { const o = clamp(j, 0, nz - 1) * nx; for (let i = 0; i < nx; i++) acc[i] += b[o + i]; }
    for (let j = 0; j < nz; j++) {
      const o = j * nx, add = Math.min(nz - 1, j + r + 1) * nx, rem = Math.max(0, j - r) * nx;
      for (let i = 0; i < nx; i++) { const s = acc[i]; a[o + i] = s / w; acc[i] = s + (b[add + i] - b[rem + i]); }
    }
  }
  return a;
}

function smoothLine(pts, spacing = 1.5) {
  const P = pts.map((p) => (Array.isArray(p) ? [p[0], p[1]] : [p.x, p.z ?? p.y])).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (P.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const len = curve.getLength(); if (len < 0.5) return null;
  const n = Math.max(2, Math.ceil(len / spacing));
  const out = curve.getSpacedPoints(n).map((v, i) => ({ x: v.x, z: v.z, s: (i / n) * len }));
  return { pts: out, len };
}

// Accepts one polyline, a list of polylines, or { pts, width, strength, basin } entries.
function flowList(flow, more) {
  const out = [];
  const add = (f) => {
    if (!f) return;
    if (Array.isArray(f)) {
      if (!f.length) return;
      const h = f[0];
      if ((Array.isArray(h) && (Array.isArray(h[0]) || (h[0] && typeof h[0] === 'object'))) || (h && !Array.isArray(h) && (h.pts || h.points))) f.forEach(add);
      else if (f.length > 1) out.push({ pts: f });
    } else if (f.pts || f.points) out.push({ ...f, pts: f.pts || f.points });
  };
  add(flow); add(more);
  return out;
}

export function deriveWater(F, { flow, flows: more, open, fresh, sea: seaOpt }) {
  const stride = Math.max(1, Math.round(0.5 / F.step));
  const nx = Math.floor((F.nx - 1) / stride) + 1, nz = Math.floor((F.nz - 1) / stride) + 1, n = nx * nz;
  const cs = F.w / (nx - 1), csz = F.d / (nz - 1);
  const depth = new Float32Array(n), wet = new Uint8Array(n);
  const direct = stride === 1 && Math.abs(cs - F.step) < 1e-9 && Math.abs(csz - F.step) < 1e-9;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; depth[k] = F.waterY - (direct ? F.H[k] : F.height(F.x0 + i * cs, F.z0 + j * csz)); wet[k] = depth[k] > 0 ? 1 : 0;
  }
  // sub-cell seeding from the local slope keeps the distance field smooth near the shore
  const seed = (k) => {
    const i = k % nx;
    const gx = depth[i < nx - 1 ? k + 1 : k] - depth[i > 0 ? k - 1 : k];
    const gz = depth[k + nx < n ? k + nx : k] - depth[k >= nx ? k - nx : k];
    const g = Math.max(0.02, Math.sqrt(gx * gx + gz * gz) * 0.5);
    const d = Math.abs(depth[k]) / g; return d < 1.5 ? d : 1e6;
  };
  const dIn = chamfer(wet, nx, nz, 1, seed), dOut = chamfer(wet, nx, nz, 0, seed);
  const sd = new Float32Array(n);
  for (let k = 0; k < n; k++) sd[k] = clamp((wet[k] ? dIn[k] : -dOut[k]) * cs, -30, 80);
  const sds = blur(sd, nx, nz, 2, 2);
  for (let k = 0; k < n; k++) sd[k] += (sds[k] - sd[k]) * smooth(1, 4, Math.abs(sd[k]));

  // classify connected bodies: the sea is a deep body that runs off the edge of the field
  const comp = new Int32Array(n).fill(-1), stack = new Int32Array(n), sea = new Float32Array(n);
  let cid = 0, sx = 0, sz = 0, hasSea = false;
  for (let k0 = 0; k0 < n; k0++) {
    if (!wet[k0] || comp[k0] >= 0) continue;
    let sp = 0, cnt = 0, maxD = 0, edge = 0, ex = 0, ez = 0; const cells = [];
    stack[sp++] = k0; comp[k0] = cid;
    while (sp) {
      const k = stack[--sp], i = k % nx, j = (k / nx) | 0; cells.push(k); cnt++;
      if (depth[k] > maxD) maxD = depth[k];
      if (i === 0) { edge++; ex--; } if (i === nx - 1) { edge++; ex++; } if (j === 0) { edge++; ez--; } if (j === nz - 1) { edge++; ez++; }
      if (i > 0 && wet[k - 1] && comp[k - 1] < 0) { comp[k - 1] = cid; stack[sp++] = k - 1; }
      if (i < nx - 1 && wet[k + 1] && comp[k + 1] < 0) { comp[k + 1] = cid; stack[sp++] = k + 1; }
      if (j > 0 && wet[k - nx] && comp[k - nx] < 0) { comp[k - nx] = cid; stack[sp++] = k - nx; }
      if (j < nz - 1 && wet[k + nx] && comp[k + nx] < 0) { comp[k + nx] = cid; stack[sp++] = k + nx; }
    }
    const area = cnt * cs * cs;
    let isSea = !fresh && (edge > 0 && (open ? maxD > 3 || area > 1500 : maxD > 6 && area > 3000)) || (maxD > 7 && area > 4000);
    if (typeof seaOpt === 'function') { isSea = false; for (let q = 0; q < cells.length && !isSea; q += 7) { const k = cells[q]; isSea = !!seaOpt(F.x0 + (k % nx) * cs, F.z0 + ((k / nx) | 0) * csz); } }
    else if (seaOpt === true) isSea = true; else if (seaOpt === false) isSea = false;
    if (isSea) {
      hasSea = true; for (const k of cells) sea[k] = 1; sx += ex; sz += ez;
    }
    cid++;
  }
  // spread the sea mask onto the beach so swash can run up it
  let seaM = sea;
  if (hasSea) {
    const dSea = chamfer(Uint8Array.from(sea), nx, nz, 0);
    const fresh = new Uint8Array(n); for (let k = 0; k < n; k++) fresh[k] = wet[k] && !sea[k] ? 1 : 0;
    const dF = chamfer(fresh, nx, nz, 0);
    seaM = new Float32Array(n);
    for (let k = 0; k < n; k++) seaM[k] = dSea[k] * cs < 14 && dSea[k] < dF[k] ? 1 : 0;
    if (typeof seaOpt === 'function') {
      // only the part of the body the caller marks behaves as sea
      for (let k = 0; k < n; k++) if (seaM[k]) seaM[k] = +seaOpt(F.x0 + (k % nx) * cs, F.z0 + ((k / nx) | 0) * csz) || 0;
    }
    seaM = blur(seaM, nx, nz, 2, 1);
  }
  const sl = Math.hypot(sx, sz);
  const seaward = sl > 1e-3 ? [sx / sl, sz / sl] : [0, 0];
  // distance along the seaward axis where the sea begins
  let seaStart = 0;
  if (hasSea && sl > 1e-3) { seaStart = 1e9; for (let k = 0; k < n; k++) if (sea[k]) seaStart = Math.min(seaStart, (F.x0 + (k % nx) * cs) * seaward[0] + (F.z0 + ((k / nx) | 0) * csz) * seaward[1]); }

  // openness: how wide the body is around each point (max shore distance nearby)
  const A = new Float32Array(n * 4);
  const pos = new Float32Array(n); for (let k = 0; k < n; k++) pos[k] = sd[k] > 0 ? sd[k] : 0;
  const wide = blur(pos, nx, nz, Math.round(6 / cs), 2);
  for (let k = 0; k < n; k++) { A[k * 4] = sd[k]; A[k * 4 + 1] = seaM[k]; A[k * 4 + 2] = wide[k]; A[k * 4 + 3] = 0; }

  // river coordinates
  const flows = flowList(flow, more);
  let B = null, fm = 0, fn = 0;
  const rivers = [];
  for (const f of flows) {
    const line = smoothLine(f.pts, more || flows.length > 1 || f.width ? Math.max(1.5, (f.width || 3) * 0.5) : 1.5); if (!line) continue;
    const P = line.pts, segs = [];
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1e-6; segs.push({ x: a.x, z: a.z, dx: dx / l, dz: dz / l, l, s: a.s }); }
    // measure the half width of the channel
    const ws = [];
    for (const p of P) { const i = clamp(Math.round((p.x - F.x0) / cs), 0, nx - 1), j = clamp(Math.round((p.z - F.z0) / csz), 0, nz - 1); if (sd[j * nx + i] > 0) ws.push(sd[j * nx + i]); }
    ws.sort((a, b) => a - b);
    const hw = f.width ? f.width : clamp(ws.length ? ws[Math.floor(ws.length * 0.4)] : 3.5, 1.5, 12);
    const R = hw * 4 + 6;
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const p of P) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    rivers.push({ len: line.len, hw, pts: P, segs, R, minX: minX - R, maxX: maxX + R, minZ: minZ - R, maxZ: maxZ + R, strength: f.strength ?? 1, basin: f.basin });
  }
  if (rivers.length) {
    const single = rivers.length === 1 && !rivers[0].basin && rivers[0].strength === 1 && !flows[0].width;
    const fx = Math.max(1, Math.round((!single && n > 250000 ? 2 : 1) / cs)), mx = Math.floor((nx - 1) / fx) + 1, mz = Math.floor((nz - 1) / fx) + 1;
    const bx = F.w / (mx - 1), bz = F.d / (mz - 1);
    B = new Float32Array(mx * mz * 4);
    const put = (rv, x, z, k, inc) => {
      const segs = rv.segs; let best = 1e18, bi = 0, bt = 0;
      for (let q = 0; q < segs.length; q += inc) {
        const g = segs[q], ox = x - g.x, oz = z - g.z; let t = ox * g.dx + oz * g.dz; t = t < 0 ? 0 : t > g.l ? g.l : t;
        const ex = ox - g.dx * t, ez = oz - g.dz * t, d = ex * ex + ez * ez;
        if (d < best) { best = d; bi = q; bt = t; }
      }
      const g = segs[bi]; let ox = x - g.x, oz = z - g.z, t = ox * g.dx + oz * g.dz;
      if (!((bi === 0 && t < 0) || (bi === segs.length - 1 && t > g.l))) t = bt;
      const c = -ox * g.dz + oz * g.dx;
      B[k] = g.s + t; B[k + 1] = clamp(c, -rv.R, rv.R); B[k + 2] = g.dx; B[k + 3] = g.dz;
      return best;
    };
    if (single) {
      const rv = rivers[0];
      for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) {
        const x = F.x0 + i * bx, z = F.z0 + j * bz;
        put(rv, x, z, (j * mx + i) * 4, x < rv.minX || x > rv.maxX || z < rv.minZ || z > rv.maxZ ? 6 : 1);
      }
    } else {
      // each texel belongs to the nearest river, measured in channel widths
      const own = new Float32Array(mx * mz).fill(1e18);
      for (let k = 0; k < mx * mz; k++) B[k * 4 + 2] = 1;
      for (const rv of rivers) {
        const R = rv.hw * 3.2 + 4, inv = 1 / (rv.hw * rv.hw), segs = rv.segs;
        for (let q = 0; q < segs.length; q++) {
          const g = segs[q];
          const i0 = clamp(Math.floor((g.x - R - F.x0) / bx), 0, mx - 1), i1 = clamp(Math.ceil((g.x + R - F.x0) / bx), 0, mx - 1);
          const j0 = clamp(Math.floor((g.z - R - F.z0) / bz), 0, mz - 1), j1 = clamp(Math.ceil((g.z + R - F.z0) / bz), 0, mz - 1);
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const ox = F.x0 + i * bx - g.x, oz = F.z0 + j * bz - g.z, tr = ox * g.dx + oz * g.dz, t = tr < 0 ? 0 : tr > g.l ? g.l : tr;
            const ex = ox - g.dx * t, ez = oz - g.dz * t, d = (ex * ex + ez * ez) * inv, c = j * mx + i;
            if (d >= own[c]) continue;
            own[c] = d; const k = c * 4;
            B[k] = g.s + ((q === 0 && tr < 0) || (q === segs.length - 1 && tr > g.l) ? tr : t);
            B[k + 1] = clamp(-ox * g.dz + oz * g.dx, -rv.R, rv.R); B[k + 2] = g.dx; B[k + 3] = g.dz;
          }
        }
      }
    }
    // soften kinks in the direction field
    for (const ch of [2, 3]) { const src = new Float32Array(mx * mz); for (let k = 0; k < src.length; k++) src[k] = B[k * 4 + ch]; const o = blur(src, mx, mz, bx > 1.5 ? 2 : 3, 2); for (let k = 0; k < src.length; k++) B[k * 4 + ch] = o[k]; }
    fm = mx; fn = mz;
    // flow strength lives in A.a: full in the channel, fading into wide basins and past the ends
    for (const rv of rivers) {
      const { segs, hw, len } = rv, R = single ? rv.R : hw * 3.2;
      const i0 = clamp(Math.ceil((rv.minX - F.x0) / cs), 0, nx - 1), i1 = clamp(Math.floor((rv.maxX - F.x0) / cs), 0, nx - 1);
      const j0 = clamp(Math.ceil((rv.minZ - F.z0) / csz), 0, nz - 1), j1 = clamp(Math.floor((rv.maxZ - F.z0) / csz), 0, nz - 1);
      const W = i1 - i0 + 1, Hh = j1 - j0 + 1; if (W <= 0 || Hh <= 0) continue;
      // scatter each segment over its own neighbourhood
      const best = new Float32Array(W * Hh).fill(1e9), bs = new Float32Array(W * Hh);
      for (const g of segs) {
        const a0 = Math.max(i0, Math.ceil((g.x - R - F.x0) / cs)), a1 = Math.min(i1, Math.floor((g.x + R - F.x0) / cs));
        const b0 = Math.max(j0, Math.ceil((g.z - R - F.z0) / csz)), b1 = Math.min(j1, Math.floor((g.z + R - F.z0) / csz));
        for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
          if (sd[j * nx + i] < -3) continue;
          const ox = F.x0 + i * cs - g.x, oz = F.z0 + j * csz - g.z;
          let t = ox * g.dx + oz * g.dz; t = t < 0 ? 0 : t > g.l ? g.l : t;
          const ex = ox - g.dx * t, ez = oz - g.dz * t, d = ex * ex + ez * ez, c = (j - j0) * W + i - i0;
          if (d < best[c]) { best[c] = d; bs[c] = g.s + t; }
        }
      }
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const c = (j - j0) * W + i - i0, d = Math.sqrt(best[c]); if (d > R) continue;
        const k = j * nx + i, s = bs[c];
        const basin = rv.basin ? 1 : smooth(hw * 2.6, hw * 1.0, wide[k]);
        const v = smooth(hw * 3.2, hw * 1.1, d) * basin * smooth(0, hw * 2.5, s) * smooth(len, len - hw * 2.5, s) * rv.strength;
        if (v > A[k * 4 + 3]) A[k * 4 + 3] = v;
      }
    }
  }

  return { A, nx, nz, B, mx: fm, mz: fn, hasSea, seaward, seaStart };
}

let prebaked = null;
/** Supplies a lookup (F, opts) => derived water data or null. */
export function setWaterSource(fn) { prebaked = fn; }

export function bakeWater(F, opts) {
  const { A, nx, nz, B, mx, mz, hasSea, seaward, seaStart } = prebaked?.(F, opts) || deriveWater(F, opts);
  const cs = F.w / (nx - 1), csz = F.d / (nz - 1);
  // coarse occupancy for visibility tests
  const tiles = [], T = 16;
  for (let z = F.z0; z < F.z0 + F.d; z += T) for (let x = F.x0; x < F.x0 + F.w; x += T) {
    let any = false;
    for (let j = 0; j < T && !any; j += 2) for (let i = 0; i < T; i += 2) { const a = Math.min(nx - 1, Math.round((x + i - F.x0) / cs)), b = Math.min(nz - 1, Math.round((z + j - F.z0) / csz)); if (A[(b * nx + a) * 4] > 0) { any = true; break; } }
    if (any) tiles.push(new THREE.Box3(new THREE.Vector3(x, F.waterY - 0.5, z), new THREE.Vector3(x + T, F.waterY + 0.5, z + T)));
  }
  const at = (x, z, ch) => A[(clamp(Math.round((z - F.z0) / csz), 0, nz - 1) * nx + clamp(Math.round((x - F.x0) / cs), 0, nx - 1)) * 4 + ch];
  return { tex: halfTex(A, nx, nz), texel: new THREE.Vector2(1 / nx, 1 / nz), flowTex: B ? halfTex(B, mx, mz) : null, river: B ? { texel: new THREE.Vector2(1 / mx, 1 / mz) } : null, hasSea, seaward, seaStart, tiles, at };
}
