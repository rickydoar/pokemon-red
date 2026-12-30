import * as THREE from 'three';
import { createSky, createHorizon } from '../sky.js';
import { groundData } from '../terrain/ground.js';
import { buildChunks } from '../terrain/mesh.js';
import { terrainMaterial } from '../terrain/material.js';
import { createGrass } from '../grass.js';
import { createNature, createAmbient } from '../nature.js';
import { createWater, createWaterfall } from '../water.js';
import { WATER_Y, PLAZA_R, BRIDGE, FALLS, FLOW, W3, wx, wz, getField, waterDist, deckY } from './river/layout.js';
import { plazaFloor } from './river/floor.js';
import { Cloth } from './river/cloth.js';
import { buildBridge } from './river/bridge.js';
import { buildPlaza, buildBoats } from './river/plaza.js';
import { buildPetals, buildSkirt } from './river/life.js';
import { plantScenery, currentWakes } from './river/scenery.js';
import { buildCurrent } from './river/current.js';
import { buildElder } from './river/elder.js';

// River battle arena: the Nugget Bridge gauntlet. See ./index.js for the contract.
export function build(A) {
  const S = A.scene, F = getField();
  const sky = (A.light = createSky(S, {
    far: 100,
    env: { sunDir: [0.62, 0.6, 0.5], sunColor: 0xffe6c4, sunPower: 2.7, ambSky: [0.44, 0.47, 0.66], ambGround: [0.38, 0.33, 0.34], horizon: 0xd4e6f2, fog: 0xc4d6ec, fogDensity: 0.0022, cloudShadow: 0.2, wind: 1.15 },
  }));
  createHorizon(S, { x: 0, z: 0, radius: 600, height: 300 });

  const cloth = new Cloth();
  const water = createWater(F, { extent: 200, flow: FLOW, falls: FALLS, fresh: true });
  const items = plantScenery(F);
  const G = groundData(F);
  // fewer, larger chunks than the overworld uses: an arena sees most of its ground at once
  S.add(buildChunks(F, G, terrainMaterial(G), 130), buildSkirt(F), plazaFloor(G), buildBridge(cloth), buildPlaza(cloth), cloth.build(), buildCurrent(F, currentWakes()), buildElder(F));
  const parts = [createGrass(F, { arena: true }), createNature(items, { F, arena: true }), water, createWaterfall(FALLS), createAmbient(F, { arena: true }), buildBoats(), buildPetals(F)];
  for (const p of parts) S.add(p.object);

  A.water = water; A.field = F; A.waterDist = waterDist; A.dust = 0xd8c8b0;
  A.floorAt = (x, z) => (Math.hypot(x, z) < PLAZA_R + 0.5 ? 0 : Math.max(WATER_Y, F.height(x, z)));
  // Keep both trainers on the paved promenade.
  A.trainerSpots = (gap) => [[wx(-3.0, -(gap + 6.2)), wz(-3.0, -(gap + 6.2))], [wx(-2.8, gap + 6.4), wz(-2.8, gap + 6.4)]];
  A.focus = new THREE.Vector3(BRIDGE.x, deckY(0) + 3, BRIDGE.z);
  // Glide down the river off the bridge and settle over the plaza.
  A.intro = {
    pos: [W3(-9, 11, 38), W3(1, 9, 26), W3(11, 5.5, 6), [8.5, 2.8, 11]],
    look: [W3(BRIDGE.u, 11, BRIDGE.v), W3(2, 7, 50), W3(0, 2.5, 12), [-0.5, 1.3, -1.5]],
  };
  A.updaters.push((dt, t, cam) => { sky.update(dt, t, cam); for (const p of parts) p.update(dt, t, cam); });
  return true;
}
