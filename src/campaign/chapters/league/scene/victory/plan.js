import { clamp, smooth } from '../../../../../core.js';
import { Field2, smin } from '../../../../../hd/cave/geo.js';
import { shapeSet } from '../../../../geo.js';
import { VICTORY } from '../../layout/victory.js';

// Reads the floor plan of Victory Road and derives what the scenery needs from it.

const DIRS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], up: [0, -1], down: [0, 1], right: [1, 0], left: [-1, 0] };

/** Direction of a `ways` entry or a `nudge` argument as a unit [x, z]. */
export function dirOf(d) {
  if (typeof d === 'string') return DIRS[d.toLowerCase()] || null;
  if (Array.isArray(d)) { const l = Math.hypot(d[0], d[1]); return l ? [d[0] / l, d[1] / l] : null; }
  if (d && typeof d === 'object') return dirOf([d.x ?? 0, d.z ?? 0]);
  if (typeof d === 'number') return [Math.sin(d), Math.cos(d)];
  return null;
}

export function segD(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

export function makePlan(D) {
  const V = VICTORY;
  const trail = (key) => D.trails.find((t) => t.id.includes(key));
  const end = (t) => { const p = t.raw[t.raw.length - 1]; return { x: p[0], z: p[1], r: p[2] ?? t.w }; };
  const rooms = D.ground.filter((g) => g.disc).map((g) => ({ x: g.disc[0], z: g.disc[1], r: g.disc[2] }));
  const halls = D.ground.filter((g) => g.oval).map((g) => ({ x: g.oval[0], z: g.oval[1], rx: g.oval[2], rz: g.oval[3] }));
  const paths = D.ground.filter((g) => g.path);
  const nearest = (list, [x, z]) => list.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));

  const south = nearest(rooms, V.south), north = nearest(rooms, V.north);
  const T = { echo: trail('loop'), cache: trail('cache'), ember: trail('ember'), names: trail('shrine') };
  const [ex, ez, er] = V.ember;
  const ember = { x: ex, z: ez, r: er };
  const cache = end(T.cache), names = end(T.names);
  const puzzles = V.puzzles.map((p, i) => {
    const hall = nearest(halls, p.boulders[0].at);
    const pass = paths.find((g) => g.sharp && segD(p.gate[0], p.gate[1], ...g.path[0].slice(0, 2), ...g.path[g.path.length - 1].slice(0, 2)) < 1);
    return { ...p, i, hall, pass };
  });
  const sb = V.sideBoulder, sl = Math.hypot(sb.push[0], sb.push[1]) || 1;
  const side = { ...sb, dir: [sb.push[0] / sl, sb.push[1] / sl], rest: [sb.at[0] + (sb.push[0] / sl) * 3.8, sb.at[1] + (sb.push[1] / sl) * 3.8] };

  // grooves of every boulder
  const grooves = [];
  for (const p of puzzles) for (const b of p.boulders) {
    const dx = b.to[0] - b.at[0], dz = b.to[1] - b.at[1], len = Math.hypot(dx, dz) || 1;
    const dir = [dx / len, dz / len];
    grooves.push({ b, p, a: b.at, c: b.to, dir, len, real: true });
    for (const w of (b.ways || []).slice(1)) {
      const d = dirOf(w); if (!d || d[0] * dir[0] + d[1] * dir[1] > 0.7) continue;
      let l = Math.max(3.8, Math.min(4.2, len * 0.9));
      while (l > 2.2 && D.walk.d(b.at[0] + d[0] * l, b.at[1] + d[1] * l, 6) > -1.6) l -= 0.2;
      grooves.push({ b, p, a: b.at, c: [b.at[0] + d[0] * l, b.at[1] + d[1] * l], dir: d, len: l, real: false });
    }
  }
  grooves.push({ a: sb.at, c: side.rest, dir: side.dir, len: 3.8, real: false, side: true });

  // the paved road follows the middle of every main passage
  const road = shapeSet(paths.map((g) => ({ path: g.path.map((q) => [q[0], q[1]]), w: Math.min(1.7, g.w * 0.62), sharp: g.sharp })), 8);
  const lanes = shapeSet([T.echo, T.cache, T.ember, T.names].map((t) => ({ path: t.pts.map((q) => [q[0], q[1]]), w: 1.1, sharp: true })), 6);

  const [x0, z0, x1, z1] = D.box, M = 22;
  const box = { x0: Math.floor(x0 - M), z0: Math.floor(z0 - M), w: Math.ceil(x1 - x0 + M * 2), d: Math.ceil(z1 - z0 + M * 2) };
  const walkF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, (x, z) => D.walk.d(x, z, 18));
  const walk = (x, z) => walkF.at(x, z);

  // open space beyond the walkable floor: exit passages, the lava moat and the niche for the side boulder
  const exits = [
    { id: 'south', at: V.south, dir: [0, 1], len: 5, w: 3 },
    { id: 'north', at: V.north, dir: [0, -1], len: 15, w: 3.2 },
  ];
  for (const e of exits) { const p = Object.values(D.portals).find((q) => Math.hypot(q.x - e.at[0], q.z - e.at[1]) < 1); if (p) e.dir = [-Math.sin(p.yaw), -Math.cos(p.yaw)]; e.end = [e.at[0] + e.dir[0] * e.len, e.at[1] + e.dir[1] * e.len]; }
  // the moat wraps the far side of the roost, away from its entrance
  const mouth = T.ember.raw[T.ember.raw.length - 2];
  ember.mouth = Math.atan2(mouth[1] - ez, mouth[0] - ex);
  const moat = (x, z) => {
    const dx = x - ex, dz = z - ez, d = Math.hypot(dx, dz);
    if (d > er + 20) return 20;
    const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - ember.mouth), Math.cos(Math.atan2(dz, dx) - ember.mouth)));
    return d - (er + 6.5 * smooth(0.7, 1.5, a));
  };
  const extra = (x, z) => {
    let d = moat(x, z);
    for (const e of exits) d = Math.min(d, segD(x, z, e.at[0], e.at[1], e.end[0], e.end[1]) - e.w);
    return Math.min(d, segD(x, z, sb.at[0], sb.at[1], side.rest[0] + side.dir[0] * 0.6, side.rest[1] + side.dir[1] * 0.6) - 2.1);
  };
  const openF = new Field2(box.x0, box.z0, box.w, box.d, 0.5);
  for (let j = 0; j < openF.H; j++) for (let i = 0; i < openF.W; i++) {
    const k = j * openF.W + i, x = box.x0 + i * 0.5, z = box.z0 + j * 0.5, w = walkF.a[k];
    openF.a[k] = w > 17 ? w : smin(w, extra(x, z), 0.8);
  }
  const open = (x, z) => openF.at(x, z);

  const heat = (x, z) => {
    const d = Math.hypot(x - ex, z - ez) - er;
    return 1 - smooth(4, 24, d);
  };
  // 0 at the southern mouth, 1 at the stair to the plateau
  const depth = (z) => clamp((V.south[1] - z) / (V.south[1] - V.north[1]), 0, 1);

  /** First point outside the floor walking from (x,z) along angle a (radians in the XZ plane, 0 = +X). */
  const rim = (x, z, a, off = 0, f = walk) => {
    const dx = Math.cos(a), dz = Math.sin(a); let t = 0;
    for (let i = 0; i < 60; i++) { const d = f(x + dx * t, z + dz * t); if (d > -0.02) break; t += Math.max(0.1, -d); }
    const px = x + dx * (t + off), pz = z + dz * (t + off);
    return { x: px, z: pz, t, ry: Math.atan2(-dx, -dz), dx, dz };
  };

  return { D, V, T, rooms, halls, paths, south, north, ember, cache, names, puzzles, side, grooves, road, lanes, box, walk, open, openF, walkF, exits, heat, depth, rim, nearest };
}

/** Closed outlines of the zero level of a field, resampled every `step` metres. */
export function contours(F, level = 0, step = 1) {
  const { W, H, a, x0, z0, step: s } = F;
  const pts = new Map(), next = new Map();
  const key = (i, j, v) => (j * W + i) * 2 + v;
  const edge = (i, j, v) => {
    const k = key(i, j, v);
    if (!pts.has(k)) {
      const p = a[j * W + i] - level, q = (v ? a[(j + 1) * W + i] : a[j * W + i + 1]) - level, t = p / (p - q);
      pts.set(k, v ? [x0 + i * s, z0 + (j + t) * s] : [x0 + (i + t) * s, z0 + j * s]);
    }
    return k;
  };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const k = j * W + i;
    const c = (a[k] < level ? 1 : 0) | (a[k + 1] < level ? 2 : 0) | (a[k + W + 1] < level ? 4 : 0) | (a[k + W] < level ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const E = [() => edge(i, j, 0), () => edge(i + 1, j, 1), () => edge(i, j + 1, 0), () => edge(i, j, 1)];
    const link = (m, n) => next.set(E[m](), E[n]());
    switch (c) {
      case 1: link(3, 0); break; case 2: link(0, 1); break; case 3: link(3, 1); break; case 4: link(1, 2); break;
      case 5: link(3, 0); link(1, 2); break; case 6: link(0, 2); break; case 7: link(3, 2); break; case 8: link(2, 3); break;
      case 9: link(2, 0); break; case 10: link(0, 1); link(2, 3); break; case 11: link(2, 1); break; case 12: link(1, 3); break;
      case 13: link(1, 0); break; case 14: link(0, 3); break;
    }
  }
  const out = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const loop = []; let k = start;
    while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length < 8) continue;
    loop.push(loop[0]);
    let total = 0; for (let i = 1; i < loop.length; i++) total += Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]);
    const n = Math.max(4, Math.round(total / step)), st = total / n, res = [];
    let acc = 0, want = 0;
    for (let i = 1; i < loop.length && res.length < n; i++) {
      const [ax, az] = loop[i - 1], [bx, bz] = loop[i], l = Math.hypot(bx - ax, bz - az);
      while (want <= acc + l && res.length < n) { const t = l ? (want - acc) / l : 0; res.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t }); want += st; }
      acc += l;
    }
    for (const p of res) { const [gx, gz] = F.grad(p.x, p.z, 0.8); p.nx = gx; p.nz = gz; } // n points into the rock
    out.push(res);
  }
  return out;
}
