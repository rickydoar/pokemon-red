import * as THREE from 'three';
import { rng } from '../../core.js';
import { U, QUALITY } from '../shared.js';
import { groundData, GRASS_RANGE } from '../terrain/ground.js';
import { grassMaterial } from './shader.js';
import { track } from '../terrain/stitch.js';
import { KNOBS } from '../gfx/knobs.js';
import { canMultiDraw, liveBlades, tileBatch } from './compact.js';

const MAX_DIST = 1.3; // largest KNOBS.dist

// Builds one LOD geometry: `blades` copies of a strip with `segs` segments.
const geoCache = new Map(), bladeCache = new Map();
const cachedBlades = (k, f) => { if (!bladeCache.has(k)) bladeCache.set(k, f()); return bladeCache.get(k); };
function lodGeometry(blades, segs, maxTiles, key) {
  let S = geoCache.get(key);
  if (!S) geoCache.set(key, (S = staticGeometry(blades, segs)));
  const g = new THREE.InstancedBufferGeometry();
  for (const k in S.attrs) g.setAttribute(k, S.attrs[k]);
  const tiles = new THREE.InstancedBufferAttribute(new Float32Array(maxTiles * 4), 4);
  tiles.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aTile', tiles);
  g.setIndex(S.index);
  g.instanceCount = 0;
  return g;
}
function staticGeometry(blades, segs) {
  const vpb = segs * 2 + 1, n = blades.length;
  const pos = new Float32Array(n * vpb * 3), root = new Float32Array(n * vpb * 4), clump = new Float32Array(n * vpb * 4);
  const idx = new Uint32Array(n * (segs * 2 - 1) * 3);
  let q = 0;
  for (let b = 0; b < n; b++) {
    const o = b * vpb, B = blades[b];
    for (let v = 0; v < vpb; v++) {
      const i = o + v, tip = v === vpb - 1;
      pos[i * 3] = tip ? 0 : v & 1 ? 1 : -1;
      pos[i * 3 + 1] = tip ? 1 : (v >> 1) / segs;
      root.set(B.r, i * 4); clump.set(B.c, i * 4);
    }
    for (let s = 0; s < segs - 1; s++) { const a = o + s * 2; idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + 2; idx[q++] = a + 1; idx[q++] = a + 3; idx[q++] = a + 2; }
    const a = o + (segs - 1) * 2; idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + 2;
  }
  const nor = new Float32Array(n * vpb * 3); for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  return {
    attrs: { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), aRoot: new THREE.BufferAttribute(root, 4), aClump: new THREE.BufferAttribute(clump, 4) },
    index: new THREE.BufferAttribute(idx, 1),
  };
}

function shortBlades(T, density) {
  const R = rng(1234), n = Math.round(T * T * density), g = Math.ceil(Math.sqrt(n)), out = [];
  // loose tufts: blades gather slightly toward tuft centers and share their character
  const tg = Math.round(T / 0.5), tufts = [];
  for (let j = 0; j < tg; j++) for (let i = 0; i < tg; i++) tufts.push([((i + R()) / tg) * T, ((j + R()) / tg) * T, R()]);
  const wrap = (d) => d - T * Math.round(d / T);
  for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
    let x = ((i + R()) / g) * T, z = ((j + R()) / g) * T, best = 1e9, bx = 0, bz = 0, bs = 0;
    const ci = Math.floor((x / T) * tg), cj = Math.floor((z / T) * tg);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const t = tufts[((cj + b + tg) % tg) * tg + ((ci + a + tg) % tg)], dx = wrap(x - t[0]), dz = wrap(z - t[1]), d = dx * dx + dz * dz;
      if (d < best) { best = d; bx = dx; bz = dz; bs = t[2]; }
    }
    x -= bx * 0.15; z -= bz * 0.15;
    out.push({ x, z, k: R(), a: Math.atan2(bz, bx), s: bs });
  }
  // shuffled so any prefix is evenly spread
  out.sort((a, b) => a.k - b.k);
  return out.slice(0, n).map((b, i) => ({ r: [b.x, b.z, (i + 0.5) / n, R()], c: [b.x, b.z, b.a, b.s] }));
}

function tallBlades(T, clumps, leaves) {
  const R = rng(99), g = Math.ceil(Math.sqrt(clumps)), out = [];
  for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
    const cx = ((i + 0.15 + R() * 0.7) / g) * T, cz = ((j + 0.15 + R() * 0.7) / g) * T, cs = R();
    for (let l = 0; l < leaves; l++) {
      const a = (l / leaves) * 6.283 + R() * 0.6, r = 0.03 + R() * 0.14;
      out.push({ r: [cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0, R()], c: [cx, cz, a, cs], k: (l * 0.618 + R() * 0.3) % 1 });
    }
  }
  out.sort((a, b) => a.k - b.k);
  out.forEach((b, i) => (b.r[2] = (i + 0.5) / out.length));
  return out;
}

function makeLayer(F, G, shared, cfg) {
  const { T, blades, d0, power, range, widen, lods, tall } = cfg;
  const keep = (d) => Math.min(1, (d0 / Math.max(d, d0)) ** power);
  // occupancy and height bounds per tile
  const tx0 = Math.floor(F.x0 / T), tz0 = Math.floor(F.z0 / T);
  const tw = Math.ceil((F.x0 + F.w) / T) - tx0, th = Math.ceil((F.z0 + F.d) / T) - tz0;
  const lo = new Float32Array(tw * th).fill(1e9), hi = new Float32Array(tw * th).fill(-1e9), occ = new Uint8Array(tw * th), rot = new Uint8Array(tw * th);
  const RR = rng(tall ? 5 : 6); for (let i = 0; i < rot.length; i++) rot[i] = Math.floor(RR() * 4);
  // mark every tile each sample can influence
  const span = (n, o, t0, tn) => {
    const r = new Int32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = o + i * F.step; r[i * 2] = Math.max(0, Math.floor((x - F.step) / T) - t0); r[i * 2 + 1] = Math.min(tn - 1, Math.floor((x + F.step) / T) - t0); }
    return r;
  };
  const sx = span(F.nx, F.x0, tx0, tw), sz = span(F.nz, F.z0, tz0, th), { A, B, H } = F, D = G.D;
  for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) {
    const k = j * F.nx + i, q = k * 4, y = H[k];
    const on = tall ? B[q + 1] > 15 : D[q + 2] > 2 && A[q] < 230 && A[q + 1] < 230 && A[q + 2] < 230;
    for (let v = sz[j * 2]; v <= sz[j * 2 + 1]; v++) for (let u = sx[i * 2]; u <= sx[i * 2 + 1]; u++) {
      const c = v * tw + u;
      if (y < lo[c]) lo[c] = y; if (y > hi[c]) hi[c] = y;
      if (on) occ[c] = 1;
    }
  }
  const lodU = { value: new THREE.Vector4(d0, power, range, widen) }, tileU = { value: T };
  const knobU = { value: new THREE.Vector2(1, 1) };
  const live = canMultiDraw() ? liveBlades(F, G, blades, T, tall) : null;
  const buckets = lods.map((L, i) => {
    const start = i ? lods[i - 1].end : 0, end = Math.min(L.end, range);
    const count = Math.max(1, Math.min(blades.length, Math.ceil(blades.length * Math.min(1, keep(start) * 1.25))));
    const span = Math.ceil((2 * Math.min(L.end, range * MAX_DIST)) / T) + 3, maxTiles = Math.min(span * span, tw * th);
    const next = lods[i + 1];
    const morph = new THREE.Vector4(Math.max(start, end * 0.6), end, next && next.segs < L.segs && L.segs % next.segs === 0 ? next.segs : 0, L.segs === 1 ? 1 : 0);
    const key = `${cfg.id}|${count}|${L.segs}`, per = (L.segs * 2 - 1) * 3;
    const u = { ...shared, uGLod: lodU, uGTile: tileU, uGMorph: { value: morph }, uGKnob: knobU };
    const mat = grassMaterial(G, u, tall);
    let geo, mesh, batch = null;
    if (live && L.slots) {
      if (!geoCache.has(key)) geoCache.set(key, staticGeometry(blades.slice(0, count), L.segs));
      batch = tileBatch(geoCache.get(key), count, per, maxTiles, L.slots);
      geo = batch.geo; mesh = batch.mesh; mesh.material = mat;
    } else {
      geo = lodGeometry(blades.slice(0, count), L.segs, maxTiles, key);
      mesh = new THREE.Mesh(geo, mat);
    }
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.renderOrder = -2;
    mesh.name = (tall ? 'tallgrass' : 'grass') + i;
    return { mesh, geo, batch, end: L.end, count, per, maxTiles, n: 0, need: 0, dirty: 0, attr: geo.attributes.aTile, u };
  });
  const box = new THREE.Box3(), pad = tall ? 1.5 : 0.8;
  let reach = range, dens = 1, rev = -1;
  function tune() {
    rev = KNOBS.rev;
    const f = Math.min(1, Math.max(0.1, KNOBS.foliage)), k = Math.min(MAX_DIST, Math.max(0.25, KNOBS.dist));
    // tall grass marks encounter areas, so it thins only a little
    dens = tall ? 1 - (1 - f) * 0.4 : f;
    reach = range * k;
    lodU.value.z = reach;
    // the shader widens blades as density drops; lift its limit so distant blades follow
    lodU.value.w = widen / Math.sqrt(Math.sqrt(dens));
    knobU.value.set(dens, 1 / k);
  }
  return {
    meshes: buckets.map((b) => b.mesh),
    reclip() {
      const r = G.uniforms.uGClip.value, keepIn = G.uniforms.uGClipIn.value > 0;
      for (let v = 0; v < th; v++) for (let u = 0; u < tw; u++) {
        const x = (u + tx0) * T, z = (v + tz0) * T;
        const drop = keepIn ? x + T <= r.x || x >= r.z || z + T <= r.y : x >= r.x && x + T <= r.z && z >= r.y;
        if (drop) occ[v * tw + u] = 0;
      }
      for (const b of buckets) { b.mesh.material.dispose(); b.mesh.material = grassMaterial(G, b.u, tall); }
    },
    update(cam, frustum) {
      if (rev !== KNOBS.rev) tune();
      live?.sync();
      for (const b of buckets) { b.n = 0; b.need = 0; b.batch?.begin(); }
      const a0 = Math.max(tx0, Math.floor((cam.x - reach) / T)), a1 = Math.min(tx0 + tw - 1, Math.floor((cam.x + reach) / T));
      const b0 = Math.max(tz0, Math.floor((cam.z - reach) / T)), b1 = Math.min(tz0 + th - 1, Math.floor((cam.z + reach) / T));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const c = (b - tz0) * tw + a - tx0; if (!occ[c]) continue;
        const x = a * T, z = b * T, y = (lo[c] + hi[c]) * 0.5;
        const dx = Math.max(x - cam.x, 0, cam.x - x - T), dz = Math.max(z - cam.z, 0, cam.z - z - T);
        const d = Math.max(0, Math.hypot(dx, cam.y - y, dz) - (tall ? 0.25 : 0.1));
        if (d >= reach) continue;
        box.min.set(x - pad, lo[c] - 0.2, z - pad); box.max.set(x + T + pad, hi[c] + pad, z + T + pad);
        if (!frustum.intersectsBox(box)) continue;
        let B = buckets[buckets.length - 1];
        for (const k of buckets) if (d < k.end) { B = k; break; }
        if (B.n >= B.maxTiles) continue;
        // blades past this prefix are hidden by the shader at this distance
        const need = Math.min(B.count, Math.ceil(blades.length * keep(d) * dens * 1.25) + 1);
        if (B.batch) { B.n++; B.batch.add(x, z, y, rot[c], need, live.of(c, x, z, rot[c])); continue; }
        if (need > B.need) B.need = need;
        const arr = B.attr.array, o = B.n++ * 4, yf = Math.fround(y);
        if (arr[o] !== x || arr[o + 1] !== z || arr[o + 2] !== yf || arr[o + 3] !== rot[c]) {
          arr[o] = x; arr[o + 1] = z; arr[o + 2] = yf; arr[o + 3] = rot[c]; if (B.n > B.dirty) B.dirty = B.n;
        }
      }
      for (const b of buckets) {
        if (b.batch) { b.batch.end(); continue; }
        b.geo.instanceCount = b.n; b.mesh.visible = b.n > 0;
        if (!b.n) continue;
        b.geo.setDrawRange(0, b.need * b.per);
        if (b.dirty) {
          // keep any range that has not reached the GPU yet
          const up = Math.max(b.dirty * 4, b.attr.updateRanges[0]?.count || 0);
          b.attr.clearUpdateRanges(); b.attr.addUpdateRange(0, up); b.attr.needsUpdate = true; b.dirty = 0;
        }
      }
    },
    dispose() { for (const b of buckets) b.batch?.dispose(); },
  };
}

export function buildGrass(F, opts) {
  opts = opts || {};
  const G = groundData(F), k = QUALITY.k, object = new THREE.Group();
  object.name = 'grass'; object.userData.noReflect = true;
  const shared = {
    uGCam: { value: new THREE.Vector3() },
    uGWave: { value: new THREE.Vector4() },
    uGWaveK: { value: new THREE.Vector2(0, opts.arena ? 1 : 0) },
  };
  const s = Math.sqrt(k), R = GRASS_RANGE;
  const layers = [
    makeLayer(F, G, shared, {
      id: opts.arena ? 'sa' : 's', T: 4, blades: cachedBlades(opts.arena ? 'sa' : 's', () => shortBlades(4, (opts.arena ? 95 : 80) * Math.min(1.2, 0.4 + 0.6 * k))), d0: (opts.arena ? 9 : 8) * s, power: 1.7, range: R, widen: 4.5,
      lods: [{ end: 9 * s, segs: 4, slots: 16 }, { end: 13 * s, segs: 2, slots: 12 }, { end: 18 * s, segs: 2, slots: 16 }, { end: 25 * s, segs: 2, slots: 20 }, { end: 38 * s, segs: 1 }, { end: 1e9, segs: 1 }],
    }),
    makeLayer(F, G, shared, {
      id: 't', tall: true, T: 4, blades: cachedBlades('t', () => tallBlades(4, 49, k < 0.6 ? 6 : 8)), d0: 14 * s, power: 1.3, range: R * 1.3, widen: 2.2,
      lods: [{ end: 12 * s, segs: 6, slots: 12 }, { end: 20 * s, segs: 3, slots: 16 }, { end: 32 * s, segs: 3, slots: 24 }, { end: 50 * s, segs: 3, slots: 32 }, { end: 1e9, segs: 3, slots: 32 }],
    }),
  ];
  for (const l of layers) { object.add(...l.meshes); if (G.clip) l.reclip(); }
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), cam = shared.uGCam.value;
  let waveK = 0, rev = -1;
  const seen = new THREE.Matrix4();
  track(F, 'grass', () => { for (const l of layers) l.reclip(); rev = -1; });
  return {
    object,
    update(dt, t, camera) {
      if (!camera) return;
      camera.updateMatrixWorld();
      cam.setFromMatrixPosition(camera.matrixWorld);
      m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const w = U.uWave.value;
      if (w.w > 0) { shared.uGWave.value.copy(w); waveK = 1; } else waveK = Math.max(0, waveK - Math.max(dt || 0, 0) * 1.8);
      shared.uGWaveK.value.x = waveK * waveK * (3 - 2 * waveK);
      if (rev === KNOBS.rev && seen.equals(m4)) return;
      rev = KNOBS.rev; seen.copy(m4);
      frustum.setFromProjectionMatrix(m4);
      for (const l of layers) l.update(cam, frustum);
    },
    dispose() {
      object.removeFromParent();
      for (const l of layers) l.dispose();
      for (const m of object.children) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
