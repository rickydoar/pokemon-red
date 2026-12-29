import { buildGrass } from './grass/system.js';
// Returns { object, update(dt, t, camera) }.
export function createGrass(F, opts = {}) { return buildGrass(F, opts); }
