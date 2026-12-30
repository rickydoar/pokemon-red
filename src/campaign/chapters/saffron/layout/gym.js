import { plan, N, S } from './plan.js';

// Saffron Gym: separate islands floating in a starry void, joined only by warp tiles.
// The true path runs gate -> moon -> comet -> eye -> star -> sanctum. Each island carries a `sigil`.

const isle = (x, z, r, o = {}) => ({ c: [x, z, r], ...o });
const R = {
  gate: isle(0, 34, 7.5, { sigil: 'gate', name: 'Threshold' }),
  moon: isle(-22, 26, 7, { sigil: 'moon', name: 'Moon Chamber' }),
  comet: isle(-24, 4, 7, { sigil: 'comet', name: 'Comet Chamber' }),
  eye: isle(0, 10, 7.5, { sigil: 'eye', name: 'Chamber of Sight' }),
  star: isle(23, 4, 7, { sigil: 'star', name: 'Star Chamber' }),
  mirror: isle(22, 26, 7, { sigil: 'mirror', name: 'Mirror Chamber' }),
  dream: isle(-22, -18, 6, { sigil: 'dream', name: 'Dreaming Hollow' }),
  secret: isle(24, -18, 5, { sigil: 'secret', name: 'The Unseen Room' }),
  sanctum: isle(0, -18, 12, { sigil: 'sun', name: "Sabrina's Sanctum" }),
};
for (const k in R) R[k].isle = k;
export const GYM = plan(R);
export const PATH = ['gate', 'moon', 'comet', 'eye', 'star', 'sanctum'];

/** A point on island `id`, `a` degrees clockwise from north, `d` metres in from the rim. */
export const on = (id, a, d = 2.2) => { const o = GYM.rooms[id], t = (a * Math.PI) / 180, r = o.rad - d; return [+(o.x + Math.sin(t) * r).toFixed(2), +(o.z - Math.cos(t) * r).toFixed(2)]; };
const at = (id, dx, dz, yaw = S) => [GYM.rooms[id].x + dx, GYM.rooms[id].z + dz, yaw];

// true path
GYM.pair(on('gate', 300), on('moon', 135), { main: true });
GYM.pair(on('moon', 330), on('comet', 180), { main: true });
GYM.pair(on('comet', 60), on('eye', 240), { main: true });
GYM.pair(on('eye', 60), on('star', 240), { main: true });
GYM.pair(on('star', 330), on('sanctum', 180, 2.4), { main: true });
// side paths: a loop through the mirrors, a dead end, a way back and one secret
GYM.pair(on('gate', 60), on('mirror', 225));
GYM.pair(on('mirror', 330), on('moon', 60));
GYM.pair(on('comet', 300), on('dream', 180));
GYM.one(on('eye', 320), { at: on('gate', 0), land: [0, 31] });
GYM.one(on('star', 120), { at: on('moon', 240), land: [-23, 29.5] });
GYM.pair(on('dream', 60), on('secret', 200), { secret: true });
// opens after Sabrina is beaten
GYM.pair(on('sanctum', 250), on('gate', 240), { needs: 'sabrina', shortcut: true });

export const AT = {
  guide: at('gate', 3.2, 3.5, -0.8),
  t1: at('moon', -1.5, 1, 1.6),
  t2: at('eye', 0, -1.5, -0.6),
  t3: at('star', 1.5, -1, -1.2),
  lost: at('mirror', 1, 0, -0.8),
  t4: at('comet', 2.6, 2, -1.2),
  sabrina: at('sanctum', 0, -4, S),
};

export default {
  name: 'Saffron Gym', sub: 'Leader Sabrina, master of the mind', biome: 'psychic', music: 'gym', center: 'saff_center',
  pockets: true, wide: true, ground: GYM.ground, pads: GYM.pads, via: GYM.via, plan: GYM, spotLook: 'cave',
  shell: { bg: 0x0c0820, floor: 0x3a2c60, wall: 0x5a4890, trim: 0xd8b040 },
  cam: { pitch: 0.62, dist: 14, minPitch: 0.4, maxYaw: 0.5, maxDist: 20 },
  exits: { saff_gym: { at: [0, 40.6], yaw: N, r: 1.3, back: 2.4, reach: 2, label: 'Leave the Gym' } },
  places: [{ id: 'saff_unseen', at: [24, -18], r: 5, kind: 'hidden', name: 'The Unseen Room', sub: 'A thought Sabrina set aside' }],
  finds: [
    { id: 'saff_f_dream', at: [-25, -20], item: 'ether', n: 2, hide: 'crystal', biome: 'cave' },
    { id: 'saff_f_unseen', at: [25.5, -20], item: 'rarecandy', n: 2, hide: 'crystal', biome: 'cave', text: 'The crystal hums your name and lets go of its prize.' },
  ],
};
