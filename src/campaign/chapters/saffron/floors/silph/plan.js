import { G } from '../../../../../state.js';
import { plan, cardDoor, doorOpen, hasKey, N, S } from '../../layout/plan.js';
import { stairs } from '../../../../dungeons/kit.js';
import { FLOORS } from '../../../../dungeons/floors.js';

// Builds one added floor of Silph Co. on the chapter's plan() kit. Pure data, usable in Node.

export const ID = (s) => 'saff_fl_' + s;

/** A corridor 4 m wide between two rooms that face each other across a gap. `c` is its centre line. */
function corridor(a, b, c) {
  const [ax0, az0, ax1, az1] = a.r, [bx0, bz0, bx1, bz1] = b.r;
  if (ax1 <= bx0 || bx1 <= ax0) {
    const [l, r] = ax1 <= bx0 ? [a.r, b.r] : [b.r, a.r];
    c ??= (Math.max(az0, bz0) + Math.min(az1, bz1)) / 2;
    return { h: [l[2], c - 2, r[0], c + 2], axis: 'x' };
  }
  const [t, u] = az1 <= bz0 ? [a.r, b.r] : [b.r, a.r];
  c ??= (Math.max(ax0, bx0) + Math.min(ax1, bx1)) / 2;
  return { h: [c - 2, t[3], c + 2, u[1]], axis: 'z' };
}

/**
 * spec: {
 *   rooms: { id: [x0, z0, x1, z1, kind, extra?] },
 *   halls: [[a, b, c?, door?]],  door 'main' or 'side' puts a Card Key shutter in that corridor
 *   pads: [[a, b]],              as plan().pair takes them
 *   down: [room, x], up: [room, x],
 *   lift: [room, x],             on the room's north wall
 *   at: { name: [x, z, yaw] },   people and things to inspect; the scene keeps props off them
 *   finds: [[key, at, item, n?, hideText?]],
 *   places: [[key, at, name, sub]],
 * }
 */
export function floor(id, spec) {
  const no = FLOORS[id].level, key = (s) => ID(`${no}f_${s}`);
  const rooms = {};
  for (const [r, [x0, z0, x1, z1, kind, o]] of Object.entries(spec.rooms)) rooms[r] = { r: [x0, z0, x1, z1], kind, ...o };

  const halls = [], links = [], blocks = [];
  for (const [a, b, c, door] of spec.halls || []) {
    const { h, axis } = corridor(rooms[a], rooms[b], c);
    halls.push(h);
    const L = { a, b, at: [(h[0] + h[2]) / 2, (h[1] + h[3]) / 2], axis };
    if (door) {
      L.door = { ...cardDoor(key('door' + (blocks.length + 1)), L.at[0], L.at[1], axis), main: door === 'main' };
      blocks.push(L.door);
    }
    links.push(L);
  }
  const P = plan(rooms, halls);
  for (const [a, b] of spec.pads || []) P.pair(a, b);
  for (const p of P.pads) links.push({ a: p.from, b: p.dest, at: p.at, pad: p, one: true });

  const exit = ([r, x], south) => ({ at: [x, south ? rooms[r].r[3] - 0.6 : rooms[r].r[1] + 0.8], yaw: south ? N : S, r: south ? 1.4 : 1.5, back: south ? 2.8 : 3 });
  const down = exit(spec.down, true), up = exit(spec.up, false);
  const [lr, lx] = spec.lift, lz = rooms[lr].r[1];
  const at = { ...spec.at, lift: [lx, lz + 1.4] };

  /** The first pad or shut door between p and w, or null when the way is clear. */
  P.step = (p, w) => {
    const a = P.roomAt(p.x, p.z).id, b = P.roomAt(w.x, w.z).id;
    if (a === b) return null;
    const first = new Map([[a, null]]), q = [a];
    while (q.length) {
      const n = q.shift();
      if (n === b) return first.get(n);
      for (const L of links) {
        const m = L.a === n ? L.b : !L.one && L.b === n ? L.a : null;
        if (!m || first.has(m)) continue;
        first.set(m, first.get(n) || (L.pad || (L.door && !doorOpen(L.door)) ? L : null));
        q.push(m);
      }
    }
    return null;
  };
  // Navigation runs through shut doors here, so a walker bumps into them from either side.
  P.via = (w, p) => {
    // An objective computed before a hop may still name the pad just taken.
    const stale = w.goal && w.goal.area === id ? w.goal : null, to = stale || w;
    const L = P.step(p, to);
    if (L) return (L.wp ||= { area: id, x: L.at[0], z: L.at[1], r: L.pad ? 0.6 : 0 });
    if (!stale) return null;
    const q = Object.values(G.area.camp?.portals || {}).find((o) => o.x === stale.x && o.z === stale.z);
    return q ? (q.wp ||= { x: q.x, z: q.z, portal: q }) : stale;
  };
  P.links = links;
  P.ways = [down.at, up.at];
  P.mainDoor = blocks.find((b) => b.main) || null;

  const def = {
    name: 'Silph Co.', biome: 'office', style: 'office', center: 'saff_center', pockets: true, spotLook: 'meadow',
    cam: { pitch: 0.95, dist: 15, maxDist: 20, maxYaw: 0.5, minPitch: 0.6 },
    ground: P.ground, pads: P.pads, via: P.via, plan: P, music: 'hideout',
    exits: stairs(id, down, up),
    liftAt: [lx, lz + 3, 0],
    blocks,
    finds: (spec.finds || []).map(([k, pos, item, n = 1, text]) => ({ id: key(k), at: pos, item, n, ...(text ? { hide: 'crate', text } : {}) })),
    places: (spec.places || []).map(([k, pos, name, sub]) => ({ id: key(k), at: pos, r: 4, name, sub, kind: 'hidden' })),
    at, key,
  };
  return def;
}

/** Under the autopilot, swipe the Card Key at a main-path door from whichever side it is met. */
export function autoDoor(api, id, b) {
  api.trigger(id, (p) => api.auto && hasKey() && !doorOpen(b) && Math.hypot(p.x - b.at[0], p.z - b.at[1]) < 3.2
    && (() => api.G.campaign.useBlock(G.area.camp.blocks.find((q) => q.id === b.id))));
}
