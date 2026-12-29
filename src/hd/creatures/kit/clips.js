// Generic pose channels shared by every kit creature. Offsets are in model units (about 1 tall).
export const NEUTRAL = {
  x: 0, y: 0, z: 0,          // whole body
  tilt: 0, spin: 0, roll: 0, // whole body rotation (tilt + forward)
  sq: 0,                     // squash + / stretch -
  hx: 0, hy: 0, hz: 0,       // hips, feet stay planted
  lean: 0, twist: 0, side: 0, // spine
  hp: 0, hyaw: 0, hr: 0,     // head (hp + looks down)
  upL: 0, upR: 0, fwL: 0, fwR: 0, bend: 0, // arms: raise, swing forward, elbow bend
  fzL: 0, fzR: 0, fyL: 0, fyR: 0, fx: 0,   // feet (front pair on quadrupeds)
  bz: 0, by: 0,              // hind feet
  flap: 0, fold: 0, beat: 0, // wings: raise, fold back, extra flapping
  tLift: 0, tCurl: 0, wag: 0, ear: 0,
  jaw: 0,                    // extra on top of mouth
  mouth: 0, blink: 0, angry: 0, happy: 0, hurt: 0, wide: 0, blush: 0,
  glow: 0, shake: 0, down: 0, puff: 0, aux: 0, aux2: 0,
};
export const CH = Object.keys(NEUTRAL);
const E = { io: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 4, in: (t) => t * t * t, lin: (t) => t, back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2 };

export function expand(o) {
  const r = {};
  for (const k in o) { if (k in NEUTRAL) r[k] = o[k]; else if (k + 'L' in NEUTRAL) { r[k + 'L'] = o[k]; r[k + 'R'] = o[k]; } else throw new Error('unknown channel ' + k); }
  return r;
}
/** clip(dur, [[t, pose, ease], ...], { hold, scaled }) */
export const clip = (dur, keys, extra = {}) => ({ dur, keys: keys.map(([t, o, e = 'io']) => ({ t, p: { ...NEUTRAL, ...expand(o) }, e: E[e] })), ...extra });
export function sample(c, k, out) {
  const K = c.keys; let i = 0; while (i < K.length - 2 && k > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], t = b.e(Math.max(0, Math.min(1, (k - a.t) / Math.max(1e-5, b.t - a.t))));
  for (const ch of CH) out[ch] = a.p[ch] + (b.p[ch] - a.p[ch]) * t;
  return out;
}

export const WINDUP = expand({ hz: -0.08, hy: -0.06, lean: -0.15, hp: 0.1, sq: 0.1, up: -0.1, fw: -0.5, bend: 0.5, angry: 1, flap: 0.5, tLift: 0.4, ear: -0.4, aux: -1 });
export const STRIKE = expand({ hz: 0.14, hy: -0.02, lean: 0.35, hp: -0.2, sq: -0.08, up: 0.4, fw: 1.1, angry: 1, mouth: 1, flap: -0.4, tLift: -0.2, ear: 0.3, aux: 1 });
export const BATTLE = expand({ hy: -0.03, lean: 0.1, hp: -0.08, up: 0.15, fw: 0.4, bend: 0.5, fzL: 0.05, fzR: -0.05, angry: 0.45, tLift: 0.2, wag: 0.3 });

const crouch = { hy: -0.07, lean: 0.25, hp: 0.1, sq: 0.12, fw: 0.2, bend: 0.5, fold: 0.4, ear: -0.4 };
const roar = { lean: -0.25, hp: -0.3, sq: -0.08, up: 0.7, fw: 0.1, bend: 0.4, mouth: 1, angry: 0.8, flap: 0.6, beat: 1, tLift: 0.5, wag: 1, ear: 0.4, puff: 0.5, aux: 1 };
const wind = { hz: -0.08, hy: -0.06, twist: -0.5, lean: -0.12, hyaw: 0.4, sq: 0.1, upR: 0.6, fwR: -0.6, fwL: 0.6, bend: 0.4, angry: 1, mouth: 0.3, flap: 0.6, tCurl: -0.6, ear: -0.5, aux: -1 };
const strike = { hz: 0.16, hy: -0.03, twist: 0.5, lean: 0.4, hyaw: -0.4, hp: -0.25, sq: -0.1, upR: 0.4, fwR: 1.4, fwL: -0.5, angry: 1, mouth: 1, fzL: 0.12, fyL: 0.04, flap: -0.5, tCurl: 0.8, ear: 0.4, aux: 1 };
const inhale = { hz: -0.06, hy: -0.04, lean: -0.3, hp: -0.3, sq: 0.08, up: 0.3, fw: -0.3, bend: 0.5, angry: 0.8, mouth: 0.3, puff: 1, flap: 0.5, glow: 0.5, ear: -0.3, aux: -1 };
const exhale = { hz: 0.08, hy: -0.04, lean: 0.3, hp: -0.25, sq: -0.05, up: 0.2, fw: -0.6, angry: 1, mouth: 1.1, flap: -0.3, beat: 0.6, glow: 0.6, tLift: 0.4, ear: -0.6, shake: 0.5, aux: 1 };
const hit = { z: -0.08, hz: -0.06, lean: -0.35, hp: -0.3, hr: 0.2, sq: 0.1, up: 0.5, fw: 0.5, hurt: 1, mouth: 0.7, flap: 0.5, ear: -0.8, tLift: -0.3 };
const cheer = { y: 0.18, sq: -0.1, lean: -0.15, hp: -0.2, up: 1.3, fw: 0.2, happy: 1, mouth: 0.9, blush: 1, flap: 0.6, beat: 1, wag: 1.5, tLift: 0.5, fy: 0.05, by: 0.05, ear: 0.5, aux: 1 };
const land = { hy: -0.06, sq: 0.14, up: 0.5, happy: 1, mouth: 0.6, blush: 1, wag: 1.5, ear: -0.3 };
const ko = { down: 1, blink: 1, mouth: 0.3, up: 0.2, ear: -0.8, flap: -0.3, fold: 0.5, tLift: -0.4, hp: 0.3 };

export const CLIPS = {
  intro: clip(1.3, [[0, { ...crouch, sq: 0.18, blink: 1 }], [0.14, { ...crouch, angry: 0.5 }], [0.28, { y: 0.14, sq: -0.12, lean: -0.15, hp: -0.2, up: 0.8, mouth: 0.8, angry: 0.6, flap: 0.6, fy: 0.05 }, 'out'], [0.4, { ...crouch, angry: 0.8 }, 'in'], [0.55, { ...roar, shake: 0.6 }, 'back'], [0.8, { ...roar, shake: 0.3 }], [1, {}]]),
  attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, { ...strike, hz: 0.12, mouth: 0.6 }], [1, {}]]),
  shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]),
  charge: clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, blink: 0.3, glow: 0.4, shake: 0.4, up: 0.2, fw: 0.6, bend: 1 }, 'out'], [0.8, { ...crouch, hy: -0.09, angry: 1, mouth: 0.4, glow: 1, shake: 1, up: 0.3, fw: 0.6, bend: 1, tLift: 0.6, beat: 0.8, aux: 1 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.3, roll: -0.06, hp: 0.4 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...crouch, hy: -0.08, hp: 0.25, up: 0.5, fw: 1.1, bend: 1.1, fold: 0.8, angry: 0.8, blink: 0.3, glow: 0.3 }, 'back'], [0.75, { ...crouch, hy: -0.08, hp: 0.25, up: 0.5, fw: 1.1, bend: 1.1, fold: 0.8, angry: 0.8, blink: 0.3 }], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.2, { lean: -0.2, hp: -0.25, hr: 0.2, upL: 0.6, fwL: 0.9, bend: 0.6, angry: 0.5, mouth: 0.5, wag: 1, flap: 0.4 }, 'back'], [0.4, { lean: -0.15, hp: -0.2, hr: -0.15, side: 0.1, upL: 0.8, fwL: 0.7, bend: 1, angry: 0.5, mouth: 0.7, wag: 1, flap: -0.2 }], [0.6, { lean: -0.2, hp: -0.25, hr: 0.2, side: -0.1, upL: 0.6, fwL: 0.9, bend: 0.6, angry: 0.5, mouth: 0.5, wag: 1, flap: 0.4 }], [0.8, { lean: -0.1, hp: -0.1, angry: 0.5 }], [1, {}]]),
};
export const FAST = {
  attack: clip(0.55, [[0, wind], [0.25, strike, 'snap'], [0.55, { ...strike, hz: 0.12, mouth: 0.6 }], [1, {}]]),
  shoot: clip(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.7, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]),
};
export const FIDGETS = [
  clip(2.2, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.15, twist: 0.15 }], [0.45, { hyaw: 0.6, hr: 0.15, twist: 0.15 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.1 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
  clip(1.8, [[0, {}], [0.3, { lean: -0.2, hp: -0.3, up: 1.1, sq: -0.08, blink: 1, mouth: 0.8, flap: 0.6, tLift: 0.4 }], [0.6, { lean: -0.22, hp: -0.3, up: 1.2, sq: -0.08, blink: 1, mouth: 0.6, flap: 0.6, shake: 0.3 }], [1, {}]]),
  clip(1.2, [[0, {}], [0.2, { side: 0.15, hr: 0.3, blink: 1, ear: 0.6, wag: 1 }], [0.4, { side: -0.15, hr: -0.3, blink: 1, ear: -0.6, wag: 1 }], [0.6, { side: 0.12, hr: 0.25, blink: 1, ear: 0.5, wag: 1 }], [0.8, { hr: -0.1 }], [1, {}]]),
];
