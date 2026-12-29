import { clamp, lerp, smooth, fbm } from '../../../core.js';
import { shoreZ } from '../../layout.js';

// Shape of the land and sea beyond the detailed terrain.

export const HORIZON = { x: 130, z: -80, radius: 650 };

/**
 * F: world field. S: Pallet slice field (may be missing).
 * Returns the outline of covered ground and a height function for everything outside it.
 */
export function makeLand(F, S) {
  const W = F.waterY, x0 = F.x0, z0 = F.z0, x1 = x0 + F.w, z1 = z0 + F.d;
  const sx0 = S ? S.x0 : 0, sx1 = S ? S.x0 + S.w : 0, sz1 = S ? S.z0 + S.d : z1;
  const covered = (x, z) => (x > x0 && x < x1 && z > z0 && z < z1) || (S && x > sx0 && x < sx1 && z > z0 && z < sz1);

  // where the eastern bay crosses the field edge
  let bayN = 1e9, bayS = -1e9;
  for (let z = z0; z <= z1; z += 1) if (F.height(x1, z) < W) { bayN = Math.min(bayN, z); bayS = Math.max(bayS, z); }
  if (bayN > bayS) { bayN = -350; bayS = -155; }

  // Nearest point on the covered outline.
  const near = { x: 0, z: 0, d: 0, h: 0, f: F };
  function nearest(x, z) {
    let ax = clamp(x, x0, x1), az = clamp(z, z0, z1), d = Math.hypot(x - ax, z - az), f = F;
    if (S) {
      const bx = clamp(x, sx0, sx1), bz = clamp(z, z1, sz1), e = Math.hypot(x - bx, z - bz);
      if (e < d) { ax = bx; az = bz; d = e; f = S; }
    }
    near.x = ax; near.z = az; near.d = d; near.f = f; near.h = f.height(ax, az);
    return near;
  }

  // Signed distance to the sea (positive on land).
  function coast(x, z) {
    const wob = (fbm(x * 0.008 + 5, z * 0.008, 3) - 0.5) * 90;
    // southern shore continues from the slice and sweeps gently southward
    const ax = Math.abs(x), out = Math.max(0, ax - 110);
    const south = shoreZ(clamp(x, -110, 110)) + smooth(0, 500, out) * 70 + wob * smooth(0, 120, out) - z;
    // eastern shore: the bay opens into the sea and wraps around the south-east corner
    const e = Math.max(0, x - x1);
    const north = bayN - smooth(0, 420, e) * 330 + wob * smooth(0, 100, e);
    const southLip = bayS + smooth(0, 90, e) * 60 + smooth(60, 200, e) * 900 + wob * 0.5 * smooth(0, 80, e);
    const east = x < x1 - 200 ? 1e3 : Math.max(north - z, z - southLip);
    return Math.min(south, east);
  }

  function height(x, z, N = nearest(x, z)) {
    const d = N.d, h0 = N.h;
    if (d <= 0) return h0;
    const c = coast(x, z);
    const n = fbm(x * 0.004 + 3, z * 0.004 + 9, 3), m = fbm(x * 0.02, z * 0.02, 2);
    const r = Math.hypot(x - HORIZON.x, z - HORIZON.z);
    // rolling uplands that settle before the painted horizon
    let land = 14 + smooth(0.3, 0.7, n) * 55 + (m - 0.5) * 14;
    land *= lerp(1, 0.35, smooth(HORIZON.radius * 0.75, HORIZON.radius * 1.05, r));
    land = Math.max(land, 3);
    // shore profile
    const tgt = c > 0 ? lerp(W + 0.4, land, smooth(4, 70, c)) : W - Math.min(12, -c * 0.18);
    const reach = h0 < W || tgt < W ? 70 : 130;
    let h = lerp(h0, tgt, smooth(0, reach, d));
    if (c > 10) h += (m - 0.45) * 12 * smooth(0, 30, d) * smooth(10, 40, c);
    // keep the immediate edge continuous but let the coast bite in quickly
    if (c < 0 && h0 >= W) h = Math.min(h, lerp(h0, tgt, smooth(0, 40, d)));
    return h;
  }

  /** Biome weights [forest, autumn, rocky] carried outward from the edge. */
  function biome(x, z, N, out) {
    const fade = 1 - smooth(80, 420, N.d) * 0.7;
    out[0] = N.f.mask('forest', N.x, N.z) * fade; out[1] = N.f.mask('autumn', N.x, N.z) * fade; out[2] = N.f.mask('rocky', N.x, N.z) * fade;
    return out;
  }

  // Outline of covered ground, clockwise seen from above.
  const outline = S ? [[x0, z0], [x1, z0], [x1, z1], [sx1, z1], [sx1, sz1], [sx0, sz1], [sx0, z1], [x0, z1]] : [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  return { covered, nearest, coast, height, biome, outline, bayN, bayS, box: [x0, z0, x1, z1], slice: [sx0, z1, sx1, sz1] };
}
