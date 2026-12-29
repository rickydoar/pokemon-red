import { groundData } from './ground.js';
import { buildChunks } from './mesh.js';
import { buildLodChunks } from './lod.js';
import { terrainMaterial, massifMaterial } from './material.js';
import { buildMassif } from './massif.js';
import { stitch, track } from './stitch.js';

export function buildTerrain(F, opts) {
  const G = groundData(F);
  opts = opts || {};
  const cut = opts.join ? stitch(F, opts.join.field, opts.join.rect) : null;
  const lod = opts.lod ?? F.nx * F.nz > 250000;
  if (lod) G.lod = true;
  if (opts.far) G.far = true;
  const M = lod && G.biome && opts.massif ? buildMassif(F, opts.massif, opts.pins) : null;
  const t = lod ? buildLodChunks(M ? { ...F, H: M.H } : F, G, terrainMaterial(G), { cut, alt: M && { box: M.box, material: massifMaterial(G, M) } }) : buildChunks(F, G, terrainMaterial(G));
  track(F, 'terrain', t);
  return t;
}
