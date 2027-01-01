import { clamp, lerp, smooth, noise, fbm } from '../../../../../../core.js';
import { shapeSet, along } from '../../../../../geo.js';
import { Field2, smin, smax } from '../../../../../../hd/cave/geo.js';
import { WATER_Y } from '../../../scene/tunnel/plan.js';
import { B1, SITE } from '../layout.js';

// Shape of the cavern around B1F, in the form scene/tunnel/shell.js and kit.js expect.

const [DX, DZ] = B1.dig, [GX, GZ] = B1.den;

// Alcoves beyond the walkable floor: [x, z, rx, rz].
export const ALCOVES = {
  camp: [11, -31.5, 5.5, 3.8],
  siding: [-4.6, 19.5, 3, 3.4],
  pool: [14, 17, 7.5, 6],
  pool2: [7, 21, 5.5, 3.6],
  works: [DX - 1, DZ - 6, 5, 3.2],
  store: [DX - 6.2, DZ + 2.5, 3, 3.6],
  drip: [2, -1.5, 5, 3],
  grove: [GX - 0.5, GZ - 0.5, 8.5, 8],
};
const POOL = [[14.5, 17, 7, 5.6], [7.5, 21.2, 5, 3.2]];
export const POOL_BOX = { x0: 0, z0: 8, w: 26, d: 20 };

const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
function segD(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
function resample(pts, step = 1) {
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const n = Math.max(1, Math.round(L / step)), out = [];
  for (let i = 0; i <= n; i++) { const p = along(pts, i / n); out.push({ x: p.x, z: p.z, dx: Math.sin(p.fwd), dz: Math.cos(p.fwd), s: (i / n) * L, t: i / n }); }
  out.len = L; return out;
}

/** Distance outside the reserved site (negative inside). */
export const siteD = (x, z) => Math.max(Math.abs(x - SITE.at[0]) - SITE.size[0] / 2, Math.abs(z - SITE.at[1]) - SITE.size[1] / 2);

export function makePlan(D) {
  const M = 20, b = D.box;
  const box = { x0: Math.floor(b[0] - M), z0: Math.floor(b[1] - M) };
  box.w = Math.ceil(b[2] + M) - box.x0; box.d = Math.ceil(b[3] + M) - box.z0;
  const F = (step, fn) => new Field2(box.x0, box.z0, box.w, box.d, step, fn);

  const open = shapeSet(D.walk.shapes.filter((s) => !s.cut).map((s) => s.src));
  const hidden = shapeSet(D.trails.filter((t) => t.kind === 'hidden').map((t) => ({ path: t.pts, w: t.w, sharp: true })));
  const shown = shapeSet(D.walk.shapes.filter((s) => !s.cut && s.src.trail?.kind !== 'hidden').map((s) => s.src));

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
  const W = F(0.5, (x, z) => {
    const o = open.d(x, z, 30);
    if (o > 26) return o;
    const n = fbm(x * 0.11 + 17, z * 0.11, 3) - 0.5;
    const h = hidden.d(x, z, 12), s = shown.d(x, z, 30);
    const tight = Math.max(smooth(1, -1, h - s) * smooth(0, 3, s), 1 - smooth(0, 3, siteD(x, z)));
    let d = Math.min(o - lerp(0.9 + n * 2.2, 0.3, tight), o - 0.2);
    for (const a of alc) if (Math.abs(x - a[0]) < a[2] + 6 && Math.abs(z - a[1]) < a[3] + 6) d = smin(d, ell(x, z, a) + n * 1.5, 2.5);
    return smin(d, throat(x, z), 1.5);
  });
  const wall = (x, z) => W.at(x, z);

  const PF = F(0.5, (x, z) => {
    if (Math.abs(x - 12) > 24 || Math.abs(z - 18) > 24) return 20;
    let d = 20; for (const p of POOL) d = smin(d, ell(x, z, p), 3);
    d += (noise(x * 0.3, z * 0.3) - 0.5) * 1.4;
    d = smax(d, 0.3 - walk(x, z), 1);
    return smax(d, wall(x, z) + 0.8, 1);
  });
  const pool = (x, z) => PF.at(x, z);

  const main = D.walk.shapes.find((s) => s.pts && !s.src.trail);
  const route = resample(main.pts, 1);
  const trails = Object.fromEntries(D.trails.map((t) => [t.id.replace(/^.*_/, ''), resample(t.pts, 1)]));
  const lineD = (list) => (x, z) => {
    let d = 12;
    for (const r of list) for (let i = 0; i < r.length; i += 2) { const q = r[i]; if (Math.abs(q.x - x) < d && Math.abs(q.z - z) < d) d = Math.min(d, Math.hypot(q.x - x, q.z - z)); }
    return d;
  };
  const TF = F(1, lineD([route, ...exits.map((E) => resample([[E.x, E.z], [E.mx, E.mz]], 1))]));
  const SF = F(1, lineD([trails.dig]));
  const trail = (x, z) => TF.at(x, z), side = (x, z) => SF.at(x, z);

  const near = (x, z, cx, cz, r0, r1) => 1 - smooth(r0, r1, Math.hypot(x - cx, z - cz));
  const exitK = (x, z) => { let k = 0; for (const E of exits) k = Math.max(k, near(x, z, E.mx, E.mz, 3, 11)); return k; };
  const darkK = (x, z) => 1 - smooth(-1, 3, siteD(x, z));
  const denK = () => 0;
  const groveK = (x, z) => near(x, z, GX, GZ, 7, 13);
  const nookK = (x, z) => near(x, z, 10, 15, 8, 16);
  const deepK = (x, z) => near(x, z, 8, -6, 8, 18);

  const flats = [ALCOVES.camp, ALCOVES.siding, ALCOVES.works, ALCOVES.store];
  const flatK = (x, z) => { let k = exitK(x, z); for (const a of flats) k = Math.max(k, 1 - smooth(-1, 2, ell(x, z, a))); return k; };
  const floor = (x, z) => {
    const w = walk(x, z);
    let h = w > 0.2 ? smooth(0.2, 5, w) * (0.25 + fbm(x * 0.25, z * 0.25, 2) * 0.9) * (1 - flatK(x, z)) : 0;
    const pd = pool(x, z);
    if (pd < 3) h = lerp(pd > 0 ? WATER_Y * (1 - smooth(0, 1.3, pd)) : WATER_Y - 1.6 * smooth(0, -4.5, pd) - 0.02, h, smooth(1.2, 3, pd));
    return h;
  };

  const halls = Object.values(B1.halls);
  const HF = F(1, (x, z) => {
    let h = 4.6;
    for (const [cx, cz, r] of halls) h = Math.max(h, 4.6 + 1.6 * near(x, z, cx, cz, r, r + 8));
    h = Math.max(h, 4.6 + 2 * groveK(x, z), 4.6 + 1.5 * nookK(x, z));
    return h + (fbm(x * 0.09 + 11, z * 0.09, 3) - 0.5) * 3;
  }).blur(2, 1);
  const top = (x, z) => HF.at(x, z);
  const cast = (f, x, z, dx, dz, max = 25, at = 0) => { let d = 0; while (d < max && f(x + dx * d, z + dz * d) < at) d += 0.2; return d; };
  const hush = (x, z) => Math.max(darkK(x, z), (1 - smooth(-1, 2, hidden.d(x, z, 6))) * smooth(0, 4, shown.d(x, z, 8)) * (1 - groveK(x, z)));

  // lichen stays out of the dark passage too
  const litK = (x, z) => Math.max(exitK(x, z), darkK(x, z));
  return { D, box, hush, W, walkF, walk, wall, pool, floor, top, trail, side, route, trails, exits, exitK: litK, darkK, denK, groveK, nookK, deepK, cast, hidden };
}
