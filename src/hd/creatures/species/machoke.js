import { fighter, fighterAnim, skeleton, torso, armSpec, armBones, muscleArm, muscleLeg, crest, belt, redEye, nostrils, muscleGLSL, briefsGLSL, field, mouth, f, v3, sub } from '../families/machamp.js';

// Machoke: a grey powerhouse with a champion's belt and red stripes down both arms.

const LEG = [[0.09, 0.41, 0], [0.2, 0.255, 0.07], [0.215, 0.07, 0]];
const ARM = armSpec('arm', [[0.225, 0.71, -0.005], [0.4, 0.66, -0.02], [0.5, 0.62, 0.1]], [0.2, -0.3, -1], [0.3, 1, -0.3], {
  poses: {
    rest: { t: [0.12, -0.68, 0.42], p: [1, 0.25, -0.5], back: [0.6, 0.4, 0.8] },
  },
});
const BODY = { y0: 0.495, y1: 0.655, W: 0.18, D: 0.13, hipW: 0.12, hipY: 0.43, sh: ARM.sh, mass: 1.12 };
const HC = [0, 0.875, 0.0];
const MY = 0.848, MCZ = 0.05;

function build(S, def) {
  skeleton(S, { hips: [0, 0.43, 0], spine: [0, 0.505, 0], chest: [0, 0.605, 0], head: [0, 0.795, 0.0], leg: LEG });
  torso(S, BODY);
  S.T = field(S);
  S.with({ group: 'torso' }, () => {
    S.limb([0, 0.72, -0.025], [0, 0.85, -0.005], 0.1, 0.078, { bone: 'chest', bone2: 'head', k: 0.045 });
    S.ball([0, 0.79, -0.05], [0.08, 0.06, 0.06], { bone: 'chest', k: 0.04 });
  });
  S.with({ bone: 'head' }, () => {
    S.ball(HC, [0.1, 0.078, 0.1], { k: 0.03 });
    S.box([0, 0.895, 0.0], [0.075, 0.052, 0.075], { round: 0.042, k: 0.03 });
    // sloping bridge into the snout
    S.limb([0, 0.915, 0.03], [0, 0.884, 0.145], 0.058, 0.042, { flat: 0.65, up: [0, 1, 0], k: 0.035 });
    S.limb([0, 0.874, 0.05], [0, 0.872, 0.145], 0.084, 0.06, { flat: 0.5, up: [0, 1, 0], k: 0.03 });
    S.ball([0, 0.874, 0.158], [0.06, 0.03, 0.036], { k: 0.025 });
    // heavy jaw
    S.limb([0, 0.826, 0.02], [0, 0.824, 0.14], 0.088, 0.062, { flat: 0.55, up: [0, 1, 0], k: 0.02 });
    S.ball([0, 0.82, 0.145], [0.056, 0.026, 0.04], { k: 0.02 });
    S.both(() => {
      S.ball([0.06, 0.845, 0.01], [0.044, 0.046, 0.062], { k: 0.035 }); // jowl
      S.ball([0.05, 0.9, 0.065], [0.035, 0.03, 0.035], { k: 0.03 }); // eye mound
      S.limb([0.028, 0.912, 0.1], [0.07, 0.932, 0.065], 0.012, 0.016, { k: 0.02 }); // brow
    });
  });
  const F = (S.F = field(S));

  S.both(() => {
    armBones(S, ARM);
    S.with({ group: 'arm', color: 'arm' }, () => muscleArm(S, ARM, 0.07, { hand: 0.066, mass: 1.1 }));
    S.with({ group: 'leg', color: 'leg' }, () => muscleLeg(S, LEG, 0.092, { toes: 5, len: 0.16, wide: 0.066, yaw: 0.3 }));
  });

  const E = redEye(S, F, {
    from: [0.028, 0.9, 0.04], dir: [0.36, 0.0, 0.93], front: 0.4, w: 0.03, h: 0.019, tilt: -0.38, line: 0.0034, closedW: 0.023, closedT: 0.004, blushAt: false,
    ir: [0.6, 1.2], look: [-0.3, -0.15], pup: [0.4, 0.7],
    shape: `float tri = cTri(e, vec2(-er.x, -er.y * .45), vec2(er.x, -er.y * .55), vec2(er.x * .85, er.y * .95)) - er.y * .2;
      shape = fSmax(tri, cEll(e, er * vec2(1.15, 1.3)), er.y * .3);`,
  });
  const mAt = F.out([0, MY, MCZ], [0, 0, 1]);
  const R = mAt[2] - MCZ;
  const M = mouth(S, {
    at: mAt, w: 0.165, open: 0.036, rest: 0.42, line: 0.0032, lift: 0.25, round: 0.4, inside: 0x7a2a34, tongue: 0xe08a90,
    coords: `m = vec2(atan(p.x * 1.5, p.z - ${f(MCZ)} + 1e-6) * ${f(R)}, p.y - ${f(MY)}); gate = step(${f(MCZ - 0.03)}, p.z);`,
    curve: `-.004 * t * t + .008 * smoothstep(.85, 1., t) + .016 * uEye.z * t * t`,
    inner: `float fx = abs(m.x) / MW;
      float up = max(abs(fx - .3) * MW - .015 * clamp((v - .02) / .98, 0., 1.), .02 - v);
      float lo2 = max(abs(fx - .52) * MW - .014 * clamp((.95 - v) / .95, 0., 1.), v - .95);
      inner = mix(inner, vec3(.97, .95, .9), cFill(min(up, lo2)));`,
  });
  def.glslFace = M + E + nostrils(F.out([0, 0.876, 0.15], [0.45, 0.3, 1]), [0.0045, 0.0065]);
}

function parts(P, S) {
  const prof = (t) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.65))), 0.35);
  crest(P, S.F, { c: HC, a0: 0.72, a1: 2.4, h: 0.038, w: 0.02, square: 0.5, prof });
  P.both(() => crest(P, S.F, { c: HC, x: (t) => 0.032 + 0.012 * Math.sin(Math.PI * t), a0: 0.82, a1: 2.3, h: 0.03, w: 0.018, square: 0.5, splay: 0.2, prof }));
  belt(P, S.T, { y: 0.49, h: 0.064, r: 0.058, sx: 1.2, sy: 0.95, thick: 0.012, taper: (a) => 1.15 - 0.35 * Math.min(1, a / 1.6) });
}

const stripe = (a, b, ref, t0, t1, spread) => `{
  vec2 l = mLimb(q, ${v3(a)}, ${v3(b)}, ${v3(ref)});
  float L = ${f(Math.hypot(...sub(b, a)))};
  for (int i = -1; i <= 1; i++) {
    float fi = float(i), o = abs(fi) * .08;
    vec2 lp = vec2(l.x * L, (l.y - fi * ${f(spread)} - (l.x - .5) * .9) * .07);
    sd = min(sd, mCut(lp, vec2((${f(t0)} + o) * L, 0.), vec2((${f(t1)} - o) * L, 0.), .0095));
  }
}`;

const body = `
  if (mArm > .5) {
    float sd = 1.;
    ${stripe(ARM.sh, ARM.el, [0.1, 0.9, -0.45], 0.32, 1.0, 0.45)}
    ${stripe(ARM.el, ARM.wr, [0.6, 0.7, -0.4], 0.0, 0.92, 0.45)}
    col = mix(col, uPal[5] * .45, cFill(sd - .0022));
    col = mix(col, uPal[5], cFill(sd));
  }
  ${muscleGLSL({ ...BODY, leg: LEG })}
  ${briefsGLSL(0.49, 0.36, 0.72)}
`;

export default fighter({
  id: 'machoke', size: 1.7, height: 1.0, radius: 0.36, center: 0.5, tris: 13500, skinSoft: 0.022,
  base: { c: 0x9898ac, c2: 0x7e7e96 },
  skin: { crest: { c: 0xc8b8a8, c2: 0x9c8a7c }, mark: 0xe0483e },
  shiny: { base: { c: 0x8fd08a, c2: 0x6cb070 }, mark: 0x3a78e0, dark: { c: 0x2e4446, c2: 0x1e2e32 } },
  lineCol: [0x3a3450, 0x2c4a34],
  body, build, parts,
  belt: {
    sx: 1.2, sy: 0.95,
    band: `float plate = 1. - smoothstep(1.0, 1.04, ang);
      vec3 g = mix(uPal2[4], uPal[4], smoothstep(-.5, .4, vv));
      g = mix(g, uPal2[4] * .5, smoothstep(.3, .36, abs(vv)) * .6);
      col = mix(uPal[6], g, plate); gSpec = .3 * plate; gSheen = .8;
      float stud = length(vec2((fract(ang * 4.) - .5) * .25 * vExt.z, vv * .05)) - .009;
      col = mix(col, uPal[4], cFill(stud) * (1. - plate));`,
  },
  anim: fighterAnim({ travel: 0.9, jump: 0.7, anim: { cadence: 9, stride: 0.1 } }),
  rig: { arms: [ARM], fallY: 0.13, toe: 0.14, energy: 0.8, knee: [0.55, 0, 1], stoop: 0.06, chin: -0.05 },
});
