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
import { worldWaterOpts, splitWater, shareMirror } from './env/water.js';
import { createCulling } from './cull/index.js';
import { waterSight } from './cull/water.js';
import { MOON_MASSIF } from './env/moon.js';
import { trailScenery, reserveSpots, blocksTrail } from './trails/index.js';
import * as viridian from './regions/viridian.js';
import * as forest from './regions/forest.js';
import * as pewter from './regions/pewter.js';
import * as cerulean from './regions/cerulean.js';
import * as cape from './regions/cape.js';
import { reserveAnchors, clearAnchors } from '../../campaign/build/traversal/ground.js';

const MODS = { viridian, forest, pewter, cerulean, cape };
// How far each region's low scenery is drawn. Taller landmarks carry further.
const REACH = { viridian: 200, forest: 180, pewter: 220, cerulean: 220, cape: 240 };

let probe = null;
/** Lets tools observe construction: { stage(name), dressed(F, items, area) }. */
export function probeWorld(p) { probe = p; }
const stage = (name) => probe?.stage?.(name);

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
 *   decorate(): later reservations vary with quality and stay private to this region
 *   part({ object, update(dt,t,cam) }): add a custom animated object
 *   each(n, fn(x, z)): n random points owned by this region
 *   defaultScatter(): placeholder vegetation
 * Colliders registered here must be deterministic and are created up front.
 */
export function buildWorld(area) {
  const F = G.getWorldField(), root = new THREE.Group(); root.name = 'world'; area.scene.add(root);
  const occ = occupancy(), items = [], groups = [], owner = [], spans = [];
  stage('start');
  buildBackdrop(area, F);
  stage('backdrop');
  for (const f of Object.values(G.FALLS)) occ.add(f.x + f.dx * 4, f.z + f.dz * 4, f.width + 3);

  const c0 = area.cols.length;
  const civic = buildCivic({ area, F, buildings: G.BUILDINGS.filter((b) => b.z < 60), G });
  spans.push(['civic', c0, area.cols.length]);
  root.add(civic.object); groups.push({ id: 'civic', parts: [civic], box: null });
  for (const b of civic.blocked || []) occ.add(b.x, b.z, b.r);
  stage('civic');
  reserveSpots(occ.add);
  reserveAnchors(occ.add);

  let seed = 40;
  for (const [id, mod] of Object.entries(MODS)) {
    const R = rng(seed += 17), box = G.REGIONS[id].box, parts = [], first = area.cols.length;
    const site = createSite({ area, F, layout: G, name: id, seed: seed * 10 });
    const owns = (x, z) => F.contains(x, z) && !(z > 52 && Math.abs(x) < 100) && G.regionAt(x, z) === id;
    let mine = null;
    const take = (x, z, r) => (mine || occ).add(x, z, r);
    const ctx = {
      id, area, F, G, R, box, site, owns,
      free: (x, z, r) => occ.free(x, z, r) && (!mine || mine.free(x, z, r)), take,
      decorate() { mine ||= occupancy(); },
      add(kind, x, z, s = 1, o = {}) {
        const { solid, space, ...rest } = o;
        items.push({ kind, x, y: F.height(x, z), z, s, r: R() * 6.283, ...rest }); owner.push(id);
        if (space) take(x, z, space);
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
    const trails = trailScenery(id, ctx);
    trails.reserve();
    mod.build(ctx);
    trails.dress();
    const built = site.finish(); for (const b of built.blocked) occ.add(b.x, b.z, b.r);
    parts.push(built);
    for (const p of parts) { p.object.userData.region = id; root.add(p.object); }
    groups.push({ id, parts, box, away: false });
    spans.push([id, first, area.cols.length]);
    stage(id);
  }
  dropIntruders(area, items, owner, spans);
  clearAnchors(area, F, items);
  probe?.dressed?.(F, items, area, owner, spans);

  // join the finer Pallet terrain where both heights agree
  const terrain = createTerrain(F, { lod: true, far: true, join: area.slice && { field: area.slice.F, rect: [-110, 46, 110] }, massif: MOON_MASSIF, pins: items }); root.add(terrain);
  stage('terrain');
  const grass = createGrass(F); stage('grass');
  const nature = createNature(items, { F, batch: true }); stage('nature');
  const falls = Object.values(G.FALLS);
  const water = createWater(F, worldWaterOpts(area, F, G)); splitWater(area); shareMirror(area, F, water, waterSight);
  stage('water');
  // the forest region authors its own beams, motes and fireflies
  const amb = createAmbient(F, { shafts: 0, fireflies: 0, spores: 0.35 });
  const cascades = falls.map((f) => ({ ...createWaterfall(f), f }));
  const always = [grass, nature, water, amb];
  for (const p of [...always, ...cascades]) root.add(p.object);
  const mood = createMood(area, F);

  const cull = createCulling(area, { ground: [F, area.slice?.F] });
  for (const g of groups) for (const p of g.parts) cull.add(p.object, g.id === 'civic' ? { lod: true, near: 50 } : { lod: true, far: REACH[g.id] });
  cull.onMirror(terrain.userData.mirror);
  if (area.slice) {
    const town = area.slice.root.getObjectByName('town'); if (town) cull.add(town, { lod: true, near: 60 });
    const ground = area.slice.root.getObjectByName('terrain');
    if (ground) cull.onMirror((on, p) => { for (const m of ground.children) m.visible = !on || m.geometry.boundingBox.distanceToPoint(p) < 140; });
  }
  stage('rest');
  area.world = { root, F, water, terrain, cull };
  area.updaters.push((dt, t, cam) => {
    mood(dt, t, cam);
    for (const p of always) p.update(dt, t, cam);
    for (const c of cascades) {
      const d = Math.hypot(c.f.x - cam.position.x, c.f.z - cam.position.z);
      c.object.visible = d < 320;
      if (c.object.visible) c.update(dt, t, cam);
    }
    for (const g of groups) {
      if (g.box) {
        const [x0, z0, x1, z1] = g.box, d = Math.hypot(Math.max(x0 - cam.position.x, 0, cam.position.x - x1), Math.max(z0 - cam.position.z, 0, cam.position.z - z1));
        // one last update lets a distant region hide what it culls itself
        if (d > 250) { if (g.away) continue; g.away = true; } else g.away = false;
      }
      for (const p of g.parts) p.update?.(dt, t, cam);
    }
  });
  return area.world;
}

// Plants scattered by one region must not stand inside a structure that a later one built.
function dropIntruders(area, items, owner, spans) {
  const of = new Array(area.cols.length);
  for (const [id, a, b] of spans) for (let i = a; i < b; i++) of[i] = id;
  const who = new Map(); for (let i = 0; i < of.length; i++) if (of[i]) who.set(area.cols[i], of[i]);
  let n = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]; let hit = blocksTrail(it, G.roadDist);
    if (!hit) for (const c of area.near(it.x, it.z)) { const w = who.get(c); if (w && w !== owner[i] && area.hitTest(c, it.x, it.z, 0.3)) { hit = true; break; } }
    if (!hit) { items[n] = it; owner[n++] = owner[i]; }
  }
  items.length = owner.length = n;
}
