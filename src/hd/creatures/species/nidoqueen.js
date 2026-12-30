import { add, norm, v3, field, palette, maw, tail, tailSamples, horn, frame, clubArm, mittClaws, ear, skinGLSL, nidoEye, nostrils, bipedAnim, bipedRig, nido } from '../families/nido.js';

// Nidoqueen: a heavy, armored biped with cream chest plates, a banded belly and a row of back spikes.

const SH = [0.2, 0.6, 0.02], EL = [0.31, 0.52, 0.05], WR = [0.33, 0.47, 0.17];
const HIP = [0.17, 0.27, 0.0], KNEE = [0.24, 0.17, 0.07], ANK = [0.24, 0.07, 0.0];
const THIGH = [0.235, 0.22, 0.02];
const TAIL = { pts: [[0, 0.25, -0.12], [0, 0.21, -0.28], [0, 0.19, -0.42], [0, 0.2, -0.55], [0, 0.24, -0.67]], r: [0.16, 0.125, 0.09, 0.058, 0.016] };
const HAND = frame(WR, [0.0, -0.3, 1], [0.8, 0.6, 0.2]);
const FOOT = frame([ANK[0], 0.04, ANK[2] + 0.03], [0.3, 0, 1]);

const EAR = ear({
  at: [0.12, 0.85, 0.1], x: [0.9, 0.35, -0.3], n: [0.35, 0.1, 0.95], scale: 0.66,
  center: [0.16, 0.02], rim: 0.03, depth: 0.06, thick: 0.022, bend: 0.04, cup: 0.02,
  outline: [[-0.04, -0.02], [0.0, 0.09], [0.07, 0.16], [0.16, 0.19], [0.25, 0.17], [0.31, 0.11], [0.33, 0.02], [0.31, -0.07], [0.25, -0.13], [0.15, -0.15], [0.06, -0.12], [-0.01, -0.07]],
  tufts: [{ a: 0.55, len: 0.09, w0: 0.3, w1: 0.6, skew: -0.15 }],
});

const MAW = maw({
  hinge: [0.77, 0.15], cz: 0.21, sx: 1.2, y: 0.725, end: 1.6, smile: 0.035, hook: 0.012,
  bumps: [[0.22, 0.2, 0.008]],
  open: 0.6, rest: 0.15, tilt: 0.2, low: [0.57, 0.63], chinZ: [0.17, 0.25], hold: 0.85, line: 0.003, tongueT: 0.018,
});

const body = /* glsl */`
  float free = (.5 - min(vP0.x, vP0.y)) * .08;
  float ma = mAng(p), mt = ma / MEND, ms = p.y - mY(ma);
  // cream lower jaw
  float jawD = fSmax(ms - .002, -ms - mix(.12, .06, smoothstep(.2, 1., mt)), .01);
  jawD = fSmax(jawD, (mt - 1.06) * .15, .03);
  jawD = max(jawD, .12 - p.z);
  // chest plates: teardrops leaning outward
  float ang = atan(q.x, p.z - .02 + 1e-6);
  vec2 c = vec2(ang * .22, p.y);
  float plate = cSmin(cEll(c - vec2(.145, .505), vec2(.1, .08)), fStroke(c, vec2(.15, .52), vec2(.2, .615), .07, .015), .04);
  // banded belly
  float top = .33 + .4 * c.x * c.x;
  float belly = max(p.y - top, (ang - 1.5) * .2);
  belly = max(belly, .1 - p.y + max(0., -p.z) * .5);
  float cream = max(min(min(jawD, plate), belly), free);
  float cm = fFill(cream);
  vec3 cc = fPal(3, p.y) * mix(.86, 1., smoothstep(0., .025, -cream));
  float seamY = top - .075, inB = fFill(belly);
  float seam = fLine(p.y - seamY, .0028) * inB;
  cc = mix(cc, uPal[4], seam * .8);
  cc *= mix(1., mix(.9, 1., smoothstep(0., .02, abs(p.y - seamY))), inB);
  col = mix(col, uPal[8], fLine(cream, .0028) * .5);
  col = mix(col, cc, cm);
  gSheen = mix(gSheen, .35, cm);
  gBump = smoothstep(-.004, .012, -cream) * .004 - seam * .002;

  // knee plate and tail rings
  vec3 tq = q - ${v3(THIGH)};
  float knee = tq.y + .02 + tq.z * .35 - abs(tq.x) * .25;
  float kl = fLine(knee, .003) * mLimb * step(p.y, .4) * smoothstep(.1, .14, p.y);
  float tl = 0.;
  if (p.z < -.15 && p.y < .5) {
    vec3 T = tailAt(p);
    tl = max(fLine(T.x - .17, .003), fLine(T.x - .36, .003)) * mTail * (1. - smoothstep(-.01, .01, T.z));
  }
  float ln = max(kl, tl);
  col = mix(col, uPal[8], ln * .7);
  gBump -= ln * .002;`;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.28, -0.02]);
  S.ball([0, 0.3, 0.02], [0.26, 0.21, 0.25]);
  S.ball([0, 0.3, -0.08], [0.22, 0.19, 0.2], { k: 0.08 });
  S.bone('chest', 'hips', [0, 0.42, 0.0]);
  S.ball([0, 0.47, 0.02], [0.225, 0.2, 0.22], { k: 0.1 });
  S.ball([0, 0.58, 0.0], [0.18, 0.16, 0.18], { k: 0.1 });
  S.both(() => S.ball([0.12, 0.51, 0.15], [0.1, 0.095, 0.1], { k: 0.05 }));
  S.bone('head', 'chest', [0, 0.71, 0.06]);
  S.limb([0, 0.6, 0.0], [0, 0.77, 0.1], 0.165, 0.145, { k: 0.08, bone: 'chest', bone2: 'head' });
  S.ball([0, 0.805, 0.14], [0.17, 0.13, 0.175], { k: 0.07 });
  // snout
  S.limb([0, 0.805, 0.2], [0, 0.77, 0.36], 0.13, 0.075, { k: 0.06, flat: 0.8 });
  S.ball([0, 0.765, 0.365], [0.08, 0.055, 0.06], { k: 0.04 });
  S.both(() => S.ball([0.085, 0.765, 0.23], [0.09, 0.07, 0.12], { k: 0.05 }));
  // lower jaw
  S.limb([0, 0.7, 0.19], [0, 0.69, 0.33], 0.135, 0.078, { k: 0.025, flat: 0.72 });
  const F = field(S);

  horn(S, F.out([0, 0.79, 0.26], [0, 1, 0.9]), [0, 0.7, 0.7], 0.075, 0.04, { tip: 0.012, k: 0.03 });
  horn(S, F.out([0, 0.8, 0.14], [0, 1, -0.15]), [0, 1, -0.2], 0.09, 0.042, { tip: 0.012, k: 0.03, flat: 0.8, up: [1, 0, 0] });
  const spikes = [[[0, 0.75, 0.08], [0, 0.65, -0.75], 0.15, 0.06, 'head'], [[0, 0.64, 0.04], [0, 0.3, -1], 0.15, 0.062, 'chest'], [[0, 0.52, 0.0], [0, 0.12, -1], 0.15, 0.062, 'chest'], [[0, 0.4, -0.05], [0, 0.0, -1], 0.13, 0.058, 'hips']];
  for (const [o, d, L, r, bone] of spikes) {
    horn(S, F.out(o, d), add(norm(d), [0, 0.35, 0]), L, r, { bone, tip: 0.013, flat: 0.7, up: [1, 0, 0], k: 0.03 });
  }

  tail(S, TAIL);
  const T = tailSamples(TAIL, 10)[4];
  S.with({ group: 'tail', color: 'tail' }, () => horn(S, add(T.p, [0, T.r * 0.9, 0]), [0, 1, -0.6], 0.08, 0.045, { bone: 'tail1', tip: 0.012, flat: 0.7, up: [1, 0, 0], k: 0.025 }));

  S.both(() => {
    EAR.bones(S);
    S.with({ group: 'leg', color: 'limb' }, () => {
      S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
      S.ball(THIGH, [0.115, 0.14, 0.15], { bone: 'thighL', k: 0.03 });
      S.ball(add(THIGH, [0.005, -0.06, 0.0]), [0.115, 0.1, 0.14], { bone: 'calfL', k: 0.015 });
      S.limb(add(THIGH, [0.005, -0.08, -0.01]), ANK, 0.1, 0.08, { bone: 'calfL', k: 0.03 });
      S.ball(FOOT.o, [0.09, 0.048, 0.12], { bone: 'pawL', dir: FOOT.F, k: 0.025 });
    });
  });
  S.shell({ tris: 2200, group: 'arm', color: 'limb' }, () => S.both(() => {
    clubArm(S, { sh: SH, el: EL, wr: WR, H: HAND, r: 0.092, neck: 0.05, mitt: 0.085, len: 0.07 });
  }));

  const E = nidoEye(S, F, {
    from: [0, 0.81, 0.21], dir: [0.68, 0.0, 0.73], front: 0.2, w: 0.05, h: 0.032, tilt: -0.15, anger: 0.35,
    color: 0x5a3a28, color2: 0x8a6040, color3: 0x1e120c, iris: [0.8, 1.3], look: [-0.3, -0.1], pupil: [0.5, 0.7],
    shape: `shape = fSmax(cEll(e - vec2(er.x * .1, -er.y * .5), er * vec2(1.15, 1.5)), -e.y - er.y * .7, er.y * .2);
      shape = fSmax(shape, dot(e, normalize(vec2(-.35, 1.))) - er.y * .55, er.y * .3);`,
    lash: 0.8,
  });
  def.glslFace = nostrils(F.out([0, 0.77, 0.35], [0.45, 0.1, 1]), [0.0035, 0.006], 0.6) + E;
}

function parts(P) {
  P.both(() => {
    EAR.build(P);
    mittClaws(P, HAND, { reach: 0.1, spread: 0.05, len: 0.05, r: 0.022, fan: 0.3, lift: 0.5 });
    for (const s of [-1, 1]) P.claw(FOOT.at(s * 0.055, -0.012, 0.1), FOOT.dir(s * 0.3, -0.15, 1), 0.06, 0.026, { w: 'pawL', curl: 0.15, nu: 8, nv: 5 });
  });
}

export default nido({
  id: 'nidoqueen', size: 2.0, height: 1.0, radius: 0.42, center: 0.5,
  res: 0.005, tris: 8600, floor: 0, skinSoft: 0.03,
  base: { c: 0x78a8dc, c2: 0x5c8cc8, lo: 0.0, hi: 0.9 },
  colors: palette({
    belly: { c: 0xf6e6b0, c2: 0xe4cc90, lo: 0.1, hi: 0.7 }, seam: 0x9a7c50,
    deep: { c: 0xd8b088, c2: 0xc09870 }, lite: { c: 0x8a6444, c2: 0x6e4c34 }, extra: 0x2c4c88,
  }),
  shiny: { base: { c: 0xa4c088, c2: 0x88a870 }, belly: { c: 0xf8b8c0, c2: 0xe89aa8 }, seam: 0xa85c70, deep: { c: 0xd09a98, c2: 0xb88080 }, lite: { c: 0x8a5a60, c2: 0x6e444c }, extra: 0x4c6a3c },
  shinyEyes: { color: 0xa02a30, color2: 0xd85a50, color3: 0x3a0c10 },
  line: 0x1e2a48, lineCol: [0x2a4478, 0x3c5428], ao: 0xa8b0d8, glow: 0xd8a0ff,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xf0f0ff },
  bump: true,
  glsl: skinGLSL({ inner: 'cEll(e - vec2(.12, .0), vec2(.14, .125))', body, lip: 'uPal[3]' }),
  maw: MAW, mouthAt: [0, 0.72, 0.44], tail: TAIL,
  build, parts,
  anim: bipedAnim({ hop: 0.08, cadence: 8, speed: 1.1 }),
  rig: bipedRig({ stride: 0.07, lift: 0.045, earAmp: 0.7 }),
});
