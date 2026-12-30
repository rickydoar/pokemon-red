import * as THREE from 'three';
import { rng, fbm, noise, smooth, lerp } from '../../core.js';
import { QUALITY } from '../../hd/shared.js';
import { makeField } from '../../hd/field.js';
import { createSky, createHorizon } from '../../hd/sky.js';
import { createTerrain } from '../../hd/terrain.js';
import { createGrass } from '../../hd/grass.js';
import { createNature, createAmbient } from '../../hd/nature.js';
import { createWater } from '../../hd/water.js';
import { createSite } from '../../hd/town.js';
import { buildCivic } from '../../hd/world/civic.js';
import { createCulling } from '../../hd/world/cull/index.js';
import { bakeGrid } from '../geo.js';
import { gateway } from './props.js';
import { occupancy, seedOf } from './util.js';

// Outdoor campaign areas: terrain shaped around the walkable ground, dressed by a theme and the chapter's scene.

export const WATER_Y = -0.9;
export const THEMES = {
  meadow: { hills: 14, trees: ['tree', 'tree', 'tree', 'pine', 'birch'], woods: 1, bush: 'bush', biome: {} },
  forest: { hills: 12, trees: ['canopy', 'tree', 'pine', 'birch'], woods: 1.4, bush: 'fern', biome: { forest: 0.8 } },
  autumn: { hills: 16, trees: ['autumn', 'maple', 'ginkgo', 'pine'], woods: 1, bush: 'autumnbush', biome: { autumn: 0.9 } },
  rocky: { hills: 30, trees: ['pine', 'pine', 'tree'], woods: 0.5, bush: 'rock', rocks: 2.5, biome: { rocky: 0.7 } },
  dusk: { hills: 14, trees: ['willow', 'pine', 'tree'], woods: 0.9, bush: 'bush', biome: { forest: 0.4, rocky: 0.2 } },
  coast: { hills: 10, trees: ['tree', 'pine', 'tree'], woods: 0.7, bush: 'bush', biome: {} },
  savanna: { hills: 12, trees: ['tree', 'ginkgo'], woods: 0.35, bush: 'bush', biome: { autumn: 0.45 } },
  city: { hills: 8, trees: ['tree', 'blossom', 'birch'], woods: 0.6, bush: 'bush', biome: {} },
  island: { hills: 6, trees: ['tree', 'pine'], woods: 0.4, bush: 'rock', rocks: 1.5, biome: { rocky: 0.4 } },
};
const TREES = /tree|autumn|maple|ginkgo|great|ancient|canopy|willow|birch|pine|blossom/;

export function buildLand(A, D, scene) {
  const T = { ...THEMES[D.theme || 'meadow'], ...D.look }, L = D.terrain || {};
  const M = L.margin ?? 70, b = D.box;
  const x0 = Math.floor(b[0] - M), z0 = Math.floor(b[1] - M), w = Math.ceil(b[2] + M) - x0, d = Math.ceil(b[3] + M) - z0;
  const step = L.step || Math.max(1, Math.round(Math.sqrt((w * d) / 160000) * 4) / 4);
  const box = [x0, z0, x0 + w, z0 + d];
  const hasWater = !D.waterSet.empty || !D.surfSet.empty;
  const waterRaw = (x, z) => Math.min(D.waterSet.d(x, z, 40), D.surfSet.d(x, z, 40));
  const edge = bakeGrid(box, 2, (x, z) => D.walk.d(x, z, 80));
  const water = hasWater ? bakeGrid(box, 2, waterRaw) : () => 40;
  const seed = seedOf(D.id), ox = seed % 97;

  const flats = [...(L.flats || []), ...D.buildings.map((q) => [q.x, q.z, Math.hypot(q.w, q.d) / 2 + 2])];
  const base = L.base || (() => 0);
  const hills = L.hills ?? T.hills, roll = L.roll ?? 0.8;
  const height = (x, z) => {
    const e = edge(x, z);
    let h = base(x, z) + (fbm(x * 0.02 + ox, z * 0.02, 3) - 0.5) * 2 * roll;
    for (const [fx, fz, r, y] of flats) { const q = Math.hypot(x - fx, z - fz); if (q < r + 10) h = lerp(y ?? base(fx, fz), h, smooth(r, r + 10, q)); }
    if (e > 0) {
      const n = fbm(x * 0.018 + 31 + ox, z * 0.018, 4), ridge = 1 - Math.abs(noise(x * 0.03 + 7, z * 0.03) * 2 - 1);
      h += smooth(1, 14, e) * 1.6 + smooth(4, 60, e) * hills * (0.35 + n * 1.1 + ridge * 0.3);
    }
    if (hasWater) {
      const wd = water(x, z);
      if (wd < 16) { const shore = lerp(WATER_Y + 0.5, Math.max(h, WATER_Y + 0.6), smooth(0, 14, wd)); h = wd < 0 ? WATER_Y + 0.5 - Math.min(L.depth ?? 4, -wd * 0.35 + 0.6) : Math.min(h, shore); }
    }
    return L.shape ? L.shape(x, z, h, e) : h;
  };

  const paved = D.zoneList.filter((z) => z.pave && z.set);
  const F = makeField({ x0, z0, w, d, step, waterY: WATER_Y, biome: T.biome, sample: (x, z, o) => {
    const h = (o.h = height(x, z)), e = edge(x, z), wd = water(x, z), n = noise(x * 0.25, z * 0.25) - 0.5;
    const sl = Math.hypot(height(x + 1, z) - h, height(x, z + 1) - h);
    o.rock = Math.max(smooth(0.7, 1.2, sl), (T.biome.rocky || 0) * smooth(0.45, 0.7, fbm(x * 0.06, z * 0.06, 3)) * 0.8);
    o.sand = hasWater ? smooth(5, 1.5, wd + n * 2) : 0;
    o.path = smooth(0.6, -0.6, D.roadSet.d(x, z, 3) + n * 1.2);
    for (const q of paved) { const v = smooth(1, -1, q.set.d(x, z, 3) + (q.paveInset || 0)); if (v > o.pave) o.pave = v * q.pave; }
    o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (h > WATER_Y + 0.25 ? 1 : 0);
    for (const g of D.patches) { const q = Math.hypot(x - g.x, z - g.z) - g.r + n * 2.5; if (q < 1) o.tall = Math.max(o.tall, smooth(1, -1, q)); }
    if (o.tall > 0) o.path *= 1 - o.tall;
    o.ao = 1 - smooth(0, 10, e) * 0.25;
    L.paint?.(x, z, o, e, wd);
  } });

  A.ground = (x, z) => {
    const h = F.height(x, z);
    if (!D.deckSet.empty) { const s = D.deckSet.at(x, z); if (s && s.d(x, z) < 0.3) return Math.max(h, s.src.y ?? 0.2); }
    return hasWater ? Math.max(h, WATER_Y - 0.15) : h;
  };
  A.field = F;
  // buildings and other tall structures pull the camera in
  A.camBlock = (x, h, z) => { for (const c of A.near(x, z)) if (c.tall > 6.5 || (c.tall && !c.r)) { if (h < F.height(x, z) + c.tall + 1 && A.hitTest(c, x, z, 0.6)) return true; } return false; };

  const sky = (A.light = createSky(A.scene, { far: 120, env: D.env }));
  const cx = x0 + w / 2, cz = z0 + d / 2;
  if (D.horizon !== false) createHorizon(A.scene, { x: cx, z: cz, radius: Math.max(w, d) * 0.75 + 250, height: 200, autumn: T.biome.autumn || 0, ...D.horizon });

  const R = rng(seed), occ = occupancy(), items = [], parts = [];
  for (const [x, z, r] of D.spots) occ.add(x, z, r);
  const G2 = { zoneAt: (x, z) => ({ id: D.zoneAt(x, z).style || D.style || 'viridian' }), edgeDist: edge, pathDist: (x, z) => D.roadSet.d(x, z), waterDist: water };
  const civic = D.buildings.length ? buildCivic({ area: A, F, buildings: D.buildings.map((q) => ({ ...q, build: scene.buildings?.[q.style || q.id] || scene.buildings?.[q.kind] })), G: G2 }) : null;
  if (civic) { A.scene.add(civic.object); parts.push(civic); for (const q of civic.blocked) occ.add(q.x, q.z, q.r); }

  const site = createSite({ area: A, F, layout: G2, name: D.id, seed: seed % 1000 });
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
    scatter: (k = 1) => scatter(ctx, k),
  };

  for (const p of Object.values(D.portals)) {
    if (p.door || p.bare) continue;
    const x = p.x - Math.sin(p.yaw) * 1.5, z = p.z - Math.cos(p.yaw) * 1.5;
    ctx.put(x, z, p.yaw, (K, C) => (scene.gate ? scene.gate(K, C, p) : gateway(K, 3)), { y: A.ground(p.x, p.z), space: 5 });
  }
  for (const s of D.deckSet.shapes) if (!s.src.bare) deck(ctx, s.src);

  scene.reserve?.(ctx);
  scene.build?.(ctx);
  if (D.scatter !== false) scatter(ctx, D.scatter ?? 1);
  const built = site.finish(); A.scene.add(built.object); parts.push(built);

  const root = new THREE.Group(); A.scene.add(root);
  const terrain = createTerrain(F, { lod: true, far: true }); root.add(terrain);
  const always = [createGrass(F), createNature(items, { F, large: true, batch: true })];
  if (hasWater) { A.water = createWater(F, { extent: 1500, ...D.waterLook }); always.push(A.water); }
  if (D.ambient !== false) always.push(createAmbient(F, { shafts: 0.4, ...D.ambient }));
  for (const p of always) root.add(p.object);

  const cull = createCulling(A, { ground: [F] });
  if (civic) cull.add(civic.object, { lod: true, near: 50 });
  cull.add(built.object, { lod: true, far: 220 });
  if (terrain.userData.mirror) cull.onMirror(terrain.userData.mirror);
  A.world = { root, F, water: A.water, terrain, cull };
  A.updaters.push((dt, t, cam) => { sky.update(dt, t, cam); for (const p of always) p.update(dt, t, cam); for (const p of parts) p.update?.(dt, t, cam); });
  scene.after?.(ctx);
}

function deck(ctx, s) {
  const y = s.y ?? 0.2;
  ctx.site.chunk(0, 0, 0, 0, ({ K }) => {
    K.mat(s.col || 0xa87a50, 'planks');
    if (s.rect) { const [x, z, hw, hd, ry = 0] = s.rect; K.at(x, 0, z, ry, () => { K.box(0, y - 0.15, 0, hw * 2, 0.3, hd * 2); K.mat(0x6a4a30, 'wood'); for (const i of [-1, 1]) for (const j of [-1, 1]) K.cyl(i * (hw - 0.2), y - 4, j * (hd - 0.2), 0.2, 0.2, 4.6, 8); }); }
    else if (s.path) for (let i = 0; i < s.path.length - 1; i++) {
      const [ax, az, aw = s.w ?? 4] = s.path[i], [bx, bz] = s.path[i + 1], l = Math.hypot(bx - ax, bz - az);
      K.at((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(bx - ax, bz - az), () => { K.mat(s.col || 0xa87a50, 'planks'); K.box(0, y - 0.15, 0, aw * 2, 0.3, l + 0.4); K.mat(0x6a4a30, 'wood'); for (const k of [-1, 1]) { K.box(k * aw, y + 0.9, 0, 0.15, 0.15, l); for (let q = -l / 2; q <= l / 2; q += 3) K.cyl(k * aw, y - 3, q, 0.14, 0.14, 4, 6); } });
    }
  });
}

function scatter(ctx, k) {
  const { R, F, T, D, box, edge, water, free, add } = ctx, area = (box[2] - box[0]) * (box[3] - box[1]);
  const pickK = (l) => l[Math.floor(R() * l.length)];
  const q = Math.max(0.5, Math.min(1.2, QUALITY.k));
  ctx.each(Math.round((area / 16) * T.woods * k), (x, z) => {
    const e = edge(x, z); if (e < 2.5 || e > 75 || water(x, z) < 4) return;
    if (fbm(x * 0.04, z * 0.04, 3) < 0.34 && e > 8) return;
    if (F.mask('rock', x, z) > 0.5 || !free(x, z, 2.4)) return;
    add(pickK(T.trees), x, z, 0.9 + R() * 0.6, { space: 2.3 });
  });
  ctx.each(Math.round((area / 22) * k * q), (x, z) => {
    const e = edge(x, z), wd = water(x, z);
    if (wd > -1.5 && wd < 2) { if (R() < 0.5 && free(x, z, 0.8)) add(R() < 0.7 ? 'reeds' : 'rock', x, z, 0.7 + R() * 0.6, { space: 0.7 }); return; }
    if (wd < 2) return;
    if (e > 0.3 && e < 7 && free(x, z, 1)) { const r = R(); add(r < 0.65 ? T.bush : r < 0.85 ? 'rock' : 'fern', x, z, 0.8 + R() * 0.7, { space: 1 }); return; }
    if (e < -1.5 && F.mask('grass', x, z) > 0.8 && F.mask('tall', x, z) < 0.05 && fbm(x * 0.12 + 40, z * 0.12, 3) > 0.56 && free(x, z, 0.6)) add('flowers', x, z, 0.8 + R() * 0.6, { tint: Math.floor(fbm(x * 0.05, z * 0.05 + 9, 2) * 10) });
  });
  ctx.each(Math.round((area / 900) * (T.rocks || 0.5) * k), (x, z) => { const e = edge(x, z); if (e > 4 && e < 40 && free(x, z, 3)) add('boulder', x, z, 0.8 + R() * 1.2, { space: 3 }); });
}
