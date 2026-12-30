export const seedOf = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

/** Spatial hash of occupied discs. */
export function occupancy() {
  const cells = new Map(), S = 8, key = (i, j) => i * 4096 + j;
  const span = (x, z, r, f) => { for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) if (f(key(i, j))) return true; return false; };
  return {
    add(x, z, r) { span(x, z, r, (k) => { let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push([x, z, r]); }); },
    free(x, z, r) { return !span(x, z, r, (k) => cells.get(k)?.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)); },
  };
}
