import { clamp, lerp, smooth, noise, fbm } from '../../../../../core.js';
import { shapeSet, along } from '../../../../geo.js';
import { Field2, smin, smax } from '../../../../../hd/cave/geo.js';
import { TUNNEL } from '../../layout/tunnel.js';

// Shape of the cavern around the walkable ground of layout/tunnel.js.

export const WATER_Y = -0.28;
const [NX, NZ] = TUNNEL.nook, [GX, GZ] = TUNNEL.grotto, [DX, DZ] = TUNNEL.secret;

// Alcoves carved beyond the walkable floor to hold scenery: [x, z, rx, rz].
export const ALCOVES = {
  camp: [-20.6, 36.4, 5, 5.2],
  siding: [-38.6, 36.5, 3.2, 4.5],
  works: [1.5, 11.6, 5.5, 3.6],
  store: [-1.5, 33.6, 3.6, 2.6],
  haul: [40.5, 33.5, 4.2, 3.6],
  shaft: [16.6, 2.5, 3.4, 3.8],
  dripA: [-11, 4.6, 6, 3.2],
  dripB: [-9, -18.4, 5.5, 3],
  fall: [4, -45.4, 5.5, 3.2],
  rest: [31.5, -36.5, 3, 2.8],
  pool: [NX - 3.5, NZ - 8, 8.5, 6.5],
  pool2: [NX - 9, NZ + 1.5, 5, 6],
  grove: [GX + 1, GZ - 1.5, 11.5, 11],
  den: [DX, DZ - 0.5, 10, 9.8],
};

// The dripping pool, lapping at the edge of the nook.
const POOL = [[NX - 4.5, NZ - 8, 7.5, 6], [NX - 9, NZ + 1, 4.6, 5.6], [NX + 2, NZ - 8.4, 4, 3.6]];

// Bores gouged out of the den walls: [angle from the den centre, radius, sideways bend].
export const BORES = [[-2.85, 3.4, 2.5], [-1.75, 3.9, -2.5], [-0.6, 3.2, 2.5]].map(([a, r, bend]) => {
  const dx = Math.cos(a), dz = Math.sin(a), d = 9.6;
  return { x: DX + dx * d, z: DZ + dz * d, dx, dz, r, len: 9, bend };
});
const boreD = (x, z) => {
  if (Math.abs(x - DX) > 30 || Math.abs(z - DZ) > 30) return 99;
  let d = 99;
  for (const B of BORES) {
    const ex = B.x + B.dx * B.len - B.dz * B.bend, ez = B.z + B.dz * B.len + B.dx * B.bend;
    d = Math.min(d, segD(x, z, B.x - B.dx * 4, B.z - B.dz * 4, ex, ez) - B.r * 1.25);
  }
  return d;
};
// 0..1 under a bore, behind its sill
const underBore = (x, z) => {
  if (Math.abs(x - DX) > 30 || Math.abs(z - DZ) > 30) return 0;
  let k = 0;
  for (const B of BORES) {
    const rx = x - B.x, rz = z - B.z, d = rx * B.dx + rz * B.dz, o = Math.abs(rz * B.dx - rx * B.dz);
    k = Math.max(k, smooth(-B.r * 0.55, -B.r * 0.2, d) * (1 - smooth(B.r * 1.1, B.r * 1.5, o)) * (1 - smooth(B.len, B.len + 3, d)));
  }
  return k;
};

const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
function segD(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Resamples a polyline every `step` metres: [{ x, z, dx, dz, s }]. */
function resample(pts, step = 1) {
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const n = Math.max(1, Math.round(L / step)), out = [];
  for (let i = 0; i <= n; i++) { const p = along(pts, i / n); out.push({ x: p.x, z: p.z, dx: Math.sin(p.fwd), dz: Math.cos(p.fwd), s: (i / n) * L, t: i / n }); }
  out.len = L; return out;
}

export function makePlan(D) {
  const M = 24, b = D.box;
  const box = { x0: Math.floor(b[0] - M), z0: Math.floor(b[1] - M) };
  box.w = Math.ceil(b[2] + M) - box.x0; box.d = Math.ceil(b[3] + M) - box.z0;
  const F = (step, fn) => new Field2(box.x0, box.z0, box.w, box.d, step, fn);

  const open = shapeSet(D.walk.shapes.filter((s) => !s.cut).map((s) => s.src));
  const hidden = shapeSet(D.trails.filter((t) => t.kind === 'hidden').map((t) => ({ path: t.pts, w: t.w, sharp: true })));
  const shown = shapeSet(D.walk.shapes.filter((s) => !s.cut && s.src.trail?.kind !== 'hidden').map((s) => s.src));

  // Exits: a throat runs on past the end of the floor to a mouth full of daylight.
  const exits = Object.values(D.portals).map((p) => {
    const ox = -Math.sin(p.yaw), oz = -Math.cos(p.yaw);
    let e = 0; while (e < 12 && D.walk.d(p.x + ox * e, p.z + oz * e, 4) < 0) e += 0.25;
    const len = e + 0.3;
    return { p, id: p.link, x: p.x, z: p.z, ox, oz, yaw: p.yaw, end: e, len, mx: p.x + ox * len, mz: p.z + oz * len };
  });
  const throat = (x, z) => { let d = 99; for (const E of exits) d = Math.min(d, segD(x, z, E.x, E.z, E.mx + E.ox * 4, E.mz + E.oz * 4) - 3.6); return d; };

  const walkF = F(0.5, (x, z) => D.walk.d(x, z, 24));
  const walk = (x, z) => walkF.at(x, z);
  const alc = Object.values(ALCOVES);
  const wallRaw = (x, z) => {
    const o = open.d(x, z, 30);
    if (o > 26) return Math.min(o, boreD(x, z));
    const n = fbm(x * 0.11 + 3, z * 0.11, 3) - 0.5;
    // the secret passage hugs its floor so its mouth stays narrow
    const h = hidden.d(x, z, 12), s = shown.d(x, z, 30);
    const tight = smooth(1, -1, h - s) * smooth(0, 3, s);
    let d = o - lerp(0.9 + n * 2.2, 0.25, tight);
    d = Math.min(d, o - 0.2);
    for (const a of alc) if (Math.abs(x - a[0]) < a[2] + 6 && Math.abs(z - a[1]) < a[3] + 6) d = smin(d, ell(x, z, a) + n * 1.5, 2.5);
    d = smin(d, boreD(x, z), 1);
    return smin(d, throat(x, z), 1.5);
  };
  const W = F(0.5, wallRaw);
  const wall = (x, z) => W.at(x, z);

  const poolRaw = (x, z) => {
    if (Math.abs(x - NX) > 24 || Math.abs(z - NZ) > 24) return 20;
    let d = 20; for (const p of POOL) d = smin(d, ell(x, z, p), 3);
    d += (noise(x * 0.3, z * 0.3) - 0.5) * 1.4;
    d = smax(d, 0.3 - walk(x, z), 1); // stays off the walkable floor
    return smax(d, wall(x, z) + 0.8, 1);
  };
  const PF = F(0.5, poolRaw), pool = (x, z) => PF.at(x, z);

  // worn trail along the main passage and the open side trails
  const main = D.walk.shapes.find((s) => s.pts && !s.src.trail);
  const route = resample(main.pts, 1);
  const trails = Object.fromEntries(D.trails.map((t) => [t.id.replace(/^.*_/, ''), resample(t.pts, 1)]));
  const lineD = (list) => (x, z) => {
    let d = 12;
    for (const r of list) for (let i = 0; i < r.length; i += 2) { const q = r[i]; if (Math.abs(q.x - x) < d && Math.abs(q.z - z) < d) d = Math.min(d, Math.hypot(q.x - x, q.z - z)); }
    return d;
  };
  const TF = F(1, lineD([route, ...exits.map((E) => resample([[E.x, E.z], [E.mx, E.mz]], 1))]));
  const SF = F(1, lineD([trails.loop, trails.nook, trails.grotto].filter(Boolean)));
  const trail = (x, z) => TF.at(x, z), side = (x, z) => SF.at(x, z);

  const near = (x, z, cx, cz, r0, r1) => 1 - smooth(r0, r1, Math.hypot(x - cx, z - cz));
  const exitK = (x, z) => { let k = 0; for (const E of exits) k = Math.max(k, near(x, z, E.mx, E.mz, 3, 13)); return k; };
  const denK = (x, z) => near(x, z, DX, DZ, 9, 15);
  const groveK = (x, z) => near(x, z, GX, GZ, 9, 16);
  const nookK = (x, z) => near(x, z, NX - 3, NZ - 3, 8, 18);
  const [px, pz] = TUNNEL.halls.deep;
  const deepK = (x, z) => near(x, z, px, pz, 8, 18);

  // flat ground kept for built scenery
  const flats = [ALCOVES.camp, ALCOVES.siding, ALCOVES.works, ALCOVES.store, ALCOVES.haul, ALCOVES.shaft, ALCOVES.rest];
  const flatK = (x, z) => { let k = exitK(x, z); for (const a of flats) k = Math.max(k, 1 - smooth(-1, 2, ell(x, z, a))); return k; };

  const floor = (x, z) => {
    const w = walk(x, z);
    let h = 0;
    if (w > 0.2) {
      h = smooth(0.2, 5, w) * (0.25 + fbm(x * 0.25, z * 0.25, 2) * 0.9) * (1 - flatK(x, z)) * (1 - denK(x, z) * 0.6);
      h -= 5 * underBore(x, z);
    }
    const pd = pool(x, z);
    if (pd < 3) h = lerp(pd > 0 ? WATER_Y * (1 - smooth(0, 1.3, pd)) : WATER_Y - 1.6 * smooth(0, -4.5, pd) - 0.02, h, smooth(1.2, 3, pd));
    return h;
  };

  // height of the rock mass
  const halls = Object.values(TUNNEL.halls);
  const topRaw = (x, z) => {
    let h = 4.6;
    for (const [cx, cz, r] of halls) h = Math.max(h, 4.6 + 1.8 * near(x, z, cx, cz, r, r + 8));
    h = Math.max(h, 4.6 + 2.2 * groveK(x, z), 4.6 + 1.5 * nookK(x, z), 4.6 + 3.6 * denK(x, z));
    return h + (fbm(x * 0.09 + 11, z * 0.09, 3) - 0.5) * 3;
  };
  const HF = F(1, topRaw).blur(2, 1);
  const top = (x, z) => HF.at(x, z);

  /** Distance from (x, z) along (dx, dz) to the edge of a field. */
  const cast = (f, x, z, dx, dz, max = 25, at = 0) => { let d = 0; while (d < max && f(x + dx * d, z + dz * d) < at) d += 0.2; return d; };

  // the narrow way into the den lies in shadow
  const hush = (x, z) => (1 - smooth(-1, 2, hidden.d(x, z, 6))) * smooth(0, 4, shown.d(x, z, 8)) * (1 - denK(x, z));

  return { D, box, hush, W, walkF, walk, wall, pool, floor, top, trail, side, route, trails, exits, exitK, denK, groveK, nookK, deepK, cast, hidden };
}
