// items: [{ kind, x, y, z, s, r, tint }]. Returns { object, update(dt, t, camera), dispose() }.
// Optional per item: `variant` (integer) picks a specific model.
// createAmbient(F, { arena, density }) returns ambient life around the camera: { object, update(dt, t, camera) }.
export { createNature, createAmbient } from './nature/index.js';
