// Dugtrio: three Diglett of different heights sharing one mound of earth.
import { burrower, dig } from '../families/marowak.js';

const { C, act, st } = dig;

// Heads: 0 tall (back), 1 medium (right side, -X), 2 short (left side, +X).
const wind = { rise: -0.4, r0: -0.1, lean: -0.3, nod: -0.1, swell: 0.15, angry: 1, quake: 0.6 };
const strike = { rise: 0.5, r0: 0.4, r1: 0.3, r2: -0.2, lean: 0.7, nod: -0.1, swell: -0.1, angry: 1, quake: 1 };
const atk = act(0.8, 0.6, wind, strike, [
  [0.6, { ...strike, r0: -0.3, r1: -0.2, r2: 0.9, lean: 0.75 }, 'snap'],
  [0.75, { ...strike, r0: 0.1, r1: 0.2, r2: 0.4, lean: 0.55, quake: 0.4 }],
]);
const inhale = { rise: -0.35, lean: -0.4, nod: -0.25, swell: 0.3, angry: 0.8, glow: 0.4, quake: 0.6 };
const exhale = { rise: 0.5, lean: 0.45, nod: -0.15, w1: 0.25, w2: -0.25, swell: -0.1, angry: 1, glow: 0.5, shake: 0.6, quake: 1.4 };
const sht = act(1.0, 0.8, inhale, exhale, [[0.78, { ...exhale, lean: 0.38, shake: 0.35, quake: 1 }]], [0.28, 0.4]);
const hit = { rise: -0.3, r1: -0.15, lean: -0.6, side: 0.2, w1: 0.3, w2: -0.3, nod: -0.2, swell: 0.2, hurt: 1, quake: 0.6 };
const ko = { down: 1, rise: -0.3, r0: -0.15, lean: 0.35, w0: 1.0, w1: 1.3, w2: -1.3, nod: 0.25, blink: 1, swell: 0.1 };
const wave = (i) => ({ rise: -0.25, ['r' + i]: 1.2, w1: i === 1 ? 0.3 : 0, w2: i === 2 ? -0.3 : 0, w0: i === 0 ? 0.15 : 0, nod: -0.15, happy: 1, blush: 1, quake: 0.5 });
const guard = { rise: -0.7, r0: -0.2, lean: 0.1, w1: -0.2, w2: 0.25, nod: 0.1, swell: 0.12, angry: 1, blink: 0.3, quake: 0.3 };
const charge = { rise: -0.3, lean: 0.2, swell: 0.2, angry: 1, glow: 0.5, shake: 0.5, quake: 1.2 };
const sway = (s) => ({ rise: 0.3, side: 0.5 * s, r1: 0.4 * s, r2: -0.4 * s, nod: -0.2, lean: -0.1, angry: 0.4, look: -0.3 * s });

const clips = {
  intro: C(1.4, [
    [0, { rise: -1.6, blink: 1, quake: 1.4 }], [0.1, { rise: -1.6, blink: 1, quake: 1.5 }],
    [0.22, { rise: -1.6, r1: 2.4, wide: 1, quake: 1.2 }, 'out'],
    [0.32, { rise: -1.6, r1: 1.8, r2: 2.4, wide: 1, quake: 1.2 }, 'out'],
    [0.44, { rise: 0.2, r0: 0.8, swell: -0.15, wide: 1, quake: 1.2 }, 'out'],
    [0.6, { rise: 0.4, lean: 0.25, nod: -0.15, w1: 0.25, w2: -0.25, angry: 1, shake: 0.5, quake: 0.8 }, 'back'],
    [0.82, { rise: 0.3, lean: 0.2, nod: -0.1, w1: 0.2, w2: -0.2, angry: 1, shake: 0.3, quake: 0.4 }], [1, {}],
  ]),
  attack: atk.slow, shoot: sht.slow,
  charge: C(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, rise: 0.25, w1: 0.2, w2: -0.2, glow: 1, shake: 1, quake: 1.8, swell: 0.3 }], [1, {}]]),
  hit: C(0.6, [[0, { ...hit, swell: 0.3 }], [0.2, hit, 'out'], [0.55, { rise: -0.15, lean: 0.15, side: -0.1, angry: 0.8, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: C(1.1, [[0, hit], [0.22, { ...hit, rise: 0.1, hurt: 0.7, blink: 0.5 }, 'out'], [0.45, { down: 0.4, side: -0.3, blink: 0.8, twirl: 0.7, r2: -0.4 }], [0.75, ko, 'in'], [0.86, { ...ko, rise: -0.38, quake: 0.6 }, 'out'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3, quake: 0.8 }, 'back'], [0.75, guard], [1, {}]]),
  happy: C(1.5, [[0, {}], [0.14, wave(1), 'out'], [0.3, wave(0), 'out'], [0.46, wave(2), 'out'], [0.58, { rise: -0.35, swell: 0.2, happy: 1, blush: 1 }, 'in'], [0.72, { rise: 0.8, swell: -0.15, w1: 0.35, w2: -0.35, nod: -0.2, happy: 1, blush: 1, wig: 0.8, quake: 0.6 }, 'out'], [0.86, { rise: -0.2, swell: 0.15, happy: 1, blush: 1 }, 'in'], [1, {}]]),
  taunt: C(1.2, [[0, {}], [0.18, sway(1), 'back'], [0.38, sway(-1)], [0.58, sway(1)], [0.78, sway(-1)], [1, {}]]),
};

const fidgets = [
  // a wave passing through the three heads
  C(2.2, [[0, {}], [0.15, { r1: 0.8, r0: -0.2, r2: -0.2 }], [0.32, { r0: 0.8, r1: -0.2, r2: -0.2 }], [0.49, { r2: 0.8, r0: -0.2, r1: -0.2 }], [0.66, { r0: 0.7, r1: -0.2, r2: -0.2 }], [0.82, { r1: 0.5 }], [1, {}]]),
  // one ducks down while the others look for it
  C(3.0, [[0, {}], [0.12, { r2: -1.6, quake: 0.6 }, 'in'], [0.3, { r2: -1.6, look: 0.7, w0: -0.3, w1: -0.3 }], [0.55, { r2: -1.6, look: 0.6, w0: -0.3, w1: -0.3, nod: 0.2 }], [0.68, { r2: 0.9, look: 0.3, wide: 1, quake: 0.6 }, 'back'], [0.85, { r2: 0.2, happy: 1 }], [1, {}]]),
  // look around together
  C(2.6, [[0, {}], [0.2, { rise: 0.3, look: 0.8 }], [0.45, { rise: 0.3, look: 0.8 }], [0.65, { rise: 0.2, look: -0.8 }], [0.85, { rise: 0.2, look: -0.8 }], [1, {}]]),
  // shake off the dirt
  C(1.5, [[0, {}], [0.15, { rise: 0.2, wig: 1.3, blink: 1, quake: 0.9 }], [0.7, { rise: 0.2, wig: 1.1, blink: 1, quake: 0.6 }], [0.85, { happy: 1 }], [1, {}]]),
];

export default burrower({
  id: 'dugtrio', size: 1.3, height: 1.0, radius: 0.56, center: 0.48,
  cols: [
    { x: 0.05, z: -0.17, r: 0.225, top: 1.0, lean: [-0.02, 0.02], yaw: 0.02, angry: 0.25 },
    { x: -0.22, z: 0.1, r: 0.225, top: 0.8, lean: [0.02, 0.05], yaw: -0.1 },
    { x: 0.21, z: 0.15, r: 0.22, top: 0.67, lean: [0.04, -0.24], yaw: 0.12 },
  ],
  stretch: 0.9, mound: { rx: 0.6, rz: 0.55, z: 0.02, h: 0.18, clods: 15, clod: 0.1, stones: 16, stone: 0.055, seed: 11, inner: 0.9 },
  nu: 32, nv: 12, nb: 11, tris: 6500, res: 0.007,
  anim: {
    battle: st({ rise: 0.1, lean: 0.12, angry: 0.6 }),
    windup: st(wind), strike: st({ ...strike, rise: 0.4, lean: 0.55 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
