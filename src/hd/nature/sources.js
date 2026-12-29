// Lets ambient life know where the trees of the same field stand.
const reg = new WeakMap();
export function registerSources(F, list) {
  if (!F || typeof F !== 'object') return;
  const src = reg.get(F) || [];
  for (const it of list) if (/tree|blossom|great|pine|flowers/.test(it.kind)) src.push({ kind: it.kind, x: it.c.x, y: it.c.y, z: it.c.z, s: it.s });
  reg.set(F, src);
}
export const getSources = (F) => (F && typeof F === 'object' && reg.get(F)) || [];
