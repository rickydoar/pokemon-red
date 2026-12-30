import { N, S, box, toward, useHook } from '../util.js';

// Cinnabar Gym: four quiz chambers climbing north to Blaine's dais, each sealed by a furnace door.

const DOORS = [[-5, 16], [5, 4], [-5, -8], [0, -20]];
export const GYM = {
  enter: [0, 27],
  guide: toward(4, 24, 0, 25),
  blaine: [0, -31, S],
  dais: [0, -31, 5],
  // chambers [x0, z0, x1, z1], south to north; the last is Blaine's
  rooms: [[-10, 17, 10, 28], [-10, 5, 10, 15], [-10, -7, 10, 3], [-10, -19, 10, -9], [-11, -36, 11, -21]],
  quiz: DOORS.map(([x, z], i) => {
    const side = x > 0 ? -1 : 1;
    return {
      i, door: [x, z], flag: 'cin_quiz' + (i + 1), trainer: 'cin_g' + (i + 1),
      machine: [x + side * 4.2, z + 2.2],
      foe: toward(x ? -x * 1.1 : -6, z + 6.5, x, z + 7),
    };
  }),
};

export default {
  name: 'Cinnabar Gym', sub: "Blaine's hall of fire and riddles", biome: 'volcano', music: 'gym', style: 'gym', wide: true,
  shell: { floor: 0x5a4a48, wall: 0x7a5a50, trim: 0x2e2224, bg: 0x1a0c0a, height: 4 },
  env: { sunDir: [-0.4, 0.85, 0.4], sunColor: 0xffd0a0, sunPower: 1.9, ambSky: [0.55, 0.42, 0.42], ambGround: [0.6, 0.3, 0.18], charFill: [0.25, 0.2, 0.18], bloom: 1.3, vignette: 0.1 },
  cam: { pitch: 0.72, dist: 13, minPitch: 0.5, maxYaw: 0.45, maxDist: 18 },
  ground: [...GYM.rooms.map((r) => box(...r)), ...DOORS.map(([x, z]) => box(x - 2, z - 1.5, x + 2, z + 1.5))],
  exits: { cin_gym: { at: GYM.enter, yaw: N, back: 2.5, r: 1.4, reach: 2.2, label: 'Leave' } },
  blocks: GYM.quiz.map((q) => ({ id: 'cin_gd' + (q.i + 1), kind: 'gate', at: q.door, r: 1.6, box: [2.4, 0.5], until: q.flag, quiz: q.i, label: 'Inspect furnace door', use: useHook('gymDoor') })),
  solids: GYM.quiz.map((q) => [q.machine[0], q.machine[1], 0.7, 0.5]),
};
