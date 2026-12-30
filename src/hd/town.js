// Builds architecture and props for the slice. ctx: { area, F, buildings, layout }.
// Returns { object, update(dt, t, camera), blocked: [{x,z,r}] }.
export { buildTown, buildSign, createSite } from './town/main.js';
