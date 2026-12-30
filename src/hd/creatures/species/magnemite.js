// Magnemite: a one-eyed steel ball hovering between two horseshoe magnets.
import { machine, MAG as K, clipSet, magnetLayout, magnetBones, magnetMeshAll, magnetGLSL, magnetRig, aim, envelope, scalePose, TAU } from '../families/magneton.js';

const R = 0.27, C = [0, 0.3, 0], HOVER = 0.32;

const L = magnetLayout([{
  c: C, r: R, eye: 0.5,
  studs: [aim(0.72, -0.42), aim(-0.72, -0.42)],
  mags: [
    { at: [1.62, 0.12, 0], dir: [1, 0.22, 0.18], flip: true, down: { p: [0.5, 0.05], a: -0.3 } },
    { at: [-1.62, -0.08, 0], dir: [-1, -0.05, 0.18], down: { p: [-0.5, 0.15], a: -2.5 } },
  ],
}]);

const crouch = { y: -0.1, sq: 0.15, up: -0.6, spread: -0.4, blink: 0.6 };
const roar = { y: 0.1, up: 0.9, spread: 0.8, wide: 1, zap: 1, screw: 1, glow: 0.5, shake: 0.4 };
const wind = { z: -0.1, lean: -0.3, fw: -0.8, up: 0.3, angry: 1, spread: 0.3 };
const strike = { z: 0.22, lean: 0.35, fw: 1.3, up: 0.1, angry: 1, zap: 0.5, sq: -0.1 };
const inhale = { z: -0.08, y: 0.06, lean: -0.3, fw: -0.4, up: 0.5, spread: 0.8, angry: 0.8, glow: 0.4, zap: 0.6, screw: 1 };
const exhale = { z: 0.1, y: 0.04, lean: 0.2, fw: 1.4, up: 0.2, angry: 1, glow: 0.6, zap: 1.2, shake: 0.5, screw: 1 };
const hit = { z: -0.12, lean: -0.35, roll: 0.3, up: 0.8, spread: 1.2, hurt: 1, sq: 0.15 };
const joy = { happy: 1, screw: 1 };
const air = { ...joy, y: 0.16, up: 1.2, spread: 0.5, sq: -0.1, zap: 0.4 };
const land = { ...joy, y: -0.05, up: 0.2, sq: 0.15 };
const ko = { down: 1, tilt: -0.35, roll: 0.5, dizzy: 1 };
const guard = { y: -0.04, fw: 1.3, up: -0.5, spread: -0.3, twistM: 0.6, angry: 1, sheen: 1, sq: 0.1 };

const clips = {
  intro: K.clip(1.3, [[0, { ...crouch, y: -0.15, blink: 1, spin: -5 }], [0.28, { y: 0.15, spin: -0.4, spread: 1, up: 0.6, wide: 1, screw: 1 }, 'out'], [0.42, { ...crouch, angry: 1, blink: 0 }, 'in'],
    [0.56, roar, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, blink: 0.3, glow: 0.4, zap: 0.5, shake: 0.4, screw: 0.6 }, 'out'], [0.85, { y: 0.1, up: 0.7, spread: 0.7, angry: 1, glow: 1, zap: 1.3, shake: 1, rattle: 1, screw: 1.5 }], [1, {}]]),
  hit: K.clip(0.6, [[0, { ...hit, z: -0.04, sq: 0.25, spread: 0.4 }], [0.2, hit, 'snap'], [0.5, { z: -0.04, lean: 0.15, roll: -0.2, up: -0.4, spread: 0.3, hurt: 1 }], [0.75, { angry: 1, rattle: 0.6 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.06, zap: 0.7, rattle: 1 }, 'out'], [0.42, { roll: -0.3, down: 0.15, dizzy: 1, up: -0.8, spread: 0.5 }],
    [0.72, { ...ko, sq: 0.2 }, 'in'], [0.85, { ...ko, y: 0.05, sq: 0 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.08, { wide: 1, spread: 0.5 }], [0.22, { ...guard, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: K.clip(1.4, [[0, {}], [0.1, land, 'out'], [0.3, { ...air, roll: 0.25 }, 'out'], [0.45, land, 'in'], [0.62, { ...air, roll: -0.25, twirl: 1 }, 'out'], [0.78, land, 'in'], [0.88, { ...joy, up: 0.6 }], [1, {}]]),
  taunt: K.gen(1.2, 30, (k) => { const e = envelope(k), s = Math.sin(k * TAU * 3); return { ...scalePose({ angry: 0.8, zap: 0.7, screw: 1, lean: 0.1 }, e), upL: s * e, upR: -s * e, roll: s * 0.15 * e, fw: 0.5 * e }; }),
};
const set = clipSet(K, clips,
  { dur: 0.75, fast: 0.55, t0: 0.3, wind, keys: [[0.48, strike, 'snap'], [0.68, { ...strike, z: 0.16, sq: 0.1, zap: 0.2 }, 'out']] },
  { dur: 1.0, fast: 0.8, t0: 0.28, wind: inhale, keys: [[0.42, exhale, 'snap'], [0.78, { ...exhale, z: 0.07, shake: 0.3 }]] });

const fidgets = [
  // scanning left and right
  K.clip(2.6, [[0, {}], [0.15, { look: 1.2, hyaw: 0.4 }], [0.4, { look: 1.2, hyaw: 0.45, roll: 0.1 }], [0.55, { look: -1.2, hyaw: -0.4 }], [0.8, { look: -1.2, hyaw: -0.45, roll: -0.1 }], [1, {}]]),
  // tightening its screw
  K.clip(1.8, [[0, {}], [0.2, { screw: 1.2, lookY: 1.2, wide: 0.6, up: 0.3 }], [0.75, { screw: 1.2, lookY: 1.2, wide: 0.6, up: 0.4 }], [1, {}]]),
  // magnets clap together
  K.clip(1.8, [[0, {}], [0.25, { spread: 1.2, up: 0.5, wide: 1 }], [0.4, { spread: -0.2, fw: 1.6, up: -0.8, blink: 1, zap: 0.8 }, 'in'], [0.55, { spread: 0.6, fw: 0.6, happy: 1 }, 'out'], [0.8, { happy: 1, up: 0.4 }], [1, {}]]),
  // a lazy loop
  K.gen(2.2, 30, (k) => { const e = envelope(k), a = k * TAU; return { x: Math.sin(a) * 0.15 * e, y: (1 - Math.cos(a)) * 0.08 * e, roll: -Math.cos(a) * 0.25 * e, up: 0.4 * e, screw: e }; }),
];

export default machine({
  id: 'magnemite', size: 1.05, hover: HOVER, height: C[1] + R * 1.6, radius: 0.55, center: C[1] + 0.05,
  mouthBone: 'unit0', mouthAt: [0, C[1], R + 0.05],
  pal: { body: { c: 0xaec6d8, c2: 0x7e92aa }, mag: 0xc8ced6, red: 0xe8343c, blue: 0x2a78e8, screw: 0xd0d4da, recess: 0x5a6270, rim: 0x4a5466 },
  shiny: { body: { c: 0xeec868, c2: 0xc09038 }, mag: 0xf2f0ea, red: 0x3a3a40, blue: 0x3a3a40, screw: 0xe0dcd4, recess: 0x6a5a48, rim: 0x6a4a20 },
  lines: [0x2c3648, 0x30343e], shinyLines: [0x4a3410, 0x3a3630], ao: 0x8890b0, shinyAO: 0xb09070, glow: 0xffd84a,
  shade: { shade: 0xe8eeff, rim: 0.5, soft: 0.16 },
  glsl: magnetGLSL(L),
  bones: (S) => magnetBones(S, L, C),
  mesh: (G) => magnetMeshAll(G, L, 1.15),
  rig: (ctx) => magnetRig(ctx, L, { hover: HOVER, restY: R }),
  anim: {
    bob: 0, cadence: 8,
    battle: K.battle({ angry: 0.5, fw: 0.35, up: 0.2 }),
    windup: K.windup(wind), strike: K.strike({ ...strike, z: 0.12 }),
    ...set, fidgets,
  },
});
