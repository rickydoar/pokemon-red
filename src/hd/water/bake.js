import * as THREE from 'three';
import { clamp, smooth } from '../../core.js';

// Bakes per-field water data: signed shore distance, sea mask and river coordinates.

function halfTex(arr, nx, nz) {
  const h = new Uint16Array(arr.length);
  for (let i = 0; i < arr.length; i++) h[i] = THREE.DataUtils.toHalfFloat(arr[i]);
  const t = new THREE.DataTexture(h, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  return t;
}

// Two-pass chamfer distance (in cells) to the nearest cell where inside[i] !== want.
function chamfer(mask, nx, nz, want, init) {
  const D = new Float32Array(nx * nz).fill(1e6), dg = Math.SQRT2;
  for (let i = 0; i < D.length; i++) if (mask[i] !== want) D[i] = 0; else if (init) D[i] = init(i);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let d = D[k]; if (d === 0) continue;
    if (i > 0) d = Math.min(d, D[k - 1] + 1);
    if (j > 0) { d = Math.min(d, D[k - nx] + 1); if (i > 0) d = Math.min(d, D[k - nx - 1] + dg); if (i < nx - 1) d = Math.min(d, D[k - nx + 1] + dg); }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; let d = D[k]; if (d === 0) continue;
    if (i < nx - 1) d = Math.min(d, D[k + 1] + 1);
    if (j < nz - 1) { d = Math.min(d, D[k + nx] + 1); if (i < nx - 1) d = Math.min(d, D[k + nx + 1] + dg); if (i > 0) d = Math.min(d, D[k + nx - 1] + dg); }
    D[k] = d;
  }
  return D;
}

function blur(src, nx, nz, r, passes = 2) {
  let a = Float32Array.from(src), b = new Float32Array(src.length);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < nz; j++) { let s = 0; const o = j * nx; for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { b[o + i] = s / (2 * r + 1); s += a[o + Math.min(nx - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } }
    for (let i = 0; i < nx; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[clamp(j, 0, nz - 1) * nx + i]; for (let j = 0; j < nz; j++) { a[j * nx + i] = s / (2 * r + 1); s += b[Math.min(nz - 1, j + r + 1) * nx + i] - b[Math.max(0, j - r) * nx + i]; } }
  }
  return a;
}

function smoothLine(pts) {
  const P = pts.map((p) => (Array.isArray(p) ? [p[0], p[1]] : [p.x, p.z ?? p.y])).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (P.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const len = curve.getLength(); if (len < 0.5) return null;
  const n = Math.max(2, Math.ceil(len / 1.5));
  const out = curve.getSpacedPoints(n).map((v, i) => ({ x: v.x, z: v.z, s: (i / n) * len }));
  return { pts: out, len };
}

export function bakeWater(F, { flow, open, fresh }) {
  const stride = Math.max(1, Math.round(0.5 / F.step));
  const nx = Math.floor((F.nx - 1) / stride) + 1, nz = Math.floor((F.nz - 1) / stride) + 1, n = nx * nz;
  const cs = F.w / (nx - 1), csz = F.d / (nz - 1);
  const depth = new Float32Array(n), wet = new Uint8Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; depth[k] = F.waterY - F.height(F.x0 + i * cs, F.z0 + j * csz); wet[k] = depth[k] > 0 ? 1 : 0;
  }
  // sub-cell seeding from the local slope keeps the distance field smooth near the shore
  const seed = (k) => {
    const i = k % nx, j = (k / nx) | 0;
    const gx = depth[j * nx + Math.min(nx - 1, i + 1)] - depth[j * nx + Math.max(0, i - 1)];
    const gz = depth[Math.min(nz - 1, j + 1) * nx + i] - depth[Math.max(0, j - 1) * nx + i];
    const g = Math.max(0.02, Math.hypot(gx, gz) * 0.5);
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
    if (!fresh && (edge > 0 && (open ? maxD > 3 || area > 1500 : maxD > 6 && area > 3000)) || (maxD > 7 && area > 4000)) {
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
    seaM = blur(seaM, nx, nz, 2, 1);
  }
  const sl = Math.hypot(sx, sz);
  const seaward = sl > 1e-3 ? [sx / sl, sz / sl] : [0, 0];
  // distance along the seaward axis where the sea begins
  let seaStart = 0;
  if (hasSea && sl > 1e-3) { seaStart = 1e9; for (let k = 0; k < n; k++) if (sea[k]) seaStart = Math.min(seaStart, (F.x0 + (k % nx) * cs) * seaward[0] + (F.z0 + ((k / nx) | 0) * csz) * seaward[1]); }

  // openness: how wide the body is around each point (max shore distance nearby)
  const A = new Float32Array(n * 4);
  const wide = blur(sd.map((v) => Math.max(0, v)), nx, nz, Math.round(6 / cs), 2);
  for (let k = 0; k < n; k++) { A[k * 4] = sd[k]; A[k * 4 + 1] = seaM[k]; A[k * 4 + 2] = wide[k]; A[k * 4 + 3] = 0; }

  // river coordinates
  const line = flow && flow.length > 1 ? smoothLine(flow) : null;
  let B = null, river = null;
  if (line) {
    const P = line.pts, segs = [];
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1e-6; segs.push({ x: a.x, z: a.z, dx: dx / l, dz: dz / l, l, s: a.s }); }
    // measure the half width of the channel
    const ws = [];
    for (const p of P) { const i = clamp(Math.round((p.x - F.x0) / cs), 0, nx - 1), j = clamp(Math.round((p.z - F.z0) / csz), 0, nz - 1); if (sd[j * nx + i] > 0) ws.push(sd[j * nx + i]); }
    ws.sort((a, b) => a - b);
    const hw = clamp(ws.length ? ws[Math.floor(ws.length * 0.4)] : 3.5, 1.5, 12);
    river = { len: line.len, hw, pts: P };
    const R = hw * 4 + 6;
    const fx = Math.max(1, Math.round(1 / cs)), mx = Math.floor((nx - 1) / fx) + 1, mz = Math.floor((nz - 1) / fx) + 1;
    const bx = F.w / (mx - 1), bz = F.d / (mz - 1);
    B = new Float32Array(mx * mz * 4);
    const minX = Math.min(...P.map((p) => p.x)) - R, maxX = Math.max(...P.map((p) => p.x)) + R, minZ = Math.min(...P.map((p) => p.z)) - R, maxZ = Math.max(...P.map((p) => p.z)) + R;
    for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) {
      const x = F.x0 + i * bx, z = F.z0 + j * bz;
      let best = 1e9, bi = 0, bt = 0;
      const farAway = x < minX || x > maxX || z < minZ || z > maxZ, inc = farAway ? 6 : 1;
      for (let q = 0; q < segs.length; q += inc) {
        const g = segs[q], ox = x - g.x, oz = z - g.z, t = clamp(ox * g.dx + oz * g.dz, 0, g.l);
        const ex = ox - g.dx * t, ez = oz - g.dz * t, d = ex * ex + ez * ez;
        if (d < best) { best = d; bi = q; bt = t; }
      }
      const g = segs[bi]; let ox = x - g.x, oz = z - g.z, t = ox * g.dx + oz * g.dz;
      if (!((bi === 0 && t < 0) || (bi === segs.length - 1 && t > g.l))) t = bt;
      const c = -ox * g.dz + oz * g.dx, s = g.s + t, k = (j * mx + i) * 4;
      B[k] = s; B[k + 1] = clamp(c, -R, R); B[k + 2] = g.dx; B[k + 3] = g.dz;
    }
    // soften kinks in the direction field
    for (const ch of [2, 3]) { const src = new Float32Array(mx * mz); for (let k = 0; k < src.length; k++) src[k] = B[k * 4 + ch]; const o = blur(src, mx, mz, 3, 2); for (let k = 0; k < src.length; k++) B[k * 4 + ch] = o[k]; }
    B = halfTex(B, mx, mz);
    river.texel = new THREE.Vector2(1 / mx, 1 / mz);
    // flow strength lives in A.a: full in the channel, fading into wide basins and past the ends
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; if (sd[k] < -3) continue;
      const x = F.x0 + i * cs, z = F.z0 + j * csz; if (x < minX || x > maxX || z < minZ || z > maxZ) continue; let best = 1e9, bs = 0;
      for (let q = 0; q < segs.length; q++) { const g = segs[q], ox = x - g.x, oz = z - g.z; if (Math.abs(ox) > R || Math.abs(oz) > R) continue; const t = clamp(ox * g.dx + oz * g.dz, 0, g.l), d = Math.hypot(ox - g.dx * t, oz - g.dz * t); if (d < best) { best = d; bs = g.s + t; } }
      if (best > R) continue;
      A[k * 4 + 3] = smooth(hw * 3.2, hw * 1.1, best) * smooth(hw * 2.6, hw * 1.0, wide[k]) * smooth(0, hw * 2.5, bs) * smooth(line.len, line.len - hw * 2.5, bs);
    }
  }

  // coarse occupancy for visibility tests
  const tiles = [], T = 16;
  for (let z = F.z0; z < F.z0 + F.d; z += T) for (let x = F.x0; x < F.x0 + F.w; x += T) {
    let any = false;
    for (let j = 0; j < T && !any; j += 2) for (let i = 0; i < T; i += 2) { const a = Math.min(nx - 1, Math.round((x + i - F.x0) / cs)), b = Math.min(nz - 1, Math.round((z + j - F.z0) / csz)); if (wet[b * nx + a]) { any = true; break; } }
    if (any) tiles.push(new THREE.Box3(new THREE.Vector3(x, F.waterY - 0.5, z), new THREE.Vector3(x + T, F.waterY + 0.5, z + T)));
  }
  const at = (x, z, ch) => A[(clamp(Math.round((z - F.z0) / csz), 0, nz - 1) * nx + clamp(Math.round((x - F.x0) / cs), 0, nx - 1)) * 4 + ch];
  return { tex: halfTex(A, nx, nz), texel: new THREE.Vector2(1 / nx, 1 / nz), flowTex: B, river, hasSea, seaward, seaStart, tiles, at };
}
