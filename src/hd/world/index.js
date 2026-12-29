import * as THREE from 'three';
import { rng, fbm } from '../../core.js';
import * as G from './geo.js';
import { createTerrain } from '../terrain.js';
import { createGrass } from '../grass.js';
import { createNature, createAmbient } from '../nature.js';
import { createWater, createWaterfall } from '../water.js';
import { createSite } from '../town.js';
import { buildCivic } from './civic.js';
import { createMood } from './mood.js';
import { buildBackdrop } from './backdrop.js';
import * as viridian from './regions/viridian.js';
import * as forest from './regions/forest.js';
import * as pewter from './regions/pewter.js';
import * as cerulean from './regions/cerulean.js';
import * as cape from './regions/cape.js';

const MODS = { viridian, forest, pewter, cerulean, cape };

// Spatial hash of occupied discs.
function occupancy() {
  const cells = new Map(), S = 8, key = (i, j) => i * 4096 + j;
  return {
    add(x, z, r) { for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) { const k = key(i, j); (cells.get(k) || cells.set(k, []).get(k)).push([x, z, r]); } },
    free(x, z, r) { for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) for (const [a, b, q] of cells.get(key(i, j)) || []) if (Math.hypot(a - x, b - z) < q + r) return false; return true; },
  };
}

/**
 * Each region module exports build(ctx). ctx:
 *   id, area, F, G (./geo.js), R (seeded rng), box [x0,z0,x1,z1]
 *   owns(x, z): whether the point belongs to this region
 *   site: createSite() for architecture and props (see ../town/main.js); finished automatically
 *   add(kind, x, z, s, opts): place a nature item on the ground. opts.solid = collider radius, opts.space = spacing radius, opts.y overrides height
 *   free(x, z, r): spacing test; take(x, z, r): reserve space
 *   part({ object, update(dt,t,cam) }): add a custom animated object
 *   each(n, fn(x, z)): n random points owned by this region
 *   defaultScatter(): placeholder vegetation
 * Colliders registered here must be deterministic and are created up front.
 */
export function buildWorld(area) {
  const F = G.getWorldField(), root = new THREE.Group(); root.name = 'world'; area.scene.add(root);
  const occ = occupancy(), items = [], groups = [];
  buildBackdrop(area, F);
  for (const f of Object.values(G.FALLS)) occ.add(f.x + f.dx * 4, f.z + f.dz * 4, f.width + 3);

  const civic = buildCivic({ area, F, buildings: G.BUILDINGS.filter((b) => b.z < 60), G });
  root.add(civic.object); groups.push({ parts: [civic], box: null });
  for (const b of civic.blocked || []) occ.add(b.x, b.z, b.r);

  let seed = 40;
  for (const [id, mod] of Object.entries(MODS)) {
    const R = rng(seed += 17), box = G.REGIONS[id].box, parts = [];
    const site = createSite({ area, F, layout: G, name: id, seed: seed * 10 });
    const owns = (x, z) => F.contains(x, z) && !(z > 52 && Math.abs(x) < 100) && G.regionAt(x, z) === id;
    const ctx = {
      id, area, F, G, R, box, site, owns,
      free: (x, z, r) => occ.free(x, z, r), take: (x, z, r) => occ.add(x, z, r),
      add(kind, x, z, s = 1, o = {}) {
        const { solid, space, ...rest } = o;
        items.push({ kind, x, y: F.height(x, z), z, s, r: R() * 6.283, ...rest });
        if (space) occ.add(x, z, space);
        if (solid) area.circ(x, z, solid, solid > 0.4 && /tree|autumn|maple|ginkgo|great|ancient|canopy|willow|birch|pine|blossom/.test(kind) ? 6 : 0);
      },
      part(p) { parts.push(p); },
      each(n, fn) { for (let i = 0; i < n; i++) { const x = box[0] + R() * (box[2] - box[0]), z = box[1] + R() * (box[3] - box[1]); if (owns(x, z)) fn(x, z); } },
      defaultScatter() {
        const area2 = (box[2] - box[0]) * (box[3] - box[1]);
        ctx.each(Math.round(area2 / 14), (x, z) => {
          const e = G.edgeDist(x, z); if (e < 3 || e > 70) return;
          const h = F.height(x, z); if (h < 0 || F.mask('rock', x, z) > 0.3 || G.waterDist(x, z) < 4 || fbm(x * 0.05, z * 0.05) < 0.36 || !occ.free(x, z, 2.6)) return;
          const r = R(), aut = F.mask('autumn', x, z) > 0.5;
          ctx.add(r < 0.2 ? 'pine' : aut ? 'autumn' : id === 'cerulean' && r < 0.6 ? 'blossom' : 'tree', x, z, 0.9 + R() * 0.6, { space: 2.4 });
        });
      },
    };
    mod.build(ctx);
    const built = site.finish(); for (const b of built.blocked) occ.add(b.x, b.z, b.r);
    parts.push(built);
    for (const p of parts) root.add(p.object);
    groups.push({ parts, box });
  }

  // tuck this mesh under the finer Pallet terrain
  const keep = F.H.slice();
  for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) { const x = F.x0 + i * F.step, z = F.z0 + j * F.step; if (z > 45 && Math.abs(x) < 109) { F.H[j * F.nx + i] -= 2; F.B[(j * F.nx + i) * 4] = 0; } }
  const terrain = createTerrain(F); root.add(terrain); F.H.set(keep);
  const grass = createGrass(F), nature = createNature(items, { F });
  const falls = Object.values(G.FALLS);
  const water = createWater(F, { extent: F.w, falls, fresh: true });
  const amb = createAmbient(F);
  const always = [grass, nature, water, amb, ...falls.map((f) => createWaterfall(f))];
  for (const p of always) root.add(p.object);
  const mood = createMood(area, F);
  area.world = { root, F, water, terrain };
  area.updaters.push((dt, t, cam) => {
    mood(dt, t, cam);
    for (const p of always) p.update(dt, t, cam);
    for (const g of groups) {
      if (g.box) { const [x0, z0, x1, z1] = g.box, d = Math.hypot(Math.max(x0 - cam.position.x, 0, cam.position.x - x1), Math.max(z0 - cam.position.z, 0, cam.position.z - z1)); if (d > 250) continue; }
      for (const p of g.parts) p.update?.(dt, t, cam);
    }
  });
  return area.world;
}
