import * as THREE from 'three';
import { QUALITY, U } from '../shared.js';
import { clamp } from '../../core.js';
import { liveDist, liveFoliage, liveShadow } from './live.js';
import { placeReach } from './multi.js';

// Spatial culling and level selection for large worlds.
// Items live in a uniform grid. Each refresh visits only cells inside the draw distance and view,
// nearest first, under fixed budgets, so the CPU and GPU cost per frame stays bounded however many items exist.
//
// Each group has `levels`: [{ d, cost, tier, slot, tag }]. `slot` is a shared output batch made by makeSlot().

const CELL = 24, STRIDE = 23;

export const makeSlot = (build, max) => ({ build, max, meshes: null, n: 0, cap: 0, sig: 0, psig: 0, prev: 0 });

export function createCuller({ groups, list, root, qk, maxDist, multi = null, gentle = false }) {
  const N = list.length, G = [...groups.values()];
  G.forEach((g, gi) => { g.gi = gi; g.reach = g.levels[g.levels.length - 1].d; });

  // ---- flat item storage, ordered by cell ----
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const it of list) { x0 = Math.min(x0, it.c.x); z0 = Math.min(z0, it.c.z); x1 = Math.max(x1, it.c.x); z1 = Math.max(z1, it.c.z); }
  if (!N) x0 = z0 = x1 = z1 = 0;
  const cs = Math.max(CELL, (x1 - x0) / 160, (z1 - z0) / 160);
  const nx = Math.floor((x1 - x0) / cs) + 1, nz = Math.floor((z1 - z0) / cs) + 1, nc = nx * nz;
  const cellOf = (it) => Math.floor((it.c.z - z0) / cs) * nx + Math.floor((it.c.x - x0) / cs);
  const start = new Int32Array(nc + 1);
  for (const it of list) start[cellOf(it) + 1]++;
  for (let i = 0; i < nc; i++) start[i + 1] += start[i];
  const fill = start.slice(0, nc);
  const S = new Float32Array(N * 4), D = new Float32Array(N * STRIDE);
  const GI = new Uint16Array(N), H = new Float32Array(N), LOD = new Int8Array(N).fill(-1);
  const RANK = new Float32Array(N), B = multi ? new Float32Array(N * 4) : null;
  const grid = new Array(nc).fill(null);
  let nCells = 0;
  for (const it of list) {
    const c = cellOf(it), i = fill[c]++;
    S[i * 4] = it.c.x; S[i * 4 + 1] = it.c.y; S[i * 4 + 2] = it.c.z; S[i * 4 + 3] = it.rad;
    D.set(it.m, i * STRIDE); D.set(it.tint, i * STRIDE + 16); D.set(it.a, i * STRIDE + 19);
    GI[i] = it.G.gi; H[i] = it.G.K.cast ? it.G.K.h * it.s : 0;
    RANK[i] = it.rank ?? -1; if (B) placeReach(B, i, it.m, 0, it.G.bound);
    let C = grid[c];
    if (!C) { C = grid[c] = { a: start[c], b: start[c + 1], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], reach: 0, h: 0, d: 0 }; nCells++; }
    C.reach = Math.max(C.reach, it.G.reach); C.h = Math.max(C.h, H[i]);
    for (let k = 0; k < 3; k++) { const v = S[i * 4 + k]; C.lo[k] = Math.min(C.lo[k], v - it.rad); C.hi[k] = Math.max(C.hi[k], v + it.rad); }
  }
  for (const C of grid) if (C) {
    C.x = (C.lo[0] + C.hi[0]) / 2; C.y = (C.lo[1] + C.hi[1]) / 2; C.z = (C.lo[2] + C.hi[2]) / 2;
    C.r = Math.hypot(C.hi[0] - C.x, C.hi[1] - C.y, C.hi[2] - C.z);
  }

  const md = multi ? multi(D, STRIDE, N, B) : null;

  // ---- budgets (triangles per tier: near, middle, far) ----
  const k = clamp(QUALITY.k, 0.4, 1.4);
  const BUDGET = [500000 * k, 400000 * k, 300000 * k];
  const MAX_ITEMS = Math.round(7000 * Math.max(0.6, k)), MAX_VISITS = 20000;
  const shadowDist0 = 100 * qk;
  // live settings; at their defaults these equal the values above
  let shadowDist = shadowDist0, dk = 1, keep = 1, castLim = Infinity, limited = false;
  // When a view asks for more than the budget, level distances pull in smoothly.
  let scale = 1;

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam = new THREE.Vector3(), pl = new Float32Array(24);
  const cand = [], used = [0, 0, 0], want = [0, 0, 0];
  let active = [], was = [];
  const stats = { items: N, cells: nCells, visited: 0, drawn: 0, tris: 0, calls: 0, far: maxDist, lodScale: 1 };

  const inside = (x, y, z, r) => { for (let p = 0; p < 24; p += 4) if (pl[p] * x + pl[p + 1] * y + pl[p + 2] * z + pl[p + 3] < -r) return false; return true; };

  function grow(s) {
    const cap = Math.min(s.max, Math.max(16, s.cap * 2));
    const next = s.build(cap);
    if (s.meshes) s.meshes.forEach((m, q) => {
      const o = next[q];
      o.instanceMatrix.array.set(m.instanceMatrix.array); o.instanceColor.array.set(m.instanceColor.array); o.geometry.attributes.aI.array.set(m.geometry.attributes.aI.array);
      o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.userData = m.userData; o.layers.mask = m.layers.mask;
      root.remove(m); m.dispose();
    });
    s.meshes = next; s.cap = cap; s.psig = NaN;
    for (const m of next) root.add(m);
  }

  function select(cx, cy, cz, sd, sy, zoom) {
    for (const s of active) { s.n = 0; s.sig = 0; }
    if (md) { md.begin(); if (limited) md.castAll(); }
    active.length = 0;
    used[0] = used[1] = used[2] = want[0] = want[1] = want[2] = 0;
    let visited = 0, drawn = 0, tris = 0;
    outer: for (let ci = 0; ci < cand.length; ci++) {
      const C = cand[ci];
      for (let i = C.a; i < C.b; i++) {
        if (++visited > MAX_VISITS || drawn >= MAX_ITEMS) break outer;
        const g = G[GI[i]], x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = S[i * 4 + 3];
        const dx = x - cx, dy = y - cy, dz = z - cz, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist > g.reach * dk || (keep < 1 && RANK[i] >= keep)) { LOD[i] = -1; continue; }
        let off = false;
        if (!inside(x, y, z, r)) {
          if (!H[i] || dist > shadowDist) continue;
          const len = H[i] / sy;
          if (!inside(x - sd.x * len * 0.6, y - sd.y * len * 0.6, z - sd.z * len * 0.6, r + len * 0.5)) continue;
          off = true;
        }
        const lv = g.levels, nl = lv.length, d = dist * zoom / dk;
        let l = 0;
        while (l < nl - 1 && d > lv[l].d * (LOD[i] === l ? 1.06 : 1)) l++;
        if (off && l === 0 && nl > 2) l = 1; // only its shadow shows
        if (lv[l].tier < 3) want[lv[l].tier] += lv[l].cost;
        if (scale < 1) { const ds = d / scale; while (l < nl - 1 && ds > lv[l].d * (LOD[i] === l ? 1.06 : 1)) l++; }
        // hard backstop
        while (l < nl - 1 && lv[l].tier < 3 && used[lv[l].tier] + lv[l].cost > BUDGET[lv[l].tier] * 1.5) l++;
        const L = lv[l];
        if (L.tier < 3) { if (used[L.tier] + L.cost > BUDGET[L.tier] * 2.5) continue; used[L.tier] += L.cost; }
        if (L.parts) {
          LOD[i] = l;
          if (dist > castLim) md.noShadow(i);
          for (let q = 0; q < L.parts.length; q++) md.add(L.parts[q], i);
          if (!L.slot) { drawn++; tris += L.cost; continue; }
        }
        const s = L.slot;
        if (s.n >= s.cap) { if (s.cap >= s.max) continue; grow(s); }
        LOD[i] = l;
        if (s.n === 0) { active.push(s); s.nc = 0; }
        if (dist <= castLim) s.nc = s.n + 1;
        const o = i * STRIDE, n = s.n++;
        s.sig = (Math.imul(s.sig, 31) + i + 1) | 0;
        for (let q = 0; q < s.meshes.length; q++) {
          const m = s.meshes[q], A = m.instanceMatrix.array, B = m.instanceColor.array, E = m.geometry.attributes.aI.array;
          for (let j = 0; j < 16; j++) A[n * 16 + j] = D[o + j];
          B[n * 3] = D[o + 16]; B[n * 3 + 1] = D[o + 17]; B[n * 3 + 2] = D[o + 18];
          E[n * 4] = D[o + 19]; E[n * 4 + 1] = D[o + 20]; E[n * 4 + 2] = D[o + 21]; E[n * 4 + 3] = L.tag ?? D[o + 22];
        }
        drawn++; tris += L.cost;
      }
    }
    stats.visited = visited; stats.drawn = drawn; stats.tris = tris;
  }

  function refresh(camera) {
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < 6; i++) { const p = fr.planes[i]; pl[i * 4] = p.normal.x; pl[i * 4 + 1] = p.normal.y; pl[i * 4 + 2] = p.normal.z; pl[i * 4 + 3] = p.constant; }
    cam.setFromMatrixPosition(camera.matrixWorld);
    const cx = cam.x, cy = cam.y, cz = cam.z, sd = U.uSunDir.value, sy = Math.max(sd.y, 0.25);
    const zoom = camera.isPerspectiveCamera ? clamp(camera.fov / 55, 0.5, 1.3) : 1;

    for (const s of active) { s.prev = s.n; s.psig = s.sig; s.n = 0; s.sig = 0; }
    const t = was; was = active; active = t; active.length = 0;

    cand.length = 0;
    dk = liveDist(); keep = liveFoliage(gentle);
    const sk = liveShadow();
    shadowDist = shadowDist0 * sk;
    // below the default, casters in view are limited too
    castLim = sk < 1 ? 140 * sk : Infinity;
    if (castLim < Infinity) limited = true; else if (limited) { limited = false; md?.castAll(); }
    const m = maxDist * dk + cs;
    const i0 = Math.max(0, Math.floor((cx - m - x0) / cs)), i1 = Math.min(nx - 1, Math.floor((cx + m - x0) / cs));
    const j0 = Math.max(0, Math.floor((cz - m - z0) / cs)), j1 = Math.min(nz - 1, Math.floor((cz + m - z0) / cs));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const C = grid[j * nx + i]; if (!C) continue;
      const dx = Math.max(C.lo[0] - cx, 0, cx - C.hi[0]), dy = Math.max(C.lo[1] - cy, 0, cy - C.hi[1]), dz = Math.max(C.lo[2] - cz, 0, cz - C.hi[2]);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > C.reach * dk) continue;
      if (!inside(C.x, C.y, C.z, C.r)) {
        if (!C.h || d > shadowDist) continue;
        const len = C.h / sy;
        if (!inside(C.x - sd.x * len * 0.6, C.y - sd.y * len * 0.6, C.z - sd.z * len * 0.6, C.r + len * 0.5)) continue;
      }
      C.d = d; cand.push(C);
    }
    cand.sort((a, b) => a.d - b.d);

    select(cx, cy, cz, sd, sy, zoom);
    // Item counts grow with the square of distance, so the fitting scale is the square root of the ratio.
    const load = Math.max(want[0] / BUDGET[0], want[1] / BUDGET[1]);
    const target = load > 1 ? clamp(1 / Math.sqrt(load), 0.45, 1) : 1;
    if (target < scale - 0.05 || target > scale + 0.1 || (target === 1 && scale < 1 && load < 0.85)) {
      scale = target;
      select(cx, cy, cz, sd, sy, zoom);
    }
    stats.lodScale = scale;

    for (const s of was) { if (!s.n) for (const mm of s.meshes) { mm.count = 0; mm.visible = false; } }
    let calls = md ? md.end() : 0;
    for (const s of active) {
      const same = s.n === s.prev && s.sig === s.psig;
      for (const mm of s.meshes) {
        mm.count = s.n; mm.visible = true; calls++;
        limitCast(mm, s.nc < s.n ? s.nc : -1);
        if (same) continue;
        upload(mm.instanceMatrix, s.n); upload(mm.instanceColor, s.n); upload(mm.geometry.attributes.aI, s.n);
      }
    }
    for (const s of was) if (!s.n) { s.prev = 0; s.psig = 0; }
    stats.calls = calls;
  }
  return { refresh, stats, dispose: () => md?.dispose() };
}

function upload(a, n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }

/** Limits an instanced batch's shadow to its first n instances; -1 lifts the limit. */
export function limitCast(m, n) {
  const u = m.userData;
  if (n < 0) {
    if (u.natLim === undefined) return;
    if (u.natLim === 0) m.castShadow = true;
    delete u.natLim;
    return;
  }
  if (!m.castShadow && u.natLim !== 0) return;
  u.natLim = n; m.castShadow = n > 0;
  m.onBeforeShadow = cutCount; m.onAfterShadow = restoreCount;
}
let full = 0;
function cutCount() { full = this.count; if (this.userData.natLim !== undefined) this.count = Math.min(full, this.userData.natLim); }
function restoreCount() { this.count = full; }
