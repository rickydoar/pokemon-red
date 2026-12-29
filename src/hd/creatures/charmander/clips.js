// Pose channels. Every value is an offset from the neutral stance except where noted.
export const NEUTRAL = {
  y: 0, z: 0,                // whole-body offset
  tilt: 0,                   // whole-body pitch
  hx: 0, hy: 0, hz: 0,       // hip offset (feet stay planted)
  yaw: 0, roll: 0,           // hips
  lean: 0, twist: 0, side: 0, // spine + chest
  hp: 0, hyaw: 0, hr: 0,     // head: pitch (+down), yaw, roll
  sq: 0,                     // squash (+) / stretch (-)
                    // chest inflation
  // arms: el elevation, az azimuth (forward), bend, curl
  elL: -0.75, azL: 0.45, bdL: 0.35, cuL: 0.45,
  elR: -0.75, azR: 0.45, bdR: 0.35, cuR: 0.45,
  fxL: 0, fyL: 0, fzL: 0, fpL: 0,
  fxR: 0, fyR: 0, fzR: 0, fpR: 0,
  tLift: 0, tCurl: 0, tWag: 0, tStiff: 0,
  mouth: 0, blink: 0, angry: 0, happy: 0, hurt: 0, wide: 0, blush: 0, fire: 0,
  flare: 0, flame: 1, heat: 0, shake: 0, down: 0,
};
export const CH = Object.keys(NEUTRAL);

const E = {
  io: (t) => t * t * (3 - 2 * t),
  out: (t) => 1 - (1 - t) ** 3,
  snap: (t) => 1 - (1 - t) ** 4,
  in: (t) => t * t * t,
  lin: (t) => t,
  back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
};
// expand shorthands: el/az/bd/cu/fx/fy/fz/fp apply to both sides
const expand = (o) => {
  const r = { ...NEUTRAL };
  for (const k in o) {
    if (k in r) r[k] = o[k];
    else if (k + 'L' in r) { r[k + 'L'] = o[k]; r[k + 'R'] = o[k]; }
    else throw new Error('unknown channel ' + k);
  }
  return r;
};
const clip = (dur, keys, extra = {}) => ({ dur, keys: keys.map(([t, o, e = 'io']) => ({ t, p: expand(o), e: E[e] })), ...extra });

const crouch = { hy: -0.07, lean: 0.3, hp: -0.1, sq: 0.1, el: -0.9, az: 0.1, bd: 0.5 };
const roar = { hy: 0.0, lean: -0.25, hp: -0.3, sq: -0.08, el: 0.1, az: 0.3, bd: 0.6, cu: 0.2, mouth: 1, angry: 0.8, flare: 1, tLift: 0.5, tWag: 1 };

const KO = { tilt: 1.5, y: 0.14, z: -0.35, lean: 0.0, hp: -0.6, hyaw: 0.4, hr: 0.1, el: 0.3, az: 0.15, bd: 0.2, cu: 0.1, fy: 0.02, fz: -0.06, fx: 0.04, fp: 1.1, blink: 1, mouth: 0.25, flame: 0.35, down: 1, tStiff: 1 };

export const CLIPS = {
  intro: clip(1.4, [
    [0, { ...crouch, hy: -0.09, sq: 0.16, blink: 1, flame: 0.3, el: -1.0, az: 0.8 }],
    [0.12, { ...crouch, hy: -0.1, sq: 0.18, flame: 0.5, angry: 0.5 }],
    [0.26, { y: 0.16, sq: -0.14, lean: -0.15, hp: -0.25, el: 0.3, az: 0.2, fy: 0.05, fp: 0.5, mouth: 0.8, angry: 0.6, flare: 0.8, tLift: -0.3 }, 'out'],
    [0.38, { ...crouch, hy: -0.08, sq: 0.14, angry: 0.8, flare: 0.6, tLift: 0.3 }, 'in'],
    [0.52, { ...roar, fx: 0.03, shake: 0.6 }, 'back'],
    [0.8, { ...roar, fx: 0.03, shake: 0.4, lean: -0.22, hp: -0.3 }],
    [1, {}],
  ]),
  attack: clip(0.75, [
    [0, {}],
    [0.3, { hz: -0.08, hy: -0.06, yaw: -0.3, twist: -0.5, lean: -0.1, hyaw: 0.6, hp: 0.05, sq: 0.08, elR: 0.4, azR: -0.5, bdR: 0.5, cuR: 0.3, elL: -0.3, azL: 1.2, angry: 1, mouth: 0.3, tCurl: -0.6, fzL: 0.04 }, 'out'],
    [0.46, { hz: 0.16, hy: -0.03, yaw: 0.3, twist: 0.55, lean: 0.4, hyaw: -0.6, hp: -0.3, sq: -0.1, elR: -0.05, azR: 1.6, bdR: 0.1, cuR: 0.1, elL: -0.5, azL: -0.6, angry: 1, mouth: 1, flare: 0.6, tCurl: 0.8, tLift: 0.3, fzL: 0.14, fzR: 0.02, fyR: 0.03, fpR: 0.5 }, 'snap'],
    [0.64, { hz: 0.14, hy: -0.05, yaw: 0.35, twist: 0.6, lean: 0.42, hyaw: -0.65, hp: -0.3, sq: 0.04, elR: -0.3, azR: 1.7, bdR: 0.2, cuR: 0.15, elL: -0.4, azL: -0.7, angry: 1, mouth: 0.6, flare: 0.4, tCurl: 0.9, tLift: 0.2, fzL: 0.14 }, 'out'],
    [1, {}],
  ]),
  shoot: clip(1.0, [
    [0, {}],
    [0.3, { hz: -0.07, hy: -0.02, lean: -0.38, hp: -0.4, sq: -0.06, el: -0.2, az: -0.1, bd: 0.6, angry: 0.7, mouth: 0.15, fire: 1, flare: 0.7, tLift: 0.4 }, 'out'],
    [0.42, { hz: 0.1, hy: -0.05, lean: 0.42, hp: -0.42, sq: -0.05, el: -0.35, az: -0.7, bd: 0.2, cu: 0.1, angry: 1, mouth: 1.15, fire: 1, flare: 1, tLift: 0.5, fzL: 0.1, fzR: -0.05, shake: 0.5 }, 'snap'],
    [0.75, { hz: 0.06, hy: -0.05, lean: 0.36, hp: -0.38, el: -0.4, az: -0.6, bd: 0.25, cu: 0.1, angry: 1, mouth: 1.05, fire: 0.8, flare: 0.8, tLift: 0.4, fzL: 0.1, fzR: -0.05, shake: 0.4 }],
    [1, {}],
  ]),
  charge: clip(1.3, [
    [0, {}],
    [0.2, { hy: -0.09, lean: 0.35, hp: 0.15, sq: 0.12, el: -0.6, az: 1.0, bd: 0.9, cu: 0.9, fx: 0.04, blink: 0.6, angry: 1, tLift: -0.2, flare: 0.3, heat: 0.3 }, 'out'],
    [0.5, { hy: -0.1, lean: 0.4, hp: 0.2, sq: 0.14, el: -0.6, az: 1.05, bd: 1.0, cu: 1.0, fx: 0.04, blink: 0.8, angry: 1, tLift: 0.2, flare: 0.9, heat: 0.8, shake: 1 }],
    [0.62, { ...roar, fx: 0.04, el: 0.0, az: 0.3, bd: 0.8, flare: 1.5, heat: 1.2, shake: 1, sq: -0.12 }, 'snap'],
    [0.85, { ...roar, fx: 0.04, el: -0.05, az: 0.3, bd: 0.8, flare: 1.2, heat: 0.9, shake: 0.7 }],
    [1, {}],
  ]),
  hit: clip(0.6, [
    [0, { hz: -0.05, lean: -0.2, hp: -0.2, hurt: 1, mouth: 0.6, sq: 0.1 }],
    [0.14, { hz: -0.12, hy: -0.03, lean: -0.45, hp: -0.35, hr: 0.25, twist: 0.3, sq: 0.12, el: 0.15, az: 0.6, bd: 0.4, hurt: 1, mouth: 0.9, fyL: 0.06, fzL: 0.06, fpL: -0.4, tLift: -0.3, flame: 0.8 }, 'snap'],
    [0.45, { hz: -0.08, hy: -0.06, lean: 0.2, hp: 0.15, hr: -0.1, sq: 0.05, el: -0.6, az: 0.9, bd: 0.7, hurt: 1, mouth: 0.4, tLift: 0.3 }, 'out'],
    [0.7, { hz: -0.03, hy: -0.03, lean: 0.05, hyaw: 0.2, angry: 0.8 }],
    [1, {}],
  ], { scaled: true }),
  faint: clip(1.5, [
    [0, { hz: -0.05, lean: -0.25, hp: -0.3, hurt: 1, mouth: 0.7 }],
    [0.14, { hz: -0.08, lean: -0.3, hp: -0.3, hr: 0.3, side: 0.15, el: -0.1, az: 0.5, hurt: 1, mouth: 0.8, flame: 0.85 }, 'out'],
    [0.32, { hy: -0.04, lean: 0.1, hp: 0.15, hr: -0.3, side: -0.2, el: -1.1, az: 0.3, bd: 0.1, cu: 0.1, blink: 0.6, mouth: 0.4, flame: 0.7, tLift: -0.3 }],
    [0.46, { hy: -0.07, lean: 0.3, hp: 0.25, hr: 0.1, side: 0.1, el: -1.0, az: 0.6, bd: 0.1, cu: 0.1, blink: 1, mouth: 0.2, flame: 0.6, tLift: -0.4 }],
    [0.7, { ...KO, sq: 0.12, flame: 0.45 }, 'in'],
    [0.8, { ...KO, tilt: 1.38, y: 0.17, fy: 0.06, hp: -0.7, el: 0.45, flame: 0.4 }, 'out'],
    [1, { ...KO }, 'in'],
  ], { hold: true }),
  happy: clip(1.5, [
    [0, {}],
    [0.1, { ...crouch, happy: 1, mouth: 0.6, blush: 1, tWag: 1.5 }],
    [0.24, { y: 0.2, sq: -0.12, lean: -0.15, hp: -0.2, hr: 0.2, el: 0.3, az: 0.05, bd: 0.55, cu: 0.0, fy: 0.06, fp: 0.5, happy: 1, mouth: 1, blush: 1, flare: 0.7, tWag: 2, tLift: 0.4 }, 'out'],
    [0.38, { ...crouch, hr: 0.1, el: 0.2, az: 0.6, happy: 1, mouth: 0.8, blush: 1, flare: 0.5, tWag: 2 }, 'in'],
    [0.52, { y: 0.2, sq: -0.12, lean: -0.15, hp: -0.2, hr: -0.2, el: 0.3, az: 0.05, bd: 0.55, cu: 0.0, fy: 0.06, fp: 0.5, happy: 1, mouth: 1, blush: 1, flare: 0.7, tWag: 2, tLift: 0.4 }, 'out'],
    [0.66, { ...crouch, happy: 1, mouth: 0.8, blush: 1, flare: 0.4, tWag: 2 }, 'in'],
    [0.8, { hr: 0.25, side: 0.1, el: 0.0, az: 0.5, bd: 0.7, happy: 1, mouth: 0.8, blush: 1, flare: 0.3, tWag: 1.5 }, 'back'],
    [1, {}],
  ]),
  guard: clip(1.0, [
    [0, {}],
    [0.1, { lean: -0.1, sq: -0.05, el: -0.2, az: 0.2, wide: 0.6 }, 'out'],
    [0.25, { hy: -0.08, hz: -0.04, yaw: 0.3, lean: 0.3, hp: 0.15, hyaw: -0.25, sq: 0.1, el: -0.35, az: 1.15, bd: 0.9, cu: 0.9, fx: 0.04, fzL: 0.06, fzR: -0.05, angry: 1, blink: 0.35, tCurl: 1.2, tLift: 0.1, tStiff: 1 }, 'snap'],
    [0.4, { hy: -0.07, hz: -0.03, yaw: 0.3, lean: 0.28, hp: 0.12, hyaw: -0.25, sq: 0.04, el: -0.3, az: 1.15, bd: 0.9, cu: 0.85, fx: 0.04, fzL: 0.06, fzR: -0.05, angry: 1, blink: 0.25, tCurl: 1.1, tLift: 0.1, tStiff: 1 }, 'out'],
    [0.78, { hy: -0.07, hz: -0.03, yaw: 0.3, lean: 0.28, hp: 0.12, hyaw: -0.25, sq: 0.04, el: -0.3, az: 1.15, bd: 0.9, cu: 0.85, fx: 0.04, fzL: 0.06, fzR: -0.05, angry: 1, blink: 0.25, tCurl: 1.1, tLift: 0.1, tStiff: 1 }],
    [1, {}],
  ]),
  taunt: clip(1.6, [
    [0, {}],
    [0.12, { hy: -0.05, sq: 0.08, lean: 0.15, angry: 0.6 }, 'out'],
    [0.25, { yaw: 0.5, lean: -0.2, side: -0.12, hyaw: -0.45, hp: -0.2, hr: 0.2, elL: -0.15, azL: 1.3, bdL: 0.2, cuL: 0.1, elR: -0.5, azR: -0.3, bdR: -0.3, cuR: 0.9, angry: 0.7, mouth: 0.5, tCurl: 0.8, tWag: 1, flare: 0.4, sq: -0.05 }, 'back'],
    [0.36, { yaw: 0.5, lean: -0.22, side: -0.12, hyaw: -0.45, hp: -0.25, hr: 0.2, elL: 0.0, azL: 1.3, bdL: 1.0, cuL: 0.1, elR: -0.5, azR: -0.3, bdR: -0.3, cuR: 0.9, angry: 0.7, mouth: 0.7, tCurl: 0.8, tWag: 1, flare: 0.5 }],
    [0.46, { yaw: 0.5, lean: -0.2, side: -0.12, hyaw: -0.45, hp: -0.15, hr: 0.2, elL: -0.15, azL: 1.3, bdL: 0.2, cuL: 0.1, elR: -0.5, azR: -0.3, bdR: -0.3, cuR: 0.9, angry: 0.7, mouth: 0.5, tCurl: 0.8, tWag: 1, flare: 0.4 }],
    [0.56, { yaw: 0.5, lean: -0.22, side: -0.12, hyaw: -0.45, hp: -0.25, hr: 0.2, elL: 0.0, azL: 1.3, bdL: 1.0, cuL: 0.1, elR: -0.5, azR: -0.3, bdR: -0.3, cuR: 0.9, angry: 0.7, mouth: 0.7, tCurl: 0.8, tWag: 1, flare: 0.5 }],
    [0.7, { hy: -0.04, lean: 0.3, hp: -0.3, el: -0.3, az: 0.3, bd: 0.8, angry: 1, mouth: 1, fire: 0.8, flare: 1, tLift: 0.5, tWag: 1.5, shake: 0.5, fx: 0.03 }, 'snap'],
    [0.86, { hy: -0.04, lean: 0.28, hp: -0.3, el: -0.3, az: 0.3, bd: 0.8, angry: 1, mouth: 0.9, fire: 0.6, flare: 0.8, tLift: 0.5, tWag: 1.5, shake: 0.3, fx: 0.03 }],
    [1, {}],
  ]),
};

// Release-first variants for moves that already played a wind-up.
const retimed = (c, times) => ({ ...c, fast: true, keys: c.keys.slice(1).map((k, i) => ({ ...k, t: times[i] })) });
export const FAST = { attack: retimed(CLIPS.attack, [0, 0.22, 0.5, 1]), shoot: retimed(CLIPS.shoot, [0, 0.1, 0.72, 1]) };

// Small idle behaviours outside battle.
export const FIDGETS = [
  clip(2.2, [ // admires its tail flame
    [0, {}],
    [0.25, { twist: -0.35, hyaw: -0.9, hp: 0.2, hr: -0.15, tCurl: 1.6, tLift: 0.3, wide: 0.4 }],
    [0.45, { twist: -0.35, hyaw: -0.9, hp: 0.15, hr: -0.2, tCurl: 1.6, tLift: 0.5, happy: 1, mouth: 0.6, flare: 0.6, tWag: 1 }],
    [0.75, { twist: -0.35, hyaw: -0.9, hp: 0.15, hr: -0.1, tCurl: 1.5, tLift: 0.5, happy: 1, mouth: 0.5, flare: 0.3, tWag: 1 }],
    [1, {}],
  ]),
  clip(1.3, [ // shadow-boxes
    [0, {}],
    [0.2, { hy: -0.04, twist: -0.4, lean: 0.15, elR: -0.5, azR: 0.2, bdR: 1.0, elL: -0.1, azL: 1.5, bdL: 0.1, cuL: 0.1, angry: 0.8, mouth: 0.3 }, 'snap'],
    [0.45, { hy: -0.04, twist: 0.4, lean: 0.2, elL: -0.5, azL: 0.2, bdL: 1.0, elR: -0.1, azR: 1.5, bdR: 0.1, cuR: 0.1, angry: 0.8, mouth: 0.5 }, 'snap'],
    [0.7, { hy: -0.04, twist: -0.4, lean: 0.2, elR: -0.5, azR: 0.2, bdR: 1.0, elL: -0.1, azL: 1.5, bdL: 0.1, cuL: 0.1, angry: 0.8, mouth: 0.5, flare: 0.4 }, 'snap'],
    [1, {}],
  ]),
  clip(1.6, [ // big stretch and yawn
    [0, {}],
    [0.35, { lean: -0.25, hp: -0.3, sq: -0.08, el: 0.3, az: 0.1, bd: 0.5, cu: 0, blink: 1, mouth: 1, tLift: 0.5 }],
    [0.65, { lean: -0.25, hp: -0.3, sq: -0.08, el: 0.35, az: 0.1, bd: 0.5, cu: 0, blink: 1, mouth: 1, tLift: 0.5 }],
    [1, {}],
  ]),
];

export const BATTLE = expand({ hy: -0.045, yaw: 0.22, twist: -0.1, lean: 0.16, hp: -0.12, hyaw: -0.12, el: -0.4, az: 0.85, bd: 0.75, cu: 0.45, fx: 0.025, fzL: 0.06, fzR: -0.05, angry: 0.65, tLift: 0.25, tWag: 0.5, flare: 0.15 });
export const WINDUP = expand({ hz: -0.08, hy: -0.06, lean: -0.25, hp: -0.15, sq: 0.08, el: -0.3, az: -0.2, bd: 0.8, angry: 1, mouth: 0.2, flare: 0.5, tLift: 0.3 });
export const STRIKE = expand({ hz: 0.1, hy: -0.03, lean: 0.4, hp: -0.35, sq: -0.06, el: -0.1, az: 1.3, bd: 0.2, cu: 0.2, angry: 1, mouth: 0.9, flare: 0.5, tLift: 0.3, fzL: 0.08 });

export function sample(c, t, out) {
  const K = c.keys; let i = 0;
  while (i < K.length - 2 && t > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1];
  const u = b.e(Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t))));
  for (const k of CH) out[k] = a.p[k] + (b.p[k] - a.p[k]) * u;
  return out;
}
