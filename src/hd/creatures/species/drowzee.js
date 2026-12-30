import { add, sub, norm, cross, clamp, smooth, pulse, f, v3, field, eyes, clip, slitFill, ear, blob, biped, bipedClips, stance, blendTo, make } from '../families/persian.js';

// Drowzee: a stout, sleepy tapir with a drooping trunk and a wavy brown belly.

const HC = [0, 0.79, 0.03];
const ARM = [[0.16, 0.6, 0.0], [0.29, 0.55, 0.03], [0.38, 0.53, 0.12]];
const LEG = [[0.14, 0.26, 0.0], [0.195, 0.16, 0.05], [0.205, 0.07, 0.02]];
const TRUNK = [[0, 0.85, 0.08], [0, 0.875, 0.2], [0, 0.85, 0.29], [0, 0.79, 0.335]];
const HINGE = [0, 0.75, 0.06];
const EAR_A = [0.155, 0.855, -0.03];
const MAW = [0, 0.735, 0.25], MAWR = [0.115, 0.036, 0.12], TILT = 0.2;
const lipY = (z) => MAW[1] - (z - MAW[2]) * Math.tan(TILT);

const bodyGLSL = /* glsl */`{
  vec3 skin = fPal(0, p.y);
  col = skin; gSheen = .5;
  if (vExt.w > 3.5) { // toes
    col = uPal2[0] * mix(.9, 1.05, smoothstep(-.5, .8, vExt.y));
  } else if (vExt.w > 2.5) {
    col = mix(skin, mix(uPal2[3], uPal[3], smoothstep(0., .1, vExt.y)), cFill(vExt.z));
  } else {
    float isArm = cLayer(vP0.x), isTrunk = cLayer(vP0.y);
    float ang = atan(p.x, p.z + 1e-6);
    float wave = .42 + .03 * sin(ang * 7. + 1.5708);
    float low = fFill(p.y - wave) * (1. - isArm);
    col = mix(col, fPal(4, p.y), low);
    // trunk creases
    if (isTrunk > 0.) {
      vec3 tp = p - ${v3([0, 0.77, 0.21])};
      float ta = atan(tp.y, tp.z + 1e-6);
      float cr = 0.;
      for (int i = 0; i < 4; i++) { float a = 1.3 - float(i) * .38; cr = max(cr, fLine((ta - a - p.x * p.x * 30.) * .14, .0028)); }
      cr *= smoothstep(.09, .06, abs(p.x)) * smoothstep(.08, .12, length(tp.yz));
      col = mix(col, uLine, cr * isTrunk * .6);
    }
  }
}`;

function handFrame() {
  const F = norm(sub(ARM[2], ARM[1])), X = norm(cross([0, 1, 0], F)), U = cross(F, X);
  return { F, X, U, at: (x, y, z) => add(add(add(ARM[2], X, x), U, y), F, z) };
}

function build(S, def) {
  S.bone('hips', 'root', [0, 0.32, 0]);
  S.ball([0, 0.31, 0.01], [0.285, 0.235, 0.255]);
  S.bone('chest', 'hips', [0, 0.45, 0]);
  S.ball([0, 0.49, 0.0], [0.225, 0.2, 0.205], { k: 0.12 });
  S.ball([0, 0.62, 0.0], [0.17, 0.13, 0.16], { k: 0.12 });
  S.bone('head', 'chest', [0, 0.68, 0.02]);
  S.bone('maw', 'head', HINGE);
  S.bone('trunk', 'head', TRUNK[1]);
  S.on('head');
  S.ball(HC, [0.185, 0.16, 0.18], { k: 0.09 });
  S.both(() => S.ball(add(HC, [0.075, -0.04, 0.08]), [0.115, 0.11, 0.125], { k: 0.06 }));
  S.ball([0, 0.78, 0.17], [0.12, 0.07, 0.1], { k: 0.05 });
  // lower jaw
  S.limb([0, 0.715, 0.08], [0, 0.69, 0.235], 0.125, 0.08, { k: 0.05, flat: 0.7 });
  const F = (S.F = field(S));
  S.carve(() => S.ball(MAW, MAWR, { rot: [TILT, 0, 0] }), 0.012);
  S.paint('maw', () => S.ball(MAW, MAWR.map((r) => r + 0.007), { rot: [TILT, 0, 0] }), { only: ['body'] });
  S.with({ color: 'trunk', group: 'trunk' }, () => {
    S.tube(TRUNK, [0.095, 0.084, 0.075, 0.06], { k: 0.04, bones: ['head', 'trunk', 'trunk'], sub: 6 });
  });

  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.with({ group: 'leg' }, () => {
      S.bone('thighL', 'hips', LEG[0]); S.bone('calfL', 'thighL', LEG[1]); S.bone('footL', 'calfL', LEG[2]);
      S.limb(add(LEG[0], [0.02, -0.04, 0]), LEG[1], 0.13, 0.12, { bone: 'thighL', k: 0.08 });
      S.limb(LEG[1], LEG[2], 0.12, 0.072, { bone: 'calfL', k: 0.04 });
      S.ball([LEG[2][0] + 0.01, 0.04, LEG[2][2] + 0.03], [0.07, 0.05, 0.075], { bone: 'footL', k: 0.03 });
    });
  });
  S.shell({ tris: 3600, res: 0.0045, group: 'arm', color: 'arm' }, () => S.both(() => {
    S.bone('shL', 'chest', ARM[0]); S.bone('elbL', 'shL', ARM[1]); S.bone('handL', 'elbL', ARM[2]);
    S.limb(add(ARM[0], [-0.035, -0.01, 0]), ARM[1], 0.085, 0.064, { bone: 'shL' });
    S.limb(ARM[1], ARM[2], 0.064, 0.046, { bone: 'elbL', k: 0.02 });
    const H = handFrame();
    S.with({ bone: 'handL' }, () => {
      S.ball(H.at(0, 0, 0.03), [0.055, 0.035, 0.052], { dir: H.F, up: H.U, k: 0.02 });
      for (const k of [-1, 0, 1]) {
        const a = H.at(k * 0.028, 0, 0.05), d = norm(add(H.F, H.X, k * 0.55));
        S.limb(a, add(add(a, d, 0.065), H.U, -0.01), 0.024, 0.013, { k: 0.012 });
      }
    });
  }));

  const E = eyes(S, F, {
    from: add(HC, [0, 0.03, 0.06]), dir: [0.7, 0.18, 0.85], front: 0.5, w: 0.056, h: 0.03, tilt: -0.25, line: 0.0045, lineLo: 0.7,
    color: 0x1c1414, color2: 0x3a2c2c, anger: 0.5, closedW: 0.042, closedT: 0.0055, blushAt: [0.02, -0.06],
    shape: `shape = pAlmond(e, er.x, er.y, er.y * .85, .15);`,
    fill: slitFill({ at: [-0.3, -0.05], r: [0.17, 0.8], glint: 0.4 }) + `ec = mix(ec, uGlowC * 1.2, clamp(uFace.z, 0., 1.) * .6);`,
    extra: `col = mix(col, uLine, fLine(cSeg(e, vec2(-er.x * .6, -er.y * 1.5), vec2(er.x * .6, -er.y * 1.4)), .0022) * .4);`,
  });
  S.mouth({ at: [0, 0.73, 0.3], n: [0, 0, 1], none: true, inside: 0x7a2a40, tongue: 0xee98a8 });
  def.glslFace = E + `{ float mk = cLayer(vP1.x);
    float ly = p.y - (${f(MAW[1])} - (p.z - ${f(MAW[2])}) * ${f(Math.tan(TILT))});
    vec3 inner = mix(uMouth * .55, uMouth * 1.3, smoothstep(.13, .3, p.z));
    float tg = cFill(cEll(vec2(p.x, p.z - .25), vec2(.06, .08))) * step(ly, -.005);
    inner = mix(inner, uTongue, tg);
    col = mix(col, inner, mk); gIn = mk; }`;
}

function skin(K) {
  for (let v = 0; v < K.n; v++) {
    const x = K.P[v * 3], y = K.P[v * 3 + 1], z = K.P[v * 3 + 2];
    if (K.C[v * 4] < 128 || K.C[v * 4 + 1] < 250) continue;
    let other = false; for (let i = 0; i < 4; i++) if (K.SW[v * 4 + i] && K.SI[v * 4 + i] === K.bi.trunk) other = true;
    if (other) continue;
    const lip = lipY(z);
    const k = smooth(lip + 0.015, lip - 0.02, y) * smooth(0.04, 0.18, z) * smooth(0.55, 0.64, y) * smooth(0.22, 0.13, Math.abs(x));
    blendTo(K, v, 'maw', k);
  }
}

function parts(P) {
  P.both(() => {
    ear(P, {
      at: EAR_A, dir: [0.9, 0.45, -0.15], face: [0.3, 0.2, 1],
      pts: [[-0.05, -0.05], [-0.052, 0.03], [-0.028, 0.085], [0.005, 0.12], [0.033, 0.085], [0.052, 0.03], [0.05, -0.05]],
      center: [0, 0.04], inset: 0.016, depth: 0.02, thick: 0.025, w: 'earL', part: 3, nu: 28, soft: 0.025,
    });
    const d = norm([0.3, 0, 1]), x = [d[2], 0, -d[0]];
    for (const k of [-1, 1]) blob(P, add(add([LEG[2][0] + 0.01, 0.036, LEG[2][2] + 0.03], d, 0.06), x, k * 0.026), [0.042, 0.04, 0.07], { dir: d, w: 'footL', part: 4, nu: 12, nv: 8 });
  });
}

const wave = { lean: -0.05, hr: 0.1, upL: 1.5, fwL: 0.5, angry: 0.3, mouth: 0.6, glow: 0.3 };
const anim = {
  plan: 'biped', fall: 'none', stride: 0, lift: 0, cadence: 10, waddle: 0.12, energy: 0.9, breath: 2.2, headAmp: 0.5, reach: 0.8,
  battle: stance({ hy: -0.02, lean: 0.06, hp: -0.05, up: 0.6, fw: 0.3, fzL: 0.04, fzR: -0.04, angry: 0.4 }),
  windup: stance({ hz: -0.06, hy: -0.04, lean: -0.15, hp: 0.1, sq: 0.08, fw: -1 }),
  strike: stance({ hz: 0.1, hy: -0.02, lean: 0.3, hp: -0.2, sq: -0.06, fw: 1 }),
  ...bipedClips({
    strike: { hz: 0.12, hy: -0.03, twist: 0.4, lean: 0.22, hyaw: -0.3, hp: -0.15, sq: -0.06, fwR: 1, fwL: -0.6, angry: 1, mouth: 1, fzL: 0.08 },
    cheer: { y: 0.12, sq: -0.08, lean: -0.12, hp: -0.2, aux2: 1, happy: 1, mouth: 0.9, blush: 1, fy: 0.04 },
    exhale: { hz: 0.06, hy: -0.03, lean: 0.2, hp: -0.2, sq: -0.04, beat: 1, angry: 1, mouth: 1.1, glow: 0.45, shake: 0.4 },
    inhale: { hz: -0.05, hy: -0.04, lean: -0.25, hp: -0.25, sq: 0.06, fw: -0.8, up: 0.8, angry: 0.8, mouth: 0.3, glow: 0.3 },
    charge: { hy: -0.05, lean: 0.15, hp: 0.1, sq: 0.08, aux: 0.8, angry: 1, mouth: 0.4, glow: 0.5, shake: 1 },
    ko: { down: 1, blink: 1, mouth: 0.5, flap: 1, jaw: 1, ear: -0.8, hp: -0.1 },
  }, {
    taunt: [1.4, [[0, {}], [0.2, wave, 'back'], [0.35, { ...wave, side: 0.12, hr: -0.1, upR: 1.2, fwR: 0.5, upL: 0.6 }], [0.5, { ...wave, side: -0.12 }], [0.65, { ...wave, side: 0.12, hr: -0.1, upR: 1.2, fwR: 0.5, upL: 0.6 }], [0.8, wave], [1, {}]]],
  }),
  fidgets: [
    // dozing off and jerking awake
    clip(3.2, [[0, {}], [0.25, { hp: 0.3, lean: 0.1, blink: 0.7, fold: 1 }], [0.6, { hp: 0.5, lean: 0.18, hy: -0.03, blink: 1, fold: 1, mouth: 0.4 }], [0.7, { hp: -0.2, lean: -0.1, wide: 1, flap: 0.6, y: 0.03 }, 'snap'], [0.85, { hp: -0.05, wide: 0.6 }], [1, {}]]),
    // sniffing the air
    clip(2.2, [[0, {}], [0.2, { hp: -0.35, hyaw: 0.3, tLift: 1 }], [0.35, { hp: -0.4, hyaw: 0.3, tLift: 0.4 }], [0.5, { hp: -0.35, hyaw: -0.3, tLift: 1 }], [0.65, { hp: -0.4, hyaw: -0.3, tLift: 0.4 }], [0.8, { hp: -0.3, tLift: 1 }], [1, {}]]),
    // belly pat
    clip(2.0, [[0, {}], [0.2, { hp: 0.25, aux: 0.7, happy: 1, mouth: 0.5 }], [0.35, { hp: 0.25, aux: 1, happy: 1, sq: 0.05 }], [0.5, { hp: 0.25, aux: 0.7, happy: 1, mouth: 0.5 }], [0.65, { hp: 0.25, aux: 1, happy: 1, sq: 0.05 }], [0.8, { hp: 0.2, aux: 0.7, happy: 1 }], [1, {}]]),
  ],
};

const rig = biped({
  pole: [0.4, -0.6, -1], knee: [0.5, 0, 1], stride: 0.08, lift: 0.05, swing: 0.07, raise: 0.1,
  fall: { c: [0, 0.4, 0], tilt: -1.35, roll: 0.2 },
  arms: {
    rest: { p: [0.37, 0.47, 0.16] },
    low: { p: [0.36, 0.44, 0.06] },
    wide: { p: [0.43, 0.64, 0.06], pole: [0, -1, -0.5] },
    guard: { p: [0.15, 0.6, 0.33], pole: [1, -0.6, 0] },
    cheer: { p: [0.38, 0.8, 0.02], pole: [1, -0.5, -0.3] },
    cast: { p: [0.22, 0.6, 0.32], pole: [1, -0.6, 0], hand: [-0.6, 0, 0] },
    strike: { p: [0.17, 0.66, 0.34], pole: [1, -0.4, 0] },
    wind: { p: [0.38, 0.68, -0.12], pole: [0.5, -1, -0.5] },
  },
  extra(ctx, st) {
    const { B } = ctx;
    return {
      post(c) {
        const { o, t } = c;
        const open = clamp(o.mouth, 0, 1.3);
        B.maw.rotation.x = -0.04 + open * 0.2 + Math.sin(t * 2.2) * 0.03 * st.live;
        const sniff = Math.sin(t * 16) * 0.06 * pulse(t, 4, 0.6, 1);
        B.trunk.rotation.set(-open * 0.12 - o.tLift * 0.15 + st.lag * 3 + sniff * st.live + st.dn * 0.2, Math.sin(t * 1.3) * 0.06 * st.live, 0);
      },
    };
  },
});

export default make({
  id: 'drowzee', size: 1.45, height: 0.97, radius: 0.4, center: 0.48,
  res: 0.0055, tris: 10000, floor: 0, skinSoft: 0.03, aoReach: 0.1, relax: 6,
  base: { c: 0xf8cc3a, c2: 0xeeb02c, lo: 0.3, hi: 0.95 },
  colors: {
    arm: 0xf8cc3a, trunk: 0xf8cc3a,
    inner: { c: 0x9a7a70, c2: 0x6e5650 },
    low: { c: 0x8a6a58, c2: 0x745646, lo: 0, hi: 0.45 },
    maw: 0x7a2a40,
  },
  shiny: {
    base: { c: 0xf8c0d2, c2: 0xeea8c0 }, inner: { c: 0xb07a88, c2: 0x8a5868 },
    low: { c: 0xb85a70, c2: 0xa04a62 },
  },
  line: 0x4a2c14, lineCol: [0x6a4418, 0x7a3a50], ao: 0xd0a090, glow: 0xff70d0,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xfff0e8 },
  glsl: bodyGLSL, build, parts, anim, rig, skin,
  // occlusion baked from the outstretched arms would stain the flanks once they move
  fixAO: (ao, x, y, z, paint) => (paint[0] < 128 ? Math.max(ao, 0.85) : Math.max(ao, 0.92 * smooth(0.1, 0.16, Math.abs(x)) * smooth(0.3, 0.4, y) * (1 - smooth(0.68, 0.74, y)))),
});
