import * as THREE from 'three';
import { QUALITY, U } from '../shared.js';
import { clamp } from '../../core.js';

// Spatial culling and level selection for large worlds.
// Items live in a uniform grid. Each refresh visits only cells inside the draw distance and view,
// nearest first, under fixed budgets, so the CPU and GPU cost per frame stays bounded however many items exist.

const CELL = 32;

export function createCuller({ groups, list, root, makeBatch, qk, maxDist }) {
  const N = list.length;
  const G = [...groups.values()];
  const far = maxDist;

  // ---- level tables ----
  G.forEach((g, gi) => {
    g.gi = gi; g.slots = g.levels.map((L) => ({ L, meshes: null, n: 0, prev: 0, sig: 0, psig: -1, cap: 0 }));
    g.reach = g.levels[g.levels.length - 1].d;
  });

  // ---- flat item storage, ordered by cell ----
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const it of list) { x0 = Math.min(x0, it.c.x); z0 = Math.min(z0, it.c.z); x1 = Math.max(x1, it.c.x); z1 = Math.max(z1, it.c.z); }
  const cs = Math.max(CELL, (x1 - x0) / 128, (z1 - z0) / 128);
  const nx = Math.floor((x1 - x0) / cs) + 1, nz = Math.floor((z1 - z0) / cs) + 1, nc = nx * nz;
  const cellOf = (it) => Math.floor((it.c.z - z0) / cs) * nx + Math.floor((it.c.x - x0) / cs);
  const start = new Int32Array(nc + 1);
  for (const it of list) start[cellOf(it) + 1]++;
  for (let i = 0; i < nc; i++) start[i + 1] += start[i];
  const fill = start.slice(0, nc);
  const S = new Float32Array(N * 4); // center + radius
  const D = new Float32Array(N * 23); // matrix, tint, aI
  const GI = new Uint16Array(N), H = new Float32Array(N), LOD = new Int8Array(N).fill(-1);
  const cells = [];
  const byCell = new Array(nc);
  for (const it of list) {
    const c = cellOf(it), i = fill[c]++;
    S[i * 4] = it.c.x; S[i * 4 + 1] = it.c.y; S[i * 4 + 2] = it.c.z; S[i * 4 + 3] = it.rad;
    D.set(it.m, i * 23); D.set(it.tint, i * 23 + 16); D.set(it.a, i * 23 + 19);
    GI[i] = it.G.gi; H[i] = it.G.K.cast ? it.G.K.h * it.s : 0;
    let C = byCell[c];
    if (!C) { C = byCell[c] = { a: start[c], b: start[c + 1], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], reach: 0, h: 0, d: 0 }; cells.push(C); }
    C.reach = Math.max(C.reach, it.G.reach); C.h = Math.max(C.h, H[i]);
    for (let k = 0; k < 3; k++) { const v = S[i * 4 + k]; C.lo[k] = Math.min(C.lo[k], v - it.rad); C.hi[k] = Math.max(C.hi[k], v + it.rad); }
  }
  for (const C of cells) {
    C.x = (C.lo[0] + C.hi[0]) / 2; C.y = (C.lo[1] + C.hi[1]) / 2; C.z = (C.lo[2] + C.hi[2]) / 2;
    C.r = Math.hypot(C.hi[0] - C.x, C.hi[1] - C.y, C.hi[2] - C.z);
  }

  // ---- budgets ----
  const k = clamp(QUALITY.k, 0.4, 1.4);
  const BUDGET = [450000 * k, 400000 * k, 300000 * k]; // triangles allowed in the near, middle and far tiers
  const MAX_ITEMS = Math.round(6000 * Math.max(0.6, k)), MAX_VISITS = 16000;
  const shadowDist = 110 * qk;

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam = new THREE.Vector3(), pl = new Float32Array(24);
  const cand = [], used = [0, 0, 0], active = [];
  const stats = { items: N, cells: cells.length, visited: 0, drawn: 0, tris: 0, calls: 0, far };

  const inside = (x, y, z, r) => { for (let p = 0; p < 24; p += 4) if (pl[p] * x + pl[p + 1] * y + pl[p + 2] * z + pl[p + 3] < -r) return false; return true; };

  function ensure(g, s) {
    if (s.meshes) return;
    // capacity: no more than the tier budget could ever admit
    s.cap = Math.max(1, Math.min(g.items.length, s.L.tier < 3 ? Math.ceil(BUDGET[s.L.tier] / Math.max(s.L.cost, 1)) + 1 : MAX_ITEMS));
    s.meshes = makeBatch(g, s.L, s.cap);
    for (const m of s.meshes) root.add(m);
  }

  function refresh(camera) {
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < 6; i++) { const p = fr.planes[i]; pl[i * 4] = p.normal.x; pl[i * 4 + 1] = p.normal.y; pl[i * 4 + 2] = p.normal.z; pl[i * 4 + 3] = p.constant; }
    cam.setFromMatrixPosition(camera.matrixWorld);
    const cx = cam.x, cy = cam.y, cz = cam.z, sd = U.uSunDir.value, sy = Math.max(sd.y, 0.25);
    const zoom = camera.isPerspectiveCamera ? clamp(camera.fov / 55, 0.5, 1.3) : 1;
    const limit = far;
    for (const s of active) { s.prev = s.n; s.psig = s.sig; s.n = 0; s.sig = 0; }
    const was = active.splice(0);

    cand.length = 0;
    for (let i = 0; i < cells.length; i++) {
      const C = cells[i];
      const dx = Math.max(C.lo[0] - cx, 0, cx - C.hi[0]), dy = Math.max(C.lo[1] - cy, 0, cy - C.hi[1]), dz = Math.max(C.lo[2] - cz, 0, cz - C.hi[2]);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > Math.min(limit, C.reach)) continue;
      if (!inside(C.x, C.y, C.z, C.r)) {
        if (!C.h || d > shadowDist) continue;
        const len = C.h / sy;
        if (!inside(C.x - sd.x * len * 0.6, C.y - sd.y * len * 0.6, C.z - sd.z * len * 0.6, C.r + len * 0.5)) continue;
      }
      C.d = d; cand.push(C);
    }
    cand.sort((a, b) => a.d - b.d);

    used[0] = used[1] = used[2] = 0;
    let visited = 0, drawn = 0, tris = 0;
    outer: for (let ci = 0; ci < cand.length; ci++) {
      const C = cand[ci];
      for (let i = C.a; i < C.b; i++) {
        if (++visited > MAX_VISITS || drawn >= MAX_ITEMS) break outer;
        const g = G[GI[i]], x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = S[i * 4 + 3];
        const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2);
        if (dist > g.reach || dist > limit) { LOD[i] = -1; continue; }
        if (!inside(x, y, z, r)) {
          if (!H[i] || dist > shadowDist) continue;
          const len = H[i] / sy;
          if (!inside(x - sd.x * len * 0.6, y - sd.y * len * 0.6, z - sd.z * len * 0.6, r + len * 0.5)) continue;
        }
        const lv = g.levels, nl = lv.length, d = dist * zoom;
        let l = 0;
        while (l < nl - 1 && d > lv[l].d * (LOD[i] === l ? 1.06 : 1)) l++;
        // over budget: fall back to a cheaper level
        while (l < nl - 1 && lv[l].tier < 3 && used[lv[l].tier] + lv[l].cost > BUDGET[lv[l].tier]) l++;
        const L = lv[l];
        if (L.tier < 3) { if (used[L.tier] + L.cost > BUDGET[L.tier] * 1.25) continue; used[L.tier] += L.cost; }
        const s = g.slots[l];
        if (!s.meshes) ensure(g, s);
        if (s.n >= s.cap) continue;
        LOD[i] = l;
        if (s.n === 0) active.push(s);
        const o = i * 23, n = s.n++;
        s.sig = (Math.imul(s.sig, 31) + i + 1) | 0;
        for (let q = 0; q < s.meshes.length; q++) {
          const m = s.meshes[q], A = m.instanceMatrix.array, B = m.instanceColor.array, E = m.geometry.attributes.aI.array;
          for (let j = 0; j < 16; j++) A[n * 16 + j] = D[o + j];
          B[n * 3] = D[o + 16]; B[n * 3 + 1] = D[o + 17]; B[n * 3 + 2] = D[o + 18];
          E[n * 4] = D[o + 19]; E[n * 4 + 1] = D[o + 20]; E[n * 4 + 2] = D[o + 21]; E[n * 4 + 3] = D[o + 22];
        }
        drawn++; tris += L.cost;
      }
    }
    for (const s of was) if (!s.n) for (const m of s.meshes) { m.count = 0; m.visible = false; }
    let calls = 0;
    for (const s of active) {
      const same = s.n === s.prev && s.sig === s.psig;
      for (const m of s.meshes) {
        m.count = s.n; m.visible = true; calls++;
        if (same) continue;
        upload(m.instanceMatrix, s.n); upload(m.instanceColor, s.n); upload(m.geometry.attributes.aI, s.n);
      }
      s.prev = 0; s.psig = -1;
    }
    stats.visited = visited; stats.drawn = drawn; stats.tris = tris; stats.calls = calls;
  }
  return { refresh, stats };
}

function upload(a, n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
