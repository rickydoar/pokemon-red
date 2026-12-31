import { clip, NEUTRAL, CH } from '../../hd/creatures/kit/clips.js';

// Poses for the block body, sampled by the creature kit. Kit channels keep their meaning
// (`mouth` opens the seam in the column); these are added:
//   glitch  slice displacement, jitter and tearing      burst   blocks fly apart
//   spread  gaps open between blocks (< 0 packs them)   wave    slices sway in sequence
//   twistS  slices spiral                               arm     the lower step thrusts forward
//   lift    the lower step rises                        shield  fragments form a wall in front
//   orbit   fragments circle the body                   reach   fragments drift outward
//   build   1 scattered .. 0 assembled                  fall    collapse into a heap
//   drain   color drains away                           recoil  a ripple runs through the slices
const EXTRA = { glitch: 0, burst: 0, spread: 0, wave: 0, twistS: 0, arm: 0, lift: 0, shield: 0, orbit: 0, reach: 0, build: 0, fall: 0, drain: 0, recoil: 0 };
export const ZERO = { ...NEUTRAL, ...EXTRA };
export const CHANNELS = [...CH, ...Object.keys(EXTRA)];

function mk(dur, keys, extra) {
  const c = clip(dur, keys.map(([t, o, e]) => [t, Object.fromEntries(Object.entries(o).filter(([k]) => !(k in EXTRA))), e]), extra);
  c.keys.forEach((k, i) => { for (const ch in EXTRA) k.p[ch] = keys[i][1][ch] || 0; });
  return c;
}
export function sampleAll(c, k, out) {
  const K = c.keys; let i = 0; while (i < K.length - 2 && k > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], t = b.e(Math.max(0, Math.min(1, (k - a.t) / Math.max(1e-5, b.t - a.t))));
  for (const ch of CHANNELS) out[ch] = a.p[ch] + (b.p[ch] - a.p[ch]) * t;
  return out;
}

export const BATTLE = { lean: 0.05, glitch: 0.12, arm: 0.12, spread: 0.1, reach: 0.1 };
export const WINDUP = { z: -0.08, lean: -0.14, sq: 0.08, spread: -0.6, arm: -0.5, glitch: 0.3, reach: -0.4 };
export const STRIKE = { z: 0.14, lean: 0.3, sq: -0.06, arm: 1, mouth: 0.6, glitch: 0.5, spread: 0.4, reach: 0.6 };

const roar = { lean: -0.14, hp: -0.15, sq: -0.06, mouth: 0.9, spread: 0.6, reach: 0.9, lift: 0.6, glitch: 0.6, glow: 0.5, shake: 0.5 };
const wind = { z: -0.12, lean: -0.18, twist: 0.4, sq: 0.1, arm: -0.7, lift: 0.3, spread: -0.6, glitch: 0.35, reach: -0.4 };
const strike = { z: 0.22, lean: 0.36, twist: -0.35, sq: -0.08, arm: 1.5, lift: 0.6, spread: 0.5, mouth: 0.6, glitch: 0.9, reach: 0.8, glow: 0.3 };
const follow = { ...strike, z: 0.16, arm: 1.2, glitch: 0.5, mouth: 0.3 };
const inhale = { z: -0.08, lean: -0.24, hp: -0.15, sq: 0.06, spread: 0.4, mouth: 0.35, glow: 0.6, glitch: 0.3, reach: -0.5, orbit: 0.6 };
const exhale = { z: 0.06, lean: 0.12, hp: -0.25, sq: -0.05, spread: 0.5, mouth: 1.3, glow: 0.8, glitch: 0.8, shake: 0.6, reach: 0.9, recoil: 1 };
const spent = { ...exhale, z: 0.03, shake: 0.35, glitch: 0.55, mouth: 1.1 };
const charge = { y: -0.05, lean: 0.16, sq: 0.12, spread: -1, glow: 1, shake: 1, glitch: 0.9, orbit: 1, reach: -0.8, mouth: 0.45, twistS: 0.4 };
const hit = { z: -0.12, lean: -0.28, hr: 0.2, sq: 0.06, mouth: 0.4, burst: 1, glitch: 1.1, reach: 1.2 };
const guard = { y: -0.04, z: -0.06, lean: 0.08, sq: 0.12, spread: -1, shield: 1, glow: 0.3, arm: 0.3 };
const land = { sq: 0.14, lift: 0.2, spread: -0.5, wave: 0.4, orbit: 0.6 };
const cheer = { y: 0.16, sq: -0.1, lean: -0.1, mouth: 0.5, lift: 1, spread: 0.8, reach: 0.8, orbit: 1, wave: 0.8, glow: 0.6, twistS: 0.5 };
const jeer = { lean: -0.16, hp: -0.15, hr: 0.25, side: 0.1, lift: 1, arm: 0.6, mouth: 0.4, wave: 1, glitch: 0.4, reach: 0.5 };
const ko = { fall: 1, drain: 0.6 };

export const CLIPS = {
  intro: mk(1.3, [[0, { build: 1, glitch: 1 }], [0.45, { build: 0, glitch: 0.7, sq: 0.14, spread: -0.5 }, 'lin'],
    [0.6, { ...roar, y: 0.06 }, 'back'], [0.8, { ...roar, shake: 0.25, glitch: 0.35 }], [1, {}]]),
  attack: mk(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, follow], [1, {}]]),
  shoot: mk(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, spent], [1, {}]]),
  charge: mk(1.1, [[0, {}], [0.25, { ...charge, glow: 0.4, shake: 0.4, glitch: 0.35, spread: 0.6, twistS: -0.3, reach: 0.2 }, 'out'], [0.85, charge], [1, {}]]),
  hit: mk(0.6, [[0, { ...hit, burst: 0.5 }], [0.22, hit, 'out'], [0.6, { z: -0.03, lean: 0.08, burst: 0.1, glitch: 0.6 }], [1, {}]], { scaled: true }),
  faint: mk(1.1, [[0, { ...hit, burst: 0.4 }], [0.2, { ...hit, burst: 0.45, roll: 0.06, glitch: 1.4, drain: 0.15 }, 'out'],
    [0.3, { fall: 0.1, glitch: 1.2, drain: 0.25, burst: 0.25, roll: -0.04 }], [0.92, { ...ko, glitch: 0.3 }, 'lin'], [1, ko]], { hold: true }),
  guard: mk(0.9, [[0, {}], [0.2, { ...guard, glitch: 0.4 }, 'back'], [0.4, guard], [0.78, { ...guard, glow: 0.15 }], [1, {}]]),
  happy: mk(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2, twistS: -0.5 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: mk(1.2, [[0, {}], [0.2, jeer, 'back'], [0.4, { ...jeer, hr: -0.22, side: -0.1, lift: 0.4, arm: 1, mouth: 0.7, twistS: 0.35 }], [0.6, { ...jeer, twistS: -0.35, glitch: 0.7 }], [0.8, { lean: -0.08, wave: 0.4, lift: 0.3 }], [1, {}]]),
};
export const FAST = {
  attack: mk(0.55, [[0, wind], [0.25, strike, 'snap'], [0.55, follow], [1, {}]]),
  shoot: mk(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.7, spent], [1, {}]]),
};
export const FIDGETS = {
  look: mk(2.2, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.12, twistS: 0.3 }], [0.45, { hyaw: 0.6, hr: 0.12, twistS: 0.3 }], [0.65, { hyaw: -0.5, hr: -0.1, twistS: -0.3, glitch: 0.3 }], [0.85, { hyaw: -0.5, twistS: -0.3 }], [1, {}]]),
  stretch: mk(1.8, [[0, {}], [0.3, { spread: 1.4, sq: -0.08, lean: -0.12, mouth: 0.6, reach: 0.8, lift: 0.6 }], [0.6, { spread: 1.6, sq: -0.08, lean: -0.12, mouth: 0.5, reach: 0.8, lift: 0.6, shake: 0.3 }], [0.75, { sq: 0.1, spread: -0.5, glitch: 0.5 }, 'in'], [1, {}]]),
  scratch: mk(1.2, [[0, {}], [0.15, { glitch: 1.2, burst: 0.25, shake: 0.5 }, 'snap'], [0.45, { glitch: 1, wave: 1, hr: 0.2 }], [0.7, { glitch: 0.6, hr: -0.15, wave: 0.5 }], [1, {}]]),
  hop: mk(1.1, [[0, {}], [0.2, { sq: 0.12, spread: -0.5 }, 'out'], [0.5, { y: 0.14, sq: -0.08, spread: 0.6, twistS: 0.6, reach: 0.6 }, 'out'], [0.75, { sq: 0.1 }, 'in'], [1, {}]]),
};
