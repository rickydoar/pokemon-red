// items: [{ kind, x, y, z, s, r, tint }]. Returns { object, update(dt, t, camera), dispose(), stats }.
// Optional per item: `variant` (integer) picks a specific model. Mushrooms also take `glow: true|false`.
// opts: { F, arena, large, maxDist }. `large` (automatic for big fields, >3000 items or widely scattered scenery) enables budgeted
// spatial culling, cheap distant levels and a draw distance limit (`maxDist`, meters). `batch` draws large worlds with one multi-draw call per material. `stats` reports it.
// NATURE_KINDS lists every kind as { variants, height, radius }.
// createAmbient(F, { arena, density, mood, shafts }) returns ambient life around the camera: { object, update(dt, t, camera) }.
// It follows the biome weights in F.C; `mood` ('forest' | 'autumn' | 'meadow' | 'coast') fixes one look. `shafts` scales the canopy light shafts (default 1, 0 turns them off); `fireflies` and `spores` scale those forest layers (0..1).
export { createNature, createAmbient, NATURE_KINDS } from './nature/index.js';
