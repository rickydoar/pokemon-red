import { fighter, fighterAnim, skeleton, armSpec, armBones, fist, foot, crest, redEye, nostrils, strokes, field, mouth, f, mix } from '../families/machamp.js';

// Machop: a wiry little scrapper with three ridges on its head and fists too big for it.

const LEG = [[0.07, 0.3, 0], [0.115, 0.18, 0.04], [0.125, 0.06, 0]];
const ARM = armSpec('arm', [[0.11, 0.525, 0], [0.215, 0.45, -0.01], [0.265, 0.385, 0.1]], [0.4, -0.3, -1], [1, 0.2, -0.2], {
  poses: {
    rest: { t: [0.45, -0.5, 0.5], p: [0.8, -0.4, -0.8], back: [0.9, 0.4, 0.3] },
    guard: { t: [-0.05, 0.05, 0.7], p: [0.4, -1, 0], back: [0.5, 0, 1] },
    flex: { t: [0.62, 0.45, 0.1], p: [1, -0.7, 0], back: [0, 0.3, -1] },
    over: { t: [0.75, 0.6, 0.1], p: [1, -0.6, -0.2], back: [0.2, 0, -1] },
    low: { t: [0.3, -0.55, 0.5], p: [1, 0, -0.6], back: [0.6, 0.3, 0.8] },
    cock: { t: [0.45, -0.2, -0.3], p: [0.6, -0.4, -1], back: [0.6, -0.6, 0.2] },
    punch: { t: [-0.15, 0.05, 0.98], p: [0.8, -0.6, 0], back: [0, 1, 0], aim: 0.8, reach: 0.15 },
    push: { t: [-0.12, -0.05, 0.95], p: [0.8, -0.6, 0], back: [0.8, 0.6, 0], aim: 0.8, reach: 0.12 },
  },
});
const HC = [0, 0.735, 0.01];
const MY = 0.668, MCZ = 0.03;

function build(S, def) {
  skeleton(S, { hips: [0, 0.32, 0], spine: [0, 0.39, 0], chest: [0, 0.47, 0], head: [0, 0.6, 0.0], leg: LEG });
  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.315, 0], [0.108, 0.088, 0.092], { bone: 'hips' });
    S.limb([0, 0.36, 0.005], [0, 0.5, 0], 0.1, 0.098, { bone: 'spine', bone2: 'chest', flat: 0.85, up: [0, 0, 1], k: 0.04 });
    S.ball([0, 0.36, 0.02], [0.1, 0.085, 0.085], { bone: 'spine', k: 0.04 });
    S.ball([0, 0.505, 0.005], [0.115, 0.075, 0.085], { bone: 'chest', k: 0.04 });
    S.both(() => S.ball([0.045, 0.515, 0.05], [0.05, 0.035, 0.04], { bone: 'chest', k: 0.03 }));
    S.limb([0, 0.53, 0], [0, 0.62, 0.005], 0.068, 0.062, { bone: 'chest', bone2: 'head', k: 0.03 });
  });
  S.chain('tail', 'hips', [[0, 0.3, -0.07], [0, 0.285, -0.13], [0, 0.295, -0.175]], [0.045, 0.032, 0.016], { kind: 'none', k: 0.03, group: 'torso' });

  S.with({ bone: 'head' }, () => {
    S.ball(HC, [0.155, 0.17, 0.155], { k: 0.03 });
    S.ball([0, 0.81, -0.015], [0.125, 0.125, 0.135], { k: 0.06 });
    S.ball([0, 0.685, 0.04], [0.15, 0.1, 0.14], { k: 0.05 });
    // muzzle sloping out of the brow
    S.limb([0, 0.8, 0.07], [0, 0.715, 0.15], 0.07, 0.05, { k: 0.06 });
    S.ball([0, 0.708, 0.125], [0.105, 0.055, 0.075], { k: 0.05 });
    S.ball([0, 0.712, 0.168], [0.055, 0.034, 0.035], { k: 0.04 });
    S.ball([0, 0.635, 0.11], [0.088, 0.045, 0.075], { k: 0.035 });
  });
  const F = (S.F = field(S));

  S.both(() => {
    armBones(S, ARM);
    const [up, lo, ha] = ARM.bones;
    S.with({ group: 'arm', color: 'arm' }, () => {
      S.ball(ARM.sh, 0.05, { bone: up, k: 0.025 });
      S.limb(ARM.sh, ARM.el, 0.042, 0.035, { bone: up, k: 0.02 });
      S.ball(mix(ARM.sh, ARM.el, 0.55), 0.042, { bone: up, k: 0.02 });
      S.limb(ARM.el, ARM.wr, 0.036, 0.04, { bone: lo, k: 0.015 });
      S.with({ bone: ha }, () => fist(S, ARM.H, 0.064));
    });
    S.with({ group: 'leg', color: 'leg' }, () => {
      S.limb(LEG[0], LEG[1], 0.066, 0.048, { bone: 'thighL', k: 0.03 });
      S.limb(LEG[1], LEG[2], 0.048, 0.04, { bone: 'calfL', k: 0.02 });
      S.with({ bone: 'pawL' }, () => foot(S, LEG[2], 0.085, { toes: 0, len: 0.115, wide: 0.056, yaw: 0.2 }));
    });
  });

  const E = redEye(S, F, {
    from: [0, 0.765, 0.025], dir: [0.62, 0.03, 0.8], front: 0.3, w: 0.043, h: 0.058, tilt: -0.22, line: 0.0048, closedW: 0.032, closedT: 0.0055, anger: 0.6,
    ir: [0.8, 0.95], look: [-0.25, 0.0], pup: [0.3, 0.62], blushAt: [0.025, -0.07],
    shape: `vec2 ee = e; ee.x -= (e.y / er.y) * er.x * .25; ee.x *= 1. + .35 * (e.y / er.y);
      shape = fSmax(cEll(ee, er), -(e.y + er.y * .7 - e.x * .35), er.x * .3);
      shape = fSmax(shape, -(e.x + er.x * .8 + e.y * .1), er.x * .3);`,
  });
  const mAt = F.out([0, MY, MCZ], [0, 0, 1]);
  const R = mAt[2] - MCZ;
  const M = mouth(S, {
    at: mAt, w: 0.12, open: 0.058, rest: 0.0, line: 0.0042, lift: 0.15, round: 0.7, inside: 0x8a3444, tongue: 0xf09aa4,
    coords: `m = vec2(atan(p.x, p.z - ${f(MCZ)} + 1e-6) * ${f(R)}, p.y - ${f(MY)}); gate = step(${f(MCZ)}, p.z);`,
    curve: `(.024 - .02 * uEye.y + .012 * uEye.z) * t * t - .006`,
  });
  def.glslFace = M + E + nostrils(F.out([0, 0.718, 0.16], [0.5, 0.35, 1]), [0.0042, 0.0075], -0.3);
}

function parts(P, S) {
  const prof = (t) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.75))), 0.45);
  crest(P, S.F, { c: HC, a0: 0.5, a1: 2.85, h: 0.08, w: 0.032, square: 0.55, prof, nv: 24, rake: [0, 0.1, -0.15] });
  P.both(() => crest(P, S.F, { c: HC, x: (t) => 0.052 + 0.014 * Math.sin(Math.PI * t), a0: 0.62, a1: 2.7, h: 0.064, w: 0.03, square: 0.55, splay: 0.05, radial: 0.7, prof, nv: 24, rake: [0, 0.1, -0.15] }));
}

const ribs = [];
for (let i = 0; i < 3; i++) ribs.push([[0.04, 0.47 - i * 0.025], [0.095, 0.485 - i * 0.025]]);
const body = `
  if (mArm < .5 && mLeg < .5 && p.z > -.01 && p.y < .55) {
    float d = 1.;
    ${strokes(ribs, 0.0035)}
    col = mix(col, uLine * 1.5, cFill(d) * .75);
  }`;

export default fighter({
  id: 'machop', size: 1.15, height: 1.0, radius: 0.3, center: 0.5, tris: 11000, res: 0.005,
  base: { c: 0x98b8c4, c2: 0x809eb0 },
  skin: { crest: { c: 0xd8c8b4, c2: 0xb09c88 } },
  shiny: { base: { c: 0xb4d488, c2: 0x94b86c }, crest: { c: 0xe0c8a0, c2: 0xb89870 } },
  lineCol: [0x34485a, 0x3c5228],
  body, build, parts,
  anim: fighterAnim({ travel: 1, jump: 1.3, battle: { guard: 0.7, mouth: 0.45 }, anim: { cadence: 12, stride: 0.08, lift: 0.05, energy: 1.3, breath: 3.4, idle: { angry: 0.2 } } }),
  rig: { arms: [ARM], fallY: 0.12, toe: 0.1, energy: 1.4 },
});
