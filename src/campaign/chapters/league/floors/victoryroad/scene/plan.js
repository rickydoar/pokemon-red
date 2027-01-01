import { clamp, smooth } from '../../../../../../core.js';
import { mix } from '../../../../../../hd/town/kit.js';
import { Field2, smin, smax, n3 } from '../../../../../../hd/cave/geo.js';
import { shapeSet } from '../../../../../geo.js';
import { segD } from '../../../scene/victory/plan.js';
import { PAL } from '../../../scene/victory/kit.js';

// The floor plan of an upper floor, in the shape the Victory Road builders expect.

const LOOK = {
  '2F': { rock: [0x8a7068, 0xa08070], floor: [0x8e7668, 0x7e6a6c], depth: [0.15, 0.4] },
  '3F': { rock: [0x7c8498, 0x9aa4b4], floor: [0x848c9c, 0x98a0aa], depth: [0.75, 1] },
};

export function floorPlan(D, F) {
  const L = LOOK[F.floor];
  const rooms = D.ground.filter((g) => g.disc).map((g) => ({ x: g.disc[0], z: g.disc[1], r: g.disc[2] }));
  const paths = D.ground.filter((g) => g.path);
  const nearest = (list, [x, z]) => list.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
  const south = nearest(rooms, F.back), north = nearest(rooms, F.next);
  const T = {};
  const nooks = [];
  for (const t of D.trails) {
    const key = t.id.replace('lg_fl_', ''), p = t.raw[t.raw.length - 1], q = t.raw[t.raw.length - 2];
    T[key] = t;
    nooks.push({ key, x: p[0], z: p[1], r: p[2] ?? t.w, inA: Math.atan2(q[1] - p[1], q[0] - p[0]), trail: t });
  }
  const site = F.site, [hx, hz] = site.at, hw = site.size[0] / 2, hd = site.size[1] / 2;
  /** Distance outside the reserved hall. */
  const hallD = (x, z) => { const a = Math.abs(x - hx) - hw, b = Math.abs(z - hz) - hd; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };

  const [ex, ez, er] = F.ember || [1e4, 1e4, 1];
  const ember = { x: ex, z: ez, r: er, mouth: 0 };
  if (T.ember) { const m = T.ember.raw[T.ember.raw.length - 2]; ember.mouth = Math.atan2(m[1] - ez, m[0] - ex); }

  // the paved road stops at the walls of the hall
  const road = shapeSet(paths.map((g) => ({ path: g.path.map((q) => [q[0], q[1]]), w: Math.min(1.7, g.w * 0.62), sharp: g.sharp })), 8);
  const roadD = { d: (x, z, m) => Math.max(road.d(x, z, m), 0.5 - hallD(x, z)) };
  const lanes = shapeSet(D.trails.filter((t) => t.kind !== 'hidden').map((t) => ({ path: t.pts.map((q) => [q[0], q[1]]), w: 1.1, sharp: true })), 6);

  const [x0, z0, x1, z1] = D.box, M = 22;
  const box = { x0: Math.floor(x0 - M), z0: Math.floor(z0 - M), w: Math.ceil(x1 - x0 + M * 2), d: Math.ceil(z1 - z0 + M * 2) };
  const walkF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, (x, z) => D.walk.d(x, z, 18));
  const walk = (x, z) => walkF.at(x, z);

  const grand = !F.ember;
  const exits = [
    { id: 'south', at: F.back, dir: [0, 1], len: 9, w: 3 },
    { id: 'north', at: F.next, dir: [0, -1], len: grand ? 15 : 11, w: grand ? 3.2 : 3 },
  ];
  for (const e of exits) e.end = [e.at[0] + e.dir[0] * e.len, e.at[1] + e.dir[1] * e.len];

  const moat = (x, z) => {
    const dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz);
    if (d > er + 20) return 20;
    const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - ember.mouth), Math.cos(Math.atan2(dz, dx) - ember.mouth)));
    return d - (er + 6.5 * smooth(0.7, 1.5, a));
  };
  const chasms = F.chasm || [];
  const chasmD = (x, z) => {
    let d = 30;
    for (const [cx, cz, r] of chasms) d = smin(d, Math.hypot(x - cx, z - cz) - r, 3);
    return d > 12 ? d : smax(d + (n3(x * 0.2, 4, z * 0.2) - 0.5) * 2, 2.5 - hallD(x, z), 1);
  };
  // a window in the rock behind the lookout
  const win = F.spots.lookout ? { at: [F.spots.lookout[0], F.spots.lookout[1] - 1], end: [F.spots.lookout[0], F.spots.lookout[1] - 6], w: 2.2 } : null;
  const extra = (x, z) => {
    let d = Math.min(moat(x, z), chasmD(x, z));
    for (const e of exits) d = Math.min(d, segD(x, z, e.at[0], e.at[1], e.end[0], e.end[1]) - e.w);
    if (win) d = Math.min(d, segD(x, z, ...win.at, ...win.end) - win.w);
    return d;
  };
  const openF = new Field2(box.x0, box.z0, box.w, box.d, 0.5);
  for (let j = 0; j < openF.H; j++) for (let i = 0; i < openF.W; i++) {
    const k = j * openF.W + i, x = box.x0 + i * 0.5, z = box.z0 + j * 0.5, w = walkF.a[k];
    openF.a[k] = w > 17 ? w : smin(w, extra(x, z), 0.8);
  }
  const open = (x, z) => openF.at(x, z);

  const roostHeat = (x, z) => (F.ember ? 1 - smooth(2, 20, Math.hypot(x - ex, z - ez) - er) : 0);
  const heat = (x, z) => {
    if (!F.ember) return 0;
    const c = (1 - smooth(0, 7, chasmD(x, z))) * 0.75 * smooth(0, 4, hallD(x, z));
    return Math.max(roostHeat(x, z), c);
  };
  const along = (z) => clamp((F.back[1] - z) / (F.back[1] - F.next[1]), 0, 1);
  const depth = (z) => L.depth[0] + (L.depth[1] - L.depth[0]) * along(z);

  const S = exits[0];
  const pit = (x, z) => {
    const d = z - S.at[1];
    return d > 3 && Math.abs(x - S.at[0]) < S.w + 1.5 ? -Math.min(3.4, (d - 3) * 0.7 + 0.8) : 0;
  };
  const inMoat = (x, z) => Math.hypot(x - ex, z - ez) < er + 12 || chasmD(x, z) < 2;

  const masonry = (x, z) => {
    if (hallD(x, z) < 1.5) return 1;
    const [ox, oz] = site.exit;
    if (Math.abs(x - ox) < 4 && z < oz + 1 && z > oz - 6) return 1;
    const near = (c, m) => Math.hypot(x - c.x, z - c.z) < c.r + m;
    if (near(north, 3)) return 1;
    if (grand && segD(x, z, ox, oz, north.x, north.z) < 8) return 1;
    if (near(south, 2.5)) return 0.5;
    for (const r of rooms) if (r !== south && r !== north && near(r, 2) && n3(x * 0.15, 7, z * 0.15) > 0.45) return 0.5;
    return 0;
  };
  const rockCol = (x, z) => mix(mix(L.rock[0], L.rock[1], n3(x * 0.08, 3.3, z * 0.08)), PAL.basalt, heat(x, z));
  const floorCol = (x, z) => mix(L.floor[0], L.floor[1], along(z));

  const rim = (x, z, a, off = 0, f = walk) => {
    const dx = Math.cos(a), dz = Math.sin(a); let t = 0;
    for (let i = 0; i < 60; i++) { const d = f(x + dx * t, z + dz * t); if (d > -0.02) break; t += Math.max(0.1, -d); }
    const px = x + dx * (t + off), pz = z + dz * (t + off);
    return { x: px, z: pz, t, ry: Math.atan2(-dx, -dz), dx, dz };
  };

  return {
    D, F, V: { spots: F.spots }, T, rooms, halls: [], paths, south, north, ember, nooks, site, hallD, chasms, chasmD, win, grand,
    names: { x: 1e4, z: 1e4, r: 0 }, puzzles: [], grooves: [], road: roadD, lanes, box, walk, open, openF, walkF, exits,
    heat, roostHeat, depth, along, rim, nearest, pit, inMoat, masonry, rockCol, floorCol,
  };
}
