import * as THREE from 'three';
import { fbm } from '../core.js';
import { ARENA, WATER_Y, getArenaField, arenaWaterDist, arenaHeight, inFeeder } from './layout.js';
import { scatter } from './overworld.js';
import { createSky, createHorizon } from './sky.js';
import { createTerrain } from './terrain.js';
import { createGrass } from './grass.js';
import { createNature, createAmbient } from './nature.js';
import { createWater, createWaterfall } from './water.js';

export function buildHDArena(A) {
  const S = A.scene, F = getArenaField();
  A.hd = true;
  const sky = (A.light = createSky(S, { far: 90 }));
  createHorizon(S, { x: 0, z: 0, radius: 420, height: 200 });
  const items = scatter(8, (add, R) => {
    add('great', ARENA.tree.x, F.height(ARENA.tree.x, ARENA.tree.z), ARENA.tree.z, 1.1);
    const taken = [[ARENA.tree.x, ARENA.tree.z, 12]];
    const free = (x, z, d) => !taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < d + r);
    for (const [k, x, z, s] of [['blossom', -30, 2, 1.2], ['tree', 26, 4, 1.1], ['tree', -24, 18, 1.2], ['blossom', 14, 28, 1], ['tree', 34, -12, 1.1]]) { taken.push([x, z, 4]); add(k, x, F.height(x, z), z, s); }
    for (let i = 0; i < 1800; i++) {
      const a = R() * 6.283, d = 24 + R() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (z < -15 && x < 25 && x > -60 && d < 50) continue;
      if (!F.contains(x, z) || arenaWaterDist(x, z) < 5 || F.mask('rock', x, z) > 0.2 || Math.hypot(x - ARENA.falls.x, z - ARENA.falls.z) < 12 || inFeeder(ARENA.falls, x, z) || !free(x, z, 2.8)) continue;
      if (fbm(x * 0.05, z * 0.05) < 0.38) continue;
      taken.push([x, z, 2.5]); const r = R(), h = F.height(x, z);
      add((h > 15 && r < 0.6) || r < 0.15 ? 'pine' : r < 0.37 ? 'blossom' : 'tree', x, h, z, 0.9 + R() * 0.7);
    }
    for (let i = 0; i < 900; i++) {
      const a = R() * 6.283, d = 12 + R() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d, wd = arenaWaterDist(x, z), h = F.height(x, z);
      if (h > 8) continue;
      if (wd > -1 && wd < 2) { if (R() < 0.4 && free(x, z, 1)) { taken.push([x, z, 1]); add(R() < 0.5 ? 'reeds' : 'rock', x, h, z, 0.6 + R() * 0.8); } continue; }
      if (wd < 2) continue;
      if (d > 21 && R() < 0.12 && free(x, z, 1.5)) { taken.push([x, z, 1.5]); add(R() < 0.7 ? 'bush' : 'rock', x, h, z, 0.9 + R() * 0.8); }
      else if (d < 24 && fbm(x * 0.15 + 5, z * 0.15) > 0.55) add('flowers', x, h, z, 0.9 + R() * 0.5, { tint: Math.floor(a * 2) });
    }
    const f = ARENA.falls;
    // wooded shoulders soften the cliff on both sides of the falls
    for (let i = 0; i < 16; i++) { const s = (i % 2 ? 1 : -1) * (13 + (i >> 1) * 4.5 + R() * 2), o = -Math.max(0, Math.abs(s) - 12) * 0.45 + 3 + R() * 5, x = f.x - f.dz * s + f.dx * o, z = f.z + f.dx * s + f.dz * o; add(i % 5 === 2 ? 'blossom' : 'tree', x, Math.max(F.height(x, z), WATER_Y + 0.3), z, 1.1 + R() * 0.6); }
    for (let i = 0; i < 22; i++) { const s = (i % 2 ? 1 : -1) * (f.width * 0.6 + R() * 22), o = R() * 6 - Math.max(0, Math.abs(s) - 12) * 0.45; add('boulder', f.x - f.dz * s + f.dx * o, WATER_Y - 0.5, f.z + f.dx * s + f.dz * o, 1.5 + R() * 2); }
  });
  const water = createWater(F, { extent: 200, falls: ARENA.falls });
  const parts = [createGrass(F, { arena: true }), createNature(items, { F, arena: true }), water, createWaterfall(ARENA.falls), createAmbient(F, { arena: true })];
  S.add(createTerrain(F)); for (const p of parts) S.add(p.object);
  A.water = water; A.field = F; A.waterDist = arenaWaterDist;
  A.floorAt = (x, z) => Math.max(WATER_Y, arenaHeight(x, z));
  A.focus = new THREE.Vector3(ARENA.falls.x, (ARENA.falls.top + ARENA.falls.bottom) * 0.5, ARENA.falls.z);
  A.updaters.push((dt, t, cam) => { sky.update(dt, t, cam); for (const p of parts) p.update(dt, t, cam); });
}
