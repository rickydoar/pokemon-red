import { groundData } from './ground.js';
import { buildChunks } from './mesh.js';
import { buildLodChunks } from './lod.js';
import { terrainMaterial } from './material.js';
import { stitch, track } from './stitch.js';

export function buildTerrain(F, opts) {
  const G = groundData(F);
  opts = opts || {};
  const cut = opts.join ? stitch(F, opts.join.field, opts.join.rect) : null;
  const lod = opts.lod ?? F.nx * F.nz > 250000;
  if (lod) G.lod = true;
  if (opts.far) G.far = true;
  const t = lod ? buildLodChunks(F, G, terrainMaterial(G), { cut }) : buildChunks(F, G, terrainMaterial(G));
  track(F, 'terrain', t);
  return t;
}
