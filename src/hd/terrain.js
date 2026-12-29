import { buildTerrain } from './terrain/build.js';
// Returns an Object3D covering the whole field.
// opts (optional): lod (bool, default on for very large fields), far (bool: keep distant ground
// without grass looking grassy), join { field, rect: [x0, z0, x1] } stitches around an existing finer terrain.
export function createTerrain(F, opts) { return buildTerrain(F, opts); }
