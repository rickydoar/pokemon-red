import { LINK } from '../world.js';
import { regions } from './regions.js';

// Finds whether a player without Surf is cut off from the way home, and where to bring them back to.
// Works on area definitions, so it is safe in Node.

const cache = new Map();

/** The stretches of dry ground in area D, and which of them lead back out on foot. */
function shores(D) {
  if (cache.has(D.id)) return cache.get(D.id);
  const inset = D.land ? 0 : 0.4, step = D.land ? 1 : 0.5;
  const [x0, z0, x1, z1] = D.box, W = Math.ceil((x1 - x0) / step) + 1, H = Math.ceil((z1 - z0) / step) + 1;
  const reg = new Int32Array(W * H);
  const land = (x, z) => D.deckSet.d(x, z) < 0 || (D.walk.d(x, z, 4) < -inset && D.waterSet.d(x, z) >= 0.3);
  for (let c = 0; c < W * H; c++) if (!land(x0 + (c % W) * step, z0 + ((c / W) | 0) * step)) reg[c] = -1;
  let n = 0;
  for (let c0 = 0; c0 < W * H; c0++) {
    if (reg[c0]) continue;
    reg[c0] = ++n; const q = [c0];
    while (q.length) {
      const c = q.pop(), i = c % W;
      for (const e of [i > 0 ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (e >= 0 && e < W * H && !reg[e]) { reg[e] = n; q.push(e); }
    }
  }
  const at = (x, z) => {
    const i = Math.round((x - x0) / step), j = Math.round((z - z0) / step);
    for (let r = 0; r <= 3; r++) {
      let best = 0, bd = 1e9;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        const v = i + a >= 0 && i + a < W && j + b >= 0 && j + b < H ? reg[(j + b) * W + i + a] : 0, d = a * a + b * b;
        if (v > 0 && d < bd) { bd = d; best = v; }
      }
      if (best) return best;
    }
    return 0;
  };
  // the way home is any exit the player first came in by
  const home = new Map();
  for (const p of Object.values(D.portals)) {
    if (LINK[p.link]?.b !== D.id) continue;
    const r = at(p.spawn.x, p.spawn.z);
    if (r && !home.has(r)) home.set(r, { x: p.spawn.x, z: p.spawn.z, yaw: p.yaw });
  }
  const r0 = at(D.start.x, D.start.z);
  if (r0 && !home.size) home.set(r0, { x: D.start.x, z: D.start.z, yaw: D.yaw });
  const out = { at, home };
  cache.set(D.id, out);
  return out;
}

/** Where to bring back a player stranded at (x, z) in area D, or null when they can walk out. */
export function wayHome(D, x, z) {
  if (!D?.surfSet || D.surfSet.empty) return null;
  const { at, home } = shores(D), r = at(x, z);
  if (!r || !home.size || home.has(r)) return null;
  return home.values().next().value;
}

/** For a gap that is the only way in: whether (x, z) lies on its far side. `cut` is the ground a gate covers. */
export function farSide(D, gap, cut) {
  let R = sides.get(gap.id);
  if (!R) {
    const [x0, z0, x1, z1] = D.box;
    const land = (x, z) => D.deckSet.d(x, z) < 0 || (D.walk.d(x, z, 4) < 0 && D.waterSet.d(x, z) >= 0.3);
    R = regions([x0 - 1, z0 - 1, x1 + 1, z1 + 1], land, cut ? [{ test: cut, a: gap.a, b: gap.b }] : [], 2);
    sides.set(gap.id, R);
  }
  const far = R.at(...gap.b);
  return (x, z) => !!far && far !== R.at(...gap.a) && R.at(x, z) === far;
}
const sides = new Map();
