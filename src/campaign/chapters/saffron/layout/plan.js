import { G } from '../../../../state.js';

// Shared planning helpers for the Saffron chapter. Pure data, usable in Node.

export const PI = Math.PI, E = PI / 2, W = -PI / 2, N = PI, S = 0;

/** Flags of this chapter. `silph` and `sabrina` are the campaign steps. */
export const F = {
  arrived: 'saff_arrived',
  cardkey: 'saff_cardkey',
  rival: 'saff_rival',
  lapras: 'saff_lapras',
  laprasAsked: 'saff_lapras_asked',
  giovanni: 'saff_giovanni',
  freed: 'saff_freed',
  master: 'saff_karate',
  prize: 'saff_dojo_prize',
  gymIntro: 'saff_gym_intro',
  mime: 'saff_mime',
  quest: 'saff_parcels',
  questDone: 'saff_parcels_done',
  parcel: (i) => 'saff_parcel' + i,
};

export const has = (k) => !!G.S?.flags[k];
export const freed = () => has('silph');
export const hasKey = () => !!G.S?.bag.cardkey;

/** Rectangle from its corners. */
export const box = (x0, z0, x1, z1, o = {}) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2], ...o });

/**
 * A floor plan of named rooms. rooms: { id: { r: [x0, z0, x1, z1] | c: [x, z, r], isle, kind, ... } }.
 * Rooms sharing an `isle` are joined on foot; other isles are reached by warp pads only.
 */
export function plan(rooms, halls = []) {
  const R = {};
  for (const [id, q] of Object.entries(rooms)) {
    const o = { id, isle: q.isle || 'main', ...q };
    if (q.c) { [o.x, o.z, o.rad] = q.c; o.hw = o.hd = o.rad; o.shape = { disc: q.c }; o.b = [o.x - o.rad, o.z - o.rad, o.x + o.rad, o.z + o.rad]; }
    else { o.b = q.r; o.shape = box(...q.r); [o.x, o.z, o.hw, o.hd] = o.shape.rect; }
    o.shape.room = id; R[id] = o;
  }
  const list = Object.values(R);
  const dist = (o, x, z) => (o.rad ? Math.hypot(x - o.x, z - o.z) - o.rad : Math.max(o.b[0] - x, x - o.b[2], o.b[1] - z, z - o.b[3]));
  // Each corridor belongs to the room at one of its ends.
  const ends = halls.map((h) => {
    const [x0, z0, x1, z1] = h;
    return [h, list.find((o) => ((o.b[2] === x0 || o.b[0] === x1) && o.b[1] <= z0 && o.b[3] >= z1) || ((o.b[3] === z0 || o.b[1] === z1) && o.b[0] <= x0 && o.b[2] >= x1))];
  });
  const roomAt = (x, z) => {
    let best = list[0], d = 1e9;
    for (const o of list) { const e = dist(o, x, z); if (e < d) { d = e; best = o; } }
    if (d > 0) for (const [[x0, z0, x1, z1], o] of ends) if (o && x >= x0 && x <= x1 && z >= z0 && z <= z1) return o;
    return best;
  };
  const pads = [];
  // A corridor reaches a metre into the rooms at both ends, so the floor is continuous across the joint.
  const hall = ([x0, z0, x1, z1]) => {
    const ew = list.some((o) => o.b[2] === x0 && o.b[1] <= z0 && o.b[3] >= z1);
    return ew ? box(x0 - 1, z0, x1 + 1, z1, { hall: true }) : box(x0, z0 - 1, x1, z1 + 1, { hall: true });
  };

  // Landing spot beside a pad, toward the middle of its room.
  const land = (p) => {
    if (p.land) return p.land;
    const o = R[p.room], dx = o.x - p.at[0], dz = o.z - p.at[1], l = Math.hypot(dx, dz) || 1;
    return [+(p.at[0] + (dx / l) * 2.6).toFixed(2), +(p.at[1] + (dz / l) * 2.6).toFixed(2)];
  };
  const P = (v) => (Array.isArray(v) ? { at: v, room: roomAt(v[0], v[1]).id } : { room: roomAt(v.at[0], v.at[1]).id, ...v });
  /** One-way pad. Landing yaw -PI keeps the camera behind the player at yaw 0. */
  const one = (a, b, o = {}) => {
    const A = P(a), B = P(b), [x, z] = land(B);
    const p = { at: A.at, to: [x, z, -PI], r: 1.1, from: A.room, dest: B.room, ...o };
    pads.push(p); return p;
  };
  /** Two-way pair of pads. */
  const pair = (a, b, o = {}) => { one(a, b, o); one(b, a, o); };

  /** The pad to take next on the way from p to w, or null when w can be walked to. */
  const next = (p, w) => {
    const a = roomAt(p.x, p.z).isle, b = roomAt(w.x, w.z).isle;
    if (a === b) return null;
    const prev = new Map([[a, null]]), q = [a];
    while (q.length) {
      const n = q.shift();
      if (n === b) { let e = prev.get(n); while (e.prev) e = e.prev; return e.pad; }
      for (const pad of pads) {
        if (R[pad.from].isle !== n || (pad.needs && !has(pad.needs) && !G.S?.bag[pad.needs])) continue;
        const m = R[pad.dest].isle; if (prev.has(m)) continue;
        prev.set(m, { pad, prev: prev.get(n) }); q.push(m);
      }
    }
    return null;
  };

  return {
    rooms: R, list, pads, roomAt, one, pair, next,
    ground: [...list.map((o) => o.shape), ...halls.map(hall)],
    /** Hook for the objective arrow: point at the next pad when the target lies on another isle. */
    via(w, p) {
      syncNav(G.area);
      const pad = next(p, w); if (!pad) return null;
      return (pad.wp ||= { area: G.area.id, x: pad.at[0], z: pad.at[1], r: 0.6 });
    },
  };
}

export const doorOpen = (b) => has('b_' + b.id) || freed();

/** Keeps the navigation grid in step with the doors: it is cached, and closed doors cut it. */
export function syncNav(A) {
  if (!A || A.saffNav || !A.camp?.blocks.length) return;
  A.saffNav = true;
  for (const c of A.cols) c.passable = false;
  A.navBlocked = null;
  A.navKey = () => A.camp.blocks.reduce((k, b, i) => k | (doorOpen(b) ? 1 << i : 0), 0);
}

/** Where to stand to use each door from its near side: id -> [x, z]. */
export const DOORS = {};

/** A security shutter across a corridor 4 m wide. `axis` 'x' means the corridor runs east-west.
 *  The near side is south, or west for 'x'. */
export function cardDoor(id, x, z, axis = 'z') {
  DOORS[id] = axis === 'x' ? [x - 2, z] : [x, z + 2];
  return {
    id, kind: 'gate', card: true, at: [x, z], r: 2.2, box: [2.6, 0.5], yaw: axis === 'x' ? E : 0, until: 'silph', bump: true,
    name: 'Security door', label: 'Use card reader',
    async use(api, b) {
      if (!api.count('cardkey')) { api.sfx('debuff'); await api.say('', 'A heavy security shutter. The card reader blinks red.', 'It needs a Silph Co. Card Key.'); return false; }
      api.sfx('select'); api.sfx('buff');
      await api.say('', `${api.G.S.name} swiped the Card Key. The reader flashes green!`);
      api.event('door', b);
      await api.G.area.blockViews?.get(b)?.clear();
      return true;
    },
  };
}
