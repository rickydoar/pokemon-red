// Lets ambient life know where the trees of the same field stand.
const reg = new WeakMap();
const CELL = 32, key = (i, j) => i * 65536 + j;
const KINDS = /^(tree|blossom|great|pine|flowers|autumn|maple|ginkgo|ancient|canopy|willow|birch)$/;

export function registerSources(F, list) {
  if (!F || typeof F !== 'object') return null;
  let R = reg.get(F);
  if (!R) reg.set(F, (R = { all: [], grid: new Map() }));
  const mine = [];
  for (const it of list) if (KINDS.test(it.kind)) {
    const s = { kind: it.kind, x: it.c.x, y: it.c.y, z: it.c.z, s: it.s };
    R.all.push(s); mine.push(s);
    const k = key(Math.floor(s.x / CELL), Math.floor(s.z / CELL));
    (R.grid.get(k) || R.grid.set(k, []).get(k)).push(s);
  }
  return mine;
}
export function dropSources(F, mine) {
  const R = F && typeof F === 'object' && reg.get(F);
  if (!R || !mine?.length) return;
  const gone = new Set(mine);
  R.all = R.all.filter((s) => !gone.has(s));
  for (const [k, c] of R.grid) { const left = c.filter((s) => !gone.has(s)); if (left.length) R.grid.set(k, left); else R.grid.delete(k); }
}
export const getSources = (F) => (F && typeof F === 'object' && reg.get(F)?.all) || [];
/** Sources in the grid cells overlapping the square around (x, z). */
export function sourcesNear(F, x, z, r) {
  const R = F && typeof F === 'object' && reg.get(F), out = [];
  if (!R) return out;
  if (R.all.length < 1500) return R.all;
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
    const c = R.grid.get(key(i, j)); if (c) for (const s of c) out.push(s);
  }
  return out;
}
