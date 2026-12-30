import * as THREE from 'three';
import { rng } from '../../core.js';
import { createSky } from '../../hd/sky.js';
import { createTerrain } from '../../hd/terrain.js';
import { groundData } from '../../hd/terrain/ground.js';
import { createGrass } from '../../hd/grass.js';
import { createNature, createAmbient } from '../../hd/nature.js';
import { createWater } from '../../hd/water.js';
import { createSite } from '../../hd/town.js';
import { buildCivic } from '../../hd/world/civic.js';
import { createCulling } from '../../hd/world/cull/index.js';
import { waterSight } from '../../hd/world/cull/water.js';
import { occupancy, seedOf } from './util.js';
import './land/flora.js';
import { THEMES, themeOf } from './land/themes.js';
import { buildGround, WATER_Y } from './land/terrain.js';
import { groundOf, paletteUniforms, paintTerrain, paintGrass, GROUNDS } from './land/palette.js';
import { planBackdrop, buildBackdrop, outerWater, backdropTrees, buildHorizon } from './land/backdrop.js';
import { scatter as dress } from './land/scatter.js';
import { roadside } from './land/roadside.js';
import { buildGate } from './land/gates.js';
import { buildDecks } from './land/decks.js';
import { createMotes, createPlume } from './land/motes.js';
import { own, touch, release } from './land/memory.js';

// Outdoor campaign areas: terrain shaped around the walkable ground, dressed by a theme and the chapter's scene.
// The parts live in ./land/; see ./land/README.md for the optional fields.

export { WATER_Y, THEMES, GROUNDS };
const TREES = /tree|autumn|maple|ginkgo|great|ancient|canopy|willow|birch|pine|blossom|palm$|acacia|baobab|gnarled|cypress/;

export function buildLand(A, D, scene) {
  const T = themeOf(D), seed = seedOf(D.id), stages = {};
  let t0 = performance.now();
  const stage = (n) => { const t = performance.now(); stages[n] = Math.round(t - t0); t0 = t; };

  const S = buildGround(D, T, seed, scene), { F, box, x0, z0, w, d, edge, water, hasWater } = S;
  S.seed = seed;
  stage('ground');

  A.ground = (x, z) => {
    const h = F.height(x, z);
    if (!D.deckSet.empty) { const s = D.deckSet.at(x, z); if (s && s.d(x, z) < 0.3) return Math.max(h, s.src.y ?? 0.2); }
    return hasWater ? Math.max(h, WATER_Y - 0.15) : h;
  };
  A.field = F;
  // buildings and other tall structures pull the camera in
  A.camBlock = (x, h, z) => { for (const c of A.near(x, z)) if (c.tall > 6.5 || (c.tall && !c.r)) { if (h < F.height(x, z) + c.tall + 1 && A.hitTest(c, x, z, 0.6)) return true; } return false; };

  // An area that sets its own lighting keeps exactly that.
  const sky = (A.light = createSky(A.scene, { far: 120, env: D.env ?? T.env }));

  const R = rng(seed), occ = occupancy(), items = (S.items = []), parts = [];
  for (const [x, z, r] of D.spots) occ.add(x, z, r);
  const G2 = { zoneAt: (x, z) => ({ id: D.zoneAt(x, z).style || D.style || 'viridian' }), edgeDist: edge, pathDist: (x, z) => D.roadSet.d(x, z), waterDist: water };
  const civic = D.buildings.length ? buildCivic({ area: A, F, buildings: D.buildings.map((q) => ({ ...q, build: scene.buildings?.[q.style || q.id] || scene.buildings?.[q.kind] })), G: G2 }) : null;
  if (civic) { A.scene.add(civic.object); parts.push(civic); for (const q of civic.blocked) occ.add(q.x, q.z, q.r); }

  const site = createSite({ area: A, F, layout: G2, name: D.id, seed: seed % 1000 });
  const scatter = (k = 1) => { if (!S.passes) roadside(ctx, S, T); dress(ctx, S, k); };
  const ctx = {
    A, D, F, R, site, T, box, WATER_Y, edge, water, height: F.height, road: (x, z) => D.roadSet.d(x, z),
    free: occ.free, take: occ.add,
    add(kind, x, z, s = 1, o = {}) {
      const { solid, space, ...rest } = o;
      items.push({ kind, x, y: F.height(x, z), z, s, r: R() * 6.283, ...rest });
      if (space) occ.add(x, z, space);
      if (solid) A.circ(x, z, solid, solid > 0.4 && TREES.test(kind) ? 6 : 0);
    },
    /** Builds a prop on the ground at (x, z). */
    put(x, z, ry, fn, o = {}) { site.chunk(x, o.y ?? F.height(x, z), z, ry, (C) => { fn(C.K, C); if (o.r) { C.circ(0, 0, o.r, o.tall || 0); C.mow(0, 0, o.r, o.r); } }, o.far || 220); occ.add(x, z, o.space ?? (o.r || 1) + 0.5); },
    part(p) { A.scene.add(p.object); parts.push(p); },
    each(n, fn) { for (let i = 0; i < n; i++) fn(x0 + R() * w, z0 + R() * d); },
    scatter: (k = 1) => scatter(k),
    /** Steepness of the ground (rise over run) and how much the water here is open sea (0..1). */
    slope: S.slope, sea: (x, z) => S.sea(x, z),
  };

  for (const g of S.gates) {
    const p = g.p;
    if (scene.gate) ctx.put(g.x, g.z, p.yaw, (K, C) => scene.gate(K, C, p), { y: A.ground(p.x, p.z), space: 5 });
    else buildGate(ctx, g, T, items);
  }
  buildDecks(ctx, T);
  const mine = site.object.children.slice();
  stage('works');

  scene.reserve?.(ctx);
  scene.build?.(ctx);
  for (const b of site.blocked) occ.add(b.x, b.z, b.r);
  if (D.scatter !== false) scatter(D.scatter ?? 1);
  const built = site.finish(); A.scene.add(built.object); parts.push(built);
  stage('dress');

  const root = new THREE.Group(); root.name = 'land'; A.scene.add(root);
  shadeUnder(F, items);
  const pal = groundOf(T.ground), U = pal && paletteUniforms(pal, T.biome);
  if (U && S.BARE) { const C = groundData(F).C; for (let k = 0; k < S.BARE.length; k++) C[k * 4 + 1] = Math.round(S.BARE[k] * 255); }

  const V = planBackdrop(S, T, D, seed);
  if (D.horizon !== false) buildHorizon(A.scene, S, T, V, D, seed);
  // Without a horizon only land that meets the sea is carried outward.
  const outer = D.terrain?.backdrop ?? (D.horizon !== false || (V.share > 0 && V.share < 1));
  if (outer) {
    root.add(buildBackdrop(S, T, V, pal, U));
    if (V.cone) root.add(createPlume(V.cone, V.height(V.cone.x, V.cone.z) + 10));
    if (D.scatter !== false) items.push(...backdropTrees(S, T, V, seed, D.scatter ?? 1));
  }
  stage('backdrop');

  const terrain = createTerrain(F, { lod: true, far: true }); root.add(terrain);
  if (U) paintTerrain(terrain, U);
  stage('terrain');
  const grass = createGrass(F); if (U) paintGrass(grass.object, U);
  const nature = createNature(items, { F, large: true, batch: true });
  const always = [grass, nature];
  stage('nature');
  if (hasWater) { A.water = createWater(F, waterOpts(D, T, S, V, outer)); always.push(A.water); if (!V.share) A.water.object.userData.sees = waterSight([F], WATER_Y); }
  stage('water');
  if (D.ambient !== false) {
    const amb = { shafts: 0.4, ...(D.ambient || T.ambient) };
    if (amb.mood && amb.arena === undefined) amb.arena = false;
    always.push(createAmbient(F, amb));
    const kind = D.ambient?.motes ?? (D.ambient ? null : T.motes), motes = kind && createMotes(F, kind, amb.density ?? 1);
    if (motes) always.push(motes);
  }
  for (const p of always) root.add(p.object);

  const cull = createCulling(A, { ground: [F] });
  if (civic) cull.add(civic.object, { lod: true, near: 50 });
  cull.add(built.object, { lod: true, far: 220 });
  if (terrain.userData.mirror) cull.onMirror(terrain.userData.mirror);
  A.world = { root, F, water: A.water, terrain, cull, nature, stages, release: () => release(A) };
  own(A, [root, ...mine]);
  stage('rest');
  A.updaters.push((dt, t, cam) => {
    touch(A);
    sky.update(dt, t, cam); for (const p of always) p.update(dt, t, cam); for (const p of parts) p.update?.(dt, t, cam);
  });
  scene.after?.(ctx);
}

// Soft contact shade on the ground under trees and boulders.
function shadeUnder(F, items) {
  const { A, nx, nz, x0, z0, step } = F;
  for (const it of items) {
    const big = TREES.test(it.kind), r = (big ? 3.2 : /boulder|cliff|kopje|basalt/.test(it.kind) ? 2.4 : 0) * (it.s || 1);
    if (!r) continue;
    const i0 = Math.max(0, Math.floor((it.x - r - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((it.x + r - x0) / step));
    const j0 = Math.max(0, Math.floor((it.z - r - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((it.z + r - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = Math.hypot(x0 + i * step - it.x, z0 + j * step - it.z) / r; if (q >= 1) continue;
      const k = (j * nx + i) * 4 + 3; if (A[k] > 130) A[k] = Math.max(130, A[k] - 45 * (1 - q * q));
    }
  }
}

function waterOpts(D, T, S, V, outer) {
  const look = D.waterLook || {}, o = { ...T.water };
  if (look.palette !== undefined) delete o.palette;
  if (S.flows.length && look.flow === undefined && look.flows === undefined) o.flows = S.flows;
  if (look.sea === undefined && !look.fresh) o.sea = S.anySea ? (x, z) => S.sea(x, z) : false;
  if (V.share > 0 || V.wet.some(Boolean)) {
    o.extent = 4000;
    if (outer && !(V.share >= 1 && !V.cone)) { o.outer = outerWater(S, V); o.bounds = [V.cx - 2400, V.cz - 2400, V.cx + 2400, V.cz + 2400]; }
  } else o.extent = Math.max(S.w, S.d); // enclosed water stays inside the field
  return { ...o, ...look };
}
