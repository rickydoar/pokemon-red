import { add, norm, field, palette, maw, tail, horn, frame, clubArm, mittClaws, ear, skinGLSL, nidoEye, nostrils, bipedAnim, bipedRig, nido } from '../families/nido.js';

// Nidoking: a hulking, forward-leaning brute with a drill horn, a fanged grin and a long ringed tail.

const SH = [0.22, 0.6, 0.12], EL = [0.35, 0.54, 0.15], WR = [0.38, 0.48, 0.28];
const HIP = [0.18, 0.3, -0.02], KNEE = [0.27, 0.2, 0.07], ANK = [0.27, 0.08, 0.0];
const THIGH = [0.26, 0.25, 0.02];
const TAIL = { pts: [[0, 0.27, -0.12], [0, 0.23, -0.28], [0, 0.21, -0.43], [0, 0.22, -0.57], [0, 0.27, -0.69], [0, 0.35, -0.78], [0, 0.45, -0.83]], r: [0.17, 0.145, 0.12, 0.095, 0.07, 0.045, 0.016] };
const HAND = frame(WR, [0.0, -0.35, 1], [0.7, 0.7, 0.2]);
const FOOT = frame([ANK[0], 0.045, ANK[2] + 0.03], [0.35, 0, 1]);
const PAD = add(THIGH, [0.05, -0.05, 0.1]);

const EAR = ear({
  at: [0.11, 0.83, 0.31], x: [0.85, 0.4, -0.35], n: [0.4, 0.1, 0.9], scale: 0.78,
  center: [0.17, 0.02], rim: 0.03, depth: 0.06, thick: 0.02, bend: 0.05, cup: 0.02,
  outline: [[-0.05, -0.03], [0.02, 0.06], [0.1, 0.13], [0.19, 0.16], [0.27, 0.15], [0.33, 0.1], [0.35, 0.02], [0.32, -0.06], [0.25, -0.11], [0.15, -0.12], [0.06, -0.1], [-0.01, -0.07]],
  tufts: [{ a: 1.35, len: 0.1, w0: 0.25, w1: 0.4, skew: -0.2 }, { a: 0.6, len: 0.12, w0: 0.3, w1: 0.4, skew: -0.15 }, { a: -0.05, len: 0.05, w: 0.25 }],
});

const MAW = maw({
  hinge: [0.75, 0.3], cz: 0.34, sx: 1.0, y: 0.69, end: 1.6, smile: 0.05, hook: 0.012,
  bumps: [[0.0, 0.28, -0.014]],
  open: 0.5, rest: 0.4, low: [0.56, 0.62], chinZ: [0.3, 0.38], hold: 0.85, line: 0.003, cheek: 0.8,
  teeth: [[0.68, 0.05, 0.016, true], [0.56, 0.028, 0.011, true], [0.46, 0.027, 0.011, true], [0.36, 0.026, 0.011, true], [0.26, 0.025, 0.011, true], [0.16, 0.024, 0.011, true], [0.45, 0.045, 0.015]],
});

const body = /* glsl */`
  float free = (.5 - min(vP0.x, vP0.y)) * .08;
  float ang = atan(q.x, p.z - .05 + 1e-6);
  float cx = ang * .24;
  float wid = .29 - .35 * max(p.y - .5, 0.) - 5. * pow(max(.22 - p.y, 0.), 2.);
  float belly = max(cx - wid, p.y - .68);
  float under = p.y - (.6 + .25 * max(.36 - p.z, 0.) - .2 * max(p.z - .36, 0.));
  belly = fSmax(belly, under, .03);
  belly = max(max(belly, .1 - p.y), free);
  float cm = fFill(belly);
  // pecs, midriff and belly plates
  float pec = .475 + 2.4 * (cx - .12) * (cx - .12);
  float mid = .405 - 2.2 * cx * cx + 9. * pow(max(cx - .17, 0.), 2.);
  float seam = max(fLine(p.y - pec, .003), fLine(p.y - mid, .003));
  seam = max(seam, fLine(q.x, .003) * step(pec, p.y));
  vec3 cc = fPal(3, p.y) * mix(.85, 1., smoothstep(0., .03, -belly));
  cc *= mix(1., .9, step(mid, p.y) * step(p.y, pec));
  cc *= mix(.88, 1., smoothstep(0., .025, min(abs(p.y - pec), abs(p.y - mid))));
  cc = mix(cc, uPal[4], seam * .85);
  col = mix(col, uPal[8], fLine(belly, .003) * .6);
  col = mix(col, cc, cm);
  gSheen = mix(gSheen, .3, cm);
  gBump = smoothstep(-.004, .012, -belly) * .004 - seam * cm * .003;

  float tl = 0.;
  if (p.z < -.1 && p.y < .6) {
    vec3 T = tailAt(p);
    float cell = (T.x - .2) / .12;
    float d = (fract(cell + .5) - .5) * .12;
    tl = fLine(d, .003) * mTail * step(-.5, cell) * step(cell, 4.5);
    col *= 1. - .1 * (1. - smoothstep(0., .03, abs(d))) * mTail * step(-.5, cell) * step(cell, 4.5);
  }
  col = mix(col, uPal[8], tl * .8);
  gBump -= tl * .003;`;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.3, -0.02]);
  S.ball([0, 0.31, 0.03], [0.26, 0.21, 0.25]);
  S.ball([0, 0.33, -0.08], [0.22, 0.2, 0.2], { k: 0.08 });
  S.bone('chest', 'hips', [0, 0.43, 0.03]);
  S.ball([0, 0.5, 0.08], [0.23, 0.19, 0.21], { k: 0.1 });
  S.ball([0, 0.6, 0.1], [0.2, 0.16, 0.19], { k: 0.1 });
  S.both(() => S.ball([0.1, 0.53, 0.22], [0.11, 0.085, 0.09], { k: 0.04 }));
  S.bone('head', 'chest', [0, 0.72, 0.21]);
  S.limb([0, 0.62, 0.12], [0, 0.77, 0.27], 0.17, 0.135, { k: 0.08, bone: 'chest', bone2: 'head' });
  S.ball([0, 0.79, 0.31], [0.16, 0.125, 0.155], { k: 0.07 });
  S.limb([0, 0.78, 0.36], [0, 0.74, 0.48], 0.12, 0.065, { k: 0.06, flat: 0.85 });
  S.ball([0, 0.725, 0.485], [0.065, 0.055, 0.05], { k: 0.04 });
  S.both(() => {
    S.ball([0.085, 0.75, 0.36], [0.085, 0.07, 0.1], { k: 0.05 });
    S.limb([0.05, 0.8, 0.46], [0.12, 0.83, 0.38], 0.022, 0.03, { k: 0.03 }); // brow
  });
  S.limb([0, 0.685, 0.32], [0, 0.665, 0.44], 0.135, 0.07, { k: 0.03, flat: 0.7 });
  const F = field(S);

  // drill horn
  S.limb([0, 0.805, 0.41], [0, 0.88, 0.67], 0.068, 0.011, { k: 0.05 });
  // cheek spikes
  S.both(() => {
    horn(S, F.out([0, 0.77, 0.29], [1, 0.05, -0.2]), [0.8, 0.2, -0.6], 0.075, 0.032, { tip: 0.01, k: 0.02 });
    horn(S, F.out([0, 0.73, 0.29], [1, -0.2, -0.15]), [0.85, -0.15, -0.5], 0.065, 0.028, { tip: 0.01, k: 0.02 });
  });
  const spikes = [[[0, 0.74, 0.2], [0, 1, -0.25], 0.14, 0.05, 'chest'], [[0, 0.66, 0.14], [0, 0.75, -0.7], 0.14, 0.055, 'chest'], [[0, 0.57, 0.07], [0, 0.45, -0.9], 0.13, 0.055, 'chest'], [[0, 0.47, 0.0], [0, 0.2, -1], 0.12, 0.052, 'chest'], [[0, 0.37, -0.06], [0, 0.05, -1], 0.1, 0.048, 'hips']];
  for (const [o, d, L, r, bone] of spikes) {
    horn(S, F.out(o, d), add(norm(d), [0, 0.3, -0.1]), L, r, { bone, tip: 0.011, flat: 0.75, up: [1, 0, 0], k: 0.03, bend: [0, 0.0, -0.025] });
  }

  tail(S, TAIL);
  S.both(() => {
    EAR.bones(S);
    S.with({ group: 'leg', color: 'limb' }, () => {
      S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
      S.ball(THIGH, [0.12, 0.15, 0.15], { bone: 'thighL', k: 0.03 });
      S.limb(add(THIGH, [0.01, -0.06, 0.0]), ANK, 0.11, 0.1, { bone: 'calfL', k: 0.03 });
      S.limb(add(ANK, [0, 0.03, 0.01]), add(ANK, [0, -0.06, 0.02]), 0.1, 0.125, { bone: 'pawL', k: 0.03 });
      S.ball(PAD, [0.07, 0.09, 0.05], { bone: 'calfL', dir: [0.45, 0.3, 1], k: 0.012 });
    });
  });
  S.shell({ tris: 2200, group: 'arm', color: 'limb' }, () => S.both(() => {
    clubArm(S, { sh: SH, el: EL, wr: WR, H: HAND, r: 0.095, neck: 0.055, mitt: 0.088, len: 0.07 });
  }));

  const E = nidoEye(S, F, {
    from: [0, 0.775, 0.36], dir: [0.68, 0.0, 0.73], front: 0.2, w: 0.044, h: 0.027, tilt: -0.3, anger: 0.3,
    color: 0x2a2030, color2: 0x504060, color3: 0x100c14, iris: [0.6, 1.1], look: [-0.25, -0.15], pupil: [0.5, 0.7], depth: 0.035,
  });
  def.glslFace = nostrils(F.out([0, 0.725, 0.47], [0.5, 0.1, 1]), [0.0035, 0.007], 0.6) + E;
}

function parts(P) {
  P.both(() => {
    EAR.build(P);
    mittClaws(P, HAND, { reach: 0.1, spread: 0.052, len: 0.06, r: 0.024, fan: 0.3, lift: 0.5 });
    P.claw(FOOT.at(0, -0.015, 0.1), FOOT.dir(0, -0.1, 1), 0.1, 0.05, { w: 'pawL', curl: 0.12, nu: 12, nv: 6, wide: 1.3, flat: 0.8 });
  });
}

export default nido({
  id: 'nidoking', size: 2.2, height: 1.0, radius: 0.45, center: 0.5,
  res: 0.005, tris: 8200, floor: 0, skinSoft: 0.03,
  base: { c: 0xb880c8, c2: 0x9c64b0, lo: 0.0, hi: 0.9 },
  colors: palette({
    belly: { c: 0xe8e4ea, c2: 0xc8c0d0, lo: 0.1, hi: 0.6 }, seam: 0x7a6888,
    deep: { c: 0x3cb0a8, c2: 0x2c9894 }, lite: { c: 0x1e7c84, c2: 0x18646e }, extra: 0x5a2c70,
  }),
  shiny: { base: { c: 0x6c8ce8, c2: 0x5470d0 }, belly: { c: 0xf0e8f0, c2: 0xd4c8dc }, seam: 0x6a6488, deep: { c: 0xc09a70, c2: 0xa88058 }, lite: { c: 0x7a5a40, c2: 0x604430 }, extra: 0x2c3c90 },
  line: 0x2a1838, lineCol: [0x5a2c70, 0x2a3a88], ao: 0xc0a8d0, glow: 0xe0a0ff,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xf4f0ff },
  bump: true,
  glsl: skinGLSL({ inner: 'cEll(e - vec2(.12, .0), vec2(.13, .1))', body }),
  maw: MAW, mouthAt: [0, 0.68, 0.54], tail: TAIL,
  build, parts,
  anim: bipedAnim({ hop: 0.08, cadence: 8, speed: 1.1 }),
  rig: bipedRig({ stride: 0.07, lift: 0.045, earAmp: 0.7 }),
});
