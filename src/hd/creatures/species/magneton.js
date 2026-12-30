// Magneton: three Magnemite locked together by magnetism, each with a mind of its own.
import * as THREE from 'three';
import { machine, MAG as K, clipSet, magnetLayout, magnetBones, magnetMeshAll, magnetGLSL, magnetRig, aim, envelope, scalePose, TAU } from '../families/magneton.js';

const R = 0.2, Y0 = 0.62, TOP = [0, Y0 + R * 0.95, 0], C = [0, Y0, 0], HOVER = 0.22;
const dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

function lower(s) {
  const face = aim(0.42 * s, -0.22);
  return {
    c: [s * R * 1.12, TOP[1] - R * 1.62, R * 0.12], r: R, face, up: [s * 0.6, -0.8, 0], eye: 0.48,
    screw: dir(s * 0.72, -0.7, -0.05),
    studs: [dir(-s * 0.42, -0.05, 0.9)],
    mags: [
      { at: [s * 1.52, 0.5, -0.2], dir: [s, 0.22, 0.25], flip: true, sg: s, amp: 0.7, down: { p: [s * 0.78, 0.05], a: s > 0 ? -0.2 : 3.3 } },
      { at: [-s * 0.62, -1.4, 0.5], dir: [s * 0.1, -1, 0.3], n: [s, 0, -0.45], flip: s < 0, sg: s, amp: 0.35, down: { p: [s * 0.22, 0.55], a: -1.57 + s * 0.5 } },
    ],
    down: { p: [s * 0.36, R, 0.12], r: [-0.2, -s * 0.15, s * 0.9] },
  };
}

const L = magnetLayout([
  {
    c: TOP, r: R, eye: 0.5,
    studs: [aim(0.78, -0.45), aim(-0.78, -0.45)],
    mags: [1, -1].map((s) => ({ at: [s * 1.38, 0.62, -0.05], dir: [s * 0.8, 0.62, 0.15], flip: s < 0, amp: 0.8, down: { p: [s * 0.45, -0.5], a: s > 0 ? 0.7 : 2.4 } })),
    down: { p: [0, R, -0.3], r: [-0.4, 0, 0.25] },
  },
  lower(1), lower(-1),
]);

const crouch = { y: -0.08, sq: 0.12, up: -0.6, spread: -0.3, blink: 0.6 };
const roar = { y: 0.08, up: 0.9, spread: 0.6, wide: 1, zap: 1, screw: 1, glow: 0.5, shake: 0.4 };
const wind = { z: -0.1, lean: -0.3, fw: -0.8, up: 0.3, angry: 1, spread: -0.2 };
const strike = { z: 0.22, lean: 0.3, fw: 1.3, up: 0.1, angry: 1, zap: 0.5, spread: 0.2 };
const inhale = { z: -0.08, y: 0.06, lean: -0.25, fw: -0.4, up: 0.5, spread: 0.6, orbit: 1, angry: 0.8, glow: 0.4, zap: 0.6, screw: 1 };
const exhale = { z: 0.1, y: 0.04, lean: 0.18, fw: 1.4, up: 0.2, angry: 1, glow: 0.6, zap: 1.2, shake: 0.5, screw: 1 };
const hit = { z: -0.12, lean: -0.3, roll: 0.25, up: 0.8, spread: 0.8, hurt: 1 };
const joy = { happy: 1, screw: 1 };
const air = { ...joy, y: 0.14, up: 1.2, spread: 0.5, orbit: 0.8, zap: 0.4 };
const land = { ...joy, y: -0.05, up: 0.2, spread: -0.1 };
const ko = { down: 1, dizzy: 1 };
const guard = { y: -0.04, fw: 1.3, up: -0.3, spread: -0.3, twistM: 0.5, angry: 1, sheen: 1 };

const clips = {
  intro: K.clip(1.3, [[0, { ...crouch, y: -0.12, blink: 1, spread: 1.2, roll: -5.5 }], [0.3, { y: 0.1, roll: -0.3, spread: 0.3, wide: 1, screw: 1 }, 'out'], [0.42, { ...crouch, angry: 1, blink: 0 }, 'in'],
    [0.56, roar, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, blink: 0.3, glow: 0.4, zap: 0.5, shake: 0.4, screw: 0.6 }, 'out'], [0.85, { y: 0.1, up: 0.7, spread: 0.6, orbit: 1, angry: 1, glow: 1, zap: 1.3, shake: 1, rattle: 1, screw: 1.5 }], [1, {}]]),
  hit: K.clip(0.6, [[0, { ...hit, z: -0.04, spread: 0.3 }], [0.2, hit, 'snap'], [0.5, { z: -0.04, lean: 0.12, roll: -0.15, up: -0.4, spread: 0.2, hurt: 1 }], [0.75, { angry: 1, rattle: 0.6 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.06, zap: 0.7, rattle: 1 }, 'out'], [0.42, { roll: -0.2, down: 0.15, dizzy: 1, up: -0.8, spread: 0.6 }],
    [0.72, ko, 'in'], [0.85, { ...ko, y: 0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.08, { wide: 1, spread: 0.4 }], [0.22, { ...guard, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: K.clip(1.4, [[0, {}], [0.1, land, 'out'], [0.3, { ...air, roll: 0.2 }, 'out'], [0.45, land, 'in'], [0.62, { ...air, roll: -0.2, twirl: 1 }, 'out'], [0.78, land, 'in'], [0.88, { ...joy, up: 0.6 }], [1, {}]]),
  taunt: K.gen(1.2, 30, (k) => { const e = envelope(k), s = Math.sin(k * TAU * 3); return { ...scalePose({ angry: 0.8, zap: 0.7, screw: 1, orbit: 1, spread: 0.3 }, e), upL: s * e, upR: -s * e, roll: s * 0.12 * e }; }),
};
const set = clipSet(K, clips,
  { dur: 0.75, fast: 0.55, t0: 0.3, wind, keys: [[0.48, strike, 'snap'], [0.68, { ...strike, z: 0.16, spread: 0, zap: 0.2 }, 'out']] },
  { dur: 1.0, fast: 0.8, t0: 0.28, wind: inhale, keys: [[0.42, exhale, 'snap'], [0.78, { ...exhale, z: 0.07, shake: 0.3 }]] });

const fidgets = [
  K.clip(2.6, [[0, {}], [0.15, { look: 1.2, hyaw: 0.35 }], [0.4, { look: 1.2, hyaw: 0.4 }], [0.55, { look: -1.2, hyaw: -0.35 }], [0.8, { look: -1.2, hyaw: -0.4 }], [1, {}]]),
  // the trio drifts apart, circles and snaps back
  K.clip(2.6, [[0, {}], [0.25, { spread: 0.9, orbit: 1, wide: 0.8, screw: 1 }], [0.65, { spread: 0.9, orbit: 1, screw: 1 }], [0.75, { spread: -0.15, zap: 0.8, blink: 1 }, 'in'], [1, {}]]),
  // a full cartwheel
  K.clip(1.8, [[0, {}], [0.15, { y: 0.08, roll: 0.2 }], [0.3, { y: 0.12, whirl: 0.8 }], [0.65, { y: 0.12, whirl: 0.6 }], [0.85, { y: 0.05, happy: 1 }], [1, {}]]),
  K.gen(2.0, 30, (k) => { const e = envelope(k), s = Math.sin(k * TAU * 3); return { upL: s * 0.8 * e, upR: -s * 0.8 * e, happy: e, screw: e, roll: s * 0.08 * e }; }),
];

export default machine({
  id: 'magneton', size: 1.25, hover: HOVER, height: TOP[1] + R * 1.9, radius: 0.55, center: Y0,
  mouthBone: 'core', mouthAt: [0, Y0, R + 0.1],
  pal: { body: { c: 0xaec6d8, c2: 0x7e92aa }, mag: 0xc8ced6, red: 0xe8343c, blue: 0x2a78e8, screw: 0xd0d4da, recess: 0x5a6270, rim: 0x4a5466 },
  shiny: { body: { c: 0xeec868, c2: 0xc09038 }, mag: 0x8a8c94, red: 0x34343a, blue: 0x34343a, screw: 0xe0dcd4, recess: 0x6a5a48, rim: 0x6a4a20 },
  lines: [0x2c3648, 0x30343e], shinyLines: [0x4a3410, 0x2a2a30], ao: 0x8890b0, shinyAO: 0xb09070, glow: 0xffd84a,
  shade: { shade: 0xe8eeff, rim: 0.5, soft: 0.16 },
  glsl: magnetGLSL(L),
  bones: (S) => magnetBones(S, L, C),
  mesh: (G) => magnetMeshAll(G, L, 0.75),
  rig: (ctx) => magnetRig(ctx, L, { hover: HOVER, restY: Y0, links: [[0, 2], [1, 4], [3, 5]], linkUp: 0.3 }),
  anim: {
    bob: 0, cadence: 7,
    battle: K.battle({ angry: 0.5, fw: 0.3, up: 0.2 }),
    windup: K.windup(wind), strike: K.strike({ ...strike, z: 0.12 }),
    ...set, fidgets,
  },
});
