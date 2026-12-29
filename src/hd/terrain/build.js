import { groundData } from './ground.js';
import { buildChunks } from './mesh.js';
import { terrainMaterial } from './material.js';

export function buildTerrain(F) {
  const G = groundData(F);
  return buildChunks(F, G, terrainMaterial(G));
}
