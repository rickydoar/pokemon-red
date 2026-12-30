import * as THREE from 'three';
import { rng, fbm } from '../core.js';
import * as L from './layout.js';
import { createTerrain } from './terrain.js';
import { createGrass } from './grass.js';
import { createNature, createAmbient } from './nature.js';
import { createWater, createWaterfall } from './water.js';
import { buildTown, createSite } from './town.js';
import { trailScenery, blocksTrail } from './world/trails/index.js';
import { keepScatter } from './world/trails/pallet/scatter.js';

export function scatter(seed, fn) {
  const R = rng(seed), items = [];
  const add = (kind, x, y, z, s = 1, o = {}) => items.push({ kind, x, y, z, s, r: R() * 6.283, ...o });
  fn(add, R);
  return items;
}

function placeNature(F, blocked) {
  return scatter(21, (add, R) => {
    const taken = [];
    const free = (x, z, d) => !taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < d + r) && !blocked.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + d) && !L.KEEP_CLEAR.some(([a, b]) => Math.hypot(a - x, b - z) < 4 + d);
    const put = (kind, x, z, s, d, o) => { taken.push([x, z, d]); add(kind, x, F.height(x, z), z, s, o); };
    put('great', L.GREAT_TREE.x, L.GREAT_TREE.z, 1, 8);
    taken.push([L.WINDMILL.x, L.WINDMILL.z, 9], [L.FALLS.x, L.FALLS.z, 9]);
    // hand-placed framing trees in town
    for (const [k, x, z, s] of [['blossom', -23, 158, 1.1], ['tree', 24, 152, 1.1], ['blossom', 22, 136, 1], ['tree', -22, 136, 1.2], ['tree', -10, 134, 0.9], ['blossom', 20, 174, 0.9], ['tree', -12, 116, 1]]) put(k, x, z, s, 3, { solid: 0.6 });
    for (let i = 0; i < 2600; i++) {
      const x = -100 + R() * 200, z = 52 + R() * 170, e = L.edgeDist(x, z), fd = L.freshDist(x, z), h = F.height(x, z);
      if (e < 3 || fd < 4 || L.inFeeder(L.FALLS, x, z) || h < 0 || F.mask('rock', x, z) > 0.2 || z > L.shoreZ(x) - 6) continue;
      if (fbm(x * 0.05, z * 0.05) < 0.36) continue;
      if (x > 20 && x < 60 && z > 75 && z < 122 && R() < 0.8) continue; // keep the lake view open
      if (!free(x, z, 2.6)) continue;
      const r = R(); put(h > 12 ? (r < 0.45 ? 'pine' : 'tree') : r < 0.12 ? 'blossom' : r < 0.22 ? 'pine' : 'tree', x, z, 0.85 + R() * 0.6, 2.4);
    }
    for (let i = 0; i < 2500; i++) {
      const x = -60 + R() * 130, z = 54 + R() * 130, e = L.edgeDist(x, z), fd = L.freshDist(x, z), h = F.height(x, z), pd = L.pathDist(x, z);
      if (L.onBridge(x, z, 3) || L.onDock(x, z, 3) || pd < 1.5) continue;
      if (fd > -1 && fd < 2.5 && h < 1) {
        if (R() < 0.35 && free(x, z, 0.8)) put(R() < 0.5 ? 'reeds' : 'rock', x, z, 0.5 + R() * 0.7, 0.6);
        continue;
      }
      if (fd < -1.5 && fd > -4 && Math.hypot(x - L.POND.x, z - L.POND.z) < 8 && R() < 0.5) { add('lily', x, L.WATER_Y, z, 0.8 + R() * 0.6); continue; }
      if (e > -1 && e < 6 && h > 0 && F.mask('rock', x, z) < 0.3 && free(x, z, 1.2)) { const r = R(); put(r < 0.6 ? 'bush' : r < 0.8 ? 'rock' : 'fern', x, z, 0.8 + R() * 0.7, 1); continue; }
      if (e < -2 && F.mask('grass', x, z) > 0.8 && F.mask('tall', x, z) < 0.05 && fbm(x * 0.12 + 40, z * 0.12) > 0.56 && free(x, z, 0.5)) add('flowers', x, h, z, 0.8 + R() * 0.6, { tint: Math.floor(fbm(x * 0.05, z * 0.05 + 9) * 10) });
    }
    // boulders around the falls and along the headlands
    for (let i = 0; i < 26; i++) { const a = 1.6 + R() * 3.1, d = L.POOL.r + R() * 3, x = L.POOL.x + Math.cos(a) * d, z = L.POOL.z + Math.sin(a) * d; if (Math.abs(z - L.FALLS.z) < 5 && x < -36) continue; add('boulder', x, Math.min(F.height(x, z), 2) - 0.5, z, 1 + R() * 1.5); }
    for (let i = 0; i < 40; i++) { const x = (R() < 0.5 ? -1 : 1) * (30 + R() * 50), z = L.shoreZ(x) + R() * 6 - 2; if (F.contains(x, z)) add('boulder', x, Math.max(F.height(x, z), -3), z, 1.5 + R() * 2.5); }
  });
}

export function buildSlice(area, { legacy, buildings }) {
  const F = L.getSliceField(legacy), root = new THREE.Group(); root.name = 'slice'; area.scene.add(root);
  const town = buildTown({ area, F, buildings, layout: L });
  const site = createSite({ area, F, layout: L, name: 'trails', seed: 900 }), extra = [], tparts = [], taken = L.KEEP_SPOTS.map((s) => [...s]);
  const trails = trailScenery('pallet', {
    id: 'pallet', area, F, R: rng(77), box: [-100, 60, 100, 230], site,
    G: { ...L, waterDist: (x, z) => Math.min(L.freshDist(x, z), L.shoreZ(x) - z) },
    owns: (x, z) => z > 60 && Math.abs(x) < 100,
    free: (x, z, r) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r) && !(town.blocked || []).some((b) => Math.hypot(b.x - x, b.z - z) < b.r + r),
    take: (x, z, r) => taken.push([x, z, r]),
    add(kind, x, z, s = 1, o = {}) { const { space, ...rest } = o; extra.push({ kind, x, y: F.height(x, z), z, s, r: (x * 7.1 + z * 3.3) % 6.283, ...rest }); if (space) taken.push([x, z, space]); },
    part: (p) => tparts.push(p),
  });
  trails.reserve();
  const items = keepScatter(F, legacy, (F0) => placeNature(F0, town.blocked || [])).filter((it) => it.kind === 'great' || !blocksTrail(it, L.roadDist));
  for (const it of items) if (it.s > 0 && !/flowers|fern|lily/.test(it.kind)) taken.push([it.x, it.z, /tree|pine|blossom|great/.test(it.kind) ? 2 : 0.8]);
  trails.dress(); items.push(...extra);
  for (const it of items) if (it.solid) area.circ(it.x, it.z, it.solid, 6);
  const parts = [createGrass(F), createNature(items, { F }), createWater(F, { flow: L.RIVER, extent: 3000, falls: L.FALLS }), createWaterfall(L.FALLS), createAmbient(F), town, site.finish(), ...tparts];
  root.add(createTerrain(F));
  for (const p of parts) root.add(p.object);
  area.slice = { root, F, water: parts[2] };
  area.updaters.push((dt, t, cam) => {
    const near = cam.position.z > -60 && cam.position.x < 200;
    for (const p of parts) if (near || p === parts[2]) p.update?.(dt, t, cam);
    parts[0].object.visible = near; parts[4].object.visible = near;
  });
  return area.slice;
}
