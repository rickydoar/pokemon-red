import * as THREE from 'three';
import { smooth, fbm, noise, clamp } from '../../core.js';
import { massifTexture } from './massif-tex.js';

// Visual treatment for one great mountain. The field itself is never modified: only the
// rendered mesh of the high, bare summit is raised into crags. Slopes below 55 m keep their shape.

function blur(src, nx, nz, r) {
  let a = Float32Array.from(src), b = new Float32Array(src.length); const w = 2 * r + 1;
  for (let p = 0; p < 2; p++) {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let o = -r; o <= r; o++) s += a[j * nx + clamp(i + o, 0, nx - 1)]; b[j * nx + i] = s / w; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let o = -r; o <= r; o++) s += b[clamp(j + o, 0, nz - 1) * nx + i] * (1 / w); a[j * nx + i] = s; }
  }
  return a;
}

const VERSION = 1;
/** Identifies the inputs of a baked massif. */
export const massifKey = (spec) => JSON.stringify([VERSION, spec.x, spec.z, spec.rx, spec.rz, spec.peaks, spec.keep]);

function grid(F, spec) {
  const st = F.step, i0 = Math.max(0, Math.floor((spec.x - spec.rx - F.x0) / st)), i1 = Math.min(F.nx - 1, Math.ceil((spec.x + spec.rx - F.x0) / st));
  const j0 = Math.max(0, Math.floor((spec.z - spec.rz - F.z0) / st)), j1 = Math.min(F.nz - 1, Math.ceil((spec.z + spec.rz - F.z0) / st));
  return { i0, j0, nx: i1 - i0 + 1, nz: j1 - j0 + 1 };
}

/**
 * spec: { x, z, rx, rz, peaks: [[x, z, radius, rise], ...], keep: [[x, z, r], ...] untouched discs,
 *         free(x, z): 0..1 how freely the mesh may move there }
 * Returns { lift, data, nx, nz }: height added to the mesh and RGBA shading data.
 */
export function deriveMassif(F, spec) {
  const st = F.step, { i0, j0, nx, nz } = grid(F, spec), n = nx * nz;
  const H0 = new Float32Array(n), W = new Float32Array(n), free = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = F.x0 + (i0 + i) * st, z = F.z0 + (j0 + j) * st;
    H0[k] = F.H[(j0 + j) * F.nx + i0 + i];
    const e = Math.hypot((x - spec.x) / spec.rx, (z - spec.z) / spec.rz);
    W[k] = smooth(1, 0.8, e) * smooth(0, 8, Math.min(i, j, nx - 1 - i, nz - 1 - j));
    let f = W[k] > 0 && H0[k] > 55 ? spec.free(x, z) * W[k] : 0;
    for (const [cx, cz, r] of spec.keep) f *= smooth(r, r + 10, Math.hypot(x - cx, z - cz));
    free[k] = f;
  }
  const soft = blur(H0, nx, nz, 2);
  const lift = new Float32Array(n), L = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = F.x0 + (i0 + i) * st, z = F.z0 + (j0 + j) * st, f = free[k];
    let h = H0[k];
    if (f > 0) {
      // ease the stair steps of the coarse grid, only on high ground
      const hi = smooth(55, 70, h) * f;
      h += clamp(soft[k] - h, -1.5, 1.5) * hi * 0.8;
      // crags rise from the summit
      let up = 0;
      for (const [px, pz, r, rise] of spec.peaks) {
        const dx = x - px, dz = z - pz, a = Math.atan2(dz, dx);
        const ridge = 1 + 0.22 * Math.sin(a * 4 + px) + 0.1 * Math.sin(a * 7 + pz * 0.7);
        const t = Math.hypot(dx, dz * 0.8) / (r * ridge);
        if (t < 1) up = Math.max(up, rise * Math.pow(1 - t, 1.15) * (1 - 0.25 * Math.pow(1 - t, 6)));
      }
      const jag = (1 - Math.abs(noise(x * 0.11, z * 0.11) * 2 - 1)) * 4 + (fbm(x * 0.07, z * 0.07, 2) - 0.5) * 8;
      h += (up * (0.8 + 0.4 * noise(x * 0.2 + 7, z * 0.2)) + Math.max(0, jag) * smooth(60, 95, H0[k])) * smooth(55, 85, H0[k]) * f;
    }
    L[k] = h; lift[k] = h - H0[k];
  }
  const S = blur(L, nx, nz, 2), B = blur(L, nx, nz, 9);
  const data = new Uint8Array(n * 4), q8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, a = i > 0 ? k - 1 : k, b = i < nx - 1 ? k + 1 : k, c = j > 0 ? k - nx : k, d = j < nz - 1 ? k + nx : k;
    const dx = (S[b] - S[a]) / ((b - a) * st), dz = (S[d] - S[c]) / (((d - c) / nx) * st), l = Math.hypot(dx, 1, dz);
    data[k * 4] = q8(0.5 - (dx / l) * 0.5); data[k * 4 + 1] = q8(0.5 - (dz / l) * 0.5);
    data[k * 4 + 2] = q8(0.5 + (S[k] - B[k]) / 24); data[k * 4 + 3] = q8(W[k]);
  }
  return { lift, data, nx, nz };
}

let prebaked = null;
/** fn(F, spec) may return prebaked deriveMassif() output. */
export function setMassifSource(fn) { prebaked = fn; }

/** pins: [{ x, z }] props that must stay seated on the original ground. */
export function buildMassif(F, spec, pins) {
  const st = F.step, { i0, j0, nx, nz } = grid(F, spec);
  const { lift, data } = prebaked?.(F, spec) || deriveMassif(F, spec);
  const x0 = F.x0 + i0 * st, z0 = F.z0 + j0 * st;
  let up = lift;
  for (const p of pins || []) {
    const ci = Math.round((p.x - x0) / st), cj = Math.round((p.z - z0) / st);
    if (ci < 0 || cj < 0 || ci >= nx || cj >= nz || F.H[(j0 + cj) * F.nx + i0 + ci] < 50) continue;
    if (up === lift) up = Float32Array.from(lift);
    for (let j = Math.max(0, cj - 8); j <= Math.min(nz - 1, cj + 8); j++) for (let i = Math.max(0, ci - 8); i <= Math.min(nx - 1, ci + 8); i++)
      { const k = j * nx + i, v = lift[k] * smooth(2, 8, Math.hypot(i - ci, j - cj)); if (Math.abs(v) < Math.abs(up[k])) up[k] = v; }
  }
  const H = new Float32Array(F.H);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[(j0 + j) * F.nx + i0 + i] += up[j * nx + i];
  const t = new THREE.DataTexture(data, nx, nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return {
    H, box: [x0, z0, x0 + (nx - 1) * st, z0 + (nz - 1) * st],
    uniforms: { uMassif: { value: t }, uMassifRect: { value: new THREE.Vector4(x0 - st / 2, z0 - st / 2, nx * st, nz * st) }, uCliff: { value: massifTexture() } },
  };
}
