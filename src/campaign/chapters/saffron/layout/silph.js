import { plan, cardDoor, doorOpen, DOORS, E, W, N, S } from './plan.js';

// The three original floors of Silph Co.: 1F, 7F and 11F. The others are in ../floors/silph/. Each room has a `kind` that tells the scene how to furnish it.
// Corridors (`halls`) are 4 m wide; Card Key doors sit in their middle.

const common = (P, o) => ({
  biome: 'office', style: 'office', center: 'saff_center', pockets: true, spotLook: 'meadow',
  cam: { pitch: 0.95, dist: 15, maxDist: 20, maxYaw: 0.5, minPitch: 0.6 },
  ground: P.ground, pads: P.pads, via: P.via, plan: P,
  music: 'hideout',
  ...o,
});

/** Leads any waypoint to the main-path door while it is shut and the target lies beyond it. */
const gated = (P, id, beyond) => {
  let wp;
  return (w, p) => {
    const v = P.via(w, p);
    if (v || doorOpen({ id }) || !beyond.includes(P.roomAt(w.x, w.z).id) || beyond.includes(P.roomAt(p.x, p.z).id)) return v;
    return (wp ||= { x: DOORS[id][0], z: DOORS[id][1], r: 0.8 });
  };
};

// ---------- 1F: lobby, open office, security ----------
export const P1 = plan({
  lobby: { r: [-11, 8, 11, 24], kind: 'lobby' },
  hall: { r: [-28, -4, 28, 3], kind: 'hall' },
  office: { r: [-30, 8, -16, 22], kind: 'office' },
  canteen: { r: [16, 8, 30, 22], kind: 'canteen' },
  security: { r: [-30, -24, -14, -10], kind: 'security', isle: 'sec' },
  archive: { r: [-8, -22, 6, -10], kind: 'archive' },
  stairs: { r: [12, -24, 30, -10], kind: 'stairs' },
}, [[-2, 3, 2, 8], [-25, 3, -21, 8], [-16, 13, -11, 17], [21, 3, 25, 8], [-3, -10, 1, -4], [19, -10, 23, -4]]);
P1.pair([-27, 19], [-17, -13]);

export const AT1 = {
  desk: [0, 12, S],            // receptionist behind the front desk
  grunt1: [-6, 11, E],
  grunt2: [-18, 0, S],
  sci1: [16, -14, E],
  worker1: [-27, 11, 0.6],
  worker2: [26, 12, -0.6],
  cardkey: [-26, -21],
  board: [-9.5, 10],           // directory board
  lift: [10, -2.6],            // staff lift, working once the building is free
};

const silph1 = common(P1, {
  name: 'Silph Co.', sub: '1F · Lobby', via: gated(P1, 'saff_door1', ['stairs']), liftAt: [10, -1, 0],
  exits: {
    silph1: { at: [0, 23.4], yaw: N, r: 1.4, back: 2.6, label: 'Leave Silph Co.' },
    silph_up3: { at: [24, -23.2], yaw: S, r: 1.5, back: 3, stairs: true, label: 'Up to 2F' },
  },
  blocks: [cardDoor('saff_door1', 21, -7), cardDoor('saff_door2', -1, -7)],
  finds: [
    { id: 'saff_f_archive', at: [-5, -20], item: 'rarecandy', hide: 'crate', text: 'A box labelled "Misc. 1987" holds something shiny.' },
    { id: 'saff_f_canteen', at: [28, 20], item: 'hyperpotion', n: 2 },
  ],
});

// ---------- 7F: Research Wing ----------
export const P2 = plan({
  entry: { r: [-30, 8, -16, 22], kind: 'stairs' },
  labA: { r: [-30, -10, -14, 3], kind: 'lab' },
  servers: { r: [-10, 8, 4, 22], kind: 'servers' },
  meeting: { r: [-8, -10, 6, 3], kind: 'meeting' },
  vault: { r: [-28, -28, -16, -16], kind: 'vault' },
  labB: { r: [12, 6, 30, 22], kind: 'lab', isle: 'east' },
  gallery: { r: [17, -12, 25, 6], kind: 'gallery', isle: 'east' },
  care: { r: [0, -28, 12, -16], kind: 'care', isle: 'east' },
  lift: { r: [16, -28, 30, -16], kind: 'lift', isle: 'east' },
}, [[-25, 3, -21, 8], [-16, 13, -10, 17], [-5, 3, -1, 8], [-14, -5, -8, -1], [-24, -16, -20, -10], [19, -16, 23, -12], [12, -24, 16, -20], [17, 5, 25, 7]]);
P2.pair([3, -7], [15, 19]);

export const AT2 = {
  sci2: [-27, -6, E],
  grunt3: [-3, 12, S],
  grunt4: [27, 12, W],
  rival: [21, -7, S],
  carer: [4, -24, 0.4],
  lapras: [8, -24.5, -0.3],
  worker3: [-5, -7, 0.5],
  worker4: [-27, 11, 0.8],
  lift: [19.5, -26.6],
};

const silph2 = common(P2, {
  name: 'Silph Co.', sub: '7F · Research Wing', via: gated(P2, 'saff_door4', ['lift', 'care']), liftAt: [19.5, -25, 0],
  exits: {
    silph_up1: { at: [-23, 21.4], yaw: N, r: 1.4, back: 2.8, label: 'Down to 6F' },
    silph_up2: { at: [25, -27.2], yaw: S, r: 1.5, back: 3, stairs: true, label: 'Up to 8F' },
  },
  blocks: [cardDoor('saff_door3', -22, -13), cardDoor('saff_door4', 21, -14)],
  finds: [
    { id: 'saff_f_vault', at: [-25, -26], item: 'maxpotion', n: 2, hide: 'crate', text: 'A prototype crate. Inside, the good stuff.' },
    { id: 'saff_f_servers', at: [2, 20], item: 'thunderstone', hide: 'crate', text: 'A spare-parts bin hums faintly…' },
  ],
});

// ---------- 11F: President's Office ----------
export const P3 = plan({
  entry: { r: [-10, 12, 10, 24], kind: 'lift' },
  west: { r: [-30, 10, -16, 24], kind: 'exec' },
  east: { r: [16, 10, 30, 24], kind: 'lounge' },
  north: { r: [-30, -6, -14, 5], kind: 'exec' },
  padroom: { r: [-8, -6, 8, 6], kind: 'padroom' },
  safe: { r: [16, -6, 28, 5], kind: 'vault', isle: 'safe' },
  board: { r: [-14, -36, 14, -14], kind: 'board', isle: 'board' },
}, [[-16, 15, -10, 19], [10, 15, 16, 19], [-25, 5, -21, 10], [-14, -2, -8, 2]]);
P3.pair([0, -2], [0, -17]);
P3.pair([27, 21], [19, 2]);

export const AT3 = {
  grunt5: [-23, 14, E],
  sci3: [-27, -2, E],
  giovanni: [0, -27, S],
  president: [0, -32, S],
  secretary: [-6, 15, 0.5],
  worker5: [22, 13, -0.3],
  liftHome: [8, 20],           // express lift back to the street, working once the building is free
  lift: [3, 13.4],             // staff lift, in the existing lift bank
};

const silph3 = common(P3, {
  name: 'Silph Co.', sub: "11F · President's Office", liftAt: [3, 15, 0],
  exits: { silph_up10: { at: [0, 23.4], yaw: N, r: 1.4, back: 2.8, label: 'Down to 10F' } },
  blocks: [cardDoor('saff_door5', -11, 0, 'x')],
  finds: [
    { id: 'saff_f_safe', at: [25, -3], item: 'nugget', n: 2, hide: 'crate', text: 'The company petty cash. Nobody seems to be counting.' },
  ],
});

export default { silph1, silph2, silph3 };
