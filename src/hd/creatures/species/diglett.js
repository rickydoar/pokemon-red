// Diglett: a smooth brown dome with a pink nose, poking out of a mound of loose earth.
import { burrower, dig } from '../families/marowak.js';

const { C, act, st } = dig;

const wind = { rise: -0.45, lean: -0.3, nod: -0.1, swell: 0.15, angry: 1, quake: 0.6 };
const strike = { rise: 0.9, lean: 0.95, nod: -0.15, swell: -0.12, angry: 1, quake: 1 };
const inhale = { rise: -0.35, lean: -0.4, nod: -0.25, swell: 0.3, angry: 0.8, glow: 0.4, quake: 0.5 };
const exhale = { rise: 0.6, lean: 0.6, nod: -0.1, swell: -0.1, angry: 1, glow: 0.5, shake: 0.6, quake: 1.2 };
const atk = act(0.75, 0.55, wind, strike, [[0.68, { ...strike, rise: 0.7, lean: 0.85, quake: 0.4 }]]);
const sht = act(1.0, 0.8, inhale, exhale, [[0.78, { ...exhale, lean: 0.5, shake: 0.35, quake: 0.8 }]], [0.28, 0.4]);
const hit = { rise: -0.3, lean: -0.6, side: 0.25, nod: -0.2, swell: 0.2, hurt: 1, quake: 0.6 };
const ko = { down: 1, rise: -0.2, lean: 0.3, side: 1.4, nod: 0.2, blink: 1, swell: 0.1 };
const land = { rise: -0.4, swell: 0.25, happy: 1, blush: 1, wig: 0.6, quake: 0.4 };
const pop = { rise: 0.9, swell: -0.18, lean: -0.1, nod: -0.2, happy: 1, blush: 1, wig: 1, quake: 0.6 };
const guard = { rise: -0.8, lean: 0.1, nod: 0.1, swell: 0.15, angry: 1, blink: 0.3, quake: 0.3 };
const charge = { rise: -0.3, lean: 0.2, swell: 0.2, angry: 1, glow: 0.5, shake: 0.5, quake: 1 };
const peek = (s) => ({ rise: 0.5, side: 0.55 * s, nod: -0.2, lean: -0.1, angry: 0.3, look: -0.3 * s, swell: -0.05 });

const clips = {
  intro: C(1.3, [
    [0, { rise: -1.6, blink: 1, quake: 1.2 }], [0.14, { rise: -1.5, blink: 1, quake: 1.4 }],
    [0.32, { rise: 1.0, swell: -0.2, lean: -0.15, nod: -0.2, wide: 1, quake: 1.2 }, 'out'],
    [0.45, { rise: -0.3, swell: 0.25, angry: 0.6, quake: 0.6 }, 'in'],
    [0.6, { rise: 0.45, lean: 0.25, nod: -0.15, angry: 1, shake: 0.5, quake: 0.8 }, 'back'],
    [0.82, { rise: 0.35, lean: 0.2, nod: -0.1, angry: 1, shake: 0.3, quake: 0.4 }], [1, {}],
  ]),
  attack: atk.slow, shoot: sht.slow,
  charge: C(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, rise: 0.2, glow: 1, shake: 1, quake: 1.6, swell: 0.3 }], [1, {}]]),
  hit: C(0.6, [[0, { ...hit, swell: 0.3 }], [0.2, hit, 'out'], [0.55, { rise: -0.15, lean: 0.15, side: -0.1, angry: 0.7, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: C(1.1, [[0, hit], [0.22, { ...hit, rise: 0.1, hurt: 0.7, blink: 0.5 }, 'out'], [0.45, { down: 0.4, rise: 0.1, side: -0.4, blink: 0.8, twirl: 0.6 }], [0.75, ko, 'in'], [0.86, { ...ko, rise: -0.28, quake: 0.6 }, 'out'], [1, ko]], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3, quake: 0.8 }, 'back'], [0.75, guard], [1, {}]]),
  happy: C(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...pop, side: 0.3 }, 'out'], [0.46, land, 'in'], [0.64, { ...pop, side: -0.3 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: C(1.2, [[0, {}], [0.18, peek(1), 'back'], [0.38, peek(-1)], [0.58, peek(1)], [0.78, peek(-1)], [1, {}]]),
};

const fidgets = [
  // duck out of sight and pop back up looking elsewhere
  C(3.0, [[0, {}], [0.12, { rise: -1.6, quake: 0.8, blink: 1 }, 'in'], [0.4, { rise: -1.6, look: 0.9, quake: 0.5, blink: 1 }], [0.52, { rise: -0.7, look: 0.9, wide: 0.5 }, 'out'], [0.68, { rise: -0.7, look: -0.6 }], [0.8, { rise: 0.4, look: 0, swell: -0.1, quake: 0.5 }, 'back'], [1, {}]]),
  // look around
  C(2.6, [[0, {}], [0.2, { rise: 0.4, look: 0.9, side: -0.1 }], [0.45, { rise: 0.4, look: 0.9, side: -0.1 }], [0.65, { rise: 0.3, look: -0.9, side: 0.1 }], [0.85, { rise: 0.3, look: -0.9 }], [1, {}]]),
  // shake off the dirt
  C(1.4, [[0, {}], [0.15, { rise: 0.2, wig: 1.6, blink: 1, quake: 0.8 }], [0.7, { rise: 0.2, wig: 1.4, blink: 1, quake: 0.6 }], [0.85, { happy: 1 }], [1, {}]]),
  // curious tilt
  C(2.2, [[0, {}], [0.25, { rise: 0.5, side: 0.45, lean: 0.2, wide: 0.6 }, 'back'], [0.7, { rise: 0.5, side: 0.45, lean: 0.2 }], [1, {}]]),
];

export default burrower({
  id: 'diglett', size: 0.8, height: 1.0, radius: 0.55, center: 0.48,
  cols: [{ r: 0.37, top: 1.0 }],
  mound: { rx: 0.64, rz: 0.62, h: 0.22, clods: 12, clod: 0.115, stones: 12, stone: 0.06, seed: 5 },
  nu: 48, nv: 18, nb: 16, tris: 7500,
  anim: {
    battle: st({ rise: 0.1, lean: 0.12, angry: 0.5 }),
    windup: st(wind), strike: st({ ...strike, rise: 0.5, lean: 0.6 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
